// 在 claude.ai 用量頁讀取畫面文字，交給 lib/parse-claude.js 解析後存到 chrome.storage。
/* global parseClaude, isClaudeUsagePage */

function collectTexts() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  let n;
  while ((n = walker.nextNode())) { const t = n.textContent.trim(); if (t) texts.push(t); }
  return texts;
}

function scrapePlan(texts) {
  for (let i = 0; i < texts.length; i++) {
    if (/usage limits|套餐使用限制|使用限制/i.test(texts[i])) {
      const m = texts.slice(i, i + 3).join(' ').match(/\b(Team|Pro|Max|Free|Enterprise)\b/i);
      if (m) { chrome.storage.local.set({ claudePlan: m[1] }); return; }
    }
  }
}

function hasUsage(d) {
  return d.session !== null || d.weekly !== null || d.design !== null;
}

// 回傳 { onUsagePage, ok }；只有在用量頁才解析，避免聊天頁每次變動都掃整頁
function trySync() {
  if (!isClaudeUsagePage(location.href)) return { onUsagePage: false, ok: false };
  const texts = collectTexts();
  const d = parseClaude(texts);
  if (!hasUsage(d)) return { onUsagePage: true, ok: false };
  d.scrapedAt = Date.now();
  chrome.storage.local.set({ claudeData: d });
  scrapePlan(texts);
  return { onUsagePage: true, ok: true };
}

let pending = null;
const observer = new MutationObserver(() => {
  if (pending) return;
  pending = setTimeout(() => { pending = null; trySync(); }, 500);
});
observer.observe(document.body, { childList: true, subtree: true });
trySync();

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'scrape') sendResponse(trySync());
});
