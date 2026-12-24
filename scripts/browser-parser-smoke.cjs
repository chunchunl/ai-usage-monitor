const {chromium}=require('playwright');
const vm=require('vm'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,
   args:process.env.CHROME_PATH ? ['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'] : [], headless:true});
 try{
  const page=await browser.newPage();let fixture='';
  await page.route('**/*',async r=>{await r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset=utf-8><body>'+fixture+'</body>'});});
  const box=vm.createContext({console, URL, chrome:{runtime:{onMessage:{addListener(){}}}},importScripts:()=>{}});
  vm.runInContext(fs.readFileSync(path.join(root,'background.js'),'utf8'),box);
  const read=box.readUsagePage.toString();
  async function pageRead(url,id,html){
   fixture=html;await page.goto('about:blank');await page.goto(url);
   await page.addScriptTag({path:path.join(root,'lib/parse-'+id+'.js')});
   return page.evaluate(({code,id})=>(new Function('return ('+code+')')())(id),{code:read,id});
  }
  let r=await pageRead('https://claude.ai/settings/usage','claude','<main><p>Current session</p><p>Resets in 2 hr</p><p>35% used</p><p>All models</p><p>72% used</p><p style="display:none">Top secret: 99%</p></main>');assert.equal(r.data.session,35);assert.equal(r.data.weekly,72);assert.ok(!JSON.stringify(r).includes('secret'));
  r=await pageRead('https://claude.ai/new#settings/usage','claude','<main><p>Current session</p><p>99% used</p></main><div role="dialog" aria-modal="true"><p>目前工作階段</p><p>於 下午9:00 重設</p><p>已使用 10%</p><p>每週上限 · 所有模型</p><p>已使用 20%</p></div>');assert.equal(r.data.session,10);assert.equal(r.data.weekly,20);
  r=await pageRead('https://claude.ai/new#settings/usage','claude','<main><p>Current session</p><p>99% used</p></main>');assert.equal(r.kind,'noPage');
  r=await pageRead('https://claude.ai/new','claude','<main><p>Current session</p><p>99% used</p></main>');assert.equal(r.kind,'noPage');
  r=await pageRead('https://chatgpt.com/settings/usage?tab=overview','codex','<main><p>5-hour usage limit</p><p>5 hours until reset</p><p>75% remaining</p><p>Weekly limit</p><p>20% remaining</p></main>');assert.equal(r.data.sessionRemaining,75);assert.equal(r.data.weeklyRemaining,20);
  r=await pageRead('https://chatgpt.com/settings/usage?tab=overview','codex','<main><p>5 小時用量上限</p><p>每週上限</p><p>36%</p></main>');assert.equal(r.data.sessionRemaining,null);assert.equal(r.data.weeklyRemaining,36);
  r=await pageRead('https://chatgpt.com/c/fictional','codex','<main><p>5-hour usage limit</p><p>75% remaining</p></main>');assert.equal(r.kind,'noPage');
  console.log('PASS 7 actual Chromium DOM cases: English/Chinese Claude + Codex, overlay scope, route refusal, missing field and hidden content exclusion');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
