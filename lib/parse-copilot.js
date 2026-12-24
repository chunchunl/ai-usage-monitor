(function(root){
  function isCopilotUsagePage(url){
    try{const u=new URL(url);return u.origin==='https://github.com'&&/^\/settings\/copilot(?:\/features)?\/?$/.test(u.pathname);}catch{return false;}
  }
  function parseCopilotRows(rows){
    const result={inline:null,credits:null};
    for(const [key,label] of [['inline',/^(?:Inline suggestions|內嵌建議|行內建議)$/i],['credits',/^(?:Included credits|內含點數|包含的點數)$/i]]){
      const matches=rows.map(t=>t.split(/\n/).map(s=>s.trim()).filter(Boolean)).filter(lines=>label.test(lines[0]??''));
      if(matches.length!==1)continue;
      const values=matches[0].map(l=>l.match(/^(?:已使用\s*(\d+(?:\.\d+)?)\s*%|(\d+(?:\.\d+)?)\s*%\s*used)$/i)).filter(Boolean);
      if(values.length!==1)continue;
      const n=Number(values[0][1]??values[0][2]);if(Number.isFinite(n)&&n>=0&&n<=100)result[key]=n;
    }
    return result;
  }
  function parseCopilotDocument(doc){
    const headings=[...doc.querySelectorAll('h2,h3,h4')].filter(e=>/^(?:Usage|用量|使用量)$/i.test(e.textContent.trim())&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
    if(headings.length!==1)return {inline:null,credits:null};
    const scope=headings[0].parentElement?.nextElementSibling;
    if(!scope||!scope.getClientRects().length)return {inline:null,credits:null};
    return parseCopilotRows([...scope.querySelectorAll('li')].filter(e=>!e.closest('[hidden],[aria-hidden="true"]')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>e.innerText));
  }
  const api={isCopilotUsagePage,parseCopilotRows,parseCopilotDocument};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else Object.assign(root,api);
})(globalThis);
