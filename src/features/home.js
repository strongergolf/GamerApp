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
//   2026-10-17 later: Mark — the flights to the LEFT column, the four section tiles removed:
//   left   your flights, "Mark's bag", the two indexes, trend tiles (scoring average, strokes gained)
//   right  Play golf, Plan a round, Play Sim Golf, then the one next thing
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
    { done:hmBagIsYours(), t:'Your clubs and distances', go:`hmGo('clubs','specs')` },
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
  /* the Handicap Index card, once set, opens the drop-down: scoring average, index trend, All rounds */
  const tog = live && v;
  return `<div class="hm3-idx${live?' live':' sim'}">
      <${tog?`button type="button" class="hm3-idx-main hm3-idx-tog${window.hmIdxOpen?' open':''}" onclick="hmIdxToggle()" aria-expanded="${!!window.hmIdxOpen}"`:'div class="hm3-idx-main"'}>
      ${tog?'<span class="hm3-idx-caret" aria-hidden="true">▾</span>':''}
        <span class="hm3-idx-k">${title}</span>
        ${v?`<span class="hm3-idx-v">${escapeHtml(hmIdxNorm(v)||v)}</span><span class="hm3-idx-src">${escapeHtml(cite||'Golfer Profile')}</span>`
           :`<span class="hm3-idx-none">Not set</span><button type="button" class="hm3-idx-set" onclick="hmGo('setup','profile')">Set it in Golfer Profile ›</button>`}
      </${tog?'button':'div'}>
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
function hmArcSVG(o){
  const F=hmArcClubs().map(f=>({label:f.c.label, type:f.c.type, carry:f.c.carry, total:f.c.total, apex:f.apex, loft:f.loft}));
  if(!F.length) return '';
  /* a phone gets a narrower canvas, so the flights keep their height instead of flattening */
  const W=(window.innerWidth||800)<720?420:480;
  return sgFlightsSVG(F, Object.assign({W, H:150, G:132, X0:22, R:30, apexPx:96, labels:true, anim:true,
    aria:'Your driver, 7-iron and highest-lofted wedge in flight'}, o||{}));
}
function hmHelloHTML(){
  const chips=[];
  if(window.adjustOn && typeof planEnvTxt==='function')
    chips.push(`<button type="button" class="hm4-chip" onclick="hmGo('play','bag')" title="Stock Shots → Environmental Adjustment">Today's air · ${escapeHtml(planEnvTxt(planEnv()))}</button>`);
  const R=hmRounds(), last=R[R.length-1];
  if(last && last.totals && last.totals.played){
    const t=last.totals, when=new Date(last.startedAt||Date.now()).toLocaleDateString([], {month:'short', day:'numeric'});
    chips.push(`<button type="button" class="hm4-chip" onclick="hmPost('all')">Last round · ${escapeHtml(last.courseName||'')} · <b>${t.strokes}</b> (${pmFmtToPar(t.strokes-t.par)}${t.played<18?` thru ${t.played}`:''}) · ${when}</button>`);
  }
  return `<section class="hm4-hello">
      <div><div class="hm4-greet">${hmGreeting()}</div>
        <div class="hm4-date">${new Date().toLocaleDateString([], {weekday:'long', month:'long', day:'numeric'})}<span class="hm4-tag">Club, Shot &amp; Swing Data</span></div></div>
      ${chips.length?`<div class="hm4-chips">${chips.join('')}</div>`:''}
    </section>`;
}
/* the flights, as the left column's first card */
function hmFlightHTML(){
  const svg=hmArcSVG(); if(!svg) return '';
  const anim = window.hmDrawn ? '' : ' hm4-anim'; window.hmDrawn=true;
  return `<div class="hm4-flights${anim}">${svg}</div>`;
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
      <span class="hm4-bag-h"><b>${hmFirstName()?escapeHtml(hmFirstName())+'’s bag':'Your bag'}</b><span>carry, ${ydUnit()}${window.adjustOn?' · today':''}</span><span class="hm2-chev" aria-hidden="true">›</span></span>
      <svg viewBox="0 0 ${W} 52" aria-label="Carry distance of each club">
        <line x1="${X0}" y1="31" x2="${X1}" y2="31" class="hm4-axis"/>${ticks}${dots}
      </svg>
    </button>`;
}

/* ---------------- TRENDS: a tile each, from the one round log ----------------
   sgLog() (sg-tracking.js) — rounds played in Play, plus any logged by hand — newest first.
   SCORING   18-hole gross scores, last 10: the average, a line, and the last 5 against the 5
             before them (lower is better).
   SG        strokes gained per round against the benchmark set in Settings (sgLead: Play rounds
             lead), the four categories summed; higher is better.
   Nothing is invented: with no rounds the tile says what will fill it. */
function hmSpark(vals, lowGood){
  const W=150, H=34, n=vals.length; if(n<2) return '';
  const mn=Math.min(...vals), mx=Math.max(...vals), rng=(mx-mn)||1;
  const pt=(v,i)=>[(i/(n-1))*W, H-4-((v-mn)/rng)*(H-8)];
  const pts=vals.map((v,i)=>pt(v,i).map(x=>x.toFixed(1)).join(',')).join(' ');
  const [lx,ly]=pt(vals[n-1], n-1);
  return `<svg class="hm4-spark" viewBox="-4 0 ${W+8} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${pts}"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="3"/></svg>`;
}
function hmTrendTile(kind){
  const L=(typeof sgLog==='function')?sgLog():[];
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
  let title, vals=[], fmt, lowGood, unit, empty;
  if(kind==='score'){
    title='Scoring average'; lowGood=true; unit='';
    vals=L.filter(r=>r.gross).slice(0,10).map(r=>+r.gross).reverse();
    fmt=v=>v.toFixed(1); empty='Finish an 18-hole round in Play and your trend starts here.';
  } else {
    const S=(typeof sgLead==='function')?sgLead():{lead:[]};
    const bench=(S.lead[0]&&S.lead[0].bench)||((typeof esCmp==='function')?esCmp().short:'');
    title='Strokes gained'; lowGood=false; unit=`per round${bench?` vs ${bench}`:''} · `;
    vals=S.lead.slice(0,10).map(r=>['ott','app','atg','putt'].reduce((a,k)=>a+(r[k]||0),0)).reverse();
    fmt=v=>(v>=0?'+':'')+v.toFixed(1); empty='Log your shots in Play and this shows what you gain or lose a round.';
  }
  if(!vals.length) return `<button type="button" class="hm4-trend empty" onclick="hmPost('all')">
      <span class="hm4-trend-k">${title}</span><span class="hm4-trend-none">${empty}</span></button>`;
  const avg=mean(vals);
  let delta='';
  if(vals.length>=6){
    const P=vals.slice(-10,-5), recent=mean(vals.slice(-5)), prior=mean(P);
    const d=recent-prior, better=lowGood?d<0:d>0, same=Math.abs(d)<0.05;
    delta=`<span class="hm4-trend-d${same?'':(better?' up':' down')}">${same?'steady':`${d>0?'▲':'▼'} ${Math.abs(d).toFixed(1)}`}<i> last 5 vs ${P.length} before</i></span>`;
  }
  return `<button type="button" class="hm4-trend" onclick="hmPost('all')">
      <span class="hm4-trend-k">${title}</span>
      <span class="hm4-trend-v">${fmt(avg)}<i>${unit}last ${vals.length} round${vals.length===1?'':'s'}</i></span>
      ${hmSpark(vals, lowGood)}
      ${delta}
    </button>`;
}
/* STROKES GAINED is the player's star profile — the SG diamond from Learning → 1 Score
   (charts.js buildSGDiamond: per-category averages per 18, the goal ring, hand-logged rounds
   dashed), drawn to fit the tile. The headline is the four summed, per round. (Mark, 2026-10-18) */
function hmSgTile(){
  const S=(typeof sgLead==='function')?sgLead():{lead:[]};
  const bench=(S.lead[0]&&S.lead[0].bench)||((typeof esCmp==='function')?esCmp().short:'');
  const tot=S.lead.map(r=>['ott','app','atg','putt'].reduce((a,k)=>a+(r[k]||0),0));
  let avg=tot.length?tot.reduce((a,b)=>a+b,0)/tot.length:null;
  const PR=(!tot.length && typeof sgPresumed==='function')?sgPresumed():null;
  if(PR) avg=Object.values(PR).reduce((a,b)=>a+b,0);
  let svg=''; try{ svg=(typeof buildSGDiamond==='function')?buildSGDiamond():''; }catch(e){ console.error(e); }
  svg=svg.replace(/\swidth="\d+"\sheight="\d+"/, '');                 /* let the tile size it */
  svg=svg.replace('viewBox="0 0 260 260"', 'viewBox="12 16 236 244"')       /* trim the spare margin */
         .replace(/<text[^>]*>Log rounds with SG data to populate<\/text>/, '');   /* the tile says it */
  return `<button type="button" class="hm4-trend hm4-sg" onclick="hmPost('all')">
      <span class="hm4-trend-k">Strokes gained</span>
      ${avg!=null?`<span class="hm4-trend-v">${avg>=0?'+':''}${avg.toFixed(1)}<i>per round${bench?` vs ${bench}`:''} · ${PR?'presumed from your area handicaps':`last ${tot.length} round${tot.length===1?'':'s'}`}</i></span>`
                 :`<span class="hm4-trend-none">Log your shots in Play and this fills in, category by category.</span>`}
      <span class="hm4-diamond">${svg}</span>
    </button>`;
}
/* THE HANDICAP DROP-DOWN (Mark, 2026-10-18: scoring average off Home, under the Handicap Index
   instead): your scoring average and its line, your index over time (STATE.hcpHistory, the
   snapshots Golfer Profile keeps), and the way to the full picture — Post-Round → All rounds. */
function hmIdxToggle(){ window.hmIdxOpen=!window.hmIdxOpen; buildHome(); }
function hmIdxTrendHTML(){
  const H=(STATE.hcpHistory||[]).slice().sort((a,b)=>a.date<b.date?-1:1)
    .map(h=>({date:h.date, v:(typeof parseHcp==='function')?parseHcp(h.hcp):parseFloat(h.hcp)})).filter(h=>isFinite(h.v)).slice(-12);
  const fmtH=v=>v<0?`+${Math.abs(v).toFixed(1)}`:v.toFixed(1);
  const fmtD=d=>new Date(d+'T12:00').toLocaleDateString([], {month:'short', day:'numeric', year:'2-digit'});
  const idx = H.length>=2
    ? `<div class="hm4-trend hm4-idxtrend"><span class="hm4-trend-k">Index trend</span>
        <span class="hm4-trend-v">${fmtH(H[H.length-1].v)}<i>from ${fmtH(H[0].v)} on ${fmtD(H[0].date)} · ${H.length} updates</i></span>
        ${hmSpark(H.map(h=>h.v), true)}</div>`
    : `<div class="hm4-trend empty hm4-idxtrend"><span class="hm4-trend-k">Index trend</span><span class="hm4-trend-none">Each time you update your index in Golfer Profile it is kept here, so the line builds as it changes.</span></div>`;
  return idx;
}
function hmTrendsHTML(){ return `<div class="hm4-trends">${hmSgTile()}</div>`; }

/* ---------------- THE PAGE: six doors (Mark, 2026-10-24) ----------------
   The greeting, then two columns of three big buttons — sized so the whole page fits one phone
   screen without scrolling (the rule for Home and every page after it, where it can be kept):
     Your Shots   your three flights            → Shots (Stock Shots, Approach, Short Game, Putting)
     Your Clubs   your bag as bars, by carry    → Settings → My Clubs
     Your Stats   your strokes-gained star      → Your Stats
     Your Scores  Handicap Index → Post-Round (All rounds); Sim Index → Play Sim Golf
     Play Golf    GPS, caddy, tracking          → the Play Golf section (a round open: straight back in)
     Practice     combines, routines, learning  → the Practice Golf section
   Settings is the gear in the header; the logo comes back here. */

/* THE TWO ICONS, in the logo's three colours (Mark, 2026-10-25):
   PLAY      the three flights — driver from far back, iron from mid-range, wedge from close — all finishing at the flag
   PRACTICE  a target, coloured like a dartboard's rings: green outside, blue, pink inside, the ink bull */
const HM_ICON_PLAY = `<svg class="hm6-icon" viewBox="0 0 64 48" aria-hidden="true">
    <line x1="2" y1="42" x2="62" y2="42" class="hm6-i-ground"/>
    <path d="M2 42 C 26 34 34 8 47 41" class="hm6-i-f hm4-t-wood"/>
    <path d="M17 42 C 32 30 38 12 48.5 41" class="hm6-i-f hm4-t-iron"/>
    <path d="M33 42 C 38 26 43 14 50 41" class="hm6-i-f hm4-t-wedge"/>
    <line x1="52" y1="41" x2="52" y2="8" class="hm6-i-pole"/>
    <path d="M52 8 L62 12 L52 16 Z" class="hm6-i-flag"/>
    <ellipse cx="52" cy="42" rx="4" ry="1.6" class="hm6-i-cup"/>
  </svg>`;
const HM_ICON_PRACTICE = `<svg class="hm6-icon" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="20" class="hm6-i-ring hm4-t-wedge"/>
    <circle cx="24" cy="24" r="13.5" class="hm6-i-ring hm4-t-iron"/>
    <circle cx="24" cy="24" r="7" class="hm6-i-ring hm4-t-wood"/>
    <circle cx="24" cy="24" r="2.6" class="hm6-i-bull"/>
  </svg>`;
/* jump to a section of Help & FAQ: around | faq | numbers | glossary | rules */
function helpGo(sec){
  showGroupPage('setup','help');
  setTimeout(()=>{ const el=document.getElementById('help-'+sec); if(el) el.scrollIntoView({block:'start'}); }, 0);
}

/* THE GREETING, with the player in it as a switch (Mark, 2026-10-25): "Good morning, Mark ▾" —
   one tap lists the players on this device; picking one reloads as them (storage.js psSwitch). */
function hmHelloWhoHTML(){
  const h=new Date().getHours(), part=h<5?'evening':h<12?'morning':h<18?'afternoon':'evening';
  const P=(typeof psProfiles==='function')?psProfiles():[], cur=(typeof psActive==='function')?psActive():'default';
  const nm=hmFirstName() || ((typeof psActiveName==='function')?psActiveName():'') || 'golfer';
  const menu=window.hmWhoOpen?`<div class="hm6-who-menu" role="menu">
      ${P.map(p=>`<button type="button" role="menuitem" class="${p.id===cur?'on':''}" onclick="${p.id===cur?'hmWhoToggle()':`psSwitch('${p.id}')`}">${escapeHtml(psNameOf(p))}${p.id===cur?' <i>✓</i>':''}</button>`).join('')}
      <button type="button" role="menuitem" class="add" onclick="hmWhoToggle();psNewProfile()">+ Add a player</button>
    </div>`:'';
  return `<div class="hm6-hello">Good ${part}, <span class="hm6-who-wrap"><button type="button" class="hm6-who" onclick="hmWhoToggle()" aria-haspopup="menu" aria-expanded="${!!window.hmWhoOpen}" title="Switch player">${escapeHtml(nm)}<span class="hm6-who-caret" aria-hidden="true">▾</span></button>${menu}</span></div>`;
}
function hmWhoToggle(){ window.hmWhoOpen=!window.hmWhoOpen; buildHome(); }
/* THE FOOTER: one quiet line — is my data safe, where's help, which version. Backup age is the
   point of it (Mark: data lives on the phone): cloud sync when it is on, else the last backup
   file, flagged once it is over two weeks old or never made. */
function hmFooterHTML(){
  const ago=t=>{ const d=(Date.now()-t)/864e5; return d<1/24?'just now':d<1?`${Math.round(d*24)} h ago`:d<2?'yesterday':`${Math.round(d)} days ago`; };
  let safe, warn=false;
  const C=window.sgCloud;
  if(C && C.status==='synced' && C.lastSync) safe=`Cloud synced ${ago(C.lastSync)}`;
  else {
    let t=0; try{ t=+localStorage.getItem('sg_backup:'+((typeof psActive==='function')?psActive():'default'))||0; }catch(_){}
    safe = t ? `Backed up ${ago(t)}` : 'Not backed up yet';
    warn = !t || (Date.now()-t)>14*864e5;
  }
  const ver=(typeof __APP_VER__!=='undefined')?__APP_VER__:'';
  return `<footer class="hm6-foot">
      <button type="button" class="${warn?'warn':''}" onclick="hmGo('setup','reference')" title="App & Data Settings → Backup">${warn?'⚠ ':''}${safe}</button>
      <span aria-hidden="true">·</span>
      <button type="button" onclick="helpGo('around')">Help &amp; FAQ</button>
      ${ver?`<span aria-hidden="true">·</span><span class="hm6-ver">v${ver}</span>`:''}
    </footer>`;
}

/* YOUR CLUBS: every club as a bar, its height its carry as it plays today, coloured by type */
function hmClubsSVG(){
  const C=((typeof aimClubs==='function')?aimClubs():[]).filter(c=>c.carry>0).sort((a,b)=>b.carry-a.carry);
  if(!C.length) return '';
  const n=C.length, W=200, H=80, top=6, base=64, gap=W/n, bw=Math.max(3, Math.min(9, gap*0.42)), max=C[0].carry;
  return `<svg class="hm6-clubs" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax meet" aria-label="Carry of each club">
      <line x1="0" y1="${base}" x2="${W}" y2="${base}" class="hm4-axis"/>
      ${C.map((c,i)=>{ const x=gap*(i+0.5), h=(base-top)*c.carry/max;
        return `<rect x="${(x-bw/2).toFixed(1)}" y="${(base-h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${(bw/2).toFixed(1)}" class="hm4-t-${c.type}"><title>${escapeHtml(c.label)} · ${ydNum(c.carry)} carry</title></rect>
          <text x="${x.toFixed(1)}" y="${base+12}" text-anchor="middle" class="hm6-clubs-t hm4-t-${c.type}">${escapeHtml(c.label)}</text>`; }).join('')}
    </svg>`;
}
/* YOUR STATS: the star profile as a picture — the shape and its dots, no words */
function hmStarSVG(){
  let svg=''; try{ svg=(typeof buildSGDiamond==='function')?buildSGDiamond():''; }catch(e){ return ''; }
  /* cropped to the outer ring (±90 at 45°: 66–194) with the axis ends just past it, so the
     star fills its tile edge to edge (Mark) */
  return svg.replace(/\swidth="\d+"\sheight="\d+"/, '').replace('viewBox="0 0 260 260"', 'viewBox="60 60 140 140"')
            .replace(/<text[\s\S]*?<\/text>/g, '').replace('class="sg-diamond-svg"', 'class="sg-diamond-svg hm6-star"');
}
/* YOUR SCORES: the two indexes, each a door */
function hmScoreLine(k){
  const P=STATE.profile||{}, live=k==='live';
  const v=String(live?(P.handicap||''):(P.simIndex||'')).trim(), src=live?(P.hcpService||''):(P.simSrc||'');
  return `<button type="button" class="hm6-score" onclick="scGo('${live?'golfcanada':'trackman'}')">
      <span class="hm6-score-k">${live?'Handicap':'Sim'}<br>Index</span>
      <span class="hm6-score-v${v?'':' none'}">${v?escapeHtml(hmIdxNorm(v)||v):'Not set'}</span>
      <span class="hm6-score-s">${escapeHtml(src || (live?'Your rounds':'Sim golf'))} ›</span></button>`;
}
function buildHome(){
  const w=document.getElementById('home-wrap'); if(!w) return;
  const r=(typeof pmRound==='function')?pmRound():null;
  const locked=!!(r&&r.tournament&&r.tournament.on);
  let playSub='GPS · Caddy · Tracking', playGo="showGroup('gameplan');window.scrollTo&&window.scrollTo(0,0)", live='';
  if(r){
    const hs=pmHoles(), h=hs[Math.min(r.cur,hs.length-1)], t=pmTotals();
    playSub=`Resume · Hole ${h?pmHoleNum(h,r.cur):''}${t&&t.played?` · ${pmFmtToPar(t.toPar)}`:''}`; playGo='pmOpen()'; live=' live';
  }
  const play=`<button type="button" class="hm6-b hm6-play${live}" onclick="${playGo}">
      <span class="hm6-ico">${HM_ICON_PLAY}</span>
      <span class="hm6-t">Play Golf</span><span class="hm6-s">${r?'<span class="pm-dot"></span>':''}${playSub}</span></button>`;
  if(locked){ w.innerHTML=`<div class="hm6-wrap"><div class="hm6-hello">${hmGreeting()}</div><div class="hm6">${play}</div></div>`; return; }
  let flights=''; try{ const anim=!window.hmDrawn; window.hmDrawn=true; flights=hmArcSVG({anim, labels:false, cls:'hm6-flights'+(anim?' hm4-anim':'')}); }catch(e){ console.error(e); }
  let clubs='', star=''; try{ clubs=hmClubsSVG(); }catch(e){} try{ star=hmStarSVG(); }catch(e){}
  const air = window.adjustOn && typeof planEnvTxt==='function' ? escapeHtml(planEnvTxt(planEnv()).replace(/^.*· /,'')) : '';
  w.innerHTML=`<div class="hm6-wrap">
      ${hmHelloWhoHTML()}
      <div class="hm6">
        <button type="button" class="hm6-b" onclick="hmGo('play','bag')">
          <span class="hm6-vis">${flights}</span>
          <span class="hm6-t">Your Shots</span><span class="hm6-s">${air?`Today: ${air}`:'Stock Shots · Approaches · Short Game · Putting'}</span></button>
        <button type="button" class="hm6-b" onclick="hmGo('clubs','specs')">
          <span class="hm6-vis">${clubs}</span>
          <span class="hm6-t">Your Clubs</span><span class="hm6-s">Gamers &amp; Backups' Specs</span></button>
        <button type="button" class="hm6-b" onclick="showGroup('stats');window.scrollTo&&window.scrollTo(0,0)">
          <span class="hm6-vis">${star}</span>
          <span class="hm6-t">Your Stats</span><span class="hm6-s">Trad Stats · Strokes Gained · Analytics</span></button>
        <div class="hm6-b hm6-scores">
          <span class="hm6-t">Your Scores<span class="hm6-tri" aria-hidden="true"><i class="hm4-t-wood"></i><i class="hm4-t-iron"></i><i class="hm4-t-wedge"></i></span></span>
          <span class="hm6-scorecols">${hmScoreLine('live')}${hmScoreLine('sim')}</span>
        </div>
        ${play}
        <button type="button" class="hm6-b hm6-prac" onclick="showGroup('games');window.scrollTo&&window.scrollTo(0,0)" data-last>
          <span class="hm6-ico">${HM_ICON_PRACTICE}</span>
          <span class="hm6-t">Practice Golf</span><span class="hm6-s">Games · Combines · Routines · Learning</span></button>
      </div>
      ${hmFooterHTML()}
    </div>`;
}

/* ---------------- PLAY GOLF → Play: the doors the tabs do not hold ----------------
   The Play Golf section's first tab. Its tabs are the round arc (Plan · Pre-Shot · Post-Shot ·
   Post-Round); everything else about playing is a door here. */
function buildGolfHome(){
  const w=document.getElementById('golfhome-wrap'); if(!w) return;
  const r=(typeof pmRound==='function')?pmRound():null;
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
        <span class="hm2-play-t">Start a round <span class="hm2-arrow">→</span></span>
        <span class="hm2-play-d">GPS distances, the hole, your caddy, your card</span></button>`;
  }
  const C=hmCourse();
  let planSub='Choose a course and plan every hole';
  if(C && typeof pmPlans==='function'){
    const pl=pmPlans()[pmCourseKey(C.c)], t=pl&&typeof pmPlanTotal==='function'?pmPlanTotal(pl):null;
    planSub = `${escapeHtml(C.c.name)} · ${t&&t.n?`plan plays ${t.exp.toFixed(1)}`:'no plan yet'}`;
  }
  const btn=(t,d,go)=>`<button type="button" class="hm3-btn" onclick="${go}"><span class="hm3-btn-t">${t}</span><span class="hm3-btn-d">${d}</span><span class="hm2-chev" aria-hidden="true">›</span></button>`;
  w.innerHTML=`<div class="gh">
      ${play}
      <div class="gh-grid">
        ${btn('Plan a round', planSub, `hmPlanRound(${C?C.i:0})`)}
        ${btn('Caddy book', 'Print the plan as a pocket yardage book', C?`cbPrintCaddyBook(STATE.courses[${C.i}],{pdf:true})`:`hmPlanRound(0)`)}
        ${btn('Play Sim Golf', 'TrackMan sessions, Sim Round, bay games', 'simOpen()')}
        ${btn('On-Course Games', 'Skins, Nassau and other formats', "hmGo('gameplan','rgames')")}
      </div>
    </div>`;
}

