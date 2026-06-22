(function initPopup() {
  "use strict";

  const shared = window.XhsDemandShared;
  const {
    CONFIG_KEY,
    LEADS_KEY,
    LAST_RESULT_KEY,
    mergeConfig,
    normalizeNote,
    analyzeNote,
    escapeHtml
  } = shared;

  const state = {
    config: mergeConfig({}),
    leads: [],
    lastResult: null,
    busy: false,
    pollTimer: 0
  };

  const $ = selector => document.querySelector(selector);

  function storageGet(defaults) {
    return new Promise(resolve => chrome.storage.local.get(defaults, resolve));
  }

  function storageSet(values) {
    return new Promise(resolve => chrome.storage.local.set(values, resolve));
  }

  function sendRuntimeMessage(message) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(message, response => {
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        resolve(response);
      });
    });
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

  function setStatus(text, tone = "") {
    const el = $("#statusText");
    el.textContent = text;
    el.dataset.tone = tone;
  }

  function setBusy(isBusy) {
    state.busy = isBusy;
    $("#autoStartBtn").disabled = isBusy;
    $("#captureBtn").disabled = isBusy;
    $("#syncCurrentBtn").disabled = isBusy || !state.lastResult;
    $("#syncLeadsBtn").disabled = isBusy || !state.leads.length;
    $("#saveLeadBtn").disabled = isBusy || !state.lastResult;
  }

  async function loadState() {
    const data = await storageGet({
      [CONFIG_KEY]: {},
      [LEADS_KEY]: [],
      [LAST_RESULT_KEY]: null
    });
    state.config = mergeConfig(data[CONFIG_KEY]);
    state.leads = Array.isArray(data[LEADS_KEY]) ? data[LEADS_KEY] : [];
    state.lastResult = data[LAST_RESULT_KEY] || null;
    $("#sourceKeyword").value = state.config.sourceKeyword || "";
    $("#autoLimit").value = Math.min(20, Math.max(1, Number(state.config.auto?.maxLinks || 10)));
  }

  async function saveConfigPatch(patch) {
    state.config = mergeConfig({ ...state.config, ...patch });
    await storageSet({ [CONFIG_KEY]: state.config });
  }

  async function saveLeads() {
    await storageSet({ [LEADS_KEY]: state.leads });
  }

  async function saveLastResult() {
    await storageSet({ [LAST_RESULT_KEY]: state.lastResult });
  }

  function renderLeadCount() {
    $("#leadCount").textContent = `${state.leads.length} 条`;
    $("#syncLeadsBtn").disabled = state.busy || !state.leads.length;
    $("#clearLeadsBtn").disabled = state.busy || !state.leads.length;
  }

  function renderResult() {
    const result = state.lastResult;
    renderLeadCount();
    if (!result) {
      $("#resultPanel").classList.add("hidden");
      $("#syncCurrentBtn").disabled = true;
      $("#saveLeadBtn").disabled = true;
      return;
    }

    $("#resultPanel").classList.remove("hidden");
    $("#scoreBadge").textContent = result.score || 0;
    $("#scoreBadge").classList.toggle("hot", Number(result.score) >= 75);
    $("#noteTitle").textContent = result.title || "未识别标题";
    $("#noteTitle").href = result.url || "#";
    $("#noteMeta").textContent = `${result.author || "未识别作者"} · 命中 ${result.intentCommentCount || 0} 条 · 可见评论 ${result.comments?.length || 0} 条`;
    $("#likeCount").value = result.likeCount || 0;
    $("#collectCount").value = result.collectCount || 0;
    $("#commentCount").value = result.commentCount || 0;

    const qualifiedTag = $("#qualifiedTag");
    qualifiedTag.textContent = result.qualified ? "达标" : "需复核";
    qualifiedTag.className = `tag ${result.qualified ? "good" : "warn"}`;
    $("#demandTypeTag").textContent = result.demandType || "未分类";
    $("#matchedTerms").innerHTML = (result.matchedTerms || [])
      .map(term => `<span class="tag">${escapeHtml(term)}</span>`)
      .join("") || `<span class="tag warn">暂无命中词</span>`;
    $("#monetizationHint").textContent = result.monetizationHint || "待复核";
    $("#recommendedAction").textContent = result.recommendedAction || "人工复核评论区";

    const topComments = result.topComments || [];
    $("#topComments").innerHTML = topComments.length
      ? topComments.map(item => `<div class="comment-item">${escapeHtml(item.text)}</div>`).join("")
      : `<div class="comment-item">暂未识别到高意图评论。</div>`;

    const reasons = result.qualifyReasons || [];
    $("#reasons").classList.toggle("hidden", !reasons.length);
    $("#reasons").textContent = reasons.length ? `未达标原因：${reasons.join("；")}` : "";
    $("#syncCurrentBtn").disabled = state.busy;
    $("#saveLeadBtn").disabled = state.busy;
  }

  function isXhsUrl(url) {
    return /^https:\/\/www\.xiaohongshu\.com\//.test(String(url || ""));
  }

  async function getActiveTab() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs[0];
  }

  async function extractFromTab(tab) {
    const options = {
      maxComments: state.config.settings.scanLimit,
      sourceKeyword: $("#sourceKeyword").value.trim()
    };
    try {
      return await sendTabMessage(tab.id, { type: "EXTRACT_XHS_NOTE", options });
    } catch (firstError) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"]
      });
      return sendTabMessage(tab.id, { type: "EXTRACT_XHS_NOTE", options });
    }
  }

  async function upsertLead(result) {
    const key = result.url || result.id;
    state.leads = [
      result,
      ...state.leads.filter(item => (item.url || item.id) !== key)
    ].slice(0, 100);
    await saveLeads();
    renderLeadCount();
  }

  async function captureCurrentPage() {
    setBusy(true);
    try {
      const sourceKeyword = $("#sourceKeyword").value.trim();
      await saveConfigPatch({ sourceKeyword });
      const tab = await getActiveTab();
      if (!tab?.id || !isXhsUrl(tab.url)) {
        throw new Error("请先打开一篇小红书笔记页面。");
      }
      setStatus("正在读取当前页可见评论...");
      const response = await extractFromTab(tab);
      if (!response?.ok) throw new Error(response?.error || "页面采集失败。");
      const note = normalizeNote({ ...response.note, seedKeyword: sourceKeyword || response.note.seedKeyword });
      const result = analyzeNote(note, state.config);
      state.lastResult = result;
      await saveLastResult();
      if (result.qualified) {
        await upsertLead(result);
        setStatus("已采集并加入本地清单。", "ok");
      } else {
        setStatus("已采集，当前页未达到筛选条件，可手动修正数据后重评。", "warn");
      }
      renderResult();
    } catch (error) {
      setStatus(error.message || String(error), "error");
    } finally {
      setBusy(false);
    }
  }

  function renderAutoJob(job) {
    if (!job || (!job.running && !job.startedAt)) {
      $("#autoPanel").classList.add("hidden");
      return;
    }
    $("#autoPanel").classList.remove("hidden");
    const total = Number(job.total || 0);
    const processed = Number(job.processed || 0);
    const percent = total ? Math.min(100, Math.round((processed / total) * 100)) : (job.running ? 8 : 100);
    $("#progressBar").style.width = `${percent}%`;
    $("#autoProcessed").textContent = `${processed}/${total}`;
    $("#autoQualified").textContent = `达标 ${job.qualified || 0}`;
    $("#autoSynced").textContent = `同步 ${job.synced || 0}`;
    setStatus(job.status || "自动采集中...", job.errors?.length && !job.running ? "warn" : "");
    if (!job.running && job.synced > 0) {
      setStatus(`完成：已同步 ${job.synced} 条到飞书。`, "ok");
    }
  }

  async function pollAutoStatus() {
    try {
      const response = await sendRuntimeMessage({ type: "GET_AUTO_COLLECT_STATUS" });
      if (!response?.ok) return;
      renderAutoJob(response.job);
      if (!response.job?.running) {
        window.clearInterval(state.pollTimer);
        state.pollTimer = 0;
        setBusy(false);
        await loadState();
        renderResult();
      }
    } catch (error) {
      window.clearInterval(state.pollTimer);
      state.pollTimer = 0;
      setBusy(false);
      setStatus(error.message || String(error), "error");
    }
  }

  function startPolling() {
    window.clearInterval(state.pollTimer);
    state.pollTimer = window.setInterval(pollAutoStatus, 1200);
    pollAutoStatus();
  }

  async function startAutoCollect() {
    setBusy(true);
    try {
      const sourceKeyword = $("#sourceKeyword").value.trim();
      const maxLinks = Math.min(20, Math.max(1, Number($("#autoLimit").value || 10)));
      await saveConfigPatch({
        sourceKeyword,
        auto: { ...state.config.auto, maxLinks }
      });
      if (!state.config.webhookUrl) {
        chrome.runtime.openOptionsPage();
        throw new Error("先在设置里粘贴飞书机器人 Webhook。");
      }
      const tab = await getActiveTab();
      if (!tab?.id) throw new Error("没有找到当前浏览器页面。");
      const runnerUrl = chrome.runtime.getURL(
        `runner.html?tabId=${encodeURIComponent(tab.id)}&keyword=${encodeURIComponent(sourceKeyword)}&limit=${encodeURIComponent(maxLinks)}`
      );
      await chrome.tabs.create({ url: runnerUrl, active: true });
      setStatus("已打开采集进度页。", "ok");
      setBusy(false);
    } catch (error) {
      setBusy(false);
      setStatus(error.message || String(error), "error");
    }
  }

  async function reanalyzeCurrent() {
    if (!state.lastResult) return;
    const patched = {
      ...state.lastResult,
      likeCount: Number($("#likeCount").value || 0),
      collectCount: Number($("#collectCount").value || 0),
      commentCount: Number($("#commentCount").value || 0)
    };
    state.lastResult = analyzeNote(patched, state.config);
    await saveLastResult();
    if (state.lastResult.qualified) await upsertLead(state.lastResult);
    setStatus(state.lastResult.qualified ? "重新评分后已达标。" : "已重新评分，仍需复核。");
    renderResult();
  }

  async function syncRecords(records, label) {
    if (!state.config.webhookUrl) {
      chrome.runtime.openOptionsPage();
      throw new Error("先在设置里粘贴飞书机器人 Webhook。");
    }
    setBusy(true);
    try {
      setStatus(`正在同步${label}到飞书...`);
      const response = await sendRuntimeMessage({ type: "SYNC_FEISHU_WEBHOOK", records });
      if (!response?.ok) throw new Error(response?.error || "飞书同步失败。");
      setStatus(`已同步 ${response.result?.count || records.length} 条到飞书。`, "ok");
    } finally {
      setBusy(false);
    }
  }

  async function syncCurrent() {
    if (!state.lastResult) return;
    try {
      await syncRecords([state.lastResult], "当前页");
    } catch (error) {
      setStatus(error.message || String(error), "error");
    }
  }

  async function syncLeads() {
    if (!state.leads.length) return;
    try {
      await syncRecords(state.leads, "本地清单");
    } catch (error) {
      setStatus(error.message || String(error), "error");
    }
  }

  async function clearLeads() {
    if (!state.leads.length) return;
    if (!confirm("确认清空本地清单？")) return;
    state.leads = [];
    await saveLeads();
    renderLeadCount();
    setStatus("本地清单已清空。");
  }

  async function saveCurrentLead() {
    if (!state.lastResult) return;
    await upsertLead(state.lastResult);
    setStatus("已加入本地清单。", "ok");
  }

  function bindEvents() {
    $("#optionsBtn").addEventListener("click", () => chrome.runtime.openOptionsPage());
    $("#autoStartBtn").addEventListener("click", startAutoCollect);
    $("#captureBtn").addEventListener("click", captureCurrentPage);
    $("#reanalyzeBtn").addEventListener("click", reanalyzeCurrent);
    $("#syncCurrentBtn").addEventListener("click", syncCurrent);
    $("#syncLeadsBtn").addEventListener("click", syncLeads);
    $("#clearLeadsBtn").addEventListener("click", clearLeads);
    $("#saveLeadBtn").addEventListener("click", saveCurrentLead);
  }

  async function init() {
    await loadState();
    bindEvents();
    renderResult();
    pollAutoStatus();
  }

  init().catch(error => setStatus(error.message || String(error), "error"));
})();
