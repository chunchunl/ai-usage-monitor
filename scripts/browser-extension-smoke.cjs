/* global chrome */
// Real installed Chromium extension checks. No signed-in account or external traffic.
const {chromium}=require('playwright');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
async function launch(extension,profile,fn){
  const context=await chromium.launchPersistentContext(profile,{
    channel:'chromium',headless:true,ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-extensions-except='+extension,'--load-extension='+extension,'--disable-background-networking'],
    viewport:{width:390,height:700},locale:'en-US'
  });
  try{
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:20000});
    await fn(context,new URL(worker.url()).host);
  }finally{await context.close();}
}
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ai-usage-native-'));
  try{
    await launch(root,path.join(temp,'profile-default'),async(context,id)=>{
      const popup=await context.newPage();const errors=[];popup.on('pageerror',e=>errors.push(String(e)));
      await popup.goto('chrome-extension://'+id+'/popup.html');
      await popup.getByRole('heading',{name:'Your platforms'}).waitFor();assert.equal(await popup.locator('.card').count(),2);
      const all=await popup.evaluate(()=>chrome.permissions.getAll());assert.deepEqual(all.origins??[],[]);
      assert.equal((await popup.evaluate(()=>chrome.runtime.sendMessage({action:'readUsage',target:'claude'}))).kind,'permission');
      await popup.getByRole('button',{name:'Manage',exact:true}).click();
      await popup.getByRole('checkbox',{name:'Enable Gemini'}).click();
      await popup.getByRole('checkbox',{name:'Disable Gemini'}).waitFor();
      await popup.getByRole('button',{name:'Overview',exact:true}).click();
      assert.equal((await popup.evaluate(()=>chrome.runtime.sendMessage({action:'readUsage',target:'gemini'}))).kind,'permission');
      await popup.reload();await popup.locator('#cards').getByText('Gemini',{exact:true}).waitFor();
      assert.equal(await popup.locator('input[id^="manual-"]').count(),0);
      assert.deepEqual(errors,[]);
      console.log('PASS native extension: install, worker responding, no initial host access, new-provider permission gating and persistent preferences');
    });
    // For a second isolated test ONLY, pregrant the fixture origins via a separate
    // copy of the manifest. No real browser session or production manifest is changed.
    const fixtureExtension=path.join(temp,'fixture-extension');fs.mkdirSync(fixtureExtension);
    for(const file of ['manifest.json','background.js','popup.html','popup.js','popup.css','icons','lib','_locales'])fs.cpSync(path.join(root,file),path.join(fixtureExtension,file),{recursive:true});
    const mp=path.join(fixtureExtension,'manifest.json'),m=JSON.parse(fs.readFileSync(mp,'utf8'));
    m.host_permissions=m.optional_host_permissions;delete m.optional_host_permissions;fs.writeFileSync(mp,JSON.stringify(m));
    await launch(fixtureExtension,path.join(temp,'profile-fixture'),async(context,id)=>{
      const fixtures={
        'https://claude.ai/settings/usage':'<main><p>Current session</p><p>Resets in an hour</p><p>35% used</p><p>All models</p><p>72% used</p></main>',
        'https://chatgpt.com/settings/usage?tab=overview':'<main><p>5-hour usage limit</p><p>82% remaining</p><p>Weekly limit</p><p>16% remaining</p></main>',
        'https://gemini.google.com/usage':'<main><ul aria-label="用量期間"><li>目前用量<br>已使用 30%<br>重設時間：下午8:10</li><li>每週上限<br>已使用 40%</li></ul></main>',
        'https://github.com/settings/copilot/features':'<main><div><h3>Usage</h3></div><div><ul><li>Inline suggestions<br>12% used</li><li>Included credits<br>37% used</li></ul></div></main>',
        'https://claude.ai/new':'<main><p>Current session</p><p>99% used</p></main>'
      };
      // All web requests in this isolated context are intercepted; fixture hosts never receive account data.
      await context.route(/^https?:\/\//,async route=>{
        const body=fixtures[route.request().url()];
        if(body)await route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><meta charset=utf-8>'+body});
        else await route.abort();
      });
      const c=await context.newPage(),x=await context.newPage(),g=await context.newPage(),gh=await context.newPage(),popup=await context.newPage();
      await c.goto('https://claude.ai/settings/usage');await x.goto('https://chatgpt.com/settings/usage?tab=overview');
      await g.goto('https://gemini.google.com/usage');await gh.goto('https://github.com/settings/copilot/features');
      await popup.goto('chrome-extension://'+id+'/popup.html');
      await popup.getByRole('heading',{name:'Your platforms'}).waitFor();
      // Confirm native read independently of UI startup, and report only fixture result kinds on failure.
      const diagnostic=await popup.evaluate(async()=>({
        claude:(await chrome.runtime.sendMessage({action:'readUsage',target:'claude'})).kind,
        codex:(await chrome.runtime.sendMessage({action:'readUsage',target:'codex'})).kind,
        grants:(await chrome.permissions.getAll()).origins
      }));
      console.log('Fixture native read diagnostics:',JSON.stringify(diagnostic));
      assert.equal(diagnostic.claude,'ok');assert.equal(diagnostic.codex,'ok');
      await popup.getByText('65%',{exact:true}).waitFor({timeout:15000});
      await popup.getByText('82%',{exact:true}).waitFor({timeout:15000});
      const d=await popup.evaluate(()=>chrome.storage.local.get(['usage_claude','usage_codex']));
      assert.equal(d.usage_claude.metrics[0].remaining,65);assert.equal(d.usage_codex.metrics[0].remaining,82);
      await popup.getByRole('button',{name:'Manage',exact:true}).click();
      for(const name of ['Gemini','GitHub Copilot']){await popup.getByRole('checkbox',{name:'Enable '+name}).click();await popup.getByRole('checkbox',{name:'Disable '+name}).waitFor();}
      await popup.getByRole('button',{name:'Overview',exact:true}).click();await popup.getByRole('button',{name:'Refresh all'}).click();
      await popup.getByText('70%',{exact:true}).waitFor({timeout:15000});await popup.getByText('63%',{exact:true}).waitFor({timeout:15000});
      const newData=await popup.evaluate(()=>chrome.storage.local.get(['usage_gemini','usage_copilot']));
      assert.equal(newData.usage_gemini.metrics[0].remaining,70);assert.equal(newData.usage_copilot.metrics[1].remaining,63);
      await c.goto('https://claude.ai/new');
      assert.equal((await popup.evaluate(()=>chrome.runtime.sendMessage({action:'readUsage',target:'claude'}))).kind,'noPage');
      console.log('PASS native fixture-only pregrant: real chrome.scripting injection, normalized display/storage and conversation-route refusal');
    });
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
