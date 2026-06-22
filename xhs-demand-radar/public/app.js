const STORAGE_KEY = "xhs-demand-radar-state-v1";

const defaultTerms = [
  { term: "我想要", weight: 14, type: "购买意向" },
  { term: "怎么买", weight: 16, type: "购买意向" },
  { term: "怎么卖", weight: 14, type: "购买意向" },
  { term: "多少米", weight: 15, type: "价格咨询" },
  { term: "多少钱", weight: 14, type: "价格咨询" },
  { term: "礼貌询价", weight: 16, type: "价格咨询" },
  { term: "求链接", weight: 15, type: "购买意向" },
  { term: "在哪买", weight: 14, type: "购买意向" },
  { term: "有链接吗", weight: 14, type: "购买意向" },
  { term: "怎么弄", weight: 12, type: "教程需求" },
  { term: "求教程", weight: 13, type: "教程需求" },
  { term: "想学", weight: 12, type: "教程需求" },
  { term: "求资料", weight: 12, type: "资源需求" },
  { term: "有模板吗", weight: 12, type: "资源需求" },
  { term: "可以定制吗", weight: 13, type: "服务咨询" },
  { term: "哪里报名", weight: 14, type: "服务咨询" },
  { term: "怎么预约", weight: 14, type: "服务咨询" },
  { term: "太麻烦", weight: 8, type: "痛点反馈" },
  { term: "不会弄", weight: 9, type: "痛点反馈" },
  { term: "有没有平替", weight: 10, type: "痛点反馈" }
];

