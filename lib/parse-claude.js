// 從 claude.ai 用量頁的文字（依畫面順序的陣列）解析出用量資料。
// 瀏覽器（content script）掛在 globalThis；Node 測試用 module.exports。
(function (root) {
  const LOOKAHEAD = 8;

  function parsePercent(text) {
    const m = (text || '').match(/^(?:已使用\s*|剩餘\s*)?(\d+(?:\.\d+)?)\s*%\s*(?:used|remaining|left|已使用|剩餘)?$/i);
    if (!m) return null;
    const n = Number(m[1]);
    return n >= 0 && n <= 100 ? n : null;
  }

  function isResetText(text) {
    return /重設|重置|reset/i.test(text) && !/到期/.test(text);
  }

  // 從 label 之後幾行找百分比與重設文字
  function isBoundary(text) {
    return /^(?:目前工作階段|目前會話|current session|all models|所有模型|所有型號|Claude Design|上限重設|limit resets|daily included routine|每日 Routine)/i.test(text) ||
      /每週上限|weekly limit/i.test(text);
  }
  function readUsageRow(texts, i) {
    let pct = null;
    let resetText = null;
    for (let j = i + 1; j < Math.min(i + LOOKAHEAD, texts.length); j++) {
      if (isBoundary(texts[j])) break;
      if (resetText === null && isResetText(texts[j])) resetText = texts[j];
      if (pct === null && !/remaining|left|剩餘/i.test(texts[j])) pct = parsePercent(texts[j]);
      if (pct !== null && resetText !== null) break;
    }
    return { pct, resetText };
  }

  /**
   * 解析 Claude 用量頁文字。
   * @param {string[]} texts 頁面文字節點（已 trim、去空白）
   * @returns {{session:number|null, weekly:number|null, sessionResetText:string|null,
   *   weeklyResetText:string|null, design:number|null, routine:number|null, routineMax:number|null,
   *   resetAvailable:number|null, resets:{name:string,text:string}[]}}
   */
  function parseClaude(texts) {
    const data = {
      session: null, weekly: null,
      sessionResetText: null, weeklyResetText: null,
      design: null, routine: null, routineMax: null,
      resetAvailable: null, resets: []
    };

    for (let i = 0; i < texts.length; i++) {
      const t = texts[i];

      if (data.session === null && (/^目前工作階段$/.test(t) || /^current session$/i.test(t) || /目前會話/.test(t))) {
        const r = readUsageRow(texts, i);
        data.session = r.pct;
        data.sessionResetText = r.resetText;
        continue;
      }

      if (data.weekly === null && (/所有模型/.test(t) || /^all models$/i.test(t) || /^所有型號$/.test(t))) {
        const r = readUsageRow(texts, i);
        data.weekly = r.pct;
        data.weeklyResetText = r.resetText;
        continue;
      }

      if (data.design === null && /^Claude Design$/i.test(t)) {
        data.design = readUsageRow(texts, i).pct;
        continue;
      }

      if (data.routine === null && (/daily included routine/i.test(t) || /每日 Routine/i.test(t))) {
        for (let j = i + 1; j < Math.min(i + 6, texts.length); j++) {
          const m = texts[j].match(/(\d+)\s*\/\s*(\d+)/);
          if (m) { data.routine = parseInt(m[1], 10); data.routineMax = parseInt(m[2], 10); break; }
        }
        continue;
      }

      if (data.resetAvailable === null && /^(上限重設|limit resets|usage limit resets)$/i.test(t)) {
        for (let j = i + 1; j < Math.min(i + 3, texts.length); j++) {
          const m = texts[j].match(/(\d+)\s*(?:個可用|available)/i);
          if (m) { data.resetAvailable = parseInt(m[1], 10); break; }
        }
        continue;
      }

      // 「完整重設」「Fable 重設」這類：名稱以「重設」結尾，下一行是「於 … 到期」
      if (/^[^\d:：]{1,20}重設$/.test(t) && !/^(上限重設|免費重設)$/.test(t)) {
        const next = texts[i + 1] || '';
        if (/到期/.test(next)) data.resets.push({ name: t, text: next });
      }
    }

    return data;
  }

  /** 網址是否為 Claude 用量頁（含設定彈窗的 #settings/usage）。 */
  function isClaudeUsagePage(url) {
    try {
      const page = new URL(url);
      return page.origin === 'https://claude.ai' && (page.pathname === '/settings/usage' || page.hash === '#settings/usage');
    } catch { return false; }
  }

  const api = { parseClaude, isClaudeUsagePage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else Object.assign(root, api);
})(globalThis);
