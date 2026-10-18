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
function hmArcSVG(){
  const F=hmArcClubs(); if(!F.length) return '';
  /* a phone gets a narrower canvas, so the flights keep their height instead of flattening */
  const W=(window.innerWidth||800)<720?420:480, G=132, X0=22, span=W-X0-30;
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
  const avg=tot.length?tot.reduce((a,b)=>a+b,0)/tot.length:null;
  let svg=''; try{ svg=(typeof buildSGDiamond==='function')?buildSGDiamond():''; }catch(e){ console.error(e); }
  svg=svg.replace(/\swidth="\d+"\sheight="\d+"/, '');                 /* let the tile size it */
  svg=svg.replace('viewBox="0 0 260 260"', 'viewBox="12 16 236 244"')       /* trim the spare margin */
         .replace(/<text[^>]*>Log rounds with SG data to populate<\/text>/, '');   /* the tile says it */
  return `<button type="button" class="hm4-trend hm4-sg" onclick="hmPost('all')">
      <span class="hm4-trend-k">Strokes gained</span>
      ${avg!=null?`<span class="hm4-trend-v">${avg>=0?'+':''}${avg.toFixed(1)}<i>per round${bench?` vs ${bench}`:''} · last ${tot.length} round${tot.length===1?'':'s'}</i></span>`
                 :`<span class="hm4-trend-none">Log your shots in Play and this fills in, category by category.</span>`}
      <span class="hm4-diamond">${svg}</span>
    </button>`;
}
/* THE HANDICAP DROP-DOWN (Mark, 2026-10-18: scoring average off Home, under the Handicap Index
   instead): your scoring average and its line, your index over time (STATE.hcpHistory, the
   snapshots Golfer Profile keeps), and the way to the full picture — Post-Round → All rounds. */
function hmIdxToggle(){ window.hmIdxOpen=!window.hmIdxOpen; buildHome(); }
function hmIdxPanelHTML(){
  if(!window.hmIdxOpen) return '';
  const H=(STATE.hcpHistory||[]).slice().sort((a,b)=>a.date<b.date?-1:1)
    .map(h=>({date:h.date, v:(typeof parseHcp==='function')?parseHcp(h.hcp):parseFloat(h.hcp)})).filter(h=>isFinite(h.v)).slice(-12);
  const fmtH=v=>v<0?`+${Math.abs(v).toFixed(1)}`:v.toFixed(1);
  const fmtD=d=>new Date(d+'T12:00').toLocaleDateString([], {month:'short', day:'numeric', year:'2-digit'});
  const idx = H.length>=2
    ? `<div class="hm4-trend hm4-idxtrend"><span class="hm4-trend-k">Index trend</span>
        <span class="hm4-trend-v">${fmtH(H[H.length-1].v)}<i>from ${fmtH(H[0].v)} on ${fmtD(H[0].date)} · ${H.length} updates</i></span>
        ${hmSpark(H.map(h=>h.v), true)}</div>`
    : `<div class="hm4-trend empty hm4-idxtrend"><span class="hm4-trend-k">Index trend</span><span class="hm4-trend-none">Each time you update your index in Golfer Profile it is kept here, so the line builds as it changes.</span></div>`;
  return `<div class="hm4-idxpanel">
      ${hmTrendTile('score')}
      ${idx}
      <button type="button" class="hm4-idxlink" onclick="hmPost('all')">All rounds: scores, strokes gained, your index estimate<span class="hm2-chev" aria-hidden="true">›</span></button>
    </div>`;
}
function hmTrendsHTML(){ return `<div class="hm4-trends">${hmSgTile()}</div>`; }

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
  let bag='', trends='';
  if(!locked){ try{ bag=hmBagHTML(); }catch(e){ console.error(e); } try{ trends=hmTrendsHTML(); }catch(e){ console.error(e); } }
  /* two columns: left is you (your flights, your bag, your indexes, your trends); right is
     what to do (Play, Plan, Sim, then the one next thing). A phone interleaves them: the
     flights, then the buttons, then the rest (see .hm5 in styles.css). */
  w.innerHTML=`<div class="hm4">
      ${hmHelloHTML()}
      <div class="hm5">
        <div class="hm5-col hm5-l">
          <div class="hm5-flight">${hmFlightHTML()}</div>
          <div class="hm5-bag">${bag}</div>
          <div class="hm5-idxs hm3-idxs">${hmIdxCard('live')}${hmIdxCard('sim')}</div>
          ${window.hmIdxOpen&&!locked?`<div class="hm5-idxp">${hmIdxPanelHTML()}</div>`:''}
          <div class="hm5-trends">${trends}</div>
        </div>
        <div class="hm5-col hm5-r">
          <div class="hm5-acts">${play}${plan}${sim}</div>
          <div class="hm5-next">${nextHTML}</div>
        </div>
      </div>
    </div>`;
}

Object.assign(window, { goHome, hmGo, hmPost, hmOverlay, hmRounds, hmCourse, hmBagIsYours, hmSetupItems, hmFirstName, hmGreeting,
  hmNext, hmPlanRound, hmIdxNorm, hmIdxCard, buildHome, hmLongest, hmArcClubs, hmArcSVG, hmHelloHTML, hmFlightHTML, hmBagHTML, hmSpark, hmTrendTile, hmSgTile, hmTrendsHTML, hmIdxToggle, hmIdxPanelHTML });
