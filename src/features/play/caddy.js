// PLAY: the caddy view — the hole's book page, live from where the ball is.
// Split like the rest of play/*.js; shares its globals through window (see play/core.js).
//
// The printed caddy book (features/caddybook.js) is written before the round, from the plan.
// This is the same page worked out from where the ball actually lies, at today's hole location:
//   the hole           par, length, stroke index, the plan's number, the odds from here
//   where the ball is  GPS, the last shot recorded, or a spot tapped on the diagram (which can
//                      then be recorded as the next shot)
//   the play           club, what it plays, the target, front / middle / back, the carries, the
//                      odds, and the alternatives (at the flag, the middle, a lay-up)
//   if it goes wrong   the likeliest misses of that shot and the play from each
//   your plan          the frozen plan's shots for this hole, and its note
// In a TOURNAMENT round only what the rules allow is shown: the plan made before the round, the
// note, and distances. Nothing is worked out from where the ball lies (pmStrategyAllowed).

window.pmCaddyBall = window.pmCaddyBall || null;     /* {hole, pt}: a spot tapped on the diagram */
const PM_CADDY_MISS = new Map();

/* where the ball is: a tapped spot on this hole, else the usual (GPS / last shot / tee) */
function pmCaddyPos(h){
  const r=pmRound(), B=window.pmCaddyBall;
  if(B && r && B.hole===pmHoleNum(h, r.cur)) return {pt:B.pt, src:'tapped'};
  return pmPos(h);
}
function pmCaddyClear(){ window.pmCaddyBall=null; pmRenderBody(); }
/* the tapped spot becomes the next shot on the card, as "+ On the map" would make it */
function pmCaddyRecord(){
  const h=pmHole(), e=pmCurEntry(), B=window.pmCaddyBall; if(!h||!e||!B) return;
  const S=pmShots(e); pmShotAdding(e);
  const a=pmShotAuto(h, B.pt, S.length);
  S.push({lie:a.lie||'fairway', yd:a.yd, src:'map', pt:{x:Math.round(B.pt.x), y:Math.round(B.pt.y)}});
  if(typeof pmAutoAim==='function') pmAutoAim(h, e);
  window.pmCaddyBall=null;
  pmShotsChanged(e);
  toast(`Shot ${S.length} recorded where you tapped`);
}

/* the recommendation from here, with the samples the odds and the misses need */
function pmCaddyRec(h, P, nNow){
  const onTee = h.tee && Math.hypot(P.x-h.tee.x, P.y-h.tee.y) < 3;
  if(!onTee){
    const o=pmOptimal(h, P, nNow);
    if(!o || o.blocked || !o.plan) return {blocked:o&&o.blocked};
    const b=o.plan.best;
    return { r:b, plan:o.plan, odds:o.plan.options[0].odds, into:!(b.tag==='layup'||b.tag==='full'||b.tag==='recovery') };
  }
  /* from the tee: the tee shot as the optimiser plans it, scored with its samples kept */
  const o=pmOptimal(h, P, nNow); if(!o || !o.r) return {blocked:o&&o.blocked};
  const r=stratScoreShot(h, P, o.r.aim, null, {keep:true}); if(!r||r.blocked) return {blocked:'none'};
  const par=+h.par||4;
  return { r, odds:stratOdds(h, r, 1, par), into:par<=3 };
}
function pmCaddyMisses(h, P, rec, nNow){
  if(!rec || !rec.r || typeof cbMisses!=='function') return [];
  const pin=cfPin(h)||{};
  const key=[pmHoleNum(h,(pmRound()||{}).cur||0), Math.round(P.x), Math.round(P.y), Math.round(rec.r.aim.x), Math.round(rec.r.aim.y),
             Math.round(pin.x||0), Math.round(pin.y||0), window.stratCacheEpoch||0, nNow].join('|');
  if(PM_CADDY_MISS.has(key)) return PM_CADDY_MISS.get(key);
  let out=[];
  try{ out=cbMisses(h, { r1:rec.r, line:[{from:P, aim:rec.r.aim}], par:+h.par||4, into:rec.into, nThis:nNow }); }catch(e){ console.error(e); }
  if(PM_CADDY_MISS.size>40) PM_CADDY_MISS.clear();
  PM_CADDY_MISS.set(key, out); return out;
}

/* THE TEXT of a caddy page — F/M/B, the hole location, the play, if it goes wrong — shared by the
   Play tab and the Plan page. o: {strat, pinLine, planHTML} */
