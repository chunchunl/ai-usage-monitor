// 收到 popup 的「更新」要求時，找對應網站的分頁（優先在用量頁的那個）請它重新讀取。
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action !== 'triggerScrape') return;
  const pattern = msg.target === 'codex' ? 'https://chatgpt.com/*' : 'https://claude.ai/*';
  chrome.tabs.query({ url: pattern }, (tabs) => {
    if (!tabs || tabs.length === 0) { sendResponse({ found: false }); return; }
    const usageTab = tabs.find((t) => /settings\/(usage|analytics)/.test(t.url || '')) || tabs[0];
    chrome.tabs.sendMessage(usageTab.id, { action: 'scrape' }, (res) => {
      if (chrome.runtime.lastError || !res) { sendResponse({ found: true, onUsagePage: false, ok: false }); return; }
      sendResponse({ found: true, onUsagePage: res.onUsagePage, ok: res.ok });
    });
  });
  return true;
});
