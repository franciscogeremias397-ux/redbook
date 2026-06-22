(function initOptions() {
  "use strict";

  const shared = window.XhsDemandShared;
  const {
    CONFIG_KEY,
    defaultTerms,
    defaultExcludeTerms,
    mergeConfig,
    normalizeCount
  } = shared;

  const $ = selector => document.querySelector(selector);
  let config = mergeConfig({});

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

  function setStatus(text, tone = "") {
    $("#statusText").textContent = text;
    $("#statusText").dataset.tone = tone;
  }

  function termsToText(terms) {
    return terms.map(item => `${item.term} | ${item.weight} | ${item.type}`).join("\n");
  }

  function parseTerms(text) {
    const rows = String(text || "")
      .split("\n")
      .map(line => line.trim())
      .filter(Boolean);
    return rows.map(line => {
      const parts = line.split("|").map(item => item.trim());
      if (parts.length === 1) return { term: parts[0], weight: 10, type: "未分类" };
      return {
        term: parts[0],
        weight: normalizeCount(parts[1]) || 10,
        type: parts[2] || "未分类"
      };
    }).filter(item => item.term);
  }

  function render() {
    $("#webhookUrl").value = config.webhookUrl || "";
    $("#webhookSecret").value = config.webhookSecret || "";
    for (const [key, value] of Object.entries(config.settings)) {
      const input = $(`#${key}`);
      if (input) input.value = value;
    }
    $("#termsText").value = termsToText(config.terms?.length ? config.terms : defaultTerms);
    $("#excludeText").value = (config.excludeTerms?.length ? config.excludeTerms : defaultExcludeTerms).join("\n");
  }

  function readForm() {
    const settings = {};
    for (const key of ["minLikes", "minCollects", "minComments", "minScore", "scanLimit", "lowFollowerMax"]) {
      settings[key] = normalizeCount($(`#${key}`).value);
    }
    return mergeConfig({
      ...config,
      webhookUrl: $("#webhookUrl").value.trim(),
      webhookSecret: $("#webhookSecret").value.trim(),
      settings,
      terms: parseTerms($("#termsText").value),
      excludeTerms: $("#excludeText").value.split("\n").map(item => item.trim()).filter(Boolean)
    });
  }

  async function save() {
    config = readForm();
    await storageSet({ [CONFIG_KEY]: config });
    setStatus("设置已保存。", "ok");
  }

  async function testWebhook() {
    try {
      await save();
      $("#testBtn").disabled = true;
      setStatus("正在发送测试消息...");
      const response = await sendRuntimeMessage({ type: "TEST_FEISHU_WEBHOOK" });
      if (!response?.ok) throw new Error(response?.error || "测试发送失败。");
      setStatus("测试消息已发送到飞书。", "ok");
    } catch (error) {
      setStatus(error.message || String(error), "error");
    } finally {
      $("#testBtn").disabled = false;
    }
  }

  async function init() {
    const data = await storageGet({ [CONFIG_KEY]: {} });
    config = mergeConfig(data[CONFIG_KEY]);
    render();
    $("#saveBtn").addEventListener("click", save);
    $("#testBtn").addEventListener("click", testWebhook);
  }

  init().catch(error => setStatus(error.message || String(error), "error"));
})();