function pmCaddyTextHTML(h, P, nNow, rec, misses, o){
  o=o||{}; const strat=o.strat!==false, par=+h.par||4;
  const gn=pmGreenNumbers(h, P), R=rec&&rec.r;
  const pc=x=>x==null?'—':x<0.01&&x>0?'<1':String(Math.round(x*100));
  /* ---- the text ---- */
  const sec=(t,b,cls)=>b?`<div class="pc-sec${cls?' '+cls:''}"><div class="pc-sec-h">${t}</div>${b}</div>`:'';
  const fmb = gn ? (gn.onGreen ? `<div class="pc-fmb"><span>On the green</span></div>`
      : `<div class="pc-fmb"><span>F <b>${gn.front!=null?ydNum(gn.front):'—'}</b></span><span>M <b>${ydNum(gn.mid)}</b></span><span>B <b>${gn.back!=null?ydNum(gn.back):'—'}</b></span>${gn.pin!=null?`<span>Pin <b>${ydNum(gn.pin)}</b></span>`:''}</div>`) : '';
  const pinLine = o.pinLine||'';
  let play='';
  if(R){
    const club=R.shot?`${escapeHtml(R.shot.label||'')}${R.shot.detail&&R.shot.detail!=='full swing'?` <small>${escapeHtml(R.shot.detail.split(' ')[0])}</small>`:''}`:'';
    const covers=(cfCoverNumbers(h, P, R.aim)||[]).filter(c=>c.cover>4 && !c.inside).slice(0,3);
    const target=R.vsPin || (typeof pmPlanAimTxt==='function'?pmPlanAimTxt(h, P, R.aim):'');
    const alts=(rec.plan&&rec.plan.options||[]).slice(1).map(o=>`<div class="pc-alt"><b>${escapeHtml(o.label)}</b> ${escapeHtml(o.r.shot?o.r.shot.label:'')} ${ydNum(o.r.playsYd||o.r.geoYd)} <i>${(nNow+o.r.mean).toFixed(2)} · par+ ${pc((o.odds.par||0)+(o.odds.birdie||0)+(o.odds.eagle||0))}%</i></div>`).join('');
    play = `<div class="pc-club">${club}<span>${ydNum(R.playsYd||R.geoYd)}${R.lieCost?` <i>plays</i>`:''}</span></div>
      <div class="pc-target">${escapeHtml(target)}</div>
      ${R.sig&&Math.abs(+R.sig.biasLat||0)>=1?`<div class="pc-s">allows your ${ydNum(Math.abs(R.sig.biasLat))} ${R.sig.biasLat>0?'R':'L'} miss</div>`:''}
      ${covers.map(c=>`<div class="pc-s">Carry <b>${ydNum(c.cover)}</b> over the ${escapeHtml(c.label)} <i>(${ydNum(c.starts)} to reach)</i></div>`).join('')}
      ${rec.odds&&typeof pmOddsHTML==='function'?pmOddsHTML(rec.odds,''):''}
      <div class="pc-s">${R.lieMix&&(R.lieMix.green||0)>=0.005?`green ${pc(R.lieMix.green)}% · `:''}hole <b>${(nNow+R.mean).toFixed(2)}</b></div>
      ${alts?`<div class="pc-alts">${alts}</div>`:''}`;
  } else if(strat && gn && gn.onGreen){
    play = `<div class="pc-s">On the green — ${gn.pin!=null?`${ftNum(gn.pin*3)} ${ftUnit()} to the hole`:''}</div>`;
  } else if(strat && rec && rec.blocked==='chip'){
    play = `<div class="pc-s">Inside 20 — a chip or a pitch</div>`;
  }
  const miss = (misses||[]).map(m=>{
    const head=`<b>${m.side[0].toUpperCase()+m.side.slice(1)}</b> <i>${pc(m.share)}% · ${escapeHtml(m.lie)}</i>`;
    if(m.txt) return `<div class="pc-l">${head}: ${escapeHtml(m.txt)}</div>`;
    if(m.chip) return `<div class="pc-l">${head}: up and down <b>${pc(m.odds?(m.odds.par+m.odds.birdie+m.odds.eagle):0)}%</b></div>`;
    return `<div class="pc-l">${head}: ${m.layup?'out to ':''}<b>${escapeHtml(m.club||'')}</b> ${m.yd?ydNum(m.yd):''} <i>${escapeHtml(m.target||'')}</i>${m.odds?` · par+ ${pc(m.odds.par+m.odds.birdie+m.odds.eagle)}%`:''}</div>`;
  }).join('');
  return `${fmb}${pinLine}
    ${strat ? sec(nNow===1?(par<=3?'Tee — into the green':'Tee shot'):'The play', play) : sec('Tournament round', '<div class="pc-s">Distances and your plan only — nothing is worked out from where the ball lies.</div>')}
    ${strat ? sec('If it goes wrong', miss) : ''}
    ${sec('Your plan', o.planHTML||'')}`;
}

