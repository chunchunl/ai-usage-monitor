// Experimental parser only. Not imported by the shipped extension.
// Official documentation identifies weekly shared and legacy monthly pools.
// The authenticated web DOM still needs verification before enabling this adapter.
const SHARED_HEADING = /^(?:Weekly SuperGrok Limit|Weekly (?:Included )?(?:Usage|Limit)|每週(?:用量|額度|上限))$/i;
const LEGACY_LABELS = {
  build: /^(?:Grok Build Models|Grok Models|Cursor Models)$/i,
  other: /^(?:Other Models)$/i,
};
const PRODUCT_LABELS = {api:'API',build:'Build',chat:'Chat',imagine:'Imagine',voice:'Voice',bot:'Bot'};
const finitePercent = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100;
function parsePercent(text, semantics) {
  if(typeof text!=='string')return null;
  const token=text.trim();
  const used=token.match(/^(\d+(?:\.\d+)?)\s*%\s*(?:used|of total|已使用)$/i) || token.match(/^已使用\s*(\d+(?:\.\d+)?)\s*%$/);
  const remaining=token.match(/^(\d+(?:\.\d+)?)\s*%\s*(?:remaining|left|剩餘)$/i) || token.match(/^剩餘\s*(\d+(?:\.\d+)?)\s*%$/);
  if(!used&&!remaining)return null;
  if(semantics==='usedOnly'&&!used)return null;
  // "of total" is supported only for the explicitly scoped weekly total or product share.
  if(semantics==='legacy'&&/of total/i.test(token))return null;
  const value=Number((used||remaining)[1]);
  if(!finitePercent(value))return null;
  return used?{used:value,remaining:100-value}:{used:100-value,remaining:value};
}
function resetText(value) {
  return typeof value==='string'&&/^(?:Resets?\b|重設(?:時間)?[：:])/i.test(value.trim())
    ? value.trim().slice(0,120):'';
}
// Inputs must be the small, scoped visible quota card normalized by a future live DOM adapter.
// Do not pass a full page, conversation, billing table, or a company's aggregate spend.
function sharedWeekly(card) {
  if(!card||!SHARED_HEADING.test(card.heading??'')||!Array.isArray(card.totals)||card.totals.length!==1)return null;
  const metric=parsePercent(card.totals[0],'usedOnly');
  if(!metric)return null;
  const products=[];
  const rows=Array.isArray(card.products)?card.products:[];
  for(const [key,label] of Object.entries(PRODUCT_LABELS)){
    const matching=rows.filter(r=>typeof r?.label==='string'&&r.label.trim().toLowerCase()===label.toLowerCase());
    if(matching.length!==1)continue;
    const match=typeof matching[0].value==='string'&&matching[0].value.trim().match(/^(\d+(?:\.\d+)?)\s*%\s*of total$/i);
    const n=match?Number(match[1]):NaN;if(finitePercent(n))products.push({key,usedShare:n});
  }
  // Product rows are shares of one pool, not independent allowances; never add or subtract them
  // from the authoritative total. Reject impossible conflicting breakdowns.
  if(products.reduce((sum,row)=>sum+row.usedShare,0)>metric.used+products.length*0.5)return null;
  return {family:'grok-build',plan:'shared-weekly',metrics:[{key:'weekly',...metric,reset:resetText(card.reset)}],products};
}
function legacyMonthly(card) {
  // Legacy plan marker must be supplied by a validated specific page; not inferred from a price.
  if(!card||card.plan!=='legacy-monthly'||!Array.isArray(card.rows))return null;
  const metrics=[];
  for(const [key,label] of Object.entries(LEGACY_LABELS)){
    const matches=card.rows.filter(r=>label.test(r?.label??''));
    if(matches.length!==1)continue;
    const metric=parsePercent(matches[0].value,'legacy');
    if(metric)metrics.push({key,...metric,reset:resetText(matches[0].reset||card.reset)});
  }
  return metrics.length?{family:'grok-build',plan:'legacy-monthly',metrics,products:[]}:null;
}
// A single Grok/Cursor family card must be based on one user-selected, verified source.
// Even two plausible weekly snapshots could be separate workspaces or accounts; never guess identity.
function chooseVerifiedSource(candidates,chosen) {
  if(!Array.isArray(candidates))return {kind:'unknown'};
  const valid=candidates.filter(c=>c?.verified===true&&['grok','cursor'].includes(c.source)&&c.snapshot?.family==='grok-build');
  const eligible=chosen?valid.filter(c=>c.source===chosen):valid;
  if(eligible.length!==1)return {kind:eligible.length?'multiple':'unknown'};
  return {kind:'ok',source:eligible[0].source,snapshot:eligible[0].snapshot};
}
module.exports={sharedWeekly,legacyMonthly,chooseVerifiedSource};
