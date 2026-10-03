// features/home.js — HOME: where the app opens, and what the logo goes back to.
//
// A landing page, not a dashboard. Two columns (stacked on a phone, the buttons first):
//   left   the greeting and the date; your two indexes — the official Handicap Index, cited to
//          where it comes from (Golf Canada, GHIN...), and a Sim Index (TrackMan Handicap...),
//          each set right here; one line saying what comes next
//   right  Play golf, Plan a round, Play Sim Golf
// The rest of the app is the nav above. Everything else lives one tap further in, where it was.
//
//   NEXT is a single line, chosen in this order:
//     setup        a new player missing the basics (Index, clubs, a mapped course)
//     your plan    the course you are preparing for has a plan, made since your last round
//     plan it      the course you are preparing for has no plan: opens it on the Hole Overlay
//     practice     the next session of the practice plan
//   "The course you are preparing for" is the one last open on the Hole Overlay, else the last
//   one played, else the first.
//
// Home is a group of its own ('home') with no button in the nav: the five groups stay five.

/* ---------------- GETTING AROUND ---------------- */
function goHome(){ showGroup('home'); window.scrollTo && window.scrollTo(0,0); }
function hmGo(group, page){ showGroupPage(group, page); window.scrollTo && window.scrollTo(0,0); }
/* Post-Round, in one of its two views, scrolled to a part of it */
function hmPost(view, sel, h4){
  showGroupPage('gameplan','postround');
  if(typeof rdSetView==='function') rdSetView(view);
  setTimeout(()=>{
    let el=sel ? document.querySelector('#postround-wrap '+sel) : null;
    if(h4) el=[...document.querySelectorAll('#postround-wrap .rd-sec h4')].find(x=>x.textContent.startsWith(h4)) || el;
    if(el) el.scrollIntoView({block:'start'}); else window.scrollTo && window.scrollTo(0,0);
  }, 0);
}
/* the Hole Overlay, on a course (and its first hole) */
function hmOverlay(ci){
  const cs=STATE.courses||[];
  if(ci!=null && cs[ci]){
    window.stratSelRestored=true; window.stratSel={cIdx:ci, hIdx:0};
    if(typeof stratClearLines==='function') stratClearLines();
    if(typeof stratSaveSel==='function') stratSaveSel(true);
  }
  hmGo('gameplan','gameplan');
}

/* ---------------- WHAT THERE IS ---------------- */
function hmRounds(){ return (typeof rdAll==='function') ? rdAll().slice().sort((a,b)=>(a.startedAt||0)-(b.startedAt||0)) : []; }
function hmCourse(){
  const cs=STATE.courses||[]; if(!cs.length) return null;
  const sel=(STATE.play||{}).sel;
  let i=sel ? cs.findIndex(c=>(c.id||c.name)===sel.courseId) : -1;
  if(i<0){ const R=hmRounds(), last=R[R.length-1]; if(last) i=cs.findIndex(c=>(c.id||c.name)===last.courseKey); }
  if(i<0) i=0;
  return {c:cs[i], i};
}
/* A new player starts on the sample bag. The default player's bag is the app's own, so it counts. */
function hmBagIsYours(){
  if(typeof psActive==='function' && psActive()==='default') return true;
  try{ return JSON.stringify(STATE.clubs)!==JSON.stringify(DEFAULT_DATA.clubs); }catch(_){ return true; }
}
function hmSetupItems(){
  const P=STATE.profile||{};
  return [
    { done:!!String(P.handicap||'').trim(), t:'Your Handicap Index', go:`hmIdxEdit('live')` },
    { done:hmBagIsYours(), t:'Your clubs and distances', go:`hmGo('setup','specs')` },
    { done:(STATE.courses||[]).some(c=>(c.holes||[]).some(h=>h.geo)), t:'A course you play, with its map', go:`hmGo('setup','gpcourses')` }
  ];
}
function hmFirstName(){ const n=String((STATE.profile||{}).name||'').trim(); return n ? n.split(/\s+/)[0] : ''; }
function hmGreeting(){
  const h=new Date().getHours(), part = h<5 ? 'evening' : h<12 ? 'morning' : h<18 ? 'afternoon' : 'evening';
  const n=hmFirstName();
  return `Good ${part}${n?', '+escapeHtml(n):''}`;
}

