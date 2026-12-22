// 從 chatgpt.com 用量頁的文字（依畫面順序的陣列）解析出 Codex 剩餘額度。
// 瀏覽器（content script）掛在 globalThis；Node 測試用 module.exports。
(function (root) {
  const LOOKAHEAD = 6;

  function parsePercent(text) {
    const m = (text || '').match(/(\d+)\s*%/);
    return m ? parseInt(m[1], 10) : null;
  }

  function readUsageRow(texts, i) {
    let pct = null;
    let resetText = null;
    for (let j = i + 1; j < Math.min(i + LOOKAHEAD, texts.length); j++) {
      if (resetText === null && /重設|reset/i.test(texts[j])) resetText = texts[j];
      if (pct === null) pct = parsePercent(texts[j]);
      if (pct !== null && resetText !== null) break;
    }
    return { pct, resetText };
  }

  /**
   * 解析 Codex 用量頁文字。百分比是「剩餘」。
   * @param {string[]} texts 頁面文字節點（已 trim、去空白）
   * @returns {{sessionRemaining:number|null, weeklyRemaining:number|null,
   *   sessionResetText:string|null, weeklyResetText:string|null, resetAvailable:number|null}}
   */
  function parseCodex(texts) {
    const data = {
      sessionRemaining: null, weeklyRemaining: null,
      sessionResetText: null, weeklyResetText: null,
      resetAvailable: null
    };

    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];

      if (data.sessionRemaining === null && (/^5\s*小時用量上限$/.test(t) || /5[- ]?hour.*limit/i.test(t))) {
        const r = readUsageRow(texts, i);
        data.sessionRemaining = r.pct;
        data.sessionResetText = r.resetText;
        continue;
      }

      if (data.weeklyRemaining === null && (/^每週上限$/.test(t) || /^weekly.*limit/i.test(t))) {
        const r = readUsageRow(texts, i);
        data.weeklyRemaining = r.pct;
        data.weeklyResetText = r.resetText;
        continue;
      }

      // 「用量上限重設」區塊裡的「可用 N」
      if (data.resetAvailable === null && /^可用\s*\d*$/.test(t)) {
        const own = t.match(/(\d+)/);
        const next = (texts[i + 1] || '').match(/^(\d+)$/);
        if (own) data.resetAvailable = parseInt(own[1], 10);
        else if (next) data.resetAvailable = parseInt(next[1], 10);
      }
    }

    return data;
  }

  /** 網址是否為 Codex 用量頁（新：settings/usage；舊：codex/cloud/settings/analytics）。 */
  function isCodexUsagePage(url) {
    try {
      const page = new URL(url);
      return page.origin === 'https://chatgpt.com' && ['/settings/usage', '/codex/cloud/settings/analytics'].includes(page.pathname);
    } catch { return false; }
  }

  const api = { parseCodex, isCodexUsagePage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
