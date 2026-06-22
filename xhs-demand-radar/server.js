const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { collectXhsNotes } = require("./collectors/xhsCollector");

const PORT = Number(process.env.PORT || 5177);
const PUBLIC_DIR = path.join(__dirname, "public");

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg"
};

function sendJson(res, status, payload) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 5_000_000) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function safeStaticPath(urlPath) {
  const decoded = decodeURIComponent(urlPath.split("?")[0]);
  const normalized = path.normalize(decoded === "/" ? "/index.html" : decoded);
  const fullPath = path.join(PUBLIC_DIR, normalized);
  if (!fullPath.startsWith(PUBLIC_DIR)) return null;
  return fullPath;
}

async function getTenantAccessToken(config) {
  if (config.tenantAccessToken) return config.tenantAccessToken.trim();
  if (!config.appId || !config.appSecret) {
    throw new Error("需要 tenant_access_token，或同时填写 app_id 和 app_secret。");
  }

  const response = await fetch("https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal", {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      app_id: config.appId.trim(),
      app_secret: config.appSecret.trim()
    })
  });
  const data = await response.json();
  if (!response.ok || data.code !== 0) {
    throw new Error(data.msg || `飞书 token 获取失败：${response.status}`);
  }
  return data.tenant_access_token;
}

function defaultFieldMap() {
  return {
    "关键词": "seedKeyword",
    "帖子标题": "title",
    "帖子链接": "url",
    "作者": "author",
    "点赞数": "likeCount",
    "收藏数": "collectCount",
    "评论数": "commentCount",
    "需求评分": "score",
    "需求类型": "demandType",
    "命中词": "matchedTermsText",
    "高意图评论": "topCommentsText",
    "变现判断": "monetizationHint",
    "建议动作": "recommendedAction",
    "状态": "status"
  };
}

function toFeishuValue(value) {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return value.join("、");
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}

function buildFeishuRecords(records, fieldMap) {
  const map = Object.keys(fieldMap || {}).length ? fieldMap : defaultFieldMap();
  return records.map(record => {
    const fields = {};
    for (const [feishuField, recordKey] of Object.entries(map)) {
      fields[feishuField] = toFeishuValue(record[recordKey]);
    }
    return { fields };
  });
}

async function syncFeishu(payload) {
  const config = payload.config || {};
  const records = Array.isArray(payload.records) ? payload.records : [];
  const fieldMap = payload.fieldMap || defaultFieldMap();

  if (!config.appToken || !config.tableId) {
    throw new Error("需要填写飞书多维表格 app_token 和 table_id。");
  }
  if (!records.length) {
    throw new Error("没有可同步的记录。");
  }
  if (config.dryRun) {
    return {
      dryRun: true,
      count: records.length,
      sample: buildFeishuRecords(records.slice(0, 3), fieldMap)
    };
  }

  const token = await getTenantAccessToken(config);
  const feishuRecords = buildFeishuRecords(records, fieldMap);
  const chunks = [];
  for (let i = 0; i < feishuRecords.length; i += 500) {
    chunks.push(feishuRecords.slice(i, i + 500));
  }

  const results = [];
  for (const chunk of chunks) {
    const url = `https://open.feishu.cn/open-apis/bitable/v1/apps/${encodeURIComponent(config.appToken.trim())}/tables/${encodeURIComponent(config.tableId.trim())}/records/batch_create`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "authorization": `Bearer ${token}`,
        "content-type": "application/json; charset=utf-8"
      },
      body: JSON.stringify({ records: chunk })
    });
    const data = await response.json();
    if (!response.ok || data.code !== 0) {
      throw new Error(data.msg || `飞书同步失败：${response.status}`);
    }
    results.push(data);
  }
  return { count: records.length, chunks: results.length, results };
}

function buildFeishuPost(records) {
  const safeRecords = records.slice(0, 10);
  const content = [];
  content.push([
    { tag: "text", text: `共发现 ${records.length} 条高需求帖子，以下为 Top ${safeRecords.length}：` }
  ]);

  safeRecords.forEach((record, index) => {
    content.push([
      { tag: "text", text: `${index + 1}. ` },
      { tag: "text", text: `【${record.score || 0}分】${record.title || "未命名帖子"}` }
    ]);
    content.push([
      { tag: "text", text: `类型：${record.demandType || "未分类"}｜赞 ${record.likeCount || 0}｜藏 ${record.collectCount || 0}｜评 ${record.commentCount || 0}` }
    ]);
    if (record.matchedTermsText) {
      content.push([{ tag: "text", text: `命中：${record.matchedTermsText}` }]);
    }
    if (record.topCommentsText) {
      content.push([{ tag: "text", text: `评论：${String(record.topCommentsText).split("\n").slice(0, 2).join(" / ")}` }]);
    }
    if (record.url) {
      content.push([{ tag: "a", text: "打开帖子", href: record.url }]);
    }
  });

  return {
    msg_type: "post",
    content: {
      post: {
        zh_cn: {
          title: "小红书需求雷达",
          content
        }
      }
    }
  };
}

function signFeishuWebhook(secret, timestamp) {
  const stringToSign = `${timestamp}\n${secret}`;
  return crypto
    .createHmac("sha256", stringToSign)
    .update("")
    .digest("base64");
}

async function syncFeishuWebhook(payload) {
  const config = payload.config || {};
  const records = Array.isArray(payload.records) ? payload.records : [];

  if (!config.webhookUrl) {
    throw new Error("需要填写飞书群机器人的 Webhook URL。");
  }
  if (!records.length) {
    throw new Error("没有可同步的记录。");
  }

  const body = buildFeishuPost(records);
  if (config.secret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    body.timestamp = timestamp;
    body.sign = signFeishuWebhook(config.secret.trim(), timestamp);
  }

  if (config.dryRun) {
    return { dryRun: true, count: records.length, sample: body };
  }

  const response = await fetch(config.webhookUrl.trim(), {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || (data.StatusCode && data.StatusCode !== 0) || (data.code && data.code !== 0)) {
    throw new Error(data.msg || data.StatusMessage || `飞书机器人同步失败：${response.status}`);
  }
  return { count: records.length, result: data };
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/health") {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (req.method === "POST" && req.url === "/api/feishu/sync") {
      const payload = await parseBody(req);
      const result = await syncFeishu(payload);
      sendJson(res, 200, { ok: true, result });
      return;
    }

    if (req.method === "POST" && req.url === "/api/feishu/webhook") {
      const payload = await parseBody(req);
      const result = await syncFeishuWebhook(payload);
      sendJson(res, 200, { ok: true, result });
      return;
    }

    if (req.method === "POST" && req.url === "/api/xhs/collect") {
      const payload = await parseBody(req);
      const result = await collectXhsNotes(payload);
      sendJson(res, 200, { ok: true, result });
      return;
    }

    if (req.method === "GET") {
      const filePath = safeStaticPath(req.url);
      if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "content-type": mimeTypes[ext] || "application/octet-stream",
        "cache-control": "no-store"
      });
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    res.writeHead(405, { "content-type": "text/plain; charset=utf-8" });
    res.end("Method not allowed");
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error.message || String(error) });
  }
});

server.listen(PORT, () => {
  console.log(`XHS Demand Radar running at http://localhost:${PORT}`);
});
