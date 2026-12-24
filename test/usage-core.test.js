const test=require('node:test');
const assert=require('node:assert/strict');
const c=require('../lib/usage-core.js');
const locales=require('../lib/i18n.js');
const fs=require('node:fs');
test('enabled providers are configurable, unique, ordered; empty is valid',()=>{
  assert.deepEqual(c.prefs({enabled:['gemini','claude','gemini','invalid']}).enabled,['gemini','claude']);
  assert.deepEqual(c.prefs({enabled:[]}).enabled,[]);
  assert.deepEqual(c.prefs().enabled,['claude','codex']);
});
test('normalize Claude used and Codex remaining without guessing',()=>{
  const a=c.autoSnapshot('claude',{session:35,weekly:null},1000);
  const b=c.autoSnapshot('codex',{sessionRemaining:35,weeklyRemaining:0},1000);
  assert.equal(a.metrics[0].remaining,65);assert.equal(a.metrics[1].remaining,null);assert.equal(b.metrics[0].remaining,35);assert.equal(b.metrics[1].remaining,0);
  assert.equal(c.autoSnapshot('claude',{session:200}),null);assert.equal(c.autoSnapshot('gemini',{session:20}).metrics[0].remaining,80);
});
test('new providers normalize actual used metrics and exclude unsupported Cursor',()=>{
  const g=c.autoSnapshot('gemini',{session:25,weekly:100,sessionResetText:'Example'},1000);
  assert.equal(g.metrics[0].remaining,75);assert.equal(g.metrics[1].remaining,0);
  const gh=c.autoSnapshot('copilot',{credits:20,inline:0},1000);
  assert.equal(gh.metrics[0].remaining,100);assert.equal(gh.metrics[1].remaining,80);
  assert.equal(c.autoSnapshot('cursor',{session:20}),null);
  assert.deepEqual(c.prefs({enabled:['cursor','gemini','copilot']}).enabled,['gemini','copilot']);
});
test('freshness explicitly classifies manual, old, and unknown',()=>{
  assert.equal(c.freshness({source:'auto',at:0},16*60*1000),'stale');
  assert.equal(c.freshness({source:'manual',at:0},16*60*1000),'manual');
  assert.equal(c.freshness(null),'unknown');assert.equal(c.lowest({metrics:[{remaining:null},{remaining:0}]}),0);
});
test('bounded local history keeps only numeric values, caps frequency/count and age',()=>{
  const s=c.autoSnapshot('gemini',{session:75},10000000);
  let list=c.appendHistory([{at:0,values:[]}],s,10000000);
  list=c.appendHistory(list,{...s,at:s.at+10},s.at+10);
  assert.equal(list.at(-1).values[0].remaining,25);assert.equal('reset' in list.at(-1).values[0],false);
  assert.equal(list.length,2);
  list=c.appendHistory(Array.from({length:220},(_,i)=>({at:i*310000,values:[]})),{...s,at:230*310000},230*310000);
  assert.equal(list.length,200);
  assert.equal(c.appendHistory([{at:0,values:[]}],{...s,at:31*86400000},31*86400000).length,1);
});
test('English/Traditional Chinese translations have all matching keys',()=>{
  assert.deepEqual(Object.keys(locales.en).sort(),Object.keys(locales.zh_TW).sort());
  const html=fs.readFileSync('popup.html','utf8');
  for(const m of html.matchAll(/data-t="([^"]+)"/g))assert.ok(locales.en[m[1]],m[1]);
});
test('manifest only asks for four supported optional origins, no static content scripts',()=>{
  const manifest=require('../manifest.json');
  assert.deepEqual(manifest.permissions,['storage','scripting']);
  assert.equal(manifest.host_permissions,undefined);assert.equal(manifest.content_scripts,undefined);
  assert.deepEqual(manifest.optional_host_permissions,c.providers.filter(p=>p.mode==='auto').map(p=>p.origin));
});
