// features/home.js — HOME: where the app opens, and what the logo goes back to.
//
// A landing page, not a dashboard (2026-10-17: Mark asked for more of the brand, a little engaging,
// still simple, and a way in to everything):
//   hero   the greeting, the tagline, and your longest club drawn as the StrongerGolf arc with its
//          carry and total as it plays today; chips for today's air and your last round
//   then two columns (stacked on a phone, the buttons first):
//   left   the greeting and the date; your two indexes — the official Handicap Index, cited to
//          where it comes from (Golf Canada, GHIN...), and a Sim Index (TrackMan Handicap...),
//          shown here and set in Golfer Profile; one line saying what comes next
//   right  Play golf, Plan a round, Play Sim Golf
//   left also: your bag at a glance — every club at its carry, one tap to Stock Shots
//   foot   the four sections, a line each (Shots, Strategy, Games, Learning)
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
    { done:!!String(P.handicap||'').trim(), t:'Your Handicap Index', go:`hmGo('setup','profile')` },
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

/* ---------------- YOUR INDEXES: shown here, set in Golfer Profile ----------------
   LIVE  the official Handicap Index: STATE.profile.handicap, the one number the whole app reads,
         cited to the handicap service named in the profile (Golf Canada, GHIN...) and dated from
         when it last changed. The app cannot fetch it — no federation offers a public API.
   SIM   a simulator handicap (TrackMan Handicap and the like), kept apart and read by nothing.
   Under the live one, quietly: the app's own estimate from the rounds logged in Play. */
function hmIdxNorm(v){
  const m=String(v||'').trim().replace(',', '.').match(/^(\+)?(\d{1,2}(?:\.\d)?)$/);
  if(!m) return null;
  const n=parseFloat(m[2]); if(!(n>=0 && n<=54)) return null;
  return (m[1]&&n>0?'+':'')+n.toFixed(1);
}
function hmIdxCard(k){
  const P=STATE.profile||{}, live=k==='live';
  const v=live?String(P.handicap||'').trim():String(P.simIndex||'').trim();
  const src=live?(P.hcpService||''):(P.simSrc||'');
  const at=live?P.hcpAt:P.simAt;
  const title=live?'Handicap Index':'Sim Index';
  const when=at?new Date(at+'T12:00').toLocaleDateString([], {month:'short', day:'numeric', year:new Date(at+'T12:00').getFullYear()!==new Date().getFullYear()?'numeric':undefined}):'';
  const cite=[src, when?`as of ${when}`:''].filter(Boolean).join(' · ');
  let est='';
  if(live){ try{ const E=rdIndexEst(); if(E && E.est!=null){ const f=E.est<0?`+${Math.abs(E.est).toFixed(1)}`:E.est.toFixed(1);
    est=`<div class="hm3-idx-est">App estimate <b>${f}</b> · from ${E.n} round${E.n===1?'':'s'} in Play</div>`; } }catch(_){} }
  return `<div class="hm3-idx${live?' live':' sim'}">
      <div class="hm3-idx-main">
        <span class="hm3-idx-k">${title}</span>
        ${v?`<span class="hm3-idx-v">${escapeHtml(hmIdxNorm(v)||v)}</span><span class="hm3-idx-src">${escapeHtml(cite||'Golfer Profile')}</span>`
           :`<span class="hm3-idx-none">Not set</span><button type="button" class="hm3-idx-set" onclick="hmGo('setup','profile')">Set it in Golfer Profile ›</button>`}
      </div>
      ${est}
    </div>`;
}

/* ---------------- THE HERO: who you are, and your longest shot drawn to scale ----------------
   The brand in one picture: the StrongerGolf arc — the same shape as the logo's, which is the
   app's locked trajectory (peak ~72% of the way, long lazy climb, steep fall) — drawn as YOUR
   longest club, labelled with its carry and total as it plays today (aimClubs: with "Adjust
   carries" on, the air is in it, and the chip under the greeting says so). Drawn once per visit
   (window.hmDrawn), so a re-render does not replay it. */
function hmLongest(){
  const C=(typeof aimClubs==='function')?aimClubs():[];
  if(C.length) return C[0];
  const ids=(STATE.clubs||[]).filter(c=>c.type!=='putter').map(c=>({c, p:perf(c.id)})).filter(x=>x.p.total||x.p.carry)
    .sort((x,y)=>(y.p.total||y.p.carry)-(x.p.total||x.p.carry));
  return ids[0]?{label:ids[0].c.label, type:ids[0].c.type, carry:ids[0].p.carry||ids[0].p.total, total:ids[0].p.total||ids[0].p.carry}:null;
}
/* THREE FLIGHTS on one distance scale (Mark, 2026-10-17): your longest club, your 7-iron and your
   highest-lofted wedge — the span of the bag in one picture. No numbers: the flight and the roll.
   Heights are your own apexes (perf.ht, else the flight model's) on ONE shared vertical scale, so
   the three stand in true proportion to each other (exaggerated against distance, as every
   trajectory drawing is). The shape is the logo's arc for the driver — peak late, long climb,
   steep fall — and grows more symmetric and steeper with loft, as a wedge's does. */
