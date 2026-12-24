(function(root){
  function isGeminiUsagePage(url){
    try{const u=new URL(url);return u.origin==='https://gemini.google.com'&&/^\/usage\/?$/.test(u.pathname);}catch{return false;}
  }
  function parseGeminiRows(rows){
    const result={session:null,weekly:null};
    for(const [key,label] of [['session',/^(?:目前用量|Current usage)$/i],['weekly',/^(?:每週上限|Weekly limit)$/i]]){
      const matches=rows.map(t=>t.split(/\n/).map(s=>s.trim()).filter(Boolean)).filter(lines=>label.test(lines[0]??''));
      if(matches.length!==1)continue;
      const lines=matches[0],values=lines.map(l=>l.match(/^(?:已使用\s*(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*%\s*used)$/i)).filter(Boolean);
      if(values.length!==1)continue;
      const n=Number(values[0][1]??values[0][2]);if(!Number.isFinite(n)||n<0||n>100)continue;
      result[key]=n;
      const reset=lines.filter(l=>/^(?:重設時間[：:]|Resets?(?:\s+(?:at|on|in))?\s*[:]?\s+)/i.test(l));
      if(reset.length===1)result[key+'ResetText']=reset[0].slice(0,120);
    }
    return result;
  }
  function parseGeminiDocument(doc){
    const scopes=[...doc.querySelectorAll('ul[aria-label="用量期間"],ul[aria-label="Usage periods"],ul[aria-label="Usage period"]')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    if(scopes.length!==1)return {session:null,weekly:null};
    return parseGeminiRows([...scopes[0].children].filter(e=>e.tagName==='LI'&&!e.closest('[hidden],[aria-hidden="true"]')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.innerText));
  }
  const api={isGeminiUsagePage,parseGeminiRows,parseGeminiDocument};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(globalThis);
