/* global fixture */
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const assert=require('assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH || undefined,
   args:process.env.CHROME_PATH ? ['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote'] : [], headless:true});
 try {
  const page=await browser.newPage({viewport:{width:390,height:760}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='https://fixture.invalid'){await r.abort();return;}const file=path.join(root,u.pathname==='/'?'popup.html':u.pathname.slice(1));if(!file.startsWith(root+'/')||!fs.existsSync(file)){await r.abort();return;}const ext=path.extname(file);await r.fulfill({path:file,contentType:({'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'}[ext])});});
  await page.addInitScript(()=>{
    const get=()=>JSON.parse(localStorage.getItem('mockStorage')||'{}'), set=o=>localStorage.setItem('mockStorage',JSON.stringify(o)), grants=()=>JSON.parse(localStorage.getItem('mockGrants')||'[]');
    const removed=[];window.fixture={ mode:'ok', calls:[], get,grants };
    window.chrome={i18n:{getUILanguage:()=> 'en-US'},storage:{local:{get:async key=>key==null?get():Object.fromEntries((Array.isArray(key)?key:[key]).map(k=>[k,get()[k]])),set:async v=>set({...get(),...v}),remove:async keys=>{const a=get();for(const k of Array.isArray(keys)?keys:[keys])delete a[k];set(a);}}},
      permissions:{contains:async ({origins})=>origins.every(x=>grants().includes(x)),request:async ({origins})=>{localStorage.setItem('mockGrants',JSON.stringify([...new Set([...grants(),...origins])]));return true;},remove:async ({origins})=>{localStorage.setItem('mockGrants',JSON.stringify(grants().filter(x=>!origins.includes(x))));for(const f of removed)f({origins});return true;},onRemoved:{addListener:f=>removed.push(f)}},
      runtime:{sendMessage:async ({target})=>{window.fixture.calls.push(target);await new Promise(r=>setTimeout(r,45));if(window.fixture.mode==='fail')return {kind:'parseError'};const ms=target==='claude'?[{key:'session',remaining:65,reset:'Resets in 2 hr'},{key:'weekly',remaining:28,reset:'Resets Tue 8:00 AM'}]:target==='gemini'?[{key:'session',remaining:0,reset:'Example tomorrow'},{key:'weekly',remaining:58,reset:'Example next week'}]:target==='copilot'?[{key:'inline',remaining:77},{key:'credits',remaining:43}]:[{key:'session',remaining:82,reset:'Resets in 3 hr'},{key:'weekly',remaining:16,reset:'Resets tomorrow'}];return {kind:'ok',snapshot:{id:target,source:'auto',at:Date.now(),metrics:ms,extras:{resetAvailable:0,resets:[]}}};}}};
  });
  await page.goto('https://fixture.invalid/popup.html');await page.getByRole('heading',{name:'Your platforms'}).waitFor();
  const card=name=>page.locator('.card').filter({has:page.getByText(name,{exact:true})});
  assert.equal(await page.locator('.card').count(),2);
  assert.deepEqual(await page.evaluate(()=>fixture.grants()),[]);
  await card('Claude').getByRole('button',{name:'Allow access'}).click();await page.getByText('65%',{exact:true}).waitFor();
  await card('Codex').getByRole('button',{name:'Allow access'}).click();await page.getByText('82%',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>fixture.grants()),['https://claude.ai/*','https://chatgpt.com/*']);
  await page.getByRole('button',{name:'Manage',exact:true}).click();
  assert.ok(await page.getByRole('checkbox',{name:'Enable Cursor'}).isDisabled());
  for(const name of ['Gemini','GitHub Copilot']){await page.getByRole('checkbox',{name:'Enable '+name}).click();await page.getByRole('checkbox',{name:'Disable '+name}).waitFor();}
  await page.locator('#language').selectOption('zh_TW');
  await page.getByRole('button',{name:'總覽',exact:true}).click();
  await card('Gemini').getByRole('button',{name:'允許存取'}).click();await card('Gemini').getByText('0%',{exact:true}).waitFor();
  await card('GitHub Copilot').getByRole('button',{name:'允許存取'}).click();await card('GitHub Copilot').getByText('43%',{exact:true}).waitFor();assert.equal(await page.locator('.card').count(),4);
  assert.equal(await page.locator('input[id^="manual-"]').count(),0);
  await page.getByRole('button',{name:'管理',exact:true}).click();
  await page.locator('#theme').selectOption('dark');
  await page.getByRole('button',{name:'上移 Gemini'}).click();
  await page.locator('#history').check();
  await page.getByRole('button',{name:'總覽',exact:true}).click();
  await card('Gemini').getByRole('button',{name:'更新',exact:true}).click();
  await card('Gemini').getByText('0%',{exact:true}).waitFor();
  await page.reload();await card('Gemini').getByText('0%',{exact:true}).waitFor();
  assert.deepEqual(await page.locator('.card-name').allTextContents(),['Claude','Gemini','Codex','GitHub Copilot']);
  assert.equal(await page.evaluate(()=>document.documentElement.lang),'zh-TW');assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
  await page.getByRole('button',{name:'管理',exact:true}).click();await page.locator('#history').uncheck();await page.getByRole('checkbox',{name:'停用 Gemini'}).click();await page.getByRole('checkbox',{name:'啟用 Gemini'}).waitFor();await page.getByRole('button',{name:'總覽',exact:true}).click();
  const saved=await page.evaluate(()=>fixture.get());assert.equal(saved.usage_gemini,undefined);assert.equal(saved.history_gemini,undefined);assert.equal(await page.locator('.card').count(),3);
  await page.evaluate(()=>fixture.mode='fail');await card('Claude').getByRole('button',{name:'更新',exact:true}).click();await card('Claude').getByText('無法確認用量，頁面格式可能已改變。').waitFor();await card('Claude').getByText('65%',{exact:true}).waitFor();
  await page.getByRole('button',{name:'管理',exact:true}).click();
  await page.getByRole('checkbox',{name:'停用 Claude'}).click();await page.getByRole('checkbox',{name:'啟用 Claude'}).waitFor();await page.waitForFunction(()=>!fixture.grants().includes('https://claude.ai/*')&&!('usage_claude' in fixture.get()));
  assert.deepEqual(await page.evaluate(()=>fixture.grants()),['https://chatgpt.com/*','https://github.com/*']);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);assert.deepEqual(errors,[]);
  console.log('PASS Chromium popup with mocked extension APIs: initial defaults, grant isolation, refresh, both languages, 4-platform selection, unavailable Cursor, order, auto-read zero, theme, history, reload, revoke/clear, failure keeps cache, no overflow or page errors');
  // Use known fictional test fixtures for preview, not live account information.
  await page.evaluate(()=>{localStorage.clear();const at=Date.now();
    localStorage.setItem('mockStorage',JSON.stringify({prefsV12:{enabled:['claude','codex','gemini','copilot'],language:'en',theme:'dark',threshold:20,history:false},usage_gemini:{id:'gemini',source:'auto',at,metrics:[{key:'session',remaining:58,reset:'Example: Tomorrow'}]}}));localStorage.setItem('mockGrants',JSON.stringify(['https://claude.ai/*','https://chatgpt.com/*','https://gemini.google.com/*','https://github.com/*']));
  });await page.reload();await card('Codex').getByText('82%',{exact:true}).waitFor();if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'overview.png'),fullPage:true});
  await page.getByRole('button',{name:'Manage',exact:true}).click();if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'manage.png'),fullPage:true});
  await page.locator('#language').selectOption('zh_TW');await page.locator('#theme').selectOption('light');await page.getByRole('button',{name:'總覽',exact:true}).click();if(process.env.SCREENSHOT_DIR)await page.screenshot({path:path.join(process.env.SCREENSHOT_DIR,'overview-zh.png'),fullPage:true});
  if(process.env.SCREENSHOT_DIR)console.log('screenshots saved');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