/* ---------------- THE PAGE ---------------- */
function pmCaddyHTML(h, r){
  const pos=pmCaddyPos(h), P=pos.pt, par=+h.par||4, yu=ydUnit();
  const e=pmEntry(pmHoleNum(h,r.cur)), S=e.shots||[];
  const nNow = window.pmCaddyBall ? S.length+1
             : (()=>{ if(!S.length) return 1; const q=pmShotPt(h,S[S.length-1]); return (q && Math.hypot(P.x-q.x,P.y-q.y)*(cfYardsPerUnit(h)||1)<=PM_AIM_FROM_YD) ? S.length : S.length+1; })();
  const strat=pmStrategyAllowed();
  const gn=pmGreenNumbers(h, P);
  const plan=pmPlanFor(h);
  const len=(h.tee&&cfPin(h))?cfDistYd(h,h.tee,cfPin(h)):null;
  const live=pmLivePin(h);
  /* the recommendation (casual rounds only) */
  let rec=null, misses=[];
  if(strat && gn && !gn.onGreen){
    try{ rec=pmCaddyRec(h, P, nNow); }catch(err){ console.error(err); rec=null; }
    if(rec && rec.r) misses=pmCaddyMisses(h, P, rec, nNow);
    /* the aim on show becomes the shot's assumed aim when the next one is recorded (pmAutoAim) */
    if(rec && rec.r && !window.pmCaddyBall){
      const at=S.length?pmShotPt(h,S[S.length-1]):h.tee;
      if(at && Math.hypot(P.x-at.x,P.y-at.y)*(cfYardsPerUnit(h)||1)<=PM_AIM_FROM_YD)
        window.pmShownAim={hole:pmHoleNum(h,r.cur), k:Math.max(0,S.length-1), from:{x:at.x,y:at.y}, aim:{x:rec.r.aim.x, y:rec.r.aim.y}, src:'optimal'};
    }
  }
  const R=rec&&rec.r;
  const pc=x=>x==null?'—':x<0.01&&x>0?'<1':String(Math.round(x*100));
  const where = pos.src==='tapped' ? 'where you tapped' : pos.src==='gps' ? `GPS ±${Math.round(pos.acc)} m` : pos.src==='shot' ? `shot ${pos.n}, as recorded` : 'the tee';
  const lie = (gn&&gn.onGreen) ? 'on the green' : (P&&h.tee&&Math.hypot(P.x-h.tee.x,P.y-h.tee.y)<3) ? 'on the tee' : (CF_LIE_LABEL[cfShotLie(h,P)]||'').toLowerCase();
  /* ---- the diagram: the ball, the plan's line, the shot, your notes; tap to move the ball ---- */
  const cw=Math.round(Math.min(150, (Math.min(window.innerWidth||375, 640)-28)*0.38)), ch=Math.round(Math.max(300, Math.min(440, (window.innerHeight||812)-330)));
  const box=pmMapBox(h, P, [R&&R.aim].filter(Boolean), cw/ch);
  const ppu=cw/box.w, k=14/(30*ppu)*0.8;
  let ov='';
  if(typeof mkMarksSVG==='function') ov+=mkMarksSVG(h, k);
  if(typeof pmPlanLineSVG==='function') ov+=pmPlanLineSVG(h, ppu);
  if(R && R.from) ov+=stratShotSVG(h, R, 'O', nNow, 'compact', 'above', k);
  ov+=`<circle cx="${P.x}" cy="${P.y}" r="${(7/ppu).toFixed(1)}" fill="${pos.src==='tapped'?'#f4d47a':'#2f7dff'}" stroke="#fff" stroke-width="${(2.5/ppu).toFixed(1)}"/>`;
  const map=`<div class="pc-map" id="pm-caddy-map" style="width:${cw}px;height:${ch}px">${renderHoleSVG(h,{viewBox:box, pxW:cw, overlay:ov})}</div>`;
  const pinLine = `<div class="pc-pin">${live?'Hole location confirmed':'Hole assumed in the middle'} <button type="button" onclick="pmSetView('map');pmPinToggle(true)">⚑ ${live?'move':'set'} pin</button></div>`;
  /* the plan made before the round, for this hole */
  const planHTML = plan ? `${(plan.shots||[]).length?`<div class="pc-l">${plan.shots.map(s=>`<b>${escapeHtml(pmPlanClubTxt(s))}</b> ${ydNum(s.yd)}`).join(' → ')}</div>`:''}
      ${(()=>{ const a=pmPlanAimFrom(h,P); if(!a) return ''; const q=(plan.shots||[]).find(s=>s.aim&&Math.abs(s.aim.x-a.x)<1&&Math.abs(s.aim.y-a.y)<1); return q?`<div class="pc-s">This shot in the plan: <b>${escapeHtml(pmPlanClubTxt(q))}</b> ${ydNum(q.yd)} <i>${escapeHtml(q.aimTxt||'')}</i></div>`:''; })()}
      ${plan.note?`<div class="pc-l pc-note">“${escapeHtml(plan.note)}”</div>`:''}
      ${(()=>{ const pe=(typeof pmPlanExp==='function')?pmPlanExp(plan):plan.exp; return pe!=null?`<div class="pc-s">Planned at <b>${(+pe).toFixed(2)}</b></div>`:''; })()}` : '';
  const ballBar = window.pmCaddyBall
    ? `<div class="pc-ball tapped">Ball where you tapped <button type="button" onclick="pmCaddyRecord()">Record as shot ${S.length+1}</button><button type="button" onclick="pmCaddyClear()">Back to ${pmPos(h).src==='gps'?'GPS':'the last shot'}</button></div>`
    : `<div class="pc-ball">Ball: ${escapeHtml(where)}${lie?` · ${escapeHtml(lie)}`:''} <i>tap the diagram to move it</i></div>`;
  return `<div class="pc">
      <div class="pc-hh"><span class="pc-num">${pmHoleNum(h,r.cur)}</span>
        <span class="pc-hm">Par <b>${par}</b>${len?` · ${ydNum(len)} ${yu}`:''}${h.si?` · SI ${h.si}`:''}</span>
        <span class="pc-shot">Shot <b>${nNow}</b></span></div>
      ${ballBar}
      <div class="pc-body">
        ${map}
        <div class="pc-txt">${pmCaddyTextHTML(h, P, nNow, rec, misses, {strat, pinLine, planHTML})}</div>
      </div>
      ${strat&&R?`<p class="pm-note">The play is the next-shot model from here at ${live?'the hole you confirmed':'a hole in the middle'}, over your pattern; the odds are modelled, not measured.</p>`:''}
    </div>`;
}


