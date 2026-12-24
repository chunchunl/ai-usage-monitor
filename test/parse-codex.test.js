const test = require('node:test');
const assert = require('node:assert/strict');
const { parseCodex, isCodexUsagePage } = require('../lib/parse-codex.js');

// 虛構用量資料，僅用於測試介面格式
const PAGE_2026_11 = [
  '使用情況', '概覽', '分析',
  '方案限制', 'Codex、工作、工作區智慧體和 ChatGPT for Excel 共用此額度',
  '5 小時用量上限', '4 小時 10 分鐘 後重設', '74%',
  '每週上限', '12 小時 20 分鐘 後重設', '36%',
  '近期方案使用量', '你的活動如何消耗額度', '100%', '目前尚無餘額歷史紀錄',
  '用量上限重設', '使用一次重置，即可恢復你的 5 小時或每週用量額度，或同時恢復兩者',
  '可用', '0', '歷史紀錄', '過去 30 天'
];

test('Codex 2026-11 用量頁：剩餘百分比與重設原文', () => {
  const d = parseCodex(PAGE_2026_11);
  assert.equal(d.sessionRemaining, 74);
  assert.equal(d.weeklyRemaining, 36);
  assert.equal(d.sessionResetText, '4 小時 10 分鐘 後重設');
  assert.equal(d.weeklyResetText, '12 小時 20 分鐘 後重設');
});

test('Codex 2026-11：用量上限重設可用次數', () => {
  const d = parseCodex(PAGE_2026_11);
  assert.equal(d.resetAvailable, 0);
});

test('Codex：空陣列回全 null', () => {
  const d = parseCodex([]);
  assert.equal(d.sessionRemaining, null);
  assert.equal(d.weeklyRemaining, null);
  assert.equal(d.resetAvailable, null);
});

test('Codex 用量頁判斷', () => {
  assert.equal(isCodexUsagePage('https://chatgpt.com/settings/usage?tab=overview'), true);
  assert.equal(isCodexUsagePage('https://chatgpt.com/codex/cloud/settings/analytics'), true);
  assert.equal(isCodexUsagePage('https://chatgpt.com/'), false);
});

test('codex: 不接受其他網址或對話中的用量路徑', () => {
  assert.equal(isCodexUsagePage('https://example.com/settings/usage'), false);
  assert.equal(isCodexUsagePage('https://chatgpt.com/c/example?next=/settings/usage'), false);
  assert.equal(isCodexUsagePage('not-a-url'), false);
});

test('Codex row boundary prevents a missed session from reading weekly',()=>{
  const d=parseCodex(['5-hour usage limit','Weekly limit','50% remaining']);
  assert.equal(d.sessionRemaining,null);assert.equal(d.weeklyRemaining,50);
});
test('Codex rejects used-as-remaining and invalid values; preserves zero',()=>{
  assert.equal(parseCodex(['Weekly limit','50% used']).weeklyRemaining,null);
  assert.equal(parseCodex(['Weekly limit','120%']).weeklyRemaining,null);
  assert.equal(parseCodex(['Weekly limit','0%']).weeklyRemaining,0);
});
test('Codex reset text may start with duration of 5 hours',()=>{
  assert.equal(parseCodex(['5-hour limit','5 hours until reset','98% remaining']).sessionResetText,'5 hours until reset');
});
test('Codex ignores unrelated Available count',()=>{
  assert.equal(parseCodex(['Available 10','5-hour limit','40%']).resetAvailable,null);
});
