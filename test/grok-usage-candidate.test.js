const test=require('node:test');const assert=require('node:assert/strict');
const {sharedWeekly,legacyMonthly,chooseVerifiedSource}=require('../lib/grok-usage-candidate.js');
const weekly=()=>({heading:'Weekly SuperGrok Limit',totals:['37% of total'],reset:'Resets Thursday, January 7 at 9:00',products:[{label:'Chat',value:'15% of total'},{label:'Build',value:'17% of total'},{label:'Voice',value:'5% of total'}]});
test('one shared authoritative weekly allowance; breakdown only shares, no separate account quotas',()=>{
 const result=sharedWeekly(weekly());assert.equal(result.plan,'shared-weekly');assert.equal(result.metrics.length,1);assert.equal(result.metrics[0].remaining,63);
 assert.deepEqual(result.products,[{key:'build',usedShare:17},{key:'chat',usedShare:15},{key:'voice',usedShare:5}]);assert.ok(result.metrics[0].reset.startsWith('Resets'));
});
test('missing, duplicated or non-explicit overall gauge is rejected',()=>{
 for(const totals of [[],['37% of total','35% of total'],['37%'],['101% of total'],['37% remaining']])assert.equal(sharedWeekly({...weekly(),totals}),null);
 assert.equal(sharedWeekly({...weekly(),heading:'Extra Usage Credits'}),null);
});
test('unrelated credit balance and unknown product do not become allowance',()=>{
 const r=sharedWeekly({...weekly(),products:[{label:'Other budget',value:'99% of total'},{label:'Build',value:'17% of total'}]});
 assert.equal(r.metrics[0].remaining,63);assert.deepEqual(r.products,[{key:'build',usedShare:17}]);
 assert.equal(sharedWeekly({...weekly(),products:[{label:'Chat',value:'99% of total'}]}),null);
});
test('legacy Build and Other are separate monthly pools, with explicit semantics',()=>{
 const r=legacyMonthly({plan:'legacy-monthly',reset:'Resets on January 7',rows:[{label:'Cursor Models',value:'25% used'},{label:'Other Models',value:'80% remaining'}]});
 assert.deepEqual(r.metrics.map(m=>[m.key,m.remaining]),[['build',75],['other',80]]);assert.equal(r.plan,'legacy-monthly');
});
test('legacy unknown plan, ambiguous row and raw cost do not create quota',()=>{
 assert.equal(legacyMonthly({rows:[{label:'Other Models',value:'20% used'}]}),null);
 assert.equal(legacyMonthly({plan:'legacy-monthly',rows:[{label:'Other Models',value:'$200'},{label:'Grok Models',value:'20% of total'}]}),null);
 assert.equal(legacyMonthly({plan:'legacy-monthly',rows:[{label:'Cursor Models',value:'20% used'},{label:'Grok Models',value:'30% used'}]}),null);
});
test('multi-workspace/source ambiguity does not produce duplicate family cards or aggregate totals',()=>{
 const candidates=[{source:'grok',verified:true,snapshot:sharedWeekly(weekly())},{source:'cursor',verified:true,snapshot:sharedWeekly(weekly())}];
 assert.equal(chooseVerifiedSource(candidates).kind,'multiple');
 const selected=chooseVerifiedSource(candidates,'grok');assert.equal(selected.kind,'ok');assert.equal(selected.snapshot.metrics.length,1);
 assert.equal(chooseVerifiedSource([{...candidates[0],verified:false}]).kind,'unknown');
 assert.equal(chooseVerifiedSource([candidates[0],candidates[0]],'grok').kind,'multiple');
});