/* ---------------- THE PLAN PAGE'S CADDY ----------------
   The same page on the Plan page, for rehearsing a hole before the round: the ball is where your
   Selected line puts it for the shot on screen (the tee for shot 1; then S's previous finish —
   its anchor if recorded, else its aim), the hole is the pin sheet's (else the middle), and the
   plan is this course's round plan. Worked out after the page settles and cached, never mid-drag. */
const STRAT_CADDY = new Map();
window.stratCaddyOn = !!window.stratCaddyOn;
window.stratCaddyTimer = window.stratCaddyTimer || null;
function stratToggleCaddy(){ window.stratCaddyOn=!window.stratCaddyOn; if(window.stratCaddyOn) window.stratSheetOpen=true; buildHoleOverlay(); }
function stratCaddyPanel(hole, course, n){
  if(!hole || !hole.tee) return '';
  const P = n<=1 ? {x:hole.tee.x, y:hole.tee.y} : stratBallFor(hole, 'S', n);
  if(!P) return `<div class="pc"><p class="pm-note">Shot ${n-1} has no finish yet — drag it on the map first.</p></div>`;
  const pin=cfPin(hole)||{};
  const key=[hole.num, Math.round(P.x), Math.round(P.y), Math.round(pin.x||0), Math.round(pin.y||0), n, window.stratCacheEpoch||0, stratSkillKey()].join('|');
  const par=+hole.par||4, len=cfPin(hole)?cfDistYd(hole,hole.tee,cfPin(hole)):null;
  const anc=n>1?stratAnchorAt(n-1):null;
  const where = n<=1 ? 'the tee' : anc ? `where S-${n-1} finished ⚓` : `where S-${n-1} is aimed`;
  const head=`<div class="pc-hh"><span class="pc-num">${hole.num}</span>
      <span class="pc-hm">Par <b>${par}</b>${len?` · ${ydNum(len)} ${ydUnit()}`:''}${hole.si?` · SI ${hole.si}`:''}</span>
      <span class="pc-shot">Shot <b>${n}</b></span></div>
    <div class="pc-ball">Ball: ${escapeHtml(where)} <i>drag your line on the map to move it</i></div>`;
  const done=STRAT_CADDY.get(key);
  if(!done){
    clearTimeout(window.stratCaddyTimer);
    window.stratCaddyTimer=setTimeout(()=>{
      let rec=null, misses=[];
      try{ rec=pmCaddyRec(hole, P, n); if(rec&&rec.r) misses=pmCaddyMisses(hole, P, rec, n); }catch(e){ console.error(e); }
      if(STRAT_CADDY.size>40) STRAT_CADDY.clear();
      STRAT_CADDY.set(key, {rec, misses});
      const cur=stratCurrent(); if(window.stratCaddyOn && cur && cur.hole===hole && window.stratShot.shotNum===n) buildHoleOverlay();
    }, 220);
    return `<div class="pc pc-plan">${head}<p class="pm-note">Working out the play from here…</p></div>`;
  }
  /* the hole location, and the plan for it */
  const key2=course.id||course.name, sheet=(typeof cfActiveSheet==='function')?cfActiveSheet(key2):null;
  const cut=!!(sheet && (sheet.pins||{})[String(hole.num)]);
  const pinLine=`<div class="pc-pin">${cut?`Hole from the pin sheet (${escapeHtml(sheet.name||'')})`:'Hole assumed in the middle'} <button type="button" onclick="stratPinMode(true)">⛳ ${cut?'move':'place'} pin</button></div>`;
  const pl=(typeof pmPlans==='function')?pmPlans()[pmCourseKey(course)]:null, row=pl&&pl.holes&&pl.holes[hole.num];
  const shots=row&&typeof prPlanLine==='function'?prPlanLine(row):[];
  const note=pl&&pl.notes&&pl.notes[hole.num];
  const pe=row&&typeof pmPlanExp==='function'?pmPlanExp(row):null;
  const planHTML = row ? `${shots.length?`<div class="pc-l">${shots.map(s=>`<b>${escapeHtml(pmPlanClubTxt(s))}</b> ${ydNum(s.yd)}`).join(' → ')}</div>`:''}
      ${note?`<div class="pc-l pc-note">“${escapeHtml(note)}”</div>`:''}
      ${pe!=null?`<div class="pc-s">Planned at <b>${pe.toFixed(2)}</b></div>`:''}`
    : `<div class="pc-s">No round plan for this course yet — Round plan builds one.</div>`;
  return `<div class="pc pc-plan">${head}
      <div class="pc-txt">${pmCaddyTextHTML(hole, P, n, done.rec, done.misses, {strat:true, pinLine, planHTML})}</div>
      ${done.rec&&done.rec.r?`<p class="pm-note">Your caddy for shot ${n} from ${escapeHtml(where)}: the next-shot model at ${cut?'the pin sheet’s hole':'a hole in the middle'}, over your pattern; the odds are modelled, not measured.</p>`:''}
    </div>`;
}

