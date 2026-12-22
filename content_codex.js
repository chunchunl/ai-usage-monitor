// 在 chatgpt.com 用量頁讀取畫面文字，交給 lib/parse-codex.js 解析後存到 chrome.storage。
/* global parseCodex, isCodexUsagePage */

function collectTexts() {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const texts = [];
  let n;
  while ((n = walker.nextNode())) { const t = n.textContent.trim(); if (t) texts.push(t); }
  return texts;
}

// 回傳 { onUsagePage, ok }；只有在用量頁才解析
function trySync() {
  if (!isCodexUsagePage(location.href)) return { onUsagePage: false, ok: false };
  const d = parseCodex(collectTexts());
  if (d.sessionRemaining === null && d.weeklyRemaining === null) return { onUsagePage: true, ok: false };
  d.scrapedAt = Date.now();
  chrome.storage.local.set({ codexData: d });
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