function hmArcClubs(){
  const C=(typeof aimClubs==='function')?aimClubs():[]; if(!C.length) return [];
  const loft=c=>parseFloat(c.loft)||0;
  const long=C[0];
  const seven=C.find(c=>c.label==='7') || C.filter(c=>c.type==='iron').sort((a,b)=>Math.abs(loft(a)-34)-Math.abs(loft(b)-34))[0];
  const high=C.slice().sort((a,b)=>loft(b)-loft(a))[0];
  const out=[]; [long, seven, high].forEach(c=>{ if(c && !out.includes(c)) out.push(c); });
  return out.map(c=>{
    const p=(typeof perf==='function'?perf(c.id):{})||{};
    let apex=+p.ht||0;
    if(!(apex>0) && typeof ballFlight==='function' && p.bspd){ const f=ballFlight(p.bspd,p.launch,p.spin); apex=f?f.apexFt:0; }
    return {c, apex:apex||Math.max(40, 120-loft(c)), loft:loft(c)};
  });
}
function hmArcSVG(){
  const F=hmArcClubs(); if(!F.length) return '';
  /* a phone gets a narrower canvas, so the flights keep their height instead of flattening */
  const W=(window.innerWidth||800)<720?420:640, G=132, X0=22, span=W-X0-30;
  const maxTot=Math.max(...F.map(f=>f.c.total||f.c.carry)), maxApex=Math.max(...F.map(f=>f.apex));
  const xs=v=>X0+span*v/(maxTot*1.02), pxFt=96/maxApex;
  const body=F.map((f,i)=>{
    const car=Math.min(f.c.carry||f.c.total, f.c.total||f.c.carry), tot=Math.max(car, f.c.total||car);
    const xc=xs(car), xt=xs(tot), S=xc-X0, w=Math.max(0, Math.min(1, (f.loft-10)/50));
    const c1x=0.70-0.25*w, c2x=0.78-0.18*w, c1y=0.42+0.5*w, c2y=1.33;
    /* scale the rise so the drawn peak IS this club's apex */
    let pk=0; for(let t=0;t<=1;t+=0.01){ const y=3*(1-t)*(1-t)*t*c1y+3*(1-t)*t*t*c2y; if(y>pk) pk=y; }
    const K=f.apex*pxFt/pk;
    const d=`M ${X0},${G} C ${(X0+c1x*S).toFixed(1)},${(G-c1y*K).toFixed(1)} ${(X0+c2x*S).toFixed(1)},${(G-c2y*K).toFixed(1)} ${xc.toFixed(1)},${G}`;
    const del=(0.15+0.35*i).toFixed(2), del2=(0.15+0.35*i+1.35).toFixed(2), t=f.c.type||'iron';
    return `<g class="hm4-fl hm4-t-${t}">
        <path class="hm4-flight" d="${d}" pathLength="1" style="animation-delay:${del}s"/>
        <g class="hm4-after" style="animation-delay:${del2}s">
          ${xt-xc>1?`<line class="hm4-roll" x1="${xc.toFixed(1)}" y1="${G}" x2="${xt.toFixed(1)}" y2="${G}"/>`:''}
          <circle class="hm4-ball" cx="${xt.toFixed(1)}" cy="${G}" r="4.2"/>
          <text x="${xt.toFixed(1)}" y="${G+16}" text-anchor="middle" class="hm4-club-t">${escapeHtml(f.c.label)}</text>
        </g>
      </g>`;
  }).join('');
  return `<svg class="hm4-arc" viewBox="0 0 ${W} 150" preserveAspectRatio="xMaxYMax meet" aria-label="Your driver, 7-iron and highest-lofted wedge in flight">
      <line class="hm4-ground" x1="0" y1="${G}" x2="${W}" y2="${G}"/>
      <circle class="hm4-tee" cx="${X0}" cy="${G}" r="3.2"/>
      ${body}
    </svg>`;
}
function hmHeroHTML(){
  const chips=[];
  if(window.adjustOn && typeof planEnvTxt==='function')
    chips.push(`<button type="button" class="hm4-chip" onclick="hmGo('play','bag')" title="Stock Shots → Environmental Adjustment">Today's air · ${escapeHtml(planEnvTxt(planEnv()))}</button>`);
  const R=hmRounds(), last=R[R.length-1];
  if(last && last.totals && last.totals.played){
    const t=last.totals, when=new Date(last.startedAt||Date.now()).toLocaleDateString([], {month:'short', day:'numeric'});
    chips.push(`<button type="button" class="hm4-chip" onclick="hmPost('all')">Last round · ${escapeHtml(last.courseName||'')} · <b>${t.strokes}</b> (${pmFmtToPar(t.strokes-t.par)}${t.played<18?` thru ${t.played}`:''}) · ${when}</button>`);
  }
  const anim = window.hmDrawn ? '' : ' hm4-anim'; window.hmDrawn=true;
  return `<section class="hm4-hero${anim}">
      <div class="hm4-hello">
        <div class="hm4-greet">${hmGreeting()}</div>
        <div class="hm4-date">${new Date().toLocaleDateString([], {weekday:'long', month:'long', day:'numeric'})}</div>
        <div class="hm4-tag">Club, Shot &amp; Swing Data</div>
        ${chips.length?`<div class="hm4-chips">${chips.join('')}</div>`:''}
      </div>
      ${hmArcSVG()}
    </section>`;
}

