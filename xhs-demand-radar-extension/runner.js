(function initRunner() {
  "use strict";

  const params = new URLSearchParams(location.search);
  const state = {
    started: false,
    done: false,
    timer: 0,
    keepAliveTimer: 0,
    keepAlivePort: null
  };

  const $ = selector => document.querySelector(selector);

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

  function setStatus(text, tone = "") {
    const el = $("#statusText");
    el.textContent = text;
    el.className = `status ${tone}`.trim();
  }

  function renderJob(job) {
    if (!job) return;
    const total = Number(job.total || 0);
    const processed = Number(job.processed || 0);
    const percent = total ? Math.min(100, Math.round((processed / total) * 100)) : (job.running ? 8 : 100);
    $("#progressBar").style.width = `${percent}%`;
    $("#processedText").textContent = `${processed}/${total}`;
    $("#qualifiedText").textContent = String(job.qualified || 0);
    $("#syncedText").textContent = String(job.synced || 0);

    if (job.running) {
      setStatus(job.status || "正在采集...");
    } else if (job.synced > 0) {
      setStatus(`完成：已同步 ${job.synced} 条到飞书。`, "ok");
    } else {
      setStatus(job.status || "采集完成。", job.errors?.length ? "warn" : "ok");
    }

    const errors = job.errors || [];
    $("#errorBox").classList.toggle("hidden", !errors.length);
    $("#errorBox").textContent = errors.length
      ? `最近问题：${errors.slice(-3).map(item => item.error || "采集失败").join("；")}`
      : "";

    if (!job.running && state.started) {
      state.done = true;
      window.clearInterval(state.timer);
      state.timer = 0;
    }
  }

  async function poll() {
    try {
      const response = await sendRuntimeMessage({ type: "GET_AUTO_COLLECT_STATUS" });
      if (response?.ok) renderJob(response.job);
    } catch (error) {
      setStatus(error.message || String(error), "warn");
    }
  }

  async function start() {
    try {
      state.keepAlivePort = chrome.runtime.connect({ name: "AUTO_COLLECT_KEEPALIVE" });
      state.keepAliveTimer = window.setInterval(() => {
        try {
          state.keepAlivePort?.postMessage({ type: "PING", at: Date.now() });
        } catch {}
      }, 15000);
      const tabId = Number(params.get("tabId") || 0);
      const keyword = params.get("keyword") || "";
      const limit = Math.min(20, Math.max(1, Number(params.get("limit") || 10)));
      const response = await sendRuntimeMessage({
        type: "START_AUTO_COLLECT",
        options: { tabId, keyword, limit }
      });
      if (!response?.ok) throw new Error(response?.error || "自动采集启动失败。");
      state.started = true;
      renderJob(response.job);
      state.timer = window.setInterval(poll, 1200);
      poll();
    } catch (error) {
      setStatus(error.message || String(error), "warn");
    }
  }

  window.addEventListener("beforeunload", () => {
    window.clearInterval(state.keepAliveTimer);
    try {
      state.keepAlivePort?.disconnect();
    } catch {}
  });

  $("#closeBtn").addEventListener("click", () => window.close());
  start();
})();