const sampleNotes = [
  {
    seedKeyword: "系统发现",
    title: "租房党 300 元改造出奶油风卧室，收纳空间翻倍",
    url: "https://www.xiaohongshu.com/explore/demo-storage-001",
    author: "栗子收纳研究所",
    authorFollowers: 4200,
    likeCount: 286,
    collectCount: 812,
    commentCount: 96,
    publishedAt: "2026-06-18",
    comments: [
      "这个床头柜怎么买，求链接",
      "礼貌询价，整套收纳大概多少米呀",
      "我想要这个衣柜分隔方案，有模板吗",
      "求清单！小户型真的太需要了",
      "不会弄，有没有上门整理服务"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "给一年级孩子做错题打印墙，期末复习省了一半时间",
    url: "https://www.xiaohongshu.com/explore/demo-study-002",
    author: "小鹿陪读",
    authorFollowers: 8600,
    likeCount: 531,
    collectCount: 1204,
    commentCount: 184,
    publishedAt: "2026-06-17",
    comments: [
      "这个怎么弄，求教程",
      "打印模板哪里买",
      "我想要数学版，可以发一下吗",
      "求链接，家里娃太需要了",
      "多少钱一套呀"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "小个子通勤胶囊衣橱 12 件穿一个月",
    url: "https://www.xiaohongshu.com/explore/demo-fashion-003",
    author: "阿沫穿搭",
    authorFollowers: 35000,
    likeCount: 73,
    collectCount: 102,
    commentCount: 18,
    publishedAt: "2026-06-20",
    comments: [
      "求链接",
      "裙子在哪里买",
      "这个包多少钱",
      "好看"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "本地商家用 3 张图讲清楚团购套餐，咨询量翻倍",
    url: "https://www.xiaohongshu.com/explore/demo-local-004",
    author: "门店增长笔记",
    authorFollowers: 1900,
    likeCount: 148,
    collectCount: 388,
    commentCount: 67,
    publishedAt: "2026-06-19",
    comments: [
      "这种图怎么做，求教程",
      "可以定制吗，我们是口腔门店",
      "礼貌询价，一套门店模板多少米",
      "我想要餐饮版本",
      "有模板吗"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "新手露营别乱买，这 7 件真正提高幸福感",
    url: "https://www.xiaohongshu.com/explore/demo-camp-005",
    author: "阿岩在山里",
    authorFollowers: 7300,
    likeCount: 914,
    collectCount: 2330,
    commentCount: 211,
    publishedAt: "2026-06-14",
    comments: [
      "折叠车怎么买",
      "这套多少米",
      "求链接，别藏了",
      "有没有平替",
      "我想要清单"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "AI 简历这样改，投递回复率从 3% 到 18%",
    url: "https://www.xiaohongshu.com/explore/demo-career-006",
    author: "求职有章法",
    authorFollowers: 5200,
    likeCount: 405,
    collectCount: 1602,
    commentCount: 139,
    publishedAt: "2026-06-16",
    comments: [
      "想学，哪里报名",
      "我想要这个模板",
      "求资料",
      "可以帮改简历吗",
      "多少钱一次"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "宠物烘干箱到底值不值，三只猫家庭实测",
    url: "https://www.xiaohongshu.com/explore/demo-pet-007",
    author: "毛孩子采购员",
    authorFollowers: 11800,
    likeCount: 218,
    collectCount: 331,
    commentCount: 54,
    publishedAt: "2026-06-13",
    comments: [
      "多少米呀",
      "怎么买",
      "我家布偶能用吗",
      "求链接",
      "有没有平替"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "婚礼跟拍别再只拍流程，情绪脚本才是关键",
    url: "https://www.xiaohongshu.com/explore/demo-wedding-008",
    author: "小城婚摄阿言",
    authorFollowers: 3600,
    likeCount: 192,
    collectCount: 570,
    commentCount: 83,
    publishedAt: "2026-06-12",
    comments: [
      "怎么预约",
      "礼貌询价，江浙沪跟拍多少米",
      "我想要脚本模板",
      "可以定制吗",
      "求教程"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "便利店临期货架这样摆，动销速度快很多",
    url: "https://www.xiaohongshu.com/explore/demo-retail-009",
    author: "零售小算盘",
    authorFollowers: 2600,
    likeCount: 89,
    collectCount: 244,
    commentCount: 42,
    publishedAt: "2026-06-21",
    comments: [
      "有模板吗",
      "我想要表格",
      "求资料",
      "可以帮我们店做一版吗",
      "多少钱"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "普通人做小红书封面，先统一这 4 个元素",
    url: "https://www.xiaohongshu.com/explore/demo-cover-010",
    author: "设计急救箱",
    authorFollowers: 980,
    likeCount: 326,
    collectCount: 1088,
    commentCount: 123,
    publishedAt: "2026-06-20",
    comments: [
      "模板在哪里买",
      "我想要封面模板",
      "可以定制吗",
      "礼貌询价",
      "求链接"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "夏天祛痘别叠太多，新手只留三步",
    url: "https://www.xiaohongshu.com/explore/demo-skin-011",
    author: "成分党七七",
    authorFollowers: 62000,
    likeCount: 88,
    collectCount: 199,
    commentCount: 32,
    publishedAt: "2026-06-10",
    comments: [
      "怎么买",
      "这个精华多少米",
      "求链接",
      "敏感肌能用吗"
    ]
  },
  {
    seedKeyword: "系统发现",
    title: "老人陪诊第一次这样准备，少跑三趟窗口",
    url: "https://www.xiaohongshu.com/explore/demo-care-012",
    author: "城市陪诊小林",
    authorFollowers: 1500,
    likeCount: 241,
    collectCount: 733,
    commentCount: 118,
    publishedAt: "2026-06-15",
    comments: [
      "怎么预约",
      "礼貌询价，上海陪诊多少米",
      "我想要流程清单",
      "可以定制吗",
      "家里老人太需要了"
    ]
  }
];

const defaultState = {
  notes: [],
  results: [],
  selectedIndex: -1,
  terms: defaultTerms,
  excludeTerms: ["抽奖", "互赞", "蹲后续", "路过", "已买", "哈哈", "广告"],
  settings: {
    minLikes: 50,
    minCollects: 0,
    minComments: 10,
    minScore: 55,
    scanLimit: 80,
    lowFollowerMax: 10000
  },
  feishu: {
    appToken: "",
    tableId: "",
    tenantToken: "",
    appId: "",
    dryRun: true,
    webhookUrl: "",
    webhookSecret: "",
    webhookDryRun: true
  },
  collector: {
    urls: "",
    maxComments: 80,
    maxScrolls: 8,
    waitMs: 2500,
    userDataDir: "",
    visibleBrowser: true,
    lastSummary: null
  }
};

let state = loadState();

const $ = selector => document.querySelector(selector);
const $$ = selector => Array.from(document.querySelectorAll(selector));

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!saved) return structuredClone(defaultState);
    return {
      ...structuredClone(defaultState),
      ...saved,
      settings: { ...defaultState.settings, ...(saved.settings || {}) },
      feishu: { ...defaultState.feishu, ...(saved.feishu || {}) },
      collector: { ...defaultState.collector, ...(saved.collector || {}) },
      terms: Array.isArray(saved.terms) && saved.terms.length ? saved.terms : defaultTerms
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  const safeState = {
    ...state,
    feishu: {
      ...state.feishu,
      tenantToken: "",
      appSecret: "",
      webhookSecret: ""
    }
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(safeState));
}

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  window.clearTimeout(toast._timer);
  toast._timer = window.setTimeout(() => el.classList.remove("show"), 2600);
}

function normalizeCount(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const raw = String(value || "").trim().replace(/,/g, "");
  if (!raw) return 0;
  const match = raw.match(/([\d.]+)\s*(万|w|W|千|k|K)?/);
  if (!match) return 0;
  const num = Number(match[1]);
  const unit = match[2];
  if (!Number.isFinite(num)) return 0;
  if (unit === "万" || unit === "w" || unit === "W") return Math.round(num * 10000);
  if (unit === "千" || unit === "k" || unit === "K") return Math.round(num * 1000);
  return Math.round(num);
}

function asComments(value) {
  if (Array.isArray(value)) {
    return value.map(item => {
      if (typeof item === "string") return { text: item, likes: 0 };
      return { text: String(item.text || item.content || ""), likes: normalizeCount(item.likes || item.likeCount) };
    }).filter(item => item.text.trim());
  }
  const text = String(value || "").trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return asComments(parsed);
  } catch {}
  return text.split(/\|\||\n/).map(item => ({ text: item.trim(), likes: 0 })).filter(item => item.text);
}

function normalizeNote(raw, index = 0) {
  const get = (...keys) => {
    for (const key of keys) {
      if (raw[key] !== undefined && raw[key] !== null && raw[key] !== "") return raw[key];
    }
    return "";
  };
  const comments = asComments(get("comments", "commentsText", "评论", "评论内容", "comment"));
  return {
    id: get("id", "noteId") || `note-${Date.now()}-${index}`,
    seedKeyword: get("seedKeyword", "keyword", "关键词") || "导入",
    title: get("title", "标题") || "未命名帖子",
    url: get("url", "link", "链接", "帖子链接"),
    author: get("author", "作者", "nickname") || "未知作者",
    authorFollowers: normalizeCount(get("authorFollowers", "粉丝数", "作者粉丝")),
    likeCount: normalizeCount(get("likeCount", "likes", "点赞", "点赞数")),
    collectCount: normalizeCount(get("collectCount", "collects", "收藏", "收藏数")),
    commentCount: normalizeCount(get("commentCount", "评论数", "commentsCount")) || comments.length,
    publishedAt: get("publishedAt", "发布时间", "date"),
    comments
  };
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell);
      if (row.some(item => item.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some(item => item.trim())) rows.push(row);
  if (rows.length < 2) return [];
  const headers = rows[0].map(item => item.trim());
  return rows.slice(1).map(values => {
    const item = {};
    headers.forEach((header, i) => {
      item[header] = values[i] || "";
    });
    return item;
  });
}

function parseInputData(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [parsed];
  }
  return parseCsv(trimmed);
}

function readSettings() {
  state.settings = {
    minLikes: normalizeCount($("#minLikes").value),
    minCollects: normalizeCount($("#minCollects").value),
    minComments: normalizeCount($("#minComments").value),
    minScore: normalizeCount($("#minScore").value),
    scanLimit: Math.max(5, normalizeCount($("#scanLimit").value) || 80),
    lowFollowerMax: normalizeCount($("#lowFollowerMax").value)
  };
}

function uniqueTerms(matches) {
  return [...new Set(matches.map(item => item.term))];
}

function demandType(matches) {
  const counts = new Map();
  for (const match of matches) counts.set(match.type, (counts.get(match.type) || 0) + match.weight);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "未分类";
}

function monetizationHint(type, note) {
  const map = {
    "购买意向": "商品清单、带货链接、私域转化",
    "价格咨询": "报价页、团购套餐、咨询表单",
    "教程需求": "付费教程、训练营、模板包",
    "资源需求": "资料包、表格模板、会员社群",
    "服务咨询": "预约服务、定制服务、到店转化",
    "痛点反馈": "工具产品、替代方案、解决方案内容"
  };
  const lowFollower = note.authorFollowers && note.authorFollowers <= state.settings.lowFollowerMax;
  return `${map[type] || "内容复盘、需求验证"}${lowFollower ? "；低粉爆款优先验证" : ""}`;
}

function recommendedAction(type) {
  const map = {
    "购买意向": "整理同款/平替清单，验证客单价和供应链",
    "价格咨询": "做价格区间测试，准备标准报价话术",
    "教程需求": "拆成 3 节免费内容 + 1 个付费模板",
    "资源需求": "先卖低价资料包，再导向社群",
    "服务咨询": "做预约表单和城市/行业版本报价",
    "痛点反馈": "提炼痛点，做对比型内容和解决方案"
  };
  return map[type] || "人工复核评论区，标记可复制需求";
}

function analyzeNote(note) {
  const settings = state.settings;
  const comments = note.comments.slice(0, settings.scanLimit);
  const excludeTerms = state.excludeTerms.map(item => item.trim()).filter(Boolean);
  const matches = [];
  const matchedComments = [];

  for (const comment of comments) {
    const text = comment.text || "";
    if (!text || excludeTerms.some(term => text.includes(term))) continue;
    const commentMatches = [];
    for (const item of state.terms) {
      if (item.term && text.includes(item.term)) {
        commentMatches.push(item);
        matches.push(item);
      }
    }
    if (commentMatches.length) {
      matchedComments.push({
        text,
        likes: normalizeCount(comment.likes),
        terms: commentMatches.map(item => item.term),
        weight: commentMatches.reduce((sum, item) => sum + item.weight, 0)
      });
    }
  }

  const intentWeight = matchedComments.reduce((sum, item) => sum + item.weight + Math.min(5, item.likes), 0);
  const density = comments.length ? matchedComments.length / comments.length : 0;
  const intentScore = Math.min(38, intentWeight * 0.35);
  const engagement = Math.min(18, Math.log10(note.likeCount + note.collectCount + note.commentCount * 3 + 1) * 5);
  const volume = Math.min(10, Math.log10(note.commentCount + 1) * 4);
  const densityScore = Math.min(14, density * 56);
  const lowFollowerBonus = note.authorFollowers > 0 && note.authorFollowers <= settings.lowFollowerMax && note.likeCount >= settings.minLikes ? 6 : 0;
  const repeatedNeedBonus = matchedComments.length >= 3 ? 6 : matchedComments.length >= 2 ? 3 : 0;
  const score = Math.min(100, Math.round(intentScore + engagement + volume + densityScore + lowFollowerBonus + repeatedNeedBonus));
  const type = demandType(matches);
  const matchedTerms = uniqueTerms(matches);
  const qualified = note.likeCount >= settings.minLikes
    && note.collectCount >= settings.minCollects
    && note.commentCount >= settings.minComments
    && score >= settings.minScore
    && matchedComments.length > 0;

  return {
    ...note,
    score,
    qualified,
    demandType: type,
    matchedTerms,
    matchedTermsText: matchedTerms.join("、"),
    intentCommentCount: matchedComments.length,
    topComments: matchedComments.sort((a, b) => b.weight - a.weight).slice(0, 5),
    topCommentsText: matchedComments.slice(0, 5).map(item => item.text).join("\n"),
    monetizationHint: monetizationHint(type, note),
    recommendedAction: recommendedAction(type),
    status: "未处理"
  };
}

function analyzeAll() {
  readSettings();
  state.results = state.notes
    .map(analyzeNote)
    .filter(item => item.qualified)
    .sort((a, b) => b.score - a.score);
  state.selectedIndex = state.results.length ? 0 : -1;
  saveState();
  render();
  toast(`完成分析：${state.results.length} 条达标帖子`);
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function renderSettings() {
  for (const [key, value] of Object.entries(state.settings)) {
    const el = $(`#${key}`);
    if (el) el.value = value;
  }
}

function renderMetrics() {
  const totalIntent = state.results.reduce((sum, item) => sum + item.intentCommentCount, 0);
  const avg = state.results.length ? Math.round(state.results.reduce((sum, item) => sum + item.score, 0) / state.results.length) : 0;
  $("#sourceCount").textContent = state.notes.length;
  $("#qualifiedCount").textContent = state.results.length;
  $("#intentCommentCount").textContent = totalIntent;
  $("#avgScore").textContent = avg;
  $("#topScore").textContent = state.results[0]?.score || 0;
}

function renderResults() {
  const body = $("#resultsBody");
  if (!state.results.length) {
    body.innerHTML = `<tr><td colspan="5" class="meta">暂无达标结果</td></tr>`;
    renderDetail();
    return;
  }
  body.innerHTML = state.results.map((item, index) => `
    <tr data-index="${index}" class="${index === state.selectedIndex ? "selected" : ""}">
      <td><span class="score-pill ${item.score >= 75 ? "hot" : ""}">${item.score}</span></td>
      <td>
        <div class="title-cell">
          <strong>${escapeHtml(item.title)}</strong>
          <span class="meta">${escapeHtml(item.author)} · ${escapeHtml(item.seedKeyword || "系统发现")}</span>
        </div>
      </td>
      <td class="meta">赞 ${item.likeCount} / 藏 ${item.collectCount} / 评 ${item.commentCount}</td>
      <td><div class="tag-row">${item.matchedTerms.slice(0, 4).map(term => `<span class="tag">${escapeHtml(term)}</span>`).join("")}</div></td>
      <td><span class="tag coral">${escapeHtml(item.demandType)}</span></td>
    </tr>
  `).join("");

  body.querySelectorAll("tr[data-index]").forEach(row => {
    row.addEventListener("click", () => {
      state.selectedIndex = Number(row.dataset.index);
      render();
    });
  });
  renderDetail();
}

function renderDetail() {
  const empty = $("#detailEmpty");
  const content = $("#detailContent");
  const item = state.results[state.selectedIndex];
  if (!item) {
    empty.classList.remove("hidden");
    content.classList.add("hidden");
    content.innerHTML = "";
    return;
  }
  empty.classList.add("hidden");
  content.classList.remove("hidden");
  content.innerHTML = `
    <div class="detail-title">
      <span class="score-pill ${item.score >= 75 ? "hot" : ""}">${item.score}</span>
      <strong>${escapeHtml(item.title)}</strong>
      ${item.url ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">${escapeHtml(item.url)}</a>` : ""}
      <span class="meta">${escapeHtml(item.author)} · 赞 ${item.likeCount} · 藏 ${item.collectCount} · 评 ${item.commentCount}</span>
    </div>
    <div class="tag-row">
      <span class="tag coral">${escapeHtml(item.demandType)}</span>
      ${item.matchedTerms.map(term => `<span class="tag">${escapeHtml(term)}</span>`).join("")}
    </div>
    <div>
      <h3>变现判断</h3>
      <p>${escapeHtml(item.monetizationHint)}</p>
      <p class="meta">${escapeHtml(item.recommendedAction)}</p>
    </div>
    <div>
      <h3>高意图评论</h3>
      <div class="comment-list">
        ${item.topComments.map(comment => `
          <div class="comment-item">
            ${escapeHtml(comment.text)}
            <div class="meta">命中：${comment.terms.map(escapeHtml).join("、")}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function renderSources() {
  const list = $("#sourceList");
  if (!state.notes.length) {
    list.innerHTML = `<div class="empty-state">暂无导入数据</div>`;
    return;
  }
  list.innerHTML = state.notes.map(note => `
    <div class="source-item">
      <div>
        <strong>${escapeHtml(note.title)}</strong>
        <div class="meta">${escapeHtml(note.author)} · 赞 ${note.likeCount} / 藏 ${note.collectCount} / 评 ${note.commentCount}</div>
      </div>
      <span class="tag warn">${escapeHtml(note.seedKeyword || "导入")}</span>
    </div>
  `).join("");
}

function renderTerms() {
  $("#termList").innerHTML = state.terms.map((item, index) => `
    <span class="term-chip">
      ${escapeHtml(item.term)}
      <small>${item.weight}</small>
      <button data-term-index="${index}">×</button>
    </span>
  `).join("");
  $("#termList").querySelectorAll("button[data-term-index]").forEach(button => {
    button.addEventListener("click", () => {
      state.terms.splice(Number(button.dataset.termIndex), 1);
      saveState();
      render();
    });
  });
  $("#excludeTerms").value = state.excludeTerms.join("\n");
}

function renderFeishu() {
  $("#feishuAppToken").value = state.feishu.appToken || "";
  $("#feishuTableId").value = state.feishu.tableId || "";
  $("#feishuTenantToken").value = state.feishu.tenantToken || "";
  $("#feishuAppId").value = state.feishu.appId || "";
  $("#dryRun").checked = state.feishu.dryRun !== false;
  $("#feishuWebhookUrl").value = state.feishu.webhookUrl || "";
  $("#feishuWebhookSecret").value = state.feishu.webhookSecret || "";
  $("#webhookDryRun").checked = state.feishu.webhookDryRun !== false;
  $("#fieldTemplate").textContent = [
    "关键词",
    "帖子标题",
    "帖子链接",
    "作者",
    "点赞数",
    "收藏数",
    "评论数",
    "需求评分",
    "需求类型",
    "命中词",
    "高意图评论",
    "变现判断",
    "建议动作",
    "状态"
  ].join("\n");
}

function renderCollector() {
  $("#collectorUrls").value = state.collector.urls || "";
  $("#collectorMaxComments").value = state.collector.maxComments || 80;
  $("#collectorMaxScrolls").value = state.collector.maxScrolls || 8;
  $("#collectorWaitMs").value = state.collector.waitMs || 2500;
  $("#collectorUserDataDir").value = state.collector.userDataDir || "";
  $("#collectorVisible").checked = state.collector.visibleBrowser !== false;
  const summary = state.collector.lastSummary;
  if (!summary) {
    $("#collectorSummary").innerHTML = `<span class="tag warn">等待采集</span>`;
    return;
  }
  $("#collectorSummary").innerHTML = `
    <span class="tag">采集 ${summary.count || 0} 条</span>
    <span class="tag warn">错误 ${summary.errors?.length || 0} 条</span>
  `;
}

function render() {
  renderSettings();
  renderMetrics();
  renderResults();
  renderSources();
  renderTerms();
  renderFeishu();
  renderCollector();
}

function setPanel(name) {
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.panel === name));
  $$(".panel").forEach(panel => panel.classList.toggle("active", panel.id === `panel-${name}`));
  const titleMap = {
    radar: "评论区需求发现",
    collector: "小红书链接采集",
    source: "采集池与导入",
    rules: "规则配置",
    feishu: "飞书同步"
  };
  $("#panelTitle").textContent = titleMap[name] || "需求雷达";
}

function exportJson() {
  const blob = new Blob([JSON.stringify(state.results, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `xhs-demand-results-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function toCsv(rows) {
  const headers = ["需求评分", "需求类型", "帖子标题", "帖子链接", "作者", "点赞数", "收藏数", "评论数", "命中词", "高意图评论", "变现判断", "建议动作"];
  const keys = ["score", "demandType", "title", "url", "author", "likeCount", "collectCount", "commentCount", "matchedTermsText", "topCommentsText", "monetizationHint", "recommendedAction"];
  const escapeCell = value => `"${String(value ?? "").replace(/"/g, '""')}"`;
  return [headers.map(escapeCell).join(",")]
    .concat(rows.map(row => keys.map(key => escapeCell(row[key])).join(",")))
    .join("\n");
}

async function copyText(text) {
  await navigator.clipboard.writeText(text);
}

function readFeishuConfig() {
  state.feishu = {
    ...state.feishu,
    appToken: $("#feishuAppToken").value.trim(),
    tableId: $("#feishuTableId").value.trim(),
    tenantToken: $("#feishuTenantToken").value.trim(),
    appId: $("#feishuAppId").value.trim(),
    dryRun: $("#dryRun").checked
  };
  return {
    appToken: state.feishu.appToken,
    tableId: state.feishu.tableId,
    tenantAccessToken: state.feishu.tenantToken,
    appId: state.feishu.appId,
    appSecret: $("#feishuAppSecret").value.trim(),
    dryRun: state.feishu.dryRun
  };
}

function readWebhookConfig() {
  state.feishu = {
    ...state.feishu,
    webhookUrl: $("#feishuWebhookUrl").value.trim(),
    webhookSecret: $("#feishuWebhookSecret").value.trim(),
    webhookDryRun: $("#webhookDryRun").checked
  };
  return {
    webhookUrl: state.feishu.webhookUrl,
    secret: state.feishu.webhookSecret,
    dryRun: state.feishu.webhookDryRun
  };
}

async function syncFeishu(records) {
  const config = readFeishuConfig();
  saveState();
  const response = await fetch("/api/feishu/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ config, records })
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.error || "同步失败");
  $("#syncLog").textContent = JSON.stringify(data.result, null, 2);
  toast(config.dryRun ? "演练完成，没有写入飞书" : `已同步 ${records.length} 条`);
}

async function syncFeishuWebhook(records) {
  const config = readWebhookConfig();
  saveState();
  const response = await fetch("/api/feishu/webhook", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ config, records })
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.error || "机器人同步失败");
  $("#syncLog").textContent = JSON.stringify(data.result, null, 2);
  toast(config.dryRun ? "机器人演练完成，没有发送到飞书" : `已推送 ${records.length} 条到飞书群`);
}

function readCollectorConfig() {
  state.collector = {
    ...state.collector,
    urls: $("#collectorUrls").value.trim(),
    maxComments: Math.max(1, normalizeCount($("#collectorMaxComments").value) || 80),
    maxScrolls: Math.max(0, normalizeCount($("#collectorMaxScrolls").value) || 8),
    waitMs: Math.max(500, normalizeCount($("#collectorWaitMs").value) || 2500),
    userDataDir: $("#collectorUserDataDir").value.trim(),
    visibleBrowser: $("#collectorVisible").checked
  };
  return state.collector;
}

async function collectXhsLinks({ analyzeAfter = false } = {}) {
  const config = readCollectorConfig();
  saveState();
  if (!config.urls) {
    toast("先粘贴小红书笔记链接");
    return;
  }

  $("#collectorLog").textContent = "正在打开浏览器采集。若弹出登录页，请手动登录后等待采集继续。";
  const response = await fetch("/api/xhs/collect", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      urls: config.urls,
      maxComments: config.maxComments,
      maxScrolls: config.maxScrolls,
      waitMs: config.waitMs,
      userDataDir: config.userDataDir,
      visibleBrowser: config.visibleBrowser
    })
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.error || "采集失败");

  const result = data.result || {};
  const notes = (result.notes || []).map(normalizeNote);
  state.notes = state.notes.concat(notes);
  state.results = [];
  state.selectedIndex = -1;
  state.collector.lastSummary = {
    count: result.count || notes.length,
    errors: result.errors || []
  };
  $("#collectorLog").textContent = JSON.stringify({
    collected: notes.map(note => ({
      title: note.title,
      author: note.author,
      likeCount: note.likeCount,
      collectCount: note.collectCount,
      commentCount: note.commentCount,
      comments: note.comments.length,
      url: note.url
    })),
    errors: result.errors || []
  }, null, 2);

  if (analyzeAfter) analyzeAll();
  saveState();
  render();
  toast(`采集完成：${notes.length} 条帖子`);
}

function bindEvents() {
  $$(".nav-item").forEach(button => button.addEventListener("click", () => setPanel(button.dataset.panel)));
  $("#loadSampleBtn").addEventListener("click", () => {
    state.notes = sampleNotes.map(normalizeNote);
    state.results = [];
    state.selectedIndex = -1;
    saveState();
    render();
    toast("已载入样例采集池");
  });
  $("#analyzeBtn").addEventListener("click", analyzeAll);
  $("#exportBtn").addEventListener("click", exportJson);
  $("#copyCsvBtn").addEventListener("click", async () => {
    await copyText(toCsv(state.results));
    toast("CSV 已复制");
  });
  $("#importBtn").addEventListener("click", () => {
    try {
      const raw = $("#pasteInput").value;
      const rows = parseInputData(raw).map(normalizeNote);
      state.notes = state.notes.concat(rows);
      state.results = [];
      saveState();
      render();
      toast(`已导入 ${rows.length} 条`);
    } catch (error) {
      toast(`导入失败：${error.message}`);
    }
  });
  $("#fileInput").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    const text = await file.text();
    $("#pasteInput").value = text;
    toast("文件已读取");
  });
  $("#clearDataBtn").addEventListener("click", () => {
    state.notes = [];
    state.results = [];
    state.selectedIndex = -1;
    saveState();
    render();
    toast("已清空采集池");
  });
  $("#addTermBtn").addEventListener("click", () => {
    const term = $("#newTerm").value.trim();
    if (!term) return;
    state.terms.push({
      term,
      weight: normalizeCount($("#newTermWeight").value) || 10,
      type: $("#newTermType").value
    });
    $("#newTerm").value = "";
    saveState();
    render();
  });
  $("#saveRulesBtn").addEventListener("click", () => {
    state.excludeTerms = $("#excludeTerms").value.split(/\n|,/).map(item => item.trim()).filter(Boolean);
    saveState();
    render();
    toast("规则已保存");
  });
  $("#saveFeishuBtn").addEventListener("click", () => {
    readFeishuConfig();
    saveState();
    render();
    toast("飞书配置已保存");
  });
  $("#saveWebhookBtn").addEventListener("click", () => {
    readWebhookConfig();
    saveState();
    render();
    toast("飞书机器人已保存");
  });
  $("#copyFieldsBtn").addEventListener("click", async () => {
    await copyText($("#fieldTemplate").textContent);
    toast("字段名已复制");
  });
  $("#testSyncBtn").addEventListener("click", () => {
    const sample = state.results.slice(0, 1);
    if (!sample.length) {
      toast("先分析出至少一条结果");
      return;
    }
    syncFeishu(sample).catch(error => toast(error.message));
  });
  $("#syncBtn").addEventListener("click", () => {
    if (!state.results.length) {
      toast("先分析出达标结果");
      return;
    }
    if (state.feishu.webhookUrl) {
      syncFeishuWebhook(state.results).catch(error => toast(error.message));
    } else {
      syncFeishu(state.results).catch(error => toast(error.message));
    }
  });
  $("#webhookSyncBtn").addEventListener("click", () => {
    if (!state.results.length) {
      toast("先分析出达标结果");
      return;
    }
    syncFeishuWebhook(state.results).catch(error => toast(error.message));
  });
  $("#collectBtn").addEventListener("click", () => {
    collectXhsLinks().catch(error => {
      $("#collectorLog").textContent = error.message;
      toast(error.message);
    });
  });
  $("#collectAnalyzeBtn").addEventListener("click", () => {
    collectXhsLinks({ analyzeAfter: true }).catch(error => {
      $("#collectorLog").textContent = error.message;
      toast(error.message);
    });
  });
}

bindEvents();
render();
