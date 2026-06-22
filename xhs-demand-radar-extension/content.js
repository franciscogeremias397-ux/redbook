(function initContentScript() {
  "use strict";

  if (window.__xhsDemandRadarContentLoaded) return;
  window.__xhsDemandRadarContentLoaded = true;

  function cleanText(value) {
    return String(value || "")
      .replace(/\u200b/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function visibleText(node) {
    if (!node) return "";
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) return "";
    return cleanText(node.innerText || node.textContent || node.getAttribute?.("content"));
  }

  function meta(name) {
    return cleanText(
      document.querySelector(`meta[property="${name}"]`)?.getAttribute("content")
      || document.querySelector(`meta[name="${name}"]`)?.getAttribute("content")
    );
  }

  function pickText(selectors) {
    for (const selector of selectors) {
      for (const node of document.querySelectorAll(selector)) {
        const text = visibleText(node);
        if (text) return text;
      }
    }
    return "";
  }

  function normalizeCount(value) {
    const raw = String(value || "").trim().replace(/,/g, "");
    if (!raw) return 0;
    const match = raw.match(/([\d.]+)\s*(万|w|W|千|k|K)?/);
    if (!match) return 0;
    const num = Number(match[1]);
    if (!Number.isFinite(num)) return 0;
    const unit = match[2];
    if (unit === "万" || unit === "w" || unit === "W") return Math.round(num * 10000);
    if (unit === "千" || unit === "k" || unit === "K") return Math.round(num * 1000);
    return Math.round(num);
  }

  function sleep(ms) {
    return new Promise(resolve => window.setTimeout(resolve, ms));
  }

  function inferCountFromText(text, labels) {
    const compact = cleanText(text);
    for (const label of labels) {
      const patterns = [
        new RegExp(`${label}\\s*([\\d.,]+\\s*(?:万|w|W|千|k|K)?)`, "i"),
        new RegExp(`([\\d.,]+\\s*(?:万|w|W|千|k|K)?)\\s*${label}`, "i")
      ];
      for (const pattern of patterns) {
        const match = compact.match(pattern);
        if (match) return normalizeCount(match[1]);
      }
    }
    return 0;
  }

  function inferCount(labels) {
    const interactiveNodes = Array.from(document.querySelectorAll("button, [role='button'], [aria-label], span, div, p"))
      .filter(node => {
        const text = `${node.getAttribute?.("aria-label") || ""} ${visibleText(node)}`;
        return labels.some(label => text.includes(label));
      })
      .slice(0, 120);

    for (const node of interactiveNodes) {
      const ownText = cleanText(`${node.getAttribute?.("aria-label") || ""} ${visibleText(node)}`);
      const direct = inferCountFromText(ownText, labels);
      if (direct) return direct;
      const parentText = visibleText(node.parentElement);
      const nearby = inferCountFromText(parentText, labels);
      if (nearby) return nearby;
    }

    return inferCountFromText(document.body?.innerText || "", labels);
  }

  function scoreCommentCandidate(text) {
    let score = 0;
    if (/[\u4e00-\u9fa5]/.test(text)) score += 2;
    if (/[?？]/.test(text)) score += 1;
    if (/(想要|怎么买|多少|链接|教程|模板|资料|预约|定制|报名|平替|不会|麻烦)/.test(text)) score += 3;
    if (text.length >= 6 && text.length <= 120) score += 1;
    return score;
  }

  function addComment(comments, seen, text, likes = 0) {
    const cleaned = cleanText(text)
      .replace(/^(作者)?\s*回复\s*/, "")
      .replace(/\s*(展开|收起|回复|点赞|举报)$/g, "")
      .trim();
    if (!cleaned) return;
    if (cleaned.length < 2 || cleaned.length > 220) return;
    if (seen.has(cleaned)) return;
    const blocked = /^(赞|收藏|评论|分享|关注|登录|打开小红书|展开|收起|更多|回复|发送|全部评论|暂无评论|写评论|说点什么|加载中)$/;
    if (blocked.test(cleaned)) return;
    if (/^(首页|购物|消息|我|创作中心|发现|商城)$/.test(cleaned)) return;
    seen.add(cleaned);
    comments.push({ text: cleaned, likes });
  }

  function bestTextFromCommentItem(item) {
    const selectors = [
      "[class*='content']",
      "[class*='text']",
      "[class*='desc']",
      "p",
      "span"
    ];
    const candidates = [];
    for (const selector of selectors) {
      for (const node of item.querySelectorAll(selector)) {
        const text = visibleText(node);
        if (!text || text.length > 220) continue;
        candidates.push(text);
      }
    }
    if (!candidates.length) candidates.push(visibleText(item));
    return candidates
      .map(text => ({ text, score: scoreCommentCandidate(text) }))
      .sort((a, b) => b.score - a.score || b.text.length - a.text.length)[0]?.text || "";
  }

  function extractComments(maxComments) {
    const comments = [];
    const seen = new Set();
    const itemSelectors = [
      "[class*='comment-item']",
      "[class*='commentItem']",
      "[data-testid*='comment']",
      "[class*='comments'] [class*='item']",
      "[class*='comment'] li"
    ];

    const itemNodes = [];
    for (const selector of itemSelectors) {
      for (const node of document.querySelectorAll(selector)) {
        if (!itemNodes.includes(node)) itemNodes.push(node);
      }
    }

    for (const item of itemNodes.slice(0, maxComments * 2)) {
      const text = bestTextFromCommentItem(item);
      const likes = inferCountFromText(visibleText(item), ["赞"]);
      addComment(comments, seen, text, likes);
      if (comments.length >= maxComments) return comments;
    }

    const textSelectors = [
      "[class*='comment'] [class*='content']",
      "[class*='comment'] [class*='text']",
      "[class*='comment'] p",
      "[class*='comment'] span",
      "[aria-label*='评论']"
    ];
    for (const selector of textSelectors) {
      for (const node of document.querySelectorAll(selector)) {
        addComment(comments, seen, visibleText(node), 0);
        if (comments.length >= maxComments) return comments;
      }
    }

    const lines = String(document.body?.innerText || "")
      .split(/\n|评论|回复/)
      .map(cleanText)
      .filter(Boolean);
    for (const line of lines) {
      if (scoreCommentCandidate(line) < 3) continue;
      addComment(comments, seen, line, 0);
      if (comments.length >= maxComments) break;
    }
    return comments;
  }

  function findScrollableCommentAreas() {
    return Array.from(document.querySelectorAll("div, section, main, aside"))
      .filter(node => {
        const style = window.getComputedStyle(node);
        if (style.display === "none" || style.visibility === "hidden") return false;
        if (!/(auto|scroll)/.test(`${style.overflowY} ${style.overflow}`)) return false;
        if (node.scrollHeight <= node.clientHeight + 80) return false;
        const text = cleanText(node.className || node.id || node.getAttribute("aria-label") || "");
        return /comment|评论|note|drawer|panel|list|详情/i.test(text) || node.clientHeight > 260;
      })
      .slice(0, 4);
  }

  async function autoScrollPage(maxScrolls, pauseMs) {
    const scrolls = Math.max(0, Number(maxScrolls || 0));
    const pause = Math.max(250, Number(pauseMs || 800));
    for (let i = 0; i < scrolls; i += 1) {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.85), left: 0, behavior: "smooth" });
      for (const area of findScrollableCommentAreas()) {
        area.scrollTop += Math.round(area.clientHeight * 0.85);
      }
      await sleep(pause);
    }
  }

  function noteIdFromUrl(url) {
    const match = String(url || "").match(/\/(?:explore|discovery\/item|search_result)\/([^/?#]+)/);
    return match?.[1] || "";
  }

  function inferredXsecSource() {
    if (location.pathname.includes("search_result")) return "pc_search";
    return "pc_feed";
  }

  function normalizeNoteUrl(rawHref, options = {}) {
    try {
      const url = new URL(rawHref, location.href);
      if (!/(^|\.)xiaohongshu\.com$/.test(url.hostname)) return "";
      const noteId = noteIdFromUrl(url.pathname);
      if (!noteId) return "";
      if (url.pathname.includes("/search_result/")) {
        url.pathname = `/explore/${noteId}`;
        url.searchParams.set("source", "web_search_result_notes");
      }
      if (options.requireToken && !url.searchParams.get("xsec_token")) return "";
      if (url.searchParams.get("xsec_token") && !url.searchParams.get("xsec_source")) {
        url.searchParams.set("xsec_source", inferredXsecSource());
      }
      url.hash = "";
      return url.href;
    } catch {
      return "";
    }
  }

  function upsertNoteLink(byId, href) {
    const id = noteIdFromUrl(href);
    if (!id) return;
    const existing = byId.get(id);
    if (!existing) {
      byId.set(id, href);
      return;
    }
    const candidateHasToken = new URL(href).searchParams.get("xsec_token");
    const existingHasToken = new URL(existing).searchParams.get("xsec_token");
    if (candidateHasToken && !existingHasToken) byId.set(id, href);
  }

  function collectLinksFromDom() {
    const byId = new Map();
    for (const anchor of document.querySelectorAll("a[href]")) {
      const href = normalizeNoteUrl(anchor.href, { requireToken: true }) || normalizeNoteUrl(anchor.href);
      if (!href) continue;
      upsertNoteLink(byId, href);
    }

    const html = document.documentElement.innerHTML;
    const regex = /(?:https?:\\?\/\\?\/www\.xiaohongshu\.com)?\\?\/(?:explore|search_result|discovery\\?\/item)\\?\/[A-Za-z0-9]+[^"'\\<\s]*xsec_token[^"'\\<\s]*/g;
    for (const match of html.matchAll(regex)) {
      const cleaned = match[0].replace(/\\\//g, "/").replace(/&amp;/g, "&");
      const href = normalizeNoteUrl(cleaned, { requireToken: true });
      if (href) upsertNoteLink(byId, href);
    }
    return [...byId.values()];
  }

  async function collectNoteLinks(options = {}) {
    const limit = Math.max(1, Number(options.limit || 12));
    const maxScrolls = Math.max(0, Number(options.maxScrolls || 5));
    const pauseMs = Math.max(500, Number(options.pauseMs || 1200));
    let links = collectLinksFromDom();

    for (let i = 0; i < maxScrolls && links.length < limit; i += 1) {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.9), left: 0, behavior: "smooth" });
      await sleep(pauseMs);
      links = collectLinksFromDom();
    }

    return {
      url: location.href,
      count: Math.min(limit, links.length),
      links: links.slice(0, limit)
    };
  }

  function searchCards() {
    return Array.from(document.querySelectorAll("section.note-item"))
      .map((card, index) => {
        const rect = card.getBoundingClientRect();
        const anchor = card.querySelector("a[href*='/explore/'], a[href*='/discovery/item/']");
        const text = cleanText(card.textContent);
        return {
          index,
          card,
          href: anchor?.getAttribute("href") || "",
          text,
          visible: rect.width > 20 && rect.height > 20,
          y: rect.top + window.scrollY
        };
      })
      .filter(item => item.href && item.text && !item.text.includes("大家都在搜"));
  }

  async function collectSearchCards(options = {}) {
    const limit = Math.max(1, Number(options.limit || 20));
    const maxScrolls = Math.max(0, Number(options.maxScrolls || 4));
    const pauseMs = Math.max(500, Number(options.pauseMs || 900));
    let cards = searchCards();

    for (let i = 0; i < maxScrolls && cards.length < limit; i += 1) {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.9), left: 0, behavior: "smooth" });
      await sleep(pauseMs);
      cards = searchCards();
    }

    return {
      url: location.href,
      count: Math.min(limit, cards.length),
      cards: cards.slice(0, limit).map((item, order) => ({
        order,
        index: item.index,
        href: item.href,
        text: item.text.slice(0, 120),
        y: item.y
      }))
    };
  }

  async function clickSearchCard(options = {}) {
    const order = Math.max(0, Number(options.order || 0));
    const cards = searchCards();
    const item = cards[order];
    if (!item) throw new Error(`没有找到第 ${order + 1} 张搜索结果卡片`);

    item.card.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
    await sleep(350);
    const anchor = item.card.querySelector("a[href*='/explore/'], a[href*='/discovery/item/']");
    const target = anchor || item.card;
    target.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true, view: window }));
    target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window }));
    target.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window }));
    target.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
    if (typeof target.click === "function") target.click();
    return { clicked: true, order, href: item.href, text: item.text.slice(0, 120) };
  }

  function extractNote(options = {}) {
    const maxComments = Math.max(5, Number(options.maxComments || 80));
    const title = cleanText(
      meta("og:title")
      || meta("twitter:title")
      || pickText(["h1", "[class*='title']", "[data-testid*='title']", ".note-content"])
      || document.title
    ).replace(/\s*-\s*小红书.*$/, "");

    const author = cleanText(
      meta("author")
      || pickText([
        "[class*='author'] [class*='name']",
        "[class*='user'] [class*='name']",
        "[class*='nickname']",
        "[class*='username']",
        "a[href*='/user/profile']"
      ])
    );

    const comments = extractComments(maxComments);
    const commentCount = inferCount(["评论", "评"]) || comments.length;

    return {
      id: `xhs-${Date.now()}`,
      seedKeyword: options.sourceKeyword || "当前页采集",
      title: title || "未识别标题",
      url: location.href,
      author: author || "未识别作者",
      authorFollowers: 0,
      likeCount: inferCount(["点赞", "赞"]),
      collectCount: inferCount(["收藏", "藏"]),
      commentCount,
      publishedAt: "",
      capturedAt: new Date().toISOString(),
      comments,
      rawTextSample: cleanText(document.body?.innerText || "").slice(0, 1200)
    };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message) return false;

    if (message.type === "PING_XHS_DEMAND_RADAR") {
      sendResponse({ ok: true });
      return true;
    }

    if (message.type === "EXTRACT_XHS_NOTE") {
      try {
        sendResponse({ ok: true, note: extractNote(message.options || {}) });
      } catch (error) {
        sendResponse({ ok: false, error: error.message || String(error) });
      }
      return true;
    }

    if (message.type === "SCROLL_AND_EXTRACT_XHS_NOTE") {
      (async () => {
        const options = message.options || {};
        await sleep(Math.max(500, Number(options.waitMs || 1500)));
        await autoScrollPage(options.maxScrolls || 8, options.pauseMs || 800);
        sendResponse({ ok: true, note: extractNote(options) });
      })().catch(error => sendResponse({ ok: false, error: error.message || String(error) }));
      return true;
    }

    if (message.type === "COLLECT_XHS_LINKS") {
      collectNoteLinks(message.options || {})
        .then(result => sendResponse({ ok: true, result }))
        .catch(error => sendResponse({ ok: false, error: error.message || String(error) }));
      return true;
    }

    if (message.type === "COLLECT_XHS_SEARCH_CARDS") {
      collectSearchCards(message.options || {})
        .then(result => sendResponse({ ok: true, result }))
        .catch(error => sendResponse({ ok: false, error: error.message || String(error) }));
      return true;
    }

    if (message.type === "CLICK_XHS_SEARCH_CARD") {
      clickSearchCard(message.options || {})
        .then(result => sendResponse({ ok: true, result }))
        .catch(error => sendResponse({ ok: false, error: error.message || String(error) }));
      return true;
    }

    return false;
  });
})();
