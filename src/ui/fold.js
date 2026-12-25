/* FOLDS (2026-12-25): a long card closed to one line that says what is set inside it. Which are open is
   remembered while the app is open, because several of these cards are redrawn whole when something changes. */
const foldState={};
const foldAttr=id=>`id="fold-${id}"${foldState[id]?' open':''} ontoggle="foldState['${id}']=this.open"`;
function foldHTML(id, title, sum, body, cls){
  return `<details class="${cls||'profile-card'} fold" ${foldAttr(id)}><summary><span class="fold-t">${title}</span><span class="fold-s" id="fold-s-${id}">${sum||''}</span></summary>${body}</details>`;
}
function foldSum(id, html){ const e=document.getElementById('fold-s-'+id); if(e) e.innerHTML=html; }
function foldOpen(id){ foldState[id]=true; const e=document.getElementById('fold-'+id); if(e){ e.open=true; e.scrollIntoView({block:'start'}); } }

Object.assign(window, { foldState, foldAttr, foldHTML, foldSum, foldOpen });
