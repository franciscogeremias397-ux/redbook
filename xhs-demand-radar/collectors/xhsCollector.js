const fs = require("fs");
const os = require("os");
const path = require("path");

const FALLBACK_NODE_MODULES = "/Users/mima1234/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules";
const DEFAULT_CHROME_PATH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function loadPlaywright() {
  try {
    return require("playwright");
  } catch (firstError) {
    try {
      return require(path.join(FALLBACK_NODE_MODULES, "playwright"));
    } catch {
      throw firstError;
    }
  }
}

function normalizeCount(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const raw = String(value || "").trim().replace(/,/g, "");
  if (!raw) return 0;
  const match = raw.match(/([\d.]+)\s*(万|w|W|千|k|K)?/);
  if (!match) return 0;
  const number = Number(match[1]);
  if (!Number.isFinite(number)) return 0;
  const unit = match[2];
  if (unit === "万" || unit === "w" || unit === "W") return Math.round(number * 10000);
  if (unit === "千" || unit === "k" || unit === "K") return Math.round(number * 1000);
  return Math.round(number);
}

function cleanText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .replace(/\u200b/g, "")
    .trim();
}

function splitUrls(value) {
  if (Array.isArray(value)) return value.map(String).map(item => item.trim()).filter(Boolean);
  return String(value || "")
    .split(/\n|,|\s+/)
    .map(item => item.trim())
    .filter(Boolean);
}

function inferCountFromText(text, labels) {
  const compact = String(text || "").replace(/\s+/g, " ");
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

async function autoScroll(page, maxScrolls, pauseMs) {
  for (let i = 0; i < maxScrolls; i += 1) {
    await page.mouse.wheel(0, 950);
    await page.waitForTimeout(pauseMs);
  }
}

async function extractVisibleNote(page, url, options) {
  return page.evaluate(({ url: pageUrl, maxComments }) => {
    const clean = value => String(value || "")
      .replace(/\s+/g, " ")
      .replace(/\u200b/g, "")
      .trim();
    const pick = selectors => {
      for (const selector of selectors) {
        const node = document.querySelector(selector);
        const text = clean(node?.textContent || node?.getAttribute?.("content"));
        if (text) return text;
      }
      return "";
    };
    const meta = name => clean(
      document.querySelector(`meta[property="${name}"]`)?.getAttribute("content")
      || document.querySelector(`meta[name="${name}"]`)?.getAttribute("content")
    );
    const bodyText = clean(document.body?.innerText || "");
    const countFromText = labels => {
      for (const label of labels) {
        const patterns = [
          new RegExp(`${label}\\s*([\\d.,]+\\s*(?:万|w|W|千|k|K)?)`, "i"),
          new RegExp(`([\\d.,]+\\s*(?:万|w|W|千|k|K)?)\\s*${label}`, "i")
        ];
        for (const pattern of patterns) {
          const match = bodyText.match(pattern);
          if (match) return match[1];
        }
      }
      return "";
    };
    const title = clean(
      meta("og:title")
      || meta("twitter:title")
      || pick(["h1", "[class*='title']", "[data-testid*='title']", ".note-content"])
      || document.title
    ).replace(/ - 小红书.*$/, "");
    const author = clean(
      meta("author")
      || pick([
        "[class*='author'] [class*='name']",
        "[class*='user'] [class*='name']",
        "[class*='nickname']",
        "[class*='username']",
        "a[href*='/user/profile']"
      ])
    );

    const commentCandidates = [];
    const selectors = [
      "[class*='comment'] [class*='content']",
      "[class*='comment'] [class*='text']",
      "[class*='comment'] span",
      "[class*='comment'] p",
      "[data-testid*='comment']",
      "[aria-label*='评论']"
    ];
    for (const selector of selectors) {
      for (const node of document.querySelectorAll(selector)) {
        const text = clean(node.textContent);
        if (text.length >= 2 && text.length <= 220) commentCandidates.push(text);
      }
    }

    if (commentCandidates.length < 3) {
      const lines = bodyText.split(/评论|回复|\n/).map(clean).filter(Boolean);
      for (const line of lines) {
        if (line.length >= 4 && line.length <= 160) commentCandidates.push(line);
      }
    }

    const blocked = /^(赞|收藏|评论|分享|关注|登录|打开小红书|展开|收起|更多|回复|发送|全部评论|暂无评论)$/;
    const seen = new Set();
    const comments = [];
    for (const text of commentCandidates) {
      if (blocked.test(text)) continue;
      if (seen.has(text)) continue;
      seen.add(text);
      comments.push({ text, likes: 0 });
      if (comments.length >= maxComments) break;
    }

    return {
      seedKeyword: "链接采集",
      title,
      url: pageUrl,
      author,
      likeCountText: countFromText(["点赞", "赞"]),
      collectCountText: countFromText(["收藏", "藏"]),
      commentCountText: countFromText(["评论", "评"]),
      comments,
      rawTextSample: bodyText.slice(0, 1200)
    };
  }, { url, maxComments: options.maxComments });
}

async function collectXhsNotes(input = {}) {
  const urls = splitUrls(input.urls);
  if (!urls.length) throw new Error("请提供至少一个小红书笔记链接。");

  const { chromium } = loadPlaywright();
  const headless = input.visibleBrowser === false ? true : false;
  const maxComments = Math.max(1, Number(input.maxComments || 80));
  const maxScrolls = Math.max(0, Number(input.maxScrolls || 8));
  const waitMs = Math.max(500, Number(input.waitMs || 2500));
  const pauseMs = Math.max(250, Number(input.pauseMs || 700));
  const executablePath = input.chromePath || (fs.existsSync(DEFAULT_CHROME_PATH) ? DEFAULT_CHROME_PATH : undefined);
  const userDataDir = input.userDataDir || path.join(os.homedir(), ".xhs-demand-radar", "chrome-profile");
  fs.mkdirSync(userDataDir, { recursive: true });

  const context = await chromium.launchPersistentContext(userDataDir, {
    headless,
    executablePath,
    viewport: { width: 1360, height: 920 },
    slowMo: Number(input.slowMo || 0),
    args: ["--disable-blink-features=AutomationControlled"]
  });

  const page = context.pages()[0] || await context.newPage();
  const notes = [];
  const errors = [];

  try {
    for (const url of urls) {
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: Number(input.timeoutMs || 45000) });
        await page.waitForTimeout(waitMs);
        await autoScroll(page, maxScrolls, pauseMs);
        const note = await extractVisibleNote(page, url, { maxComments });
        notes.push({
          id: `xhs-${Date.now()}-${notes.length}`,
          seedKeyword: note.seedKeyword,
          title: note.title || "未识别标题",
          url,
          author: note.author || "未识别作者",
          authorFollowers: 0,
          likeCount: normalizeCount(note.likeCountText),
          collectCount: normalizeCount(note.collectCountText),
          commentCount: normalizeCount(note.commentCountText) || note.comments.length,
          publishedAt: "",
          comments: note.comments,
          rawTextSample: note.rawTextSample
        });
      } catch (error) {
        errors.push({ url, error: error.message || String(error) });
      }
    }
  } finally {
    await context.close();
  }

  return {
    count: notes.length,
    errors,
    notes
  };
}

module.exports = {
  collectXhsNotes,
  normalizeCount,
  splitUrls,
  cleanText,
  inferCountFromText
};
