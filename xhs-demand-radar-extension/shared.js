(function initShared(global) {
  "use strict";

  const CONFIG_KEY = "xhsDemandRadarConfigV1";
  const LEADS_KEY = "xhsDemandRadarLeadsV1";
  const LAST_RESULT_KEY = "xhsDemandRadarLastResultV1";

  const defaultTerms = [
    { term: "我想要", weight: 14, type: "购买意向" },
    { term: "怎么买", weight: 16, type: "购买意向" },
    { term: "怎么卖", weight: 14, type: "购买意向" },
    { term: "多少米", weight: 15, type: "价格咨询" },
    { term: "多少钱", weight: 14, type: "价格咨询" },
    { term: "礼貌询价", weight: 16, type: "价格咨询" },
    { term: "求链接", weight: 15, type: "购买意向" },
    { term: "在哪买", weight: 14, type: "购买意向" },
    { term: "哪里买", weight: 14, type: "购买意向" },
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

  const defaultExcludeTerms = ["抽奖", "互赞", "蹲后续", "路过", "已买", "哈哈", "广告"];

  const defaultSettings = {
    minLikes: 50,
    minCollects: 0,
    minComments: 10,
    minScore: 55,
    scanLimit: 80,
    lowFollowerMax: 10000
  };

  const defaultAuto = {
    maxLinks: 10,
    resultScrolls: 5,
    noteScrolls: 8,
    waitMs: 1800,
    closeTabs: true
  };

  const privateConfig = global.XHS_DEMAND_PRIVATE_CONFIG && typeof global.XHS_DEMAND_PRIVATE_CONFIG === "object"
    ? global.XHS_DEMAND_PRIVATE_CONFIG
    : {};

  const defaultConfig = {
    webhookUrl: privateConfig.webhookUrl || "",
    webhookSecret: privateConfig.webhookSecret || "",
    sourceKeyword: "",
    settings: defaultSettings,
    auto: defaultAuto,
    terms: defaultTerms,
    excludeTerms: defaultExcludeTerms
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function normalizeCount(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    const raw = String(value || "").trim().replace(/,/g, "");
    if (!raw || raw === "-") return 0;
    const match = raw.match(/([\d.]+)\s*(万|w|W|千|k|K)?/);
    if (!match) return 0;
    const num = Number(match[1]);
    if (!Number.isFinite(num)) return 0;
    const unit = match[2];
    if (unit === "万" || unit === "w" || unit === "W") return Math.round(num * 10000);
    if (unit === "千" || unit === "k" || unit === "K") return Math.round(num * 1000);
    return Math.round(num);
  }

  function asComments(value) {
    if (Array.isArray(value)) {
      return value
        .map(item => {
          if (typeof item === "string") return { text: item, likes: 0 };
          return {
            text: String(item.text || item.content || "").trim(),
            likes: normalizeCount(item.likes || item.likeCount)
          };
        })
        .filter(item => item.text);
    }
    return String(value || "")
      .split(/\|\||\n/)
      .map(text => ({ text: text.trim(), likes: 0 }))
      .filter(item => item.text);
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
      seedKeyword: get("seedKeyword", "keyword", "关键词") || "当前页采集",
      title: get("title", "标题") || "未识别标题",
      url: get("url", "link", "链接", "帖子链接") || "",
      author: get("author", "作者", "nickname") || "未识别作者",
      authorFollowers: normalizeCount(get("authorFollowers", "粉丝数", "作者粉丝")),
      likeCount: normalizeCount(get("likeCount", "likeCountText", "likes", "点赞", "点赞数")),
      collectCount: normalizeCount(get("collectCount", "collectCountText", "collects", "收藏", "收藏数")),
      commentCount: normalizeCount(get("commentCount", "commentCountText", "评论数", "commentsCount")) || comments.length,
      publishedAt: get("publishedAt", "发布时间", "date"),
      capturedAt: get("capturedAt") || new Date().toISOString(),
      comments
    };
  }

  function mergeConfig(saved) {
    const config = saved && typeof saved === "object" ? saved : {};
    return {
      ...clone(defaultConfig),
      ...config,
      webhookUrl: config.webhookUrl || defaultConfig.webhookUrl,
      webhookSecret: config.webhookSecret || defaultConfig.webhookSecret,
      settings: { ...clone(defaultSettings), ...(config.settings || {}) },
      auto: { ...clone(defaultAuto), ...(config.auto || {}) },
      terms: Array.isArray(config.terms) && config.terms.length ? config.terms : clone(defaultTerms),
      excludeTerms: Array.isArray(config.excludeTerms) ? config.excludeTerms : clone(defaultExcludeTerms)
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

  function monetizationHint(type, note, settings) {
    const map = {
      "购买意向": "商品清单、带货链接、私域转化",
      "价格咨询": "报价页、团购套餐、咨询表单",
      "教程需求": "付费教程、训练营、模板包",
      "资源需求": "资料包、表格模板、会员社群",
      "服务咨询": "预约服务、定制服务、到店转化",
      "痛点反馈": "工具产品、替代方案、解决方案内容"
    };
    const lowFollower = note.authorFollowers && note.authorFollowers <= settings.lowFollowerMax;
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

  function qualificationReasons(note, score, matchedComments, settings) {
    const reasons = [];
    if (note.likeCount < settings.minLikes) reasons.push(`点赞 ${note.likeCount}/${settings.minLikes}`);
    if (note.collectCount < settings.minCollects) reasons.push(`收藏 ${note.collectCount}/${settings.minCollects}`);
    if (note.commentCount < settings.minComments) reasons.push(`评论 ${note.commentCount}/${settings.minComments}`);
    if (score < settings.minScore) reasons.push(`评分 ${score}/${settings.minScore}`);
    if (!matchedComments.length) reasons.push("暂无高意图评论");
    return reasons;
  }

  function analyzeNote(noteInput, configInput) {
    const config = mergeConfig(configInput || {});
    const settings = config.settings;
    const note = normalizeNote(noteInput);
    const comments = note.comments.slice(0, Math.max(5, normalizeCount(settings.scanLimit) || 80));
    const excludeTerms = config.excludeTerms.map(item => String(item).trim()).filter(Boolean);
    const matches = [];
    const matchedComments = [];

    for (const comment of comments) {
      const text = String(comment.text || "");
      if (!text || excludeTerms.some(term => text.includes(term))) continue;
      const commentMatches = [];
      for (const item of config.terms) {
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
          weight: commentMatches.reduce((sum, item) => sum + normalizeCount(item.weight), 0)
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
    const sortedComments = matchedComments.slice().sort((a, b) => b.weight - a.weight);
    const reasons = qualificationReasons(note, score, matchedComments, settings);

    return {
      ...note,
      score,
      qualified: reasons.length === 0,
      qualifyReasons: reasons,
      demandType: type,
      matchedTerms,
      matchedTermsText: matchedTerms.join("、"),
      intentCommentCount: matchedComments.length,
      topComments: sortedComments.slice(0, 5),
      topCommentsText: sortedComments.slice(0, 5).map(item => item.text).join("\n"),
      monetizationHint: monetizationHint(type, note, settings),
      recommendedAction: recommendedAction(type),
      status: "未处理"
    };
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

  global.XhsDemandShared = {
    CONFIG_KEY,
    LEADS_KEY,
    LAST_RESULT_KEY,
    defaultConfig,
    defaultSettings,
    defaultAuto,
    defaultTerms,
    defaultExcludeTerms,
    clone,
    normalizeCount,
    normalizeNote,
    mergeConfig,
    analyzeNote,
    escapeHtml
  };
})(globalThis);
