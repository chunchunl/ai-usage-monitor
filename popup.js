let currentTab = 'claude';

// ── Color helpers ──────────────────────────────────────────────
function claudeColor(pct) {
  if (pct >= 80) return '#e24b4a';
  if (pct >= 50) return '#ef9f27';
  return '#378add';
}
function codexColor(pct) {
  if (pct <= 20) return '#e24b4a';
  if (pct <= 50) return '#ef9f27';
  return '#10a37f';
}
function fmt(val) {
  return (val !== null && val !== undefined) ? val + '%' : '—';
}

// ── DOM helpers ────────────────────────────────────────────────
function setBar(id, pct, colorFn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.style.width = (pct !== null ? Math.min(pct, 100) : 0) + '%';
  el.style.background = pct !== null ? colorFn(pct) : '#333';
}
function setPct(id, pct, colorFn) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = fmt(pct);
  el.style.color = pct !== null ? colorFn(pct) : '#555';
}
function setText(id, val, fallback) {
  const el = document.getElementById(id);
  if (el) el.textContent = (val !== null && val !== undefined && val !== '') ? val : (fallback !== undefined ? fallback : '—');
}
function show(id, visible) {
  const el = document.getElementById(id);
  if (el) el.classList.toggle('hidden', !visible);
}
function setStatus(type, msg) {
  const dot = document.getElementById('status-dot');
  const text = document.getElementById('status-text');
  if (dot) dot.className = 'status-dot ' + type + ' ' + currentTab;
  if (text) text.textContent = msg;
}

// ── Tab switching ──────────────────────────────────────────────
function switchTab(tab) {
  currentTab = tab;

  ['claude', 'codex'].forEach(t => {
    const tabEl = document.getElementById('tab-' + t);
    const panelEl = document.getElementById('panel-' + t);
    if (tabEl) tabEl.className = 'tab' + (t === tab ? ' active ' + t : '');
    if (panelEl) panelEl.className = 'panel' + (t === tab ? ' active' : '');
  });

  const logo = document.getElementById('header-logo');
  const badge = document.getElementById('header-badge');
  const link = document.getElementById('open-link');

  if (tab === 'claude') {
    if (logo) { logo.className = 'logo claude'; logo.textContent = 'C'; }
    if (badge) { badge.className = 'badge claude'; badge.textContent = 'Claude'; }
    if (link) { link.className = 'open-link claude'; link.href = 'https://claude.ai/settings/usage'; link.textContent = '開啟設定頁 →'; }
  } else {
    if (logo) { logo.className = 'logo codex'; logo.textContent = 'CX'; }
    if (badge) { badge.className = 'badge codex'; badge.textContent = 'Codex'; }
    if (link) { link.className = 'open-link codex'; link.href = 'https://chatgpt.com/settings/usage?tab=overview'; link.textContent = '開啟用量頁 →'; }
  }

  // First load from cache immediately, then try to scrape fresh data
  loadFromStorage();
  triggerScrape();
}

// ── Render Claude ──────────────────────────────────────────────
function renderClaude(data) {
  if (!data || (data.session === null && data.weekly === null)) return false;
  setText('c-m-session', fmt(data.session));
  setText('c-m-weekly', fmt(data.weekly));
  setPct('c-pct-session', data.session, claudeColor);
  setPct('c-pct-weekly', data.weekly, claudeColor);
  setBar('c-bar-session', data.session, claudeColor);
  setBar('c-bar-weekly', data.weekly, claudeColor);
  setText('c-session-reset', data.sessionResetText);
  setText('c-weekly-reset', data.weeklyResetText);

  // Claude Design、每日 Routine：頁面上沒有就隱藏
  const hasDesign = data.design !== null && data.design !== undefined;
  show('c-design-row', hasDesign);
  if (hasDesign) {
    setPct('c-pct-design', data.design, claudeColor);
    setBar('c-bar-design', data.design, claudeColor);
    setText('c-design-sub', data.design === 0 ? '尚未使用' : '使用中');
  }
  const hasRoutine = data.routine !== null && data.routine !== undefined;
  show('c-routine-card', hasRoutine);
  if (hasRoutine) setText('c-routine', data.routine + ' / ' + (data.routineMax || '—'));

  // 上限重設
  const resets = Array.isArray(data.resets) ? data.resets : [];
  const hasReset = (data.resetAvailable !== null && data.resetAvailable !== undefined) || resets.length > 0;
  show('c-reset-card', hasReset);
  if (hasReset) {
    setText('c-reset-available', data.resetAvailable !== null && data.resetAvailable !== undefined ? data.resetAvailable + ' 次' : '—');
    const list = document.getElementById('c-reset-list');
    if (list) {
      list.replaceChildren(...resets.map((r) => {
        const row = document.createElement('div');
        row.className = 'reset-item';
        const title = document.createElement('div');
        title.className = 'extra-title';
        title.textContent = r.name;
        const sub = document.createElement('div');
        sub.className = 'extra-sub';
        sub.textContent = r.text;
        row.append(title, sub);
        return row;
      }));
    }
  }

  chrome.storage.local.get('claudePlan', (r) => {
    const badge = document.getElementById('header-badge');
    if (currentTab === 'claude' && badge && r.claudePlan) badge.textContent = r.claudePlan;
  });
  updateFooter(data.scrapedAt);
  return true;
}

