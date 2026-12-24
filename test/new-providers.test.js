const test=require('node:test');const assert=require('node:assert/strict');
const g=require('../lib/parse-gemini.js'),c=require('../lib/parse-copilot.js');
test('Gemini observed zh-TW shape, fictional values and reset strings',()=>{
 const r=g.parseGeminiRows(['目前用量\ninfo\n已使用 31%\n重設時間：下午8:10','每週上限\n重設時間：12月30日下午5:10\n已使用 42%']);
 assert.deepEqual(r,{session:31,weekly:42,sessionResetText:'重設時間：下午8:10',weeklyResetText:'重設時間：12月30日下午5:10'});
});
test('Gemini English candidate and strict ambiguous/missing rows',()=>{
 assert.deepEqual(g.parseGeminiRows(['Current usage\n0% used','Weekly limit\n99% used']),{session:0,weekly:99});
 assert.deepEqual(g.parseGeminiRows(['目前用量\n101% used','每週上限\n20% used\n80% used']),{session:null,weekly:null});
 assert.equal(g.parseGeminiRows(['目前用量\n30%','目前用量\n20% used']).session,null);
});
test('Copilot observed free-plan labels, fictional values, unrelated values ignored',()=>{
 assert.deepEqual(c.parseCopilotRows(['Inline suggestions\n12% used','Included credits\n37% used','Other budget\n99% used']),{inline:12,credits:37});
 assert.deepEqual(c.parseCopilotRows(['Inline suggestions\n0% used','Included credits\n100% used']),{inline:0,credits:100});
 assert.deepEqual(c.parseCopilotRows(['Inline suggestions\n35% remaining','Included credits\n100 AI credits used']),{inline:null,credits:null});
 assert.equal(c.parseCopilotRows(['Included credits\n15% used','Included credits\n21% used']).credits,null);
});
test('new providers refuse unrelated routes and lookalike hosts',()=>{
 assert.ok(g.isGeminiUsagePage('https://gemini.google.com/usage'));assert.ok(c.isCopilotUsagePage('https://github.com/settings/copilot/features'));
 for(const url of ['https://gemini.google.com/app','https://evil.example/usage','https://gemini.google.com/usage/extra'])assert.equal(g.isGeminiUsagePage(url),false);
 for(const url of ['https://github.com/settings/billing','https://github.com/chunchunl/repo','https://evil.example/settings/copilot/features'])assert.equal(c.isCopilotUsagePage(url),false);
});