/* tap the diagram: the ball goes there (not recorded until you say so) */
if(!window.pmCaddyHooked){
  window.pmCaddyHooked=true;
  document.addEventListener('click', ev=>{
    const m=ev.target.closest&&ev.target.closest('#pm-caddy-map'); if(!m) return;
    const svg=m.querySelector('svg'); if(!svg) return;
    const rc=svg.getBoundingClientRect(), vb=(svg.getAttribute('viewBox')||'').split(/\s+/).map(Number); if(vb.length!==4||!rc.width) return;
    /* the drawing keeps its aspect inside the box (meet): map through the letterbox */
    const s=Math.min(rc.width/vb[2], rc.height/vb[3]), ox=rc.left+(rc.width-vb[2]*s)/2, oy=rc.top+(rc.height-vb[3]*s)/2;
    const pt={x:Math.round(vb[0]+(ev.clientX-ox)/s), y:Math.round(vb[1]+(ev.clientY-oy)/s)};
    const h=pmHole(), r=pmRound(); if(!h||!r) return;
    window.pmCaddyBall={hole:pmHoleNum(h,r.cur), pt};
    pmRenderBody();
  });
}

Object.assign(window, { pmCaddyTextHTML, STRAT_CADDY, stratToggleCaddy, stratCaddyPanel, pmCaddyPos, pmCaddyClear, pmCaddyRecord, pmCaddyRec, pmCaddyMisses, pmCaddyHTML, PM_CADDY_MISS });
