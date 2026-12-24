(function (root) {
  const providers = [
    { id: 'claude', name: 'Claude', color: '#c87c61', mark: 'C', mode: 'auto', origin: 'https://claude.ai/*', url: 'https://claude.ai/settings/usage', parser: 'lib/parse-claude.js' },
    { id: 'codex', name: 'Codex', color: '#2ba88d', mark: 'CX', mode: 'auto', origin: 'https://chatgpt.com/*', url: 'https://chatgpt.com/settings/usage?tab=overview', parser: 'lib/parse-codex.js' },
    { id: 'cursor', name: 'Cursor', color: '#7686dd', mark: 'Cu', mode: 'manual', url: 'https://cursor.com/dashboard/usage' },
    { id: 'gemini', name: 'Gemini', color: '#648fea', mark: 'G', mode: 'manual', url: 'https://gemini.google.com/app' },
    { id: 'copilot', name: 'GitHub Copilot', color: '#b488df', mark: 'GH', mode: 'manual', url: 'https://github.com/settings/billing' },
  ];
  const byId = Object.fromEntries(providers.map(p => [p.id, p]));
  const cutoff = 15 * 60 * 1000;
  const defaults = { enabled: ['claude', 'codex'], language: 'auto', theme: 'auto', threshold: 20, history: false };
  function percent(n) { return typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100 ? n : null; }
  function prefs(raw = {}) {
    const enabled = Array.isArray(raw.enabled) ? [...new Set(raw.enabled)].filter(id => Object.hasOwn(byId, id)) : defaults.enabled.slice();
    return { enabled, language: ['auto', 'zh_TW', 'en'].includes(raw.language) ? raw.language : 'auto',
      theme: ['auto', 'light', 'dark'].includes(raw.theme) ? raw.theme : 'auto',
      threshold: percent(raw.threshold) ?? defaults.threshold, history: raw.history === true };
  }
  function autoSnapshot(id, data, now = Date.now()) {
    if (!['claude','codex'].includes(id)) return null;
    const src = data || {};
    const remaining = n => { const p = percent(n); return p === null ? null : 100 - p; };
    const metrics = id === 'claude' ? [
      { key: 'session', remaining: remaining(src.session), reset: src.sessionResetText },
      { key: 'weekly', remaining: remaining(src.weekly), reset: src.weeklyResetText },
      ...(percent(src.design) !== null ? [{ key: 'design', remaining: remaining(src.design) }] : []),
    ] : [{ key: 'session', remaining: percent(src.sessionRemaining), reset: src.sessionResetText },
      { key: 'weekly', remaining: percent(src.weeklyRemaining), reset: src.weeklyResetText }];
    if (!metrics.some(m => m.remaining !== null)) return null;
    const num = n => Number.isInteger(n) && n >= 0 ? n : null;
    return { id, source: 'auto', at: now, metrics: metrics.map(m => ({ ...m, reset: typeof m.reset === 'string' ? m.reset.slice(0, 120) : '' })),
      extras: { resetAvailable: num(src.resetAvailable), routine: num(src.routine), routineMax: num(src.routineMax),
        resets: Array.isArray(src.resets) ? src.resets.slice(0, 10).filter(r => typeof r.name === 'string' && typeof r.text === 'string').map(r => ({name:r.name.slice(0,60),text:r.text.slice(0,120)})) : [] } };
  }
  function manualSnapshot(id, value, reset, now = Date.now()) {
    if (!byId[id] || byId[id].mode !== 'manual' || percent(value) === null) return null;
    return { id, source: 'manual', at: now, metrics: [{ key: 'available', remaining: value, reset: typeof reset === 'string' ? reset.trim().slice(0, 100) : '' }] };
  }
  function freshness(s, now = Date.now()) {
    if (!s || !Number.isFinite(s.at) || s.at > now + 60_000) return 'unknown';
    if (s.source === 'manual') return 'manual';
    return now - s.at > cutoff ? 'stale' : 'cached';
  }
  function lowest(s) {
    const values = s?.metrics?.map(m => percent(m.remaining)).filter(v => v !== null) ?? [];
    return values.length ? Math.min(...values) : null;
  }
  function appendHistory(list, snapshot, now = Date.now()) {
    const filtered = (Array.isArray(list) ? list : []).filter(s => s && Number.isFinite(s.at) && now - s.at <= 30 * 86400000 && s.at <= now);
    // Keep at most one snapshot per provider per 5-minute interval.
    const last = filtered.at(-1);
    if (last && snapshot.at - last.at < 300000) filtered.pop();
    filtered.push({ at:snapshot.at, values:snapshot.metrics.map(m => ({key:m.key, remaining:m.remaining})) });
    return filtered.slice(-200);
  }
  const api = { providers, byId, defaults, percent, prefs, autoSnapshot, manualSnapshot, freshness, lowest, appendHistory };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.UsageCore = api;
})(globalThis);
