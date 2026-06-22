importScripts("private-config.js", "shared.js");

const {
  CONFIG_KEY,
  LEADS_KEY,
  LAST_RESULT_KEY,
  mergeConfig,
  normalizeNote,
  analyzeNote
} = self.XhsDemandShared;

let autoJob = {
  running: false,
  status: "未开始",
  keyword: "",
  total: 0,
  processed: 0,
  qualified: 0,
  synced: 0,
  errors: [],
  results: [],
  startedAt: "",
  finishedAt: ""
};

const keepAlivePorts = new Set();

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== "AUTO_COLLECT_KEEPALIVE") return;
  keepAlivePorts.add(port);
  port.onMessage.addListener(() => {});
  port.onDisconnect.addListener(() => {
    keepAlivePorts.delete(port);
  });
});

function storageGet(defaults) {
  return new Promise(resolve => chrome.storage.local.get(defaults, resolve));
}

function storageSet(values) {
  return new Promise(resolve => chrome.storage.local.set(values, resolve));
}

function chromeCall(apiFn, ...args) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const callback = result => {
      if (settled) return;
      settled = true;
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(result);
    };
    try {
      const maybePromise = apiFn(...args, callback);
      if (maybePromise && typeof maybePromise.then === "function") {
        maybePromise.then(
          value => {
            if (!settled) {
              settled = true;
              resolve(value);
            }
          },
          error => {
            if (!settled) {
              settled = true;
              reject(error);
            }
          }
        );
      }
    } catch (error) {
      if (!settled) {
        settled = true;
        reject(error);
      }
    }
  });
}

async function getConfig() {
  const data = await storageGet({ [CONFIG_KEY]: {} });
  return mergeConfig(data[CONFIG_KEY]);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function updateJob(patch) {
  autoJob = { ...autoJob, ...patch };
}

function cloneJob() {
  return JSON.parse(JSON.stringify(autoJob));
}

function sendTabMessage(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, response => {
      const error = chrome.runtime.lastError;
      if (error) {
        reject(new Error(error.message));
        return;
      }
      resolve(response);
    });
  });
}

function executeContentScript(tabId) {
  return chromeCall(chrome.scripting.executeScript.bind(chrome.scripting), {
    target: { tabId },
    files: ["content.js"]
  });
}

async function ensureContentScript(tabId) {
  try {
    await sendTabMessage(tabId, { type: "PING_XHS_DEMAND_RADAR" });
  } catch {
    await executeContentScript(tabId);
  }
}

function waitForTabLoaded(tabId, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error("页面加载超时，请确认小红书页面能正常打开。"));
    }, timeoutMs);

    function done(tab) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      resolve(tab);
    }

    function listener(updatedTabId, changeInfo, tab) {
      if (updatedTabId === tabId && changeInfo.status === "complete") done(tab);
    }

    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId, tab => {
      const error = chrome.runtime.lastError;
      if (error || !tab) return;
      if (tab.status === "complete") done(tab);
    });
  });
}

function waitForTabUrl(tabId, predicate, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    const timer = setInterval(() => {
      chrome.tabs.get(tabId, tab => {
        const error = chrome.runtime.lastError;
        if (error) {
          clearInterval(timer);
          reject(new Error(error.message));
          return;
        }
        if (predicate(tab?.url || "")) {
          clearInterval(timer);
          resolve(tab);
          return;
        }
        if (Date.now() - startedAt > timeoutMs) {
          clearInterval(timer);
          reject(new Error("等待小红书详情页打开超时"));
        }
      });
    }, 500);
  });
}

function buildXhsSearchUrl(keyword) {
  const url = new URL("https://www.xiaohongshu.com/search_result");
  url.searchParams.set("keyword", keyword);
  url.searchParams.set("source", "web_search_result_notes");
  return url.href;
}

function isXhsUrl(url) {
  return /^https:\/\/www\.xiaohongshu\.com\//.test(String(url || ""));
}

function isSearchLikePage(url) {
  return /xiaohongshu\.com\/search_result/.test(String(url || ""));
}

async function collectLinksFromTab(tabId, options) {
  await ensureContentScript(tabId);
  const response = await sendTabMessage(tabId, {
    type: "COLLECT_XHS_LINKS",
    options
  });
  if (!response?.ok) throw new Error(response?.error || "没有从当前页面找到笔记链接。");
  return response.result?.links || [];
}

