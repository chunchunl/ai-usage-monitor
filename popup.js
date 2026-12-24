/* global UsageCore, UsageTranslations */
const { providers, byId, prefs, percent, manualSnapshot, freshness, lowest, appendHistory } = UsageCore;
const $ = id => document.getElementById(id);
let settings = prefs(), data = {}, histories = {}, permissions = {}, statuses = {}, revisions = {}, active = 'overview';
let storageQueue = Promise.resolve();
const drafts = {};
function locale() { return settings.language === 'auto' ? (chrome.i18n.getUILanguage().toLowerCase().startsWith('zh') ? 'zh_TW' : 'en') : settings.language; }
const t = key => UsageTranslations[locale()][key] ?? key;
function dateText(at) {
  if (!Number.isFinite(at)) return t('never');
  return new Intl.DateTimeFormat(locale()==='zh_TW'?'zh-TW':'en-US',{dateStyle:'short',timeStyle:'short'}).format(at);
}
function el(tag,cls,txt) { const e=document.createElement(tag); if(cls)e.className=cls; if(txt!==undefined)e.textContent=txt; return e; }
function button(label,handler,cls='small-btn') { const b=el('button',cls,label);b.type='button';b.addEventListener('click',handler);return b; }
function link(p){const a=el('a','external',t('open'));a.href=p.url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function mark(p){const m=el('span','mark',p.mark);m.style.setProperty('--pcolor',p.color);m.setAttribute('aria-hidden','true');return m;}
function announce(key){$('live').textContent=t(key);}
function setView(view){active=view;$('overview').hidden=view!=='overview';$('manage').hidden=view!=='manage';for(const v of ['overview','manage']){$(v+'-tab').classList.toggle('selected',v===view);$(v+'-tab').setAttribute('aria-pressed',String(v===view));}}
function restyle(){
  const lang=locale();
  document.documentElement.lang=lang==='zh_TW'?'zh-TW':'en';
  const dark=settings.theme==='dark'||(settings.theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme=dark?'dark':'light';
  for(const node of document.querySelectorAll('[data-t]'))node.textContent=t(node.dataset.t);
  document.title=t('title');$('language').value=settings.language;$('theme').value=settings.theme;$('threshold').value=String(settings.threshold);$('history').checked=settings.history;
}
function metricRow(metric,p){
  const row=el('div','metric');const line=el('div','metric-line');
  const label=el('span','metric-label',t(metric.key));const v=percent(metric.remaining);
  const value=el('span','value'+(v!==null&&v<=settings.threshold?' low':''),v===null?'—':new Intl.NumberFormat(locale()==='zh_TW'?'zh-TW':'en-US',{maximumFractionDigits:1}).format(v)+'%');
  line.append(label,value);row.append(line);
  if(v!==null){const bar=el('div','bar');bar.setAttribute('role','progressbar');bar.setAttribute('aria-label',t(metric.key));bar.setAttribute('aria-valuenow',String(v));bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');const fill=el('div','fill');fill.style.width=v+'%';fill.style.setProperty('--pcolor',p.color);bar.append(fill);row.append(bar);}
  if(metric.reset)row.append(el('p','reset',metric.reset)); else row.append(el('p','reset',t('unavailable')));
  return row;
}
function addDetails(card,s,p){
  const ex=s?.extras??{};const hist=settings.history?histories[p.id]??[]:[];
  if(ex.resetAvailable==null&&ex.routine==null&&!ex.resets?.length&&!settings.history)return;
  const d=el('details');d.append(el('summary','',t('details')));
  if(ex.resetAvailable!=null)d.append(el('p','',t('resets')+': '+ex.resetAvailable));
  if(ex.routine!=null)d.append(el('p','',t('routine')+': '+ex.routine+' / '+(ex.routineMax??'—')));
  for(const r of ex.resets??[])d.append(el('p','',r.name+' · '+r.text));
  if(settings.history){d.append(el('p','',t('history')));if(!hist.length)d.append(el('p','small',t('noHistory')));else for(const e of hist.slice(-5).reverse())d.append(el('p','small',dateText(e.at)+' · '+e.values.map(x=>t(x.key)+': '+(x.remaining??'—')+'%').join(' / ')));}
  card.append(d);
}
function manualForm(p,s){
  const form=el('form','manual-form');const val=el('input');val.type='number';val.min='0';val.max='100';val.step='any';val.required=true; val.id='manual-'+p.id;
  const resp=el('label','',t('remaining'));resp.htmlFor=val.id;
  if(s?.metrics?.[0]?.remaining!=null)val.value=String(s.metrics[0].remaining);
  if(drafts[p.id]) val.value=drafts[p.id].value;
  const reset=el('input');reset.id='reset-'+p.id;reset.maxLength=100;reset.value=drafts[p.id]?.reset??s?.metrics?.[0]?.reset??'';const rl=el('label','',t('reset'));rl.htmlFor=reset.id;
  form.append(resp,val,rl,reset);
  form.addEventListener('input',()=>{ drafts[p.id]={value:val.value,reset:reset.value}; });
  const save=el('button','small-btn',t('save'));save.type='submit';form.append(save);
  form.append(button(t('clear'),()=>clearProvider(p.id)));
  form.addEventListener('submit',async e=>{e.preventDefault();const n=val.value.trim()===''?null:Number(val.value);const snap=manualSnapshot(p.id,n,reset.value);if(!snap){announce('invalid');return;} await preserve(p.id,snap);delete drafts[p.id];announce('saved');render();});
  return form;
}
function card(p){
  const s=data[p.id],st=statuses[p.id],f=freshness(s),busy=st==='busy';
  const container=el('article','card');container.style.setProperty('--pcolor',p.color);
  const hdr=el('div','card-header');const chipKey=p.mode==='manual'?'manual':busy?'busy':(!permissions[p.id]?'permission':f==='stale'?'stale':s?'cached':'never');
  hdr.append(mark(p),el('div','card-name',p.name),el('span','chip'+(f==='stale'||st==='parseError'||!permissions[p.id]&&p.mode==='auto'?' warn':st==='ok'?' ok':''),t(chipKey)));container.append(hdr);
  if(s){const grid=el('div','metric-grid');for(const m of s.metrics)grid.append(metricRow(m,p));container.append(grid);}
  else container.append(el('p','help',p.mode==='manual'?t('manualHelp'):t('noData')));
  if(p.mode==='auto'&&!permissions[p.id])container.append(el('p','help',t('permissionHelp')),button(t('connect'),()=>connect(p)));
  if(st&&st!=='ok'&&st!=='busy'&&st!=='permission')container.append(el('p','warning',t(st)));
  const v=lowest(s);if(v!==null&&v<=settings.threshold)container.append(el('p','warning',t('threshold')+' · '+v+'%'));
  if(p.mode==='manual'){const d=el('details');d.open=!s||Boolean(drafts[p.id]);d.append(el('summary','',t('editEntry')),manualForm(p,s));container.append(d);}
  const footer=el('div','card-actions');footer.append(el('span','status',s?t('last')+' '+dateText(s.at):t('never')),link(p));
  if(p.mode==='auto'&&permissions[p.id]){const b=button(t('refreshOne'),()=>refresh(p.id));b.disabled=busy;footer.append(b);}
  container.append(footer);addDetails(container,s,p);return container;
}
function render(){
  restyle();setView(active);
  $('count').textContent=settings.enabled.length+' / '+providers.length;
  const cards=$('cards');cards.replaceChildren();
  if(!settings.enabled.length){const empty=el('article','card empty');empty.append(el('h2','',t('empty')),el('p','',t('emptyHelp')),button(t('configure'),()=>setView('manage')));cards.append(empty);}
  for(const id of settings.enabled)cards.append(card(byId[id]));
  $('refresh').disabled=!settings.enabled.some(id=>byId[id].mode==='auto'&&permissions[id]&&statuses[id]!=='busy');
  const list=$('platform-list');list.replaceChildren();
  const order=[...settings.enabled,...providers.map(p=>p.id).filter(id=>!settings.enabled.includes(id))];
  for(const id of order){
    const p=byId[id],enabled=settings.enabled.includes(id);const row=el('div','platform');row.append(mark(p));const info=el('div','platform-info');info.append(el('div','platform-name',p.name));
    const meta=el('div','platform-meta');meta.append(el('span','small',p.mode==='auto'?t('automatic'):t('noExternal')));
    if(p.mode==='auto'&&enabled){meta.append(button(permissions[id]?t('removeAccess'):t('connect'),()=>permissions[id]?disconnect(p):connect(p)));}
    info.append(meta);row.append(info);
    if(enabled){const idx=settings.enabled.indexOf(id),reorder=el('div','reorder');for(const [label,step] of [['moveUp',-1],['moveDown',1]]){let b=button(step===-1?'↑':'↓',()=>move(id,step),'');b.title=t(label);b.setAttribute('aria-label',t(label)+' '+p.name);b.disabled=idx+step<0||idx+step>=settings.enabled.length;reorder.append(b);}row.append(reorder);}
    const check=el('input');check.type='checkbox';check.checked=enabled;check.setAttribute('aria-label',t(enabled?'disable':'enable')+' '+p.name);check.addEventListener('change',()=>toggle(p,check.checked));row.append(check);list.append(row);
  }
}
function queue(write) {const next=storageQueue.catch(()=>{}).then(write);storageQueue=next;return next;}
async function saveSettings(){const snapshot={...settings,enabled:[...settings.enabled]};await queue(()=>chrome.storage.local.set({prefsV12:snapshot}));}
async function preserve(id,snapshot){
  if(!settings.enabled.includes(id))return;
  data[id]=snapshot;
  const h=settings.history?appendHistory(histories[id],snapshot):[];
  histories[id]=h;
  await queue(()=>chrome.storage.local.set({['usage_'+id]:snapshot,['history_'+id]:h}));
}
async function clearProvider(id){
  revisions[id]=(revisions[id]||0)+1;delete data[id];delete histories[id];delete statuses[id];delete drafts[id];
  await queue(()=>chrome.storage.local.remove(['usage_'+id,'history_'+id]));render();
}
async function connect(p){
  if(!settings.enabled.includes(p.id))return;
  try{
    const granted=await chrome.permissions.request({origins:[p.origin]});
    if(!settings.enabled.includes(p.id)){if(granted)await chrome.permissions.remove({origins:[p.origin]});return;}
    permissions[p.id]=granted;announce(granted?'settingsSaved':'cancelled');render();
    if(granted)await refresh(p.id);
  }catch{announce('error');}
}
async function disconnect(p){
  // Invalidate any pending scrape before permission and data removal.
  revisions[p.id]=(revisions[p.id]||0)+1;
  await chrome.permissions.remove({origins:[p.origin]});
  permissions[p.id]=await chrome.permissions.contains({origins:[p.origin]});
  await clearProvider(p.id);
}
async function toggle(p,enabled){
  if(enabled){if(!settings.enabled.includes(p.id))settings.enabled.push(p.id);}
  else{settings.enabled=settings.enabled.filter(id=>id!==p.id);revisions[p.id]=(revisions[p.id]||0)+1;}
  await saveSettings();
  if(!enabled){if(p.mode==='auto') await disconnect(p);else await clearProvider(p.id);}
  else if(p.mode==='auto')permissions[p.id]=await chrome.permissions.contains({origins:[p.origin]});
  render();
}
async function move(id,step){const i=settings.enabled.indexOf(id),j=i+step;if(i<0||j<0||j>=settings.enabled.length)return;[settings.enabled[i],settings.enabled[j]]=[settings.enabled[j],settings.enabled[i]];await saveSettings();render();}
async function refresh(id){
  if(!settings.enabled.includes(id)||!permissions[id]||statuses[id]==='busy')return;
  const revision=(revisions[id]||0)+1;revisions[id]=revision;statuses[id]='busy';render();
  let result;try{result=await chrome.runtime.sendMessage({action:'readUsage',target:id});}catch{result={kind:'error'};}
  if(revisions[id]!==revision||!settings.enabled.includes(id)||!permissions[id])return;
  if(!await chrome.permissions.contains({origins:[byId[id].origin]})){permissions[id]=false;await clearProvider(id);return;}
  if(revisions[id]!==revision||!settings.enabled.includes(id))return;
  statuses[id]=result?.kind==='ok'?'ok':result?.kind??'error';
  if(result?.kind==='ok'&&result.snapshot?.id===id)await preserve(id,result.snapshot); else if(result?.kind==='ok')statuses[id]='error';
  if(revisions[id]===revision)render();
}
async function refreshAll(){announce('refreshing');await Promise.all(settings.enabled.filter(id=>byId[id].mode==='auto'&&permissions[id]).map(refresh));$('live').textContent='';}
async function init(){
  const r=await chrome.storage.local.get(null);settings=prefs(r.prefsV12);
  // Do not migrate unchecked v1.1 scrape data; refresh on supported pages to rebuild.
  await chrome.storage.local.remove(['claudeData','codexData','claudePlan']);
  for(const p of providers){
    if(p.mode==='auto')permissions[p.id]=await chrome.permissions.contains({origins:[p.origin]});
    if(settings.enabled.includes(p.id)&&(p.mode==='manual'||permissions[p.id])){const s=r['usage_'+p.id];if(s?.id===p.id&&Array.isArray(s.metrics))data[p.id]=s;if(settings.history)histories[p.id]=r['history_'+p.id]??[];}
    else {
      if (p.mode==='auto' && !settings.enabled.includes(p.id) && permissions[p.id]) {
        await chrome.permissions.remove({origins:[p.origin]});
        permissions[p.id]=await chrome.permissions.contains({origins:[p.origin]});
      }
      await chrome.storage.local.remove(['usage_'+p.id,'history_'+p.id]);
    }
  }
  $('overview-tab').addEventListener('click',()=>setView('overview'));$('manage-tab').addEventListener('click',()=>setView('manage'));
  $('refresh').addEventListener('click',refreshAll);
  for(const key of ['language','theme','threshold','history'])$(key).addEventListener('change',async()=>{
    settings[key]=key==='history'?$(key).checked:key==='threshold'?Number($(key).value):$(key).value;
    settings=prefs(settings);await saveSettings();
    if(key==='history'&&!settings.history){histories={};await queue(()=>chrome.storage.local.remove(providers.map(p=>'history_'+p.id)));}
    render();announce('settingsSaved');
  });
  chrome.permissions.onRemoved.addListener(async ()=>{for(const p of providers.filter(p=>p.mode==='auto')){const granted=await chrome.permissions.contains({origins:[p.origin]});if(!granted&&permissions[p.id]){permissions[p.id]=false;await clearProvider(p.id);}}});
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{if(settings.theme==='auto')restyle();});
  render();
  // Opening the popup refreshes only enabled platforms with previously granted access. No background polling.
  if(settings.enabled.some(id=>byId[id].mode==='auto'&&permissions[id]))await refreshAll();
}
document.addEventListener('DOMContentLoaded',()=>init().catch(()=>{restyle();announce('error');}));
