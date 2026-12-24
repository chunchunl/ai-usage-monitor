const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup({enabled=['claude','codex'],granted=true,tabs=[{id:3,url:'https://claude.ai/settings/usage'}],parsed={session:35,weekly:20}}={}){
  const calls=[];let listener;
  const scope=vm.createContext({URL,console,chrome:{
    storage:{local:{get:async()=>({prefsV12:{enabled}})}},
    permissions:{contains:async()=>granted},
    tabs:{query:async()=>tabs},
    scripting:{executeScript:async args=>{calls.push(args);return args.func?[{result:{kind:'parsed',data:parsed}}]:[];}},
    runtime:{id:'this-extension',onMessage:{addListener:f=>{listener=f;}}}
  }});
  scope.importScripts=(...scripts)=>{for(const file of scripts)vm.runInContext(fs.readFileSync(file,'utf8'),scope);};
  vm.runInContext(fs.readFileSync('background.js','utf8'),scope);
  return {scope,calls,listener};
}
test('background refuses unsupported, disabled or unauthorized provider before injecting',async()=>{
  for(const [args,id,kind] of [[{},'cursor','unsupported'],[{enabled:[]},'claude','unsupported'],[{granted:false},'claude','permission']]){
    const {scope,calls}=setup(args);assert.equal((await scope.scrape(id)).kind,kind);assert.equal(calls.length,0);
  }
});
test('background refuses non-usage routes and multiple matching accounts',async()=>{
  for(const [tabs,kind] of [[[{id:1,url:'https://claude.ai/chat/abc'}],'noPage'],[[{id:1,url:'https://claude.ai/settings/usage'},{id:2,url:'https://claude.ai/new#settings/usage'}],'multiple']]){
    const {scope,calls}=setup({tabs});assert.equal((await scope.scrape('claude')).kind,kind);assert.equal(calls.length,0);
  }
});
test('background scoped injection normalizes only parsed data and rejects missing metrics',async()=>{
  const {scope,calls}=setup();const r=await scope.scrape('claude');assert.equal(r.kind,'ok');assert.equal(r.snapshot.metrics[0].remaining,65);
  assert.equal(calls.length,2);assert.equal(calls[0].target.tabId,3);assert.equal(calls[0].files[0],'lib/parse-claude.js');
  const empty=setup({parsed:{session:null,weekly:null}});assert.equal((await empty.scope.scrape('claude')).kind,'parseError');
});
test('background rejects external sender and unrelated commands',()=>{
  const {listener}=setup();assert.equal(listener({action:'readUsage',target:'claude'},{id:'other-extension'},()=>{}),undefined);
  assert.equal(listener({action:'purchase'},{id:'this-extension'},()=>{}),undefined);
});

test('new adapters route-check before injection and request exact parser',async()=>{
  for(const [id,url,wrong,parsed,remaining] of [
    ['gemini','https://gemini.google.com/usage','https://gemini.google.com/app',{session:22,weekly:40},78],
    ['copilot','https://github.com/settings/copilot/features','https://github.com/chunchunl/private-repo',{inline:24,credits:12},76]
  ]){
    const bad=setup({enabled:[id],tabs:[{id:1,url:wrong}],parsed});assert.equal((await bad.scope.scrape(id)).kind,'noPage');assert.equal(bad.calls.length,0);
    const good=setup({enabled:[id],tabs:[{id:1,url}],parsed});const result=await good.scope.scrape(id);assert.equal(result.kind,'ok');assert.equal(result.snapshot.metrics[0].remaining,remaining);assert.equal(good.calls[0].files[0],'lib/parse-'+id+'.js');
  }
});