async function collectCardsFromTab(tabId, options) {
  await ensureContentScript(tabId);
  const response = await sendTabMessage(tabId, {
    type: "COLLECT_XHS_SEARCH_CARDS",
    options
  });
  if (!response?.ok) throw new Error(response?.error || "没有从搜索页找到结果卡片。");
  return response.result?.cards || [];
}

async function extractNoteFromSearchCard(tabId, searchUrl, order, sourceKeyword, config) {
  try {
    await ensureContentScript(tabId);
    const clicked = await sendTabMessage(tabId, {
      type: "CLICK_XHS_SEARCH_CARD",
      options: { order }
    });
    if (!clicked?.ok) throw new Error(clicked?.error || "搜索结果卡片点击失败。");
    await waitForTabUrl(tabId, url => /xiaohongshu\.com\/(?:explore|discovery\/item)\//.test(url) && !url.includes("/search_result"), 18000);
    await sleep(Math.max(800, Number(config.auto.waitMs || 1800)));
    const loadedTab = await chromeCall(chrome.tabs.get.bind(chrome.tabs), tabId);
    if (/xiaohongshu\.com\/404/.test(loadedTab?.url || "")) {
      throw new Error("小红书返回 404 或笔记暂时无法浏览");
    }
    await ensureContentScript(tabId);
    const response = await sendTabMessage(tabId, {
      type: "SCROLL_AND_EXTRACT_XHS_NOTE",
      options: {
        maxComments: config.settings.scanLimit,
        maxScrolls: config.auto.noteScrolls,
        waitMs: config.auto.waitMs,
        pauseMs: 800,
        sourceKeyword
      }
    });
    if (!response?.ok) throw new Error(response?.error || "笔记采集失败。");
    const note = normalizeNote({ ...response.note, seedKeyword: sourceKeyword || response.note.seedKeyword });
    return analyzeNote(note, config);
  } finally {
    await chromeCall(chrome.tabs.update.bind(chrome.tabs), tabId, { url: searchUrl }).catch(() => {});
    await waitForTabLoaded(tabId, 30000).catch(() => {});
    await sleep(1200);
  }
}

async function extractNoteFromUrl(url, sourceKeyword, config, sourceTabId) {
  let tab;
  try {
    const createOptions = { url, active: false };
    if (sourceTabId) createOptions.openerTabId = sourceTabId;
    tab = await chromeCall(chrome.tabs.create.bind(chrome.tabs), createOptions);
    await waitForTabLoaded(tab.id, 45000);
    const loadedTab = await chromeCall(chrome.tabs.get.bind(chrome.tabs), tab.id);
    if (/xiaohongshu\.com\/404/.test(loadedTab?.url || "")) {
      throw new Error("小红书返回 404 或笔记暂时无法浏览");
    }
    await sleep(Math.max(500, Number(config.auto.waitMs || 1800)));
    await ensureContentScript(tab.id);
    const response = await sendTabMessage(tab.id, {
      type: "SCROLL_AND_EXTRACT_XHS_NOTE",
      options: {
        maxComments: config.settings.scanLimit,
        maxScrolls: config.auto.noteScrolls,
        waitMs: config.auto.waitMs,
        pauseMs: 800,
        sourceKeyword
      }
    });
    if (!response?.ok) throw new Error(response?.error || "笔记采集失败。");
    const note = normalizeNote({ ...response.note, seedKeyword: sourceKeyword || response.note.seedKeyword });
    return analyzeNote(note, config);
  } finally {
    if (tab?.id && config.auto.closeTabs !== false) {
      try {
        await chromeCall(chrome.tabs.remove.bind(chrome.tabs), tab.id);
      } catch {}
    }
  }
}

async function mergeStoredLeads(newResults) {
  const data = await storageGet({ [LEADS_KEY]: [] });
  const oldLeads = Array.isArray(data[LEADS_KEY]) ? data[LEADS_KEY] : [];
  const byKey = new Map();
  for (const item of [...newResults, ...oldLeads]) {
    byKey.set(item.url || item.id, item);
  }
  const merged = [...byKey.values()].slice(0, 100);
  await storageSet({
    [LEADS_KEY]: merged,
    [LAST_RESULT_KEY]: newResults[0] || oldLeads[0] || null
  });
  return merged;
}

function textLine(text) {
  return [{ tag: "text", text: String(text || "") }];
}

function buildFeishuPost(records, options = {}) {
  const safeRecords = records.slice(0, 10);
  const content = [];
  content.push(textLine(options.summaryText || `共发现 ${records.length} 条需求线索，以下为 Top ${safeRecords.length}：`));

  safeRecords.forEach((record, index) => {
    content.push(textLine(`${index + 1}. 【${record.score || 0}分】${record.title || "未命名帖子"}`));
    content.push(textLine(`类型：${record.demandType || "未分类"}｜赞 ${record.likeCount || 0}｜藏 ${record.collectCount || 0}｜评 ${record.commentCount || 0}`));
    if (record.matchedTermsText) content.push(textLine(`命中：${record.matchedTermsText}`));
    if (record.topCommentsText) {
      content.push(textLine(`评论：${String(record.topCommentsText).split("\n").slice(0, 2).join(" / ")}`));
    }
    if (record.monetizationHint) content.push(textLine(`变现：${record.monetizationHint}`));
    if (record.recommendedAction) content.push(textLine(`动作：${record.recommendedAction}`));
    if (record.url) content.push([{ tag: "a", text: "打开帖子", href: record.url }]);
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

async function signFeishuWebhook(secret, timestamp) {
  const encoder = new TextEncoder();
  const stringToSign = `${timestamp}\n${secret}`;
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(stringToSign),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(""));
  const bytes = new Uint8Array(signature);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function syncWebhook(records, options = {}) {
  const config = await getConfig();
  if (!config.webhookUrl) throw new Error("请先在扩展设置里填写飞书机器人 Webhook。");
  if (!Array.isArray(records)) throw new Error("没有可同步的结果。");
  if (!records.length && !options.allowEmpty) throw new Error("没有可同步的结果。");

  const body = buildFeishuPost(records, options);
  if (config.webhookSecret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    body.timestamp = timestamp;
    body.sign = await signFeishuWebhook(config.webhookSecret.trim(), timestamp);
  }

  const response = await fetch(config.webhookUrl.trim(), {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || (data.StatusCode && data.StatusCode !== 0) || (data.code && data.code !== 0)) {
    throw new Error(data.msg || data.StatusMessage || `飞书同步失败：${response.status}`);
  }
  return { count: records.length, result: data };
}

async function runAutoCollect(payload) {
  const config = await getConfig();
  const keyword = String(payload.keyword || config.sourceKeyword || "").trim();
  const limit = Math.min(20, Math.max(1, Number(payload.limit || config.auto.maxLinks || 10)));
  let createdSourceTabId = 0;

  updateJob({
    running: true,
    status: "准备开始",
    keyword,
    total: 0,
    processed: 0,
    qualified: 0,
    synced: 0,
    errors: [],
    results: [],
    startedAt: new Date().toISOString(),
    finishedAt: ""
  });

  try {
    if (!config.webhookUrl) throw new Error("请先在扩展设置里填写飞书机器人 Webhook。");
    if (!payload.tabId) throw new Error("没有找到当前浏览器页面。");

    let sourceTab;
    let sourceSearchUrl = "";
    if (keyword) {
      updateJob({ status: "正在后台打开小红书搜索结果页" });
      sourceSearchUrl = buildXhsSearchUrl(keyword);
      sourceTab = await chromeCall(chrome.tabs.create.bind(chrome.tabs), { url: sourceSearchUrl, active: false });
      createdSourceTabId = sourceTab.id;
      await waitForTabLoaded(sourceTab.id, 45000);
      await sleep(2500);
    } else {
      sourceTab = await chromeCall(chrome.tabs.get.bind(chrome.tabs), payload.tabId);
      if (!isXhsUrl(sourceTab.url)) {
        throw new Error("请填写一个关键词，或先打开小红书页面。");
      }
      sourceSearchUrl = sourceTab.url;
    }

    const qualified = [];
    updateJob({ status: "正在收集当前页里的笔记链接" });
    let links = await collectLinksFromTab(sourceTab.id, {
      limit,
      maxScrolls: config.auto.resultScrolls,
      pauseMs: 1200
    });

    links = links.slice(0, limit);
    const useCardClick = !links.length && isSearchLikePage(sourceTab.url || sourceSearchUrl);

    if (useCardClick) {
      updateJob({ status: "正在收集搜索结果卡片" });
      const cards = (await collectCardsFromTab(sourceTab.id, {
        limit,
        maxScrolls: config.auto.resultScrolls,
        pauseMs: 1200
      })).slice(0, limit);
      if (!cards.length) throw new Error("没有找到可采集的搜索结果卡片，请确认当前页能看到小红书搜索结果。");

      updateJob({ total: cards.length, status: `找到 ${cards.length} 张结果卡片，开始逐篇点击采集` });
      for (let i = 0; i < cards.length; i += 1) {
        updateJob({ processed: i, status: `正在点击采集第 ${i + 1}/${cards.length} 篇` });
        try {
          const result = await extractNoteFromSearchCard(sourceTab.id, sourceSearchUrl, i, keyword || "自动采集", config);
          if (result.qualified) qualified.push(result);
          updateJob({
            processed: i + 1,
            qualified: qualified.length,
            results: qualified,
            status: result.qualified ? `第 ${i + 1} 篇达标，继续采集` : `第 ${i + 1} 篇未达标，继续采集`
          });
        } catch (error) {
          const errors = [...autoJob.errors, { card: i + 1, error: error.message || String(error) }].slice(-10);
          updateJob({ processed: i + 1, errors, status: `第 ${i + 1} 篇采集失败，继续下一篇` });
        }
        await sleep(700);
      }
    } else {
      if (!links.length) throw new Error("没有找到可采集的笔记链接，请确认当前页能看到小红书笔记。");

      updateJob({ total: links.length, status: `找到 ${links.length} 篇笔记，开始逐篇采集` });
      for (let i = 0; i < links.length; i += 1) {
        const url = links[i];
        updateJob({ processed: i, status: `正在采集第 ${i + 1}/${links.length} 篇` });
        try {
          const result = await extractNoteFromUrl(url, keyword || "自动采集", config, sourceTab.id);
          if (result.qualified) qualified.push(result);
          updateJob({
            processed: i + 1,
            qualified: qualified.length,
            results: qualified,
            status: result.qualified ? `第 ${i + 1} 篇达标，继续采集` : `第 ${i + 1} 篇未达标，继续采集`
          });
        } catch (error) {
          const errors = [...autoJob.errors, { url, error: error.message || String(error) }].slice(-10);
          updateJob({ processed: i + 1, errors, status: `第 ${i + 1} 篇采集失败，继续下一篇` });
        }
        await sleep(700);
      }
    }

    if (qualified.length) {
      updateJob({ status: `采集完成，正在同步 ${qualified.length} 条到飞书` });
      await mergeStoredLeads(qualified);
      const syncResult = await syncWebhook(qualified);
      updateJob({
        synced: syncResult.count || qualified.length,
        status: `完成：已同步 ${syncResult.count || qualified.length} 条到飞书`
      });
    } else {
      await mergeStoredLeads([]);
      await syncWebhook([], {
        allowEmpty: true,
        summaryText: `本轮采集完成：关键词「${keyword || "自动采集"}」共检查 ${autoJob.processed || 0} 篇，暂无达到筛选条件的需求线索。`
      });
      updateJob({ status: "完成：本轮没有达到筛选条件的线索" });
    }
  } catch (error) {
    const errors = [...autoJob.errors, { error: error.message || String(error) }].slice(-10);
    updateJob({ status: error.message || String(error), errors });
  } finally {
    if (createdSourceTabId && config.auto.closeTabs !== false) {
      try {
        await chromeCall(chrome.tabs.remove.bind(chrome.tabs), createdSourceTabId);
      } catch {}
    }
    updateJob({ running: false, finishedAt: new Date().toISOString() });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return false;
  if (message.type === "START_AUTO_COLLECT") {
    if (autoJob.running) {
      sendResponse({ ok: true, job: cloneJob() });
      return true;
    }
    runAutoCollect(message.options || {});
    sendResponse({ ok: true, job: cloneJob() });
    return true;
  }
  if (message.type === "GET_AUTO_COLLECT_STATUS") {
    sendResponse({ ok: true, job: cloneJob() });
    return true;
  }
  if (message.type === "SYNC_FEISHU_WEBHOOK") {
    syncWebhook(message.records || [])
      .then(result => sendResponse({ ok: true, result }))
      .catch(error => sendResponse({ ok: false, error: error.message || String(error) }));
    return true;
  }
  if (message.type === "TEST_FEISHU_WEBHOOK") {
    const sample = {
      title: "测试：小红书需求雷达已连接",
      url: "https://www.xiaohongshu.com/",
      author: "扩展测试",
      likeCount: 88,
      collectCount: 21,
      commentCount: 16,
      score: 91,
      demandType: "购买意向",
      matchedTermsText: "我想要、怎么买、多少钱",
      topCommentsText: "我想要这个，怎么买 / 礼貌询价，多少米",
      monetizationHint: "商品清单、带货链接、私域转化",
      recommendedAction: "整理同款/平替清单，验证客单价和供应链"
    };
    syncWebhook([sample])
      .then(result => sendResponse({ ok: true, result }))
      .catch(error => sendResponse({ ok: false, error: error.message || String(error) }));
    return true;
  }
  return false;
});
