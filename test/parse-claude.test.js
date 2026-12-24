const test = require('node:test');
const assert = require('node:assert/strict');
const { parseClaude, isClaudeUsagePage } = require('../lib/parse-claude.js');

// 虛構用量資料，僅用於測試介面格式
const PAGE_2026_11 = [
  '您的每週限制將於 星期二上午8:00 重設 ·',
  '目前工作階段', '於 下午9:00 重設', '已使用 23%',
  '每週上限 · 所有模型', '週三上午10:00 重設', '已使用 42%',
  '上限重設', '2 個可用',
  '完整重設', '於 1月15日 上午6:00 [GMT+8] 到期', '免費重設',
  'Fable 重設', '於 1月20日 下午4:00 [GMT+8] 到期',
  '補滿您的 5 小時上限與 Fable 額度，並將 Fable 已用掉的使用量退還至您的每週上限。此重設不會重設您整週的使用量。',
  '免費重設',
  '其他設定'
];

test('Claude 2026-11 中文用量頁：讀出百分比與重設原文', () => {
  const d = parseClaude(PAGE_2026_11);
  assert.equal(d.session, 23);
  assert.equal(d.weekly, 42);
  assert.equal(d.sessionResetText, '於 下午9:00 重設');
  assert.equal(d.weeklyResetText, '週三上午10:00 重設');
});

test('Claude 2026-11：上限重設可用次數與各項到期', () => {
  const d = parseClaude(PAGE_2026_11);
  assert.equal(d.resetAvailable, 2);
  assert.deepEqual(d.resets, [
    { name: '完整重設', text: '於 1月15日 上午6:00 [GMT+8] 到期' },
    { name: 'Fable 重設', text: '於 1月20日 下午4:00 [GMT+8] 到期' }
  ]);
});

test('Claude：頁面沒有 Design／Routine 時為 null', () => {
  const d = parseClaude(PAGE_2026_11);
  assert.equal(d.design, null);
  assert.equal(d.routine, null);
});

test('Claude：空陣列回全 null、不丟例外', () => {
  const d = parseClaude([]);
  assert.equal(d.session, null);
  assert.equal(d.weekly, null);
  assert.equal(d.resetAvailable, null);
  assert.deepEqual(d.resets, []);
});

test('Claude：舊英文介面仍讀得到', () => {
  const d = parseClaude([
    'Current session', 'Resets in 2 hr 10 min', '35% used',
    'All models', 'Resets Tue 8:00 AM', '40% used',
    'Claude Design', '5% used',
    'Daily included routine runs', '3 / 25'
  ]);
  assert.equal(d.session, 35);
  assert.equal(d.weekly, 40);
  assert.equal(d.sessionResetText, 'Resets in 2 hr 10 min');
  assert.equal(d.design, 5);
  assert.equal(d.routine, 3);
  assert.equal(d.routineMax, 25);
});

test('Claude 用量頁判斷', () => {
  assert.equal(isClaudeUsagePage('https://claude.ai/new#settings/usage'), true);
  assert.equal(isClaudeUsagePage('https://claude.ai/settings/usage'), true);
  assert.equal(isClaudeUsagePage('https://claude.ai/new'), false);
});

test('claude: 不接受其他網址或對話中的用量路徑', () => {
  assert.equal(isClaudeUsagePage('https://example.com/settings/usage'), false);
  assert.equal(isClaudeUsagePage('https://claude.ai/c/example?next=/settings/usage'), false);
  assert.equal(isClaudeUsagePage('not-a-url'), false);
});

test('Claude row boundary prevents weekly quota from being mistaken for current session', () => {
  const d=parseClaude(['Current session','All models','Resets tomorrow','40% used']);
  assert.equal(d.session,null); assert.equal(d.weekly,40);
});
test('Claude rejects impossible and remaining-as-used values',()=>{
  assert.equal(parseClaude(['Current session','130% used']).session,null);
  assert.equal(parseClaude(['Current session','25% remaining']).session,null);
  assert.equal(parseClaude(['Current session','0% used']).session,0);
});