// ── Render Codex ───────────────────────────────────────────────
function renderCodex(data) {
  if (!data || (data.sessionRemaining === null && data.weeklyRemaining === null)) return false;
  setText('x-m-session', fmt(data.sessionRemaining));
  setText('x-m-weekly', fmt(data.weeklyRemaining));
  setPct('x-pct-session', data.sessionRemaining, codexColor);
  setPct('x-pct-weekly', data.weeklyRemaining, codexColor);
  setBar('x-bar-session', data.sessionRemaining, codexColor);
  setBar('x-bar-weekly', data.weeklyRemaining, codexColor);
  setText('x-session-reset', data.sessionResetText);
  setText('x-session-reset-top', data.sessionResetText);
  setText('x-weekly-reset', data.weeklyResetText);
  setText('x-weekly-reset-top', data.weeklyResetText);
  const hasReset = data.resetAvailable !== null && data.resetAvailable !== undefined;
  show('x-reset-card', hasReset);
  if (hasReset) setText('x-reset-available', data.resetAvailable + ' 次');
  updateFooter(data.scrapedAt);
  return true;
}

function updateFooter(scrapedAt) {
  if (!scrapedAt) return;
  const d = new Date(scrapedAt);
  const t = [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2,'0')).join(':');
  setText('update-time', '最後同步：' + t);
  const fdot = document.getElementById('fdot');
  if (fdot) fdot.classList.add('live');
}

// ── Load from storage ──────────────────────────────────────────
// 依快取畫出數字；回傳是否有資料
function loadFromStorage(callback) {
  const key = currentTab === 'claude' ? 'claudeData' : 'codexData';
  chrome.storage.local.get(key, (res) => {
    const ok = currentTab === 'claude' ? renderClaude(res[key] || null) : renderCodex(res[key] || null);
    if (callback) callback(ok);
  });
}

// ── 狀態訊息 ───────────────────────────────────────────────────
// res：background 回覆 { found, onUsagePage, ok }
function statusFor(res, hasCache) {
  const site = currentTab === 'claude' ? 'claude.ai' : 'chatgpt.com';
  if (!res || !res.found) return ['warn', '請先開啟 ' + site + ' 分頁' + (hasCache ? '（顯示上次資料）' : '')];
  if (!res.onUsagePage) return ['warn', '請在 ' + site + ' 打開用量頁' + (hasCache ? '（顯示上次資料）' : '')];
  if (!res.ok) return ['err', '讀不到用量，頁面可能改版了'];
  return ['ok', '資料已同步'];
}

// ── Trigger scrape via background ─────────────────────────────
function triggerScrape() {
  const icon = document.getElementById('spin-icon');
  if (icon) { icon.classList.add('spin'); setTimeout(() => icon.classList.remove('spin'), 600); }
  setStatus('ok', '正在讀取...');

  chrome.runtime.sendMessage({ action: 'triggerScrape', target: currentTab }, (res) => {
    if (chrome.runtime.lastError) res = null;
    loadFromStorage((hasCache) => {
      const [type, msg] = statusFor(res, hasCache);
      setStatus(type, msg);
    });
  });
}

// ── Init ───────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('tab-claude').addEventListener('click', () => switchTab('claude'));
  document.getElementById('tab-codex').addEventListener('click', () => switchTab('codex'));
  document.getElementById('refresh-btn').addEventListener('click', () => triggerScrape());
  triggerScrape();
});