/* ---------------- NEXT: one line ---------------- */
function hmNext(){
  const setup=hmSetupItems().filter(x=>!x.done);
  if(setup.length) return { k:'Set up', t:setup[0].t, sub:`${3-setup.length} of 3 done`, go:setup[0].go };
  const C=hmCourse();
  if(C && typeof pmPlans==='function'){
    const pl=pmPlans()[pmCourseKey(C.c)], R=hmRounds(), last=R[R.length-1];
    const fresh = pl && (!last || (pl.madeAt||0) > (last.startedAt||0));
    if(fresh){
      const t=(typeof pmPlanTotal==='function')?pmPlanTotal(pl):null;
      return { k:'Your plan', t:C.c.name, sub:t&&t.n?`plays ${t.exp.toFixed(1)}`:'', go:`hmPlanRound(${C.i})` };
    }
    if(!pl){
      const n=(typeof stratAimsCount==='function')?stratAimsCount(C.c):0;
      return { k:'Plan', t:C.c.name, sub:n?`${n} hole${n===1?'':'s'} drawn`:'drag your shots on each hole', go:`hmOverlay(${C.i})` };
    }
  }
  const P=STATE.practicePlan;
  if(P && !P.draft && P.sessions && P.sessions.length){
    const i=P.sessions.findIndex(s=>!s.done);
    if(i>=0){ const S=P.sessions[i], min=S.blocks.reduce((a,b)=>a+b.min,0);
      return { k:'Practice', t:S.blocks[0]?S.blocks[0].label:'Session', sub:`${min} min · session ${i+1} of ${P.sessions.length}`, go:`hmPost('all',null,'Practice plan')` }; }
  }
  return null;
}
function hmPlanRound(i){ window.pmSetupSel=Object.assign({}, window.pmSetupSel||{}, {c:i}); pmOpen(); pmPlanOpen(); }

/* ---------------- YOUR INDEXES ----------------
   LIVE  the official Handicap Index: STATE.profile.handicap, the one number the whole app already
         reads (strokes model, WHS card, games). Cited to where it comes from and when — the app
         cannot fetch it (Golf Canada and GHIN have no public API), so it says whose number it is.
         Setting it here also logs a snapshot for the trend in Golfer Profile.
   SIM   a simulator handicap (TrackMan Handicap and the like), kept apart: it is a different
         game on a different surface, and nothing in the strokes model reads it.
   Under the live one, quietly: the app's own estimate from the rounds logged in Play. */
const HM_LIVE_SRC = ['Golf Canada','GHIN (USGA)','England Golf','Golf Australia','Golf Ireland','Other WHS'];
const HM_SIM_SRC  = ['TrackMan Handicap','Foresight','GSPro','Uneekor','Full Swing','Other'];
window.hmEdit = window.hmEdit || null;
function hmIdxEdit(k){ window.hmEdit=k; if(document.getElementById('home-wrap')&&!document.getElementById('page-home').classList.contains('active')) goHome(); buildHome();
  setTimeout(()=>{ const el=document.getElementById('hm-idx-in'); if(el){ el.focus(); el.select(); } }, 0); }