/* ---------------- PRACTICE GOLF → Routines: the practice plan, on a page of its own ---------------- */
function buildRoutines(){
  const w=document.getElementById('routines-wrap'); if(!w) return;
  let plan=''; try{ plan=(typeof rdPlanHTML==='function')?rdPlanHTML():''; }catch(e){ console.error(e); }
  w.innerHTML=`${plan}
    <button type="button" class="hm4-idxlink" onclick="hmGo('gameplan','preshot')">Your pre-shot routine: plan the shot, then execute it the same way every time<span class="hm2-chev" aria-hidden="true">›</span></button>`;
}

Object.assign(window, { goHome, hmGo, hmPost, hmOverlay, hmRounds, hmCourse, hmBagIsYours, hmSetupItems, hmFirstName, hmGreeting,
  hmNext, hmPlanRound, hmIdxNorm, hmIdxCard, buildHome, hmLongest, hmArcClubs, hmArcSVG, hmHelloHTML, hmFlightHTML, hmBagHTML, hmSpark, hmTrendTile, hmSgTile, hmTrendsHTML, hmIdxToggle, hmIdxTrendHTML, hmClubsSVG, hmStarSVG, hmScoreLine, hmHelloWhoHTML, hmWhoToggle, hmFooterHTML, buildGolfHome, buildRoutines, HM_ICON_PLAY, HM_ICON_PRACTICE, helpGo });