/* ---------------- YOUR BAG, AT A GLANCE ----------------
   Every club as a dot at its carry on one line, coloured by type, as it plays today. One tap to
   Stock Shots. Labels alternate above and below where clubs sit close (the wedges). */
function hmBagHTML(){
  const C=((typeof aimClubs==='function')?aimClubs():[]).filter(c=>c.carry>0).sort((a,b)=>a.carry-b.carry);
  if(!C.length) return '';
  const W=400, X0=12, X1=W-12, step=50, top=Math.ceil((C[C.length-1].carry+8)/step)*step;
  const x=v=>X0+(X1-X0)*v/top;
  let ticks=''; for(let v=0; v<=top; v+=step) ticks+=`<line x1="${x(v).toFixed(1)}" y1="31" x2="${x(v).toFixed(1)}" y2="35" class="hm4-tick"/><text x="${x(v).toFixed(1)}" y="47" text-anchor="middle" class="hm4-ax">${ydNum(v)}</text>`;
  let lastX=-99, up=true;
  const dots=C.map(c=>{ const cx=x(c.carry); up = (cx-lastX<16) ? !up : true; lastX=cx;
    return `<circle cx="${cx.toFixed(1)}" cy="31" r="4.6" fill="${typeHex(c.type)}"><title>${escapeHtml(c.label)} · ${ydNum(c.carry)} carry</title></circle>
      <text x="${cx.toFixed(1)}" y="${up?21:47}" text-anchor="middle" class="hm4-club" fill="${typeHex(c.type)}">${escapeHtml(c.label)}</text>`; }).join('');
  return `<button type="button" class="hm4-bag" onclick="hmGo('play','bag')">
      <span class="hm4-bag-h"><b>Your bag</b><span>carry, ${ydUnit()}${window.adjustOn?' · today':''}</span><span class="hm2-chev" aria-hidden="true">›</span></span>
      <svg viewBox="0 0 ${W} 52" aria-label="Carry distance of each club">
        <line x1="${X0}" y1="31" x2="${X1}" y2="31" class="hm4-axis"/>${ticks}${dots}
      </svg>
    </button>`;
}

/* ---------------- THE WAY IN: the four sections, said in a line each ---------------- */
const HM_WAYS = [
  { g:'play',     t:'Shots',    d:'Your numbers: full swing, approach, short game, putting',
    i:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>' },
  { g:'gameplan', t:'Strategy', d:'Plan every hole, then review the round',
    i:'<path d="M7 21V4"/><path d="M7 4l10 4-10 4"/><path d="M4 21h8"/>' },
  { g:'games',    t:'Games',    d:'Twelve-shot combines and on-course formats',
    i:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4"/><path d="M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4"/><path d="M8 20h8"/>' },
  { g:'diagnose', t:'Learning', d:'The Chain: from score back to the swing',
    i:'<path d="M10 14a4 4 0 0 1 0-5.6l2-2a4 4 0 0 1 5.6 5.6l-1 1"/><path d="M14 10a4 4 0 0 1 0 5.6l-2 2a4 4 0 0 1-5.6-5.6l1-1"/>' }
];
function hmWaysHTML(){
  return `<nav class="hm4-ways" aria-label="Sections">${HM_WAYS.map(w=>`<button type="button" onclick="showGroup('${w.g}');window.scrollTo&&window.scrollTo(0,0)">
      <svg viewBox="0 0 24 24" aria-hidden="true">${w.i}</svg><b>${w.t}</b><span>${w.d}</span></button>`).join('')}</nav>`;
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
  let bag=''; if(!locked){ try{ bag=hmBagHTML(); }catch(e){ console.error(e); } }
  w.innerHTML=`<div class="hm4">
      ${hmHeroHTML()}
      <div class="hm3">
        <div class="hm3-idxs">${hmIdxCard('live')}${hmIdxCard('sim')}</div>
        <div class="hm3-bag">${bag}</div>
        <div class="hm3-next">${nextHTML}</div>
        <div class="hm3-acts">${play}${plan}${sim}</div>
      </div>
      ${locked?'':hmWaysHTML()}
    </div>`;
}

Object.assign(window, { goHome, hmGo, hmPost, hmOverlay, hmRounds, hmCourse, hmBagIsYours, hmSetupItems, hmFirstName, hmGreeting,
  hmNext, hmPlanRound, hmIdxNorm, hmIdxCard, buildHome, hmLongest, hmArcClubs, hmArcSVG, hmHeroHTML, hmBagHTML, HM_WAYS, hmWaysHTML });