function hmIdxCancel(){ window.hmEdit=null; buildHome(); }
/* "8.4", "+2", "+2.0" -> a tidy index string; null when it is not one */
function hmIdxNorm(v){
  const m=String(v||'').trim().replace(',', '.').match(/^(\+)?(\d{1,2}(?:\.\d)?)$/);
  if(!m) return null;
  const n=parseFloat(m[2]); if(!(n>=0 && n<=54)) return null;
  return (m[1]&&n>0?'+':'')+n.toFixed(1);
}
function hmIdxSave(k){
  const raw=(document.getElementById('hm-idx-in')||{}).value, src=(document.getElementById('hm-idx-src')||{}).value;
  const v=hmIdxNorm(raw);
  if(v==null){ toast(/^-/.test(String(raw||'').trim())?'Write a plus handicap as +2.0':'An index is 0 to 54, or +0.1 to +9.9'); return; }
  const P=STATE.profile=STATE.profile||{}, day=new Date().toISOString().slice(0,10);
  if(k==='live'){
    const changed=String(P.handicap||'')!==v;
    P.handicap=v; P.hcpSrc=src; P.hcpAt=day;
    if(changed){ (STATE.hcpHistory=STATE.hcpHistory||[]).push({date:day, hcp:v, src}); }
  } else {
    P.simIndex=v; P.simSrc=src; P.simAt=day;
    (STATE.simHcpHistory=STATE.simHcpHistory||[]).push({date:day, hcp:v, src});
  }
  window.hmEdit=null; saveState();
  if(k==='live' && typeof refreshAll==='function') refreshAll(); else buildHome();
  toast(k==='live'?'Handicap Index updated':'Sim Index updated');
}
function hmIdxCard(k){
  const P=STATE.profile||{}, live=k==='live';
  const v=live?String(P.handicap||'').trim():String(P.simIndex||'').trim();
  const src=live?(P.hcpSrc||'Golf Canada'):(P.simSrc||'TrackMan Handicap');
  const at=live?P.hcpAt:P.simAt, L=live?HM_LIVE_SRC:HM_SIM_SRC;
  const title=live?'Handicap Index':'Sim Index';
  const when=at?new Date(at+'T12:00').toLocaleDateString([], {month:'short', day:'numeric', year:new Date(at).getFullYear()!==new Date().getFullYear()?'numeric':undefined}):'';
  if(window.hmEdit===k) return `<div class="hm3-idx edit">
      <div class="hm3-idx-k">${title}</div>
      <div class="hm3-idx-form">
        <input id="hm-idx-in" type="text" inputmode="decimal" value="${escapeHtml(v)}" placeholder="e.g. 8.4 or +2.0" aria-label="${title}"
          onkeydown="if(event.key==='Enter')hmIdxSave('${k}');if(event.key==='Escape')hmIdxCancel()">
        <select id="hm-idx-src" aria-label="Where it comes from">${L.map(o=>`<option${o===src?' selected':''}>${escapeHtml(o)}</option>`).join('')}</select>
      </div>
      <div class="hm3-idx-btns"><button type="button" class="on" onclick="hmIdxSave('${k}')">Save</button><button type="button" onclick="hmIdxCancel()">Cancel</button></div>
    </div>`;
  /* the app's own estimate, under the live index */
  let est='';
  if(live){ try{ const E=rdIndexEst(); if(E && E.est!=null){ const f=E.est<0?`+${Math.abs(E.est).toFixed(1)}`:E.est.toFixed(1);
    est=`<button type="button" class="hm3-idx-est" onclick="hmPost('all')">App estimate <b>${f}</b> · from ${E.n||'your'} round${E.n===1?'':'s'} in Play</button>`; } }catch(_){} }
  return `<div class="hm3-idx${live?' live':' sim'}">
      <button type="button" class="hm3-idx-main" onclick="hmIdxEdit('${k}')" aria-label="Set your ${title}">
        <span class="hm3-idx-k">${title}</span>
        ${v?`<span class="hm3-idx-v">${escapeHtml(hmIdxNorm(v)||v)}</span>
          <span class="hm3-idx-src">${escapeHtml(src)}${when?` · ${when}`:''}</span>`
          :`<span class="hm3-idx-add">Add ${live?'your official index':'a simulator handicap'}</span><span class="hm3-idx-src">${live?'Golf Canada, GHIN…':'TrackMan Handicap…'}</span>`}
        <span class="hm3-idx-pen" aria-hidden="true">✎</span>
      </button>
      ${est}
    </div>`;
}

