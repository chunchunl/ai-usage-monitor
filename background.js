/* global importScripts, UsageCore */
importScripts('lib/usage-core.js', 'lib/parse-claude.js', 'lib/parse-codex.js', 'lib/parse-gemini.js', 'lib/parse-copilot.js');

function readUsagePage(id) {
  // This function is executed in the isolated extension world of the chosen tab.
  const isPage = ({claude:globalThis.isClaudeUsagePage,codex:globalThis.isCodexUsagePage,gemini:globalThis.isGeminiUsagePage,copilot:globalThis.isCopilotUsagePage})[id];
  const parse = id === 'claude' ? globalThis.parseClaude : globalThis.parseCodex;
  if (!isPage?.(location.href)) return {kind:'noPage'};
  if (id === 'gemini') return {kind:'parsed',data:globalThis.parseGeminiDocument(document)};
  if (id === 'copilot') return {kind:'parsed',data:globalThis.parseCopilotDocument(document)};
  if (!parse) return {kind:'noPage'};
  const page = new URL(location.href);
  // A Claude settings overlay may be opened from a conversation. Never traverse that conversation.
  const overlay = id === 'claude' && page.pathname !== '/settings/usage';
  const scope = overlay ? document.querySelector('[role="dialog"][aria-modal="true"], dialog[open], [role="dialog"]') : document.querySelector('main') || document.body;
  if (!scope) return {kind:'noPage'};
  const texts = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const el = n.parentElement;
    if (!el || el.closest('script,style,noscript,[hidden],[aria-hidden="true"],input,textarea')) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || !el.getClientRects().length) continue;
    const t = n.textContent.trim();
    if (t) texts.push(t);
  }
  // The collected text is never returned or persisted; only parsed usage fields leave this world.
  return { kind:'parsed', data:parse(texts) };
}

async function scrape(id) {
  const p = UsageCore.byId[id];
  if (!p || p.mode !== 'auto') return {kind:'unsupported'};
  const {prefsV12}=await chrome.storage.local.get('prefsV12');
  if (!UsageCore.prefs(prefsV12).enabled.includes(id)) return {kind:'unsupported'};
  if (!await chrome.permissions.contains({origins:[p.origin]})) return {kind:'permission'};
  const tabs = await chrome.tabs.query({url:p.origin});
  const isPage = ({claude:globalThis.isClaudeUsagePage,codex:globalThis.isCodexUsagePage,gemini:globalThis.isGeminiUsagePage,copilot:globalThis.isCopilotUsagePage})[id];
  const eligible = tabs.filter(t => t.id !== undefined && isPage(t.url));
  if (!eligible.length) return {kind:'noPage'};
  // Multiple tabs can represent different accounts. Do not silently choose between them.
  if (eligible.length !== 1) return {kind:'multiple'};
  try {
    const target = {tabId:eligible[0].id};
    await chrome.scripting.executeScript({target, files:[p.parser]});
    const [result] = await chrome.scripting.executeScript({target, func:readUsagePage, args:[id]});
    if (result?.result?.kind !== 'parsed') return {kind:result?.result?.kind || 'error'};
    if (!await chrome.permissions.contains({origins:[p.origin]})) return {kind:'permission'};
    const current=await chrome.storage.local.get('prefsV12');
    if (!UsageCore.prefs(current.prefsV12).enabled.includes(id)) return {kind:'unsupported'};
    const snapshot = UsageCore.autoSnapshot(id, result.result.data);
    return snapshot ? {kind:'ok', snapshot} : {kind:'parseError'};
  } catch { return {kind:'error'}; }
}

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg?.action !== 'readUsage') return;
  scrape(msg.target).then(reply, () => reply({kind:'error'}));
  return true;
});