/* ---------------- THE PAGE ---------------- */
function buildHome(){
  const w=document.getElementById('home-wrap'); if(!w) return;
  const r=(typeof pmRound==='function')?pmRound():null;
  const locked=!!(r&&r.tournament&&r.tournament.on);
  let play;
  if(r){
    const hs=pmHoles(), h=hs[Math.min(r.cur,hs.length-1)], t=pmTotals();
    play=`<button type="button" class="hm2-play live" onclick="pmOpen()">
        <span class="hm2-play-k"><span class="pm-dot"></span>Round in progress</span>
        <span class="hm2-play-t">Resume</span>
        <span class="hm2-play-d">Hole ${h?pmHoleNum(h,r.cur):''}${t&&t.played?` · ${pmFmtToPar(t.toPar)}`:''} · ${escapeHtml(r.courseName||'')}</span></button>`;
  } else {
    play=`<button type="button" class="hm2-play" onclick="pmOpen()">
        <span class="hm2-play-k">On the course</span>
        <span class="hm2-play-t">Play golf <span class="hm2-arrow">→</span></span>
        <span class="hm2-play-d">Distances, the hole, your card</span></button>`;
  }
  /* PLAN A ROUND: the course you are preparing for, and whether it has a plan */
  let planSub='Choose a course and plan every hole';
  const C=hmCourse();
  if(C && typeof pmPlans==='function'){
    const pl=pmPlans()[pmCourseKey(C.c)], t=pl&&typeof pmPlanTotal==='function'?pmPlanTotal(pl):null;
    planSub = `${escapeHtml(C.c.name)} · ${t&&t.n?`plan plays ${t.exp.toFixed(1)}`:'no plan yet'}`;
  }
  const plan = locked ? '' : `<button type="button" class="hm3-btn" onclick="hmPlanRound(${C?C.i:0})">
      <span class="hm3-btn-t">Plan a round</span><span class="hm3-btn-d">${planSub}</span><span class="hm2-chev" aria-hidden="true">›</span></button>`;
  const sim = locked ? '' : `<button type="button" class="hm3-btn" onclick="simOpen()">
      <span class="hm3-btn-t">Play Sim Golf</span><span class="hm3-btn-d">TrackMan sessions and bay games</span><span class="hm2-chev" aria-hidden="true">›</span></button>`;
  let next=null; try{ next=hmNext(); }catch(e){ console.error(e); }
  if(next && /hmPlanRound|hmOverlay/.test(next.go||'')) next=null;     /* the Plan a round button says it */
  const nextHTML = (!r && next) ? `<button type="button" class="hm2-next" onclick="${next.go}">
      <span class="hm2-next-k">${next.k}</span>
      <span class="hm2-next-t">${escapeHtml(next.t)}${next.sub?`<small>${escapeHtml(next.sub)}</small>`:''}</span>
      <span class="hm2-chev" aria-hidden="true">›</span></button>` : '';
  w.innerHTML=`<div class="hm3">
      <div class="hm3-hello">${hmGreeting()}<span>${new Date().toLocaleDateString([], {weekday:'long', month:'long', day:'numeric'})}</span></div>
      <div class="hm3-idxs">${hmIdxCard('live')}${hmIdxCard('sim')}</div>
      <div class="hm3-next">${nextHTML}</div>
      <div class="hm3-acts">${play}${plan}${sim}</div>
    </div>`;
}

Object.assign(window, { goHome, hmGo, hmPost, hmOverlay, hmRounds, hmCourse, hmBagIsYours, hmSetupItems, hmFirstName, hmGreeting,
  hmNext, hmPlanRound, HM_LIVE_SRC, HM_SIM_SRC, hmIdxEdit, hmIdxCancel, hmIdxNorm, hmIdxSave, hmIdxCard, buildHome });
