// features/stats.js — YOUR STATS (Mark, 2026-10-25): four pages, from Home's Your Stats door.
//
//   Strokes Gained     the star profile (charts.js buildSGDiamond, a presumed shape until rounds
//                      measure it) and the per-category averages and trends (sg-tracking.js)
//   Traditional Stats  fairways, greens, putts a round, driving distance, up & down, scoring
//                      average — from the rounds played in Play, beside the profile's typical figures
//   Scores             the scores behind each index: Golf Canada (the Handicap Index) and TrackMan
//                      (the Sim Index), each with a link out to its own site, and our own index
//                      calculated from them
//   Analytics          StrongerGolf Analytics: where it starts, what it will measure
//
// THE SCORES LEDGER. Neither Golf Canada nor TrackMan offers a way in for an app (Golf Canada has
// no public API; TrackMan's portal is sign-in only), so a score reaches us one of two ways:
// played here in Play (its differential from whs.js), or added by hand (STATE.scores: one record
// a score, {id, src:'golfcanada'|'trackman', date, course, gross, rating, slope}). The adjusted
// gross is the one to type — the number Golf Canada posts after net double bogey.

/* ---------------- STROKES GAINED ---------------- */
function buildStats(){
  const w=document.getElementById('stats-wrap'); if(!w) return;
  let sg='', more='';
  try{ sg=hmSgTile(); }catch(e){ console.error(e); }
  try{ const S=(typeof sgLead==='function')?sgLead():{lead:[]}; if(S.lead.length && typeof sgSummaryHtml==='function') more=sgSummaryHtml(); }catch(e){ console.error(e); }
  w.innerHTML=`<div class="st-grid">
      <div class="st-col">${sg}</div>
      <div class="st-col">${more || `<div class="hm4-trend empty"><span class="hm4-trend-k">By part of the game</span><span class="hm4-trend-none">Each category's average and its trend fill in here as you log rounds shot by shot in Play.</span></div>`}
        <button type="button" class="hm4-idxlink" onclick="hmPost('all')">All rounds: every round's strokes gained, and where they went<span class="hm2-chev" aria-hidden="true">›</span></button>
      </div>
    </div>
    ${sgBucketsHTML()}`;
}

/* ---------------- STROKES GAINED BY DISTANCE & LIE (Mark, 2026-10-29) ----------------
   Every shot logged in Play (rounds.js rdRound: its lie, its distance, its category and its
   strokes gained against the benchmark in Settings), grouped into bands:
     off the tee   par 4 · par 5
     approach      50–100 · 100–150 · 150–200 · 200+ yd, from fairway (and a par 3's tee), rough,
                   sand, recovery
     around green  under 20 · 20–50 yd, from fairway, rough, sand, recovery
     putting       0–3 · 3–6 · 6–10 · 10–20 · 20+ ft
   Each cell: strokes gained a shot, how many shots, and what the band is worth a round (its total
   over the holes measured, scaled to 18). A band with fewer than SGB_MIN shots is shown, greyed,
   and left out of the headline: a handful of shots is a guess. DataGolf's approach-skill buckets
   are the inspiration; the numbers here are yours against your own benchmark. */
const SGB_MIN = 5;
const SGB_APP = [[50,100],[100,150],[150,200],[200,Infinity]];
const SGB_ARG = [[0,20],[20,50]];
const SGB_PUTT_FT = [[0,3],[3,6],[6,10],[10,20],[20,Infinity]];
const SGB_LIES = [['fairway','Fairway'],['rough','Rough'],['sand','Sand'],['recovery','Trouble']];
function sgBuckets(){
  const bench=(typeof esCmp==='function')?esCmp():{hcp:0, short:'scratch'};
  const R=(typeof rdAll==='function'?rdAll():[]).slice().sort((a,b)=>(b.startedAt||0)-(a.startedAt||0)).slice(0,ST_ROUNDS);
  const cells={}; let holes=0, rounds=0;
  const add=(key, sg)=>{ const c=cells[key]=cells[key]||{n:0, sg:0}; c.n++; c.sg+=sg; };
  const band=(B, v)=>B.findIndex(([a,b])=>v>=a && v<b);
  R.forEach(r=>{ let D; try{ D=rdRound(r, bench); }catch(_){ return; } if(!D.sgHoles) return; holes+=D.sgHoles; rounds++;
    D.shots.forEach(s=>{
      if(s.cat==='ott'){ add('ott|'+(s.par>=5?'p5':'p4'), s.sg); return; }
      if(s.cat==='putt'){ const i=band(SGB_PUTT_FT, s.yd*3); if(i>=0) add('putt|'+i, s.sg); return; }
      const lie = s.lie==='tee' ? 'fairway' : s.lie;          /* a par 3's tee shot is an approach from a perfect lie */
      if(s.cat==='app'){ const i=band(SGB_APP, s.yd); if(i>=0) add(`app|${i}|${lie}`, s.sg); return; }
      if(s.cat==='arg'){ const i=band(SGB_ARG, s.yd); if(i>=0) add(`arg|${i}|${lie}`, s.sg); }
    }); });
  const k=holes?18/holes:0;
  Object.values(cells).forEach(c=>{ c.per=c.sg/c.n; c.round=c.sg*k; });
  return {cells, holes, rounds, bench};
}
function sgBucketsHTML(){
  let B; try{ B=sgBuckets(); }catch(e){ console.error(e); return ''; }
  const head=`<div class="sgb-h"><h3>Strokes gained by distance &amp; lie</h3><span>${B.rounds?`${B.rounds} round${B.rounds===1?'':'s'} · ${B.holes} holes · vs ${escapeHtml(B.bench.short||'')}`:'from your Play rounds'}</span></div>`;
  if(!B.holes) return `<section class="sgb" id="sg-buckets">${head}
      <p class="pm-note">Fills in from rounds logged shot by shot in Play — every shot's lie and distance — grouped into the bands below. Until then, nothing is shown: these are your numbers or nothing.</p></section>`;
  const sgf=v=>`${v>=0?'+':''}${v.toFixed(2)}`;
  const cell=(key, lbl)=>{ const c=B.cells[key];
    if(!c) return `<td class="sgb-c sgb-none">${lbl?`<i>${lbl}</i>`:''}—</td>`;
    const thin=c.n<SGB_MIN, a=Math.min(1, Math.abs(c.round)/0.6);
    const bg=thin?'':`background:${c.round>=0?`rgba(0,133,63,${(0.08+0.32*a).toFixed(2)})`:`rgba(217,96,112,${(0.08+0.32*a).toFixed(2)})`}`;
    return `<td class="sgb-c${thin?' thin':''}" style="${bg}" title="${c.n} shot${c.n===1?'':'s'} · ${sgf(c.per)} a shot · ${sgf(c.round)} a round">
        ${lbl?`<i>${lbl}</i>`:''}<b>${sgf(c.round)}</b><span>${sgf(c.per)}/shot · ${c.n}</span></td>`; };
  const yb=([a,b])=>b===Infinity?`${ydNum(a)}+`:`${ydNum(a)}–${ydNum(b)}`;
  const fb=([a,b])=>b===Infinity?`${ftNum(a)}+`:`${ftNum(a)}–${ftNum(b)}`;
  const grid=(cat, bands, fmt, unit)=>`<table class="sgb-t"><thead><tr><th>${unit}</th>${SGB_LIES.map(([,l])=>`<th>${l}</th>`).join('')}</tr></thead><tbody>
      ${bands.map((bd,i)=>`<tr><th>${fmt(bd)}</th>${SGB_LIES.map(([lk])=>cell(`${cat}|${i}|${lk}`)).join('')}</tr>`).join('')}</tbody></table>`;
  /* the headline: the band costing most a round, and the one gaining most — only bands with enough shots */
  const ok=Object.entries(B.cells).filter(([,c])=>c.n>=SGB_MIN);
  const name=key=>{ const [cat,i,lie]=key.split('|'), L=(SGB_LIES.find(x=>x[0]===lie)||[])[1];
    if(cat==='ott') return `Off the tee, par ${i==='p5'?5:4}s`;
    if(cat==='putt') return `Putts ${fb(SGB_PUTT_FT[+i])} ${ftUnit()}`;
    return `${cat==='app'?'Approaches':'Around the green'} ${yb((cat==='app'?SGB_APP:SGB_ARG)[+i])} ${ydUnit()}${L?` from the ${L.toLowerCase()}`:''}`; };
  let lead='';
  if(ok.length){
    const worst=ok.slice().sort((a,b)=>a[1].round-b[1].round)[0], best=ok.slice().sort((a,b)=>b[1].round-a[1].round)[0];
    lead=`<div class="sgb-lead">
        ${worst[1].round<0?`<div class="sgb-leak"><span>Biggest leak</span><b>${name(worst[0])}</b><i>${sgf(worst[1].round)} a round · ${sgf(worst[1].per)} a shot over ${worst[1].n}</i></div>`:''}
        ${best[1].round>0?`<div class="sgb-best"><span>Best band</span><b>${name(best[0])}</b><i>${sgf(best[1].round)} a round · ${sgf(best[1].per)} a shot over ${best[1].n}</i></div>`:''}
      </div>`;
  }
  return `<section class="sgb" id="sg-buckets">${head}${lead}
      <div class="sgb-grid">
        <div class="sgb-blk"><h4>Off the tee</h4><table class="sgb-t"><tbody><tr>${cell('ott|p4','Par 4s')}${cell('ott|p5','Par 5s')}</tr></tbody></table></div>
        <div class="sgb-blk"><h4>Putting <small>${ftUnit()}</small></h4><table class="sgb-t"><tbody><tr>${SGB_PUTT_FT.map((bd,i)=>cell('putt|'+i, fb(bd))).join('')}</tr></tbody></table></div>
        <div class="sgb-blk sgb-wide"><h4>Approach <small>${ydUnit()}</small></h4>${grid('app', SGB_APP, yb, ydUnit())}</div>
        <div class="sgb-blk sgb-wide"><h4>Around the green <small>${ydUnit()}</small></h4>${grid('arg', SGB_ARG, yb, ydUnit())}</div>
      </div>
      <p class="pm-note">Big number: strokes gained a round in that band (green gains, pink loses). Under it: a shot, and how many shots. Grey bands have fewer than ${SGB_MIN} shots — shown, not trusted. A par 3's tee shot counts as an approach from the fairway.</p>
    </section>`;
}

/* ---------------- TRADITIONAL STATS ---------------- */
const ST_ROUNDS = 20;            /* the most recent rounds the stats are taken over */
/* Driving distance, per drive on a par 4 or 5: tee to where the second shot was played, in a
   straight line on the hole's own map; without a map position, the drop in distance to the pin.
   A penalty off the tee, or a drive outside 80–420 yd (a mis-tap), is left out. */
function stDrives(R){
  const out=[];
  R.forEach(r=>{
    const c=(STATE.courses||[]).find(x=>(x.id||x.name)===r.courseKey); if(!c) return;
    (c.holes||[]).forEach((h,i)=>{
      if((+h.par||4)<4) return;
      const e=(r.holes||{})[pmHoleNum(h,i)], S=e&&e.shots; if(!S||S.length<2||S[0].pen) return;
      const ypu=cfYardsPerUnit(h), sp=(typeof pmShotPt==='function')?pmShotPt:(()=>null);
      const p0=sp(h,S[0])||h.tee, p1=sp(h,S[1]);
      let d=null;
      if(p0&&p1&&ypu) d=Math.hypot(p1.x-p0.x, p1.y-p0.y)*ypu;
      else if(S[0].yd!=null&&S[1].yd!=null) d=S[0].yd-S[1].yd;
      if(d!=null && d>80 && d<420) out.push(d);
    });
  });
  return out;
}
function stTrad(){
  const R=(typeof rdAll==='function'?rdAll():[]).slice().sort((a,b)=>(b.startedAt||0)-(a.startedAt||0)).slice(0,ST_ROUNDS);
  const T={n:0, fir:0, firA:0, gir:0, girA:0, putts:0, ph:0, ud:0, udA:0};
  R.forEach(r=>{ const t=r.totals; if(!t||!t.played) return; T.n++;
    T.fir+=t.fir||0; T.firA+=t.firAtt||0; T.gir+=t.gir||0; T.girA+=t.girAtt||0;
    T.putts+=t.putts||0; T.ph+=t.puttHoles||0; T.ud+=t.udMade||0; T.udA+=t.udAtt||0; });
  const D=stDrives(R);
  return { n:T.n,
    fir: T.firA?T.fir/T.firA:null, firA:T.firA,
    gir: T.girA?T.gir/T.girA:null, girA:T.girA,
    putts: T.ph?T.putts/T.ph*18:null, ph:T.ph,
    ud: T.udA?T.ud/T.udA:null, udA:T.udA,
    drive: D.length?D.reduce((a,b)=>a+b,0)/D.length:null, driveN:D.length };
}
function buildTradStats(){
  const w=document.getElementById('tradstats-wrap'); if(!w) return;
  const T=stTrad(), pf=STATE.profile||{};
  const pc=v=>`${Math.round(v*100)}%`;
  const drv=(STATE.clubs||[]).find(c=>c.type==='wood'&&/^d/i.test(c.label||'')), dp=drv&&typeof perf==='function'?perf(drv.id):null;
  const tile=(k, v, sub, prof)=>`<div class="hm4-trend st-tile"><span class="hm4-trend-k">${k}</span>
      <span class="hm4-trend-v">${v!=null?v:'—'}<i>${sub}</i></span>${prof?`<span class="st-prof">${prof}</span>`:''}</div>`;
  const of=(n,u)=>n?`${n} ${u}`:'none yet';
  let score=''; try{ score=hmTrendTile('score'); }catch(_){}
  w.innerHTML=`<div class="st-trad">
      ${tile('Greens in regulation', T.gir!=null?pc(T.gir):null, of(T.girA,'holes'), pf.girPct?`your profile: ${escapeHtml(String(pf.girPct))}%`:'')}
      ${tile('Fairways hit', T.fir!=null?pc(T.fir):null, of(T.firA,'tee shots'), pf.firPct?`your profile: ${escapeHtml(String(pf.firPct))}%`:'')}
      ${tile('Putts a round', T.putts!=null?T.putts.toFixed(1):null, of(T.ph,'holes'), pf.puttsRound?`your profile: ${escapeHtml(String(pf.puttsRound))}`:'')}
      ${tile('Driving distance', T.drive!=null?`${ydNum(T.drive)}<small> ${ydUnit()}</small>`:null, of(T.driveN,'drives'), dp&&dp.total?`stock driver: ${ydNum(dp.total)} ${ydUnit()} total`:'')}
      ${tile('Up &amp; down', T.ud!=null?pc(T.ud):null, of(T.udA,'chances'), pf.upDownPct?`your profile: ${escapeHtml(String(pf.upDownPct))}%`:'')}
      ${score}
    </div>
    <p class="gen-note" style="margin-top:12px">From the last ${ST_ROUNDS} rounds played in Play${T.n?` (${T.n} so far)`:''}. Your profile's figures are the ones you typed in Golfer Profile — the model leans on them until rounds measure you.</p>`;
}

/* ---------------- SCORES ---------------- */
const SC_SRC = {
  golfcanada: { name:'Golf Canada', idx:'Handicap Index', url:'https://www.golfcanada.ca', link:'Sign in at Golf Canada' },
  trackman:   { name:'TrackMan',    idx:'Sim Index',      url:'https://portal.trackmangolf.com', link:'TrackMan Portal · My HCP' }
};
function scDiff(gross, rating, slope){
  const g=+gross, r=+rating, s=+slope;
  return (g>0 && r>0 && s>0) ? Math.round((113/s)*(g-r)*10)/10 : null;
}
/* every score behind one index, newest first */
function scLedger(src){
  const out=[];
  if(src==='golfcanada' && typeof rdAll==='function'){
    rdAll().forEach(r=>{ const t=r.totals||{}; if(!t.played) return;
      let P=null; try{ P=(typeof whsPost==='function')?whsPost(r):null; }catch(_){}
      out.push({ id:r.id, from:'play', date:new Date(r.startedAt||r.endedAt||0).toISOString().slice(0,10), course:r.courseName||'',
        gross:t.strokes, holes:t.played, diff:(P&&P.kind==='18'&&P.diff!=null)?P.diff:null }); });
  }
  (STATE.scores||[]).filter(s=>s.src===src).forEach(s=>out.push({ id:s.id, from:'added', date:s.date, course:s.course||'',
    gross:s.gross, holes:18, rating:s.rating, slope:s.slope, diff:scDiff(s.gross, s.rating, s.slope) }));
  return out.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
}
/* an index from the listed differentials: the World Handicap System's best-of-the-last-20 rule
   (rounds.js RD_WHS_TABLE) — before caps and playing conditions, so it is ours, not theirs */
function scIndex(L){
  const D=L.filter(x=>x.diff!=null).slice(0,20).map(x=>x.diff);
  const T=window.RD_WHS_TABLE||{}, rule=T[Math.min(20,D.length)];
  if(!rule) return {n:D.length, est:null};
  const best=D.slice().sort((a,b)=>a-b).slice(0,rule[0]);
  return {n:D.length, est:Math.round((best.reduce((a,b)=>a+b,0)/best.length+rule[1])*10)/10, rule};
}
function scFmt(v){ return v==null?'—':v<0?`+${Math.abs(v).toFixed(1)}`:v.toFixed(1); }
function scAdd(src){
  const g=id=>document.getElementById(`sc-${src}-${id}`), v=id=>(g(id)&&g(id).value||'').trim();
  const gross=parseInt(v('gross'),10);
  if(!(gross>40)){ toast('Enter the score (the adjusted gross)'); return; }
  STATE.scores=STATE.scores||[];
  STATE.scores.push({ id:'sc'+Date.now().toString(36), src, date:v('date')||new Date().toISOString().slice(0,10), course:v('course').slice(0,60),
    gross, rating:parseFloat(v('rating'))||null, slope:parseInt(v('slope'),10)||null });
  saveState(); buildScores(); toast('Score added');
}
function scDel(id){
  if(!confirm('Remove this score?')) return;
  STATE.scores=(STATE.scores||[]).filter(s=>s.id!==id); saveState(); buildScores();
}
/* from Home's Your Scores: this page, at that index */
function scGo(src){
  showGroupPage('stats','scores');
  setTimeout(()=>{ const el=document.getElementById('sc-'+src); if(el) el.scrollIntoView({block:'start'}); }, 0);
}
function scColHTML(src){
  const S=SC_SRC[src], pf=STATE.profile||{}, L=scLedger(src), I=scIndex(L);
  const official=src==='golfcanada'?String(pf.handicap||'').trim():String(pf.simIndex||'').trim();
  const svc=src==='golfcanada'?(pf.hcpService||S.name):(pf.simSrc||S.name);
  const rows=L.slice(0,40).map(x=>`<tr>
      <td>${escapeHtml(x.date||'')}</td><td class="sc-course">${escapeHtml(x.course||'—')}</td>
      <td><b>${x.gross||'—'}</b>${x.holes&&x.holes<18?`<i> (${x.holes})</i>`:''}</td>
      <td>${scFmt(x.diff)}</td>
      <td>${x.from==='play'?'<span class="sc-tag">Play</span>':`<button type="button" class="sc-del" onclick="scDel('${x.id}')" aria-label="Remove">✕</button>`}</td></tr>`).join('');
  let trend=''; if(src==='golfcanada'){ try{ trend=hmIdxTrendHTML(); }catch(_){} }
  return `<section class="sc-col" id="sc-${src}">
      <div class="sc-h"><div><span class="hm4-trend-k">${S.idx}</span>
          <div class="sc-off">${official?escapeHtml(hmIdxNorm(official)||official):'Not set'}<i>${escapeHtml(svc)}${official?'':' · set it in Golfer Profile'}</i></div></div>
        <a class="sc-ext" href="${S.url}" target="_blank" rel="noopener">${S.link} ↗</a></div>
      <div class="rd-chips"><span>Calculated here <b>${scFmt(I.est)}</b><i>${I.rule?`best ${I.rule[0]} of ${I.n}`:`needs 3 rated scores`}</i></span><span>Scores <b>${L.length}</b></span></div>
      ${trend}
      ${L.length?`<div class="rd-scroll"><table class="rd-tbl sc-tbl"><thead><tr><th>Date</th><th>Course</th><th>Score</th><th>Diff.</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`
        :`<p class="pm-note">No scores yet. ${src==='golfcanada'?'Rounds you play in Play land here by themselves; add the ones you posted elsewhere below.':'Add your TrackMan rounds below — the portal\'s My HCP lists the ones that count.'}</p>`}
      <details class="sc-add"><summary>+ Add a score</summary>
        <div class="sc-form">
          <label>Date<input type="date" id="sc-${src}-date" value="${new Date().toISOString().slice(0,10)}"></label>
          <label class="sc-wide">Course<input id="sc-${src}-course" maxlength="60" placeholder="Course name"></label>
          <label>Adj. gross<input id="sc-${src}-gross" type="number" inputmode="numeric" placeholder="72"></label>
          <label>Rating<input id="sc-${src}-rating" type="number" step="0.1" inputmode="decimal" placeholder="71.4"></label>
          <label>Slope<input id="sc-${src}-slope" type="number" inputmode="numeric" placeholder="130"></label>
          <button type="button" class="btn btn-primary" onclick="scAdd('${src}')">Add</button>
        </div>
        <p class="pm-note">The rating and slope make its differential: (113 ÷ slope) × (score − rating).</p>
      </details>
    </section>`;
}
function buildScores(){
  const w=document.getElementById('scores-wrap'); if(!w) return;
  w.innerHTML=`<div class="sc-grid">${scColHTML('golfcanada')}${scColHTML('trackman')}</div>
    <p class="gen-note" style="margin-top:12px">Golf Canada and TrackMan keep the official records and let no app read them, so a score arrives here by being played in Play or added by you. "Calculated here" uses the best-of-the-last-20 rule without caps or playing-conditions adjustments — close, not official.</p>`;
}

/* ---------------- TRUE SKILL, WITH CONFIDENCE (Mark, 2026-10-29) ----------------
   Each part of the game as a handicap — what you ARE, not your last round — with a 90% band
   that narrows as shots come in. DataGolf's idea (recency-weighted skill with uncertainty), on
   your own shots, in the app's own handicap terms:

   MEASURED  every shot of the last TS_ROUNDS Play rounds, a round TS_HALF_LIFE rounds back
             counting half as much as the latest. Per area (the model's own rule, sg.js):
                 h = − Σw·SG / (0.012 · Σw·D)      SG vs scratch, D = E0(start) − E0(next)
             and its standard error from how the shots scatter about that h:
                 se = √(Σw²·σ²) / (0.012 · Σw·D),  σ² = Σw·(SG + 0.012·h·D)² / Σw
   PRIOR     your own estimate of the area (Golfer Profile → Area Handicaps), else the model's
             prior from your typed stats / index, held at ±TS_PRIOR_SD strokes.
   TRUE      the two weighted by their precision: h = (h_m/se² + h_p/sp²) / (1/se² + 1/sp²),
             se = 1/√(1/se² + 1/sp²). Few shots: mostly your prior. A season: you.
   OVERALL   the four by the strokes each is of a round (SG_AREA_SHOTS), against your index.
   Shown, not fed to the strategy engine: the engine keeps its own blend (sg.js effHcpParts). */
const TS_ROUNDS = 40, TS_HALF_LIFE = 12, TS_PRIOR_SD = 3, TS_Z = 1.645;
const TS_AREAS = [ {c:'ott', lie:'tee', a:'ott', l:'Driving', col:'wood'}, {c:'app', lie:'fairway', a:'app', l:'Approach', col:'iron'},
                   {c:'arg', lie:'atg', a:'atg', l:'Short game', col:'wedge'}, {c:'putt', lie:'green', a:'putt', l:'Putting', col:'ink'} ];
function tsShots(){
  const out={ott:[], app:[], arg:[], putt:[]}; let rounds=0;
  const R=(typeof rdAll==='function'?rdAll():[]).slice().sort((a,b)=>(b.startedAt||0)-(a.startedAt||0));
  const far=(typeof ATG_FAR_YD!=='undefined')?ATG_FAR_YD:50;
  for(const r of R){
    if(rounds>=TS_ROUNDS) break;
    const c=(STATE.courses||[]).find(x=>(x.id||x.name)===r.courseKey), hs=(c&&c.holes)||[];
    const w=Math.pow(0.5, rounds/TS_HALF_LIFE); let any=false;
    Object.keys(r.holes||{}).forEach(num=>{
      const e=r.holes[num], S=(e&&e.shots)||[]; if(!S.length || S.some(x=>x.yd==null||!x.lie)) return;
      const h=hs.find((x,i)=>(x.num||i+1)===+num), par=h?(+h.par||4):4; any=true;
      const E=x=>srForPlayer(x.lie, x.lie==='green'?Math.max(0.5,x.yd*3):Math.max(1,x.yd), 0);
      S.forEach((sh,k)=>{ const a=E(sh), nx=S[k+1], b=nx?E(nx):0; if(a==null||b==null) return;
        const cat = sh.lie==='green' ? 'putt' : (sh.lie==='tee' && par>=4) ? 'ott' : sh.yd<=far ? 'arg' : 'app';
        out[cat].push({sg:a-b-1-(sh.pen?1:0), d:a-b, w}); });
    });
    if(any) rounds++;
  }
  return {shots:out, rounds};
}
function tsPrior(A){
  const own=((STATE.profile||{}).areaHcp)||null, seed=(typeof sgAreaHcps==='function')?sgAreaHcps():null;
  const v=String(((own&&own[A.a])||(seed&&seed[A.a])||'')).trim();
  if(v) return {h:parseHcp(v), src:'your estimate'};
  return {h:(typeof effHcpPrior==='function')?effHcpPrior(A.lie):parseHcp((STATE.profile||{}).handicap), src:'your stats / index'};
}
function tsEstimate(){
  const {shots, rounds}=tsShots();
  const areas=TS_AREAS.map(A=>{
    const S=shots[A.c], P=tsPrior(A), sp=TS_PRIOR_SD;
    let m=null;
    const Sw=S.reduce((s,x)=>s+x.w,0), SG=S.reduce((s,x)=>s+x.w*x.sg,0), D=S.reduce((s,x)=>s+x.w*x.d,0);
    if(S.length>=3 && D>0){
      const h=Math.max(-10, Math.min(40, -SG/(0.012*D)));
      const s2=S.reduce((s,x)=>s+x.w*Math.pow(x.sg+0.012*h*x.d,2),0)/Sw;
      const se=Math.sqrt(S.reduce((s,x)=>s+x.w*x.w,0)*s2)/(0.012*D);
      m={h, se:Math.max(0.05,se), n:S.length};
    }
    let h=P.h, se=sp;
    if(m){ const a=1/(m.se*m.se), b=1/(sp*sp); h=(m.h*a+P.h*b)/(a+b); se=1/Math.sqrt(a+b); }
    return Object.assign({}, A, {h, se, m, prior:P, wMeas:m?(1/(m.se*m.se))/((1/(m.se*m.se))+1/(sp*sp)):0});
  });
  const Dt=(typeof SG_AREA_SHOTS!=='undefined')?SG_AREA_SHOTS:{ott:14, app:19, atg:7, putt:29};
  const wt=A=>Dt[A.a]||0, W=areas.reduce((s,A)=>s+wt(A),0);
  const overall={ h:areas.reduce((s,A)=>s+wt(A)*A.h,0)/W, se:Math.sqrt(areas.reduce((s,A)=>s+Math.pow(wt(A)*A.se,2),0))/W };
  return {areas, overall, rounds};
}
function tsHTML(){
  let T; try{ T=tsEstimate(); }catch(e){ console.error(e); return ''; }
  const f=v=>v<0?`+${Math.abs(v).toFixed(1)}`:v.toFixed(1), pm=v=>`±${v.toFixed(1)}`;
  const idx=parseHcp(String((STATE.profile||{}).handicap||'').trim()||'0');
  /* the axis: handicap, better to the LEFT (plus handicaps), wide enough for every band */
  const lo=Math.floor(Math.min(-6, idx-1, ...T.areas.map(A=>A.h-TS_Z*A.se))/2)*2, hi=Math.ceil(Math.max(8, idx+1, ...T.areas.map(A=>A.h+TS_Z*A.se))/2)*2;
  const W=320, X0=8, X1=W-8, x=v=>X0+(X1-X0)*(v-lo)/(hi-lo), rowH=30, top=8, H=top+T.areas.length*rowH+18;
  let ticks=''; for(let v=lo; v<=hi; v+=2) ticks+=`<line x1="${x(v).toFixed(1)}" y1="${top-4}" x2="${x(v).toFixed(1)}" y2="${H-16}" class="ts-grid${v===0?' zero':''}"/><text x="${x(v).toFixed(1)}" y="${H-4}" text-anchor="middle" class="ts-ax">${f(v).replace('.0','')}</text>`;
  const rows=T.areas.map((A,i)=>{ const y=top+i*rowH+rowH/2, a=x(A.h-TS_Z*A.se), b=x(A.h+TS_Z*A.se);
    return `<g class="ts-row ts-${A.col}">
        <line x1="${a.toFixed(1)}" y1="${y}" x2="${b.toFixed(1)}" y2="${y}" class="ts-band"/>
        <circle cx="${x(A.prior.h).toFixed(1)}" cy="${y}" r="4" class="ts-prior"><title>${A.prior.src}: ${f(A.prior.h)}</title></circle>
        <circle cx="${x(A.h).toFixed(1)}" cy="${y}" r="5.5" class="ts-dot"><title>${A.l}: ${f(A.h)} ${pm(TS_Z*A.se)}</title></circle></g>`; }).join('');
  const idxLine=`<line x1="${x(idx).toFixed(1)}" y1="${top-4}" x2="${x(idx).toFixed(1)}" y2="${H-16}" class="ts-idx"/>`;
  const list=T.areas.map(A=>`<div class="ts-item ts-${A.col}"><span class="ts-k">${A.l}</span>
      <b>${f(A.h)}</b><i>${pm(TS_Z*A.se)}</i>
      <span class="ts-src">${A.m?`${A.m.n} shots · ${Math.round(A.wMeas*100)}% measured`:`no shots yet · ${A.prior.src}`}</span></div>`).join('');
  return `<section class="ts" id="true-skill">
      <div class="sgb-h"><h3>True skill, with confidence</h3><span>${T.rounds?`${T.rounds} round${T.rounds===1?'':'s'} · recency-weighted`:'your estimate, until rounds measure you'}</span></div>
      <div class="ts-head"><div><span class="ts-k">Overall</span><b>${f(T.overall.h)}</b><i>${pm(TS_Z*T.overall.se)}</i></div>
        <div><span class="ts-k">Official index</span><b>${String((STATE.profile||{}).handicap||'').trim()?f(idx):'—'}</b><i>${escapeHtml((STATE.profile||{}).hcpService||'')}</i></div></div>
      <div class="ts-body">
        <svg class="ts-plot" viewBox="0 0 ${W} ${H}" aria-label="Skill by area, with 90% bands">${ticks}${idxLine}${rows}</svg>
        <div class="ts-list">${list}</div>
      </div>
      <p class="pm-note">Each area as a handicap (plus to the left). The bar is where your true skill lies with 90% confidence; the hollow dot is your own estimate, the dashed line your official index. Few shots, and the estimate stays near yours; every round you log shot by shot moves it toward what you actually do, and narrows the bar — recent rounds counting most (a round ${TS_HALF_LIFE} rounds back counts half).</p>
    </section>`;
}

/* ---------------- ANALYTICS ---------------- */
const ST_ANALYTICS = [
  { t:'Decision vs execution', s:'now', d:'Every shot split into what the choice cost and what the swing cost: optimal, intended, expected, actual.', go:"hmPost('all')", go2:'Post-Round' },
  { t:'True skill, with confidence', s:'now', d:'Each part of your game as a handicap with an error bar that narrows as rounds come in — what you are, not your last round.', go:"document.getElementById('true-skill').scrollIntoView({block:'start'})", go2:'it, above' },
  { t:'Strokes gained by distance & lie', s:'now', go:"showGroupPage('stats','stats');setTimeout(()=>{const e=document.getElementById('sg-buckets');if(e)e.scrollIntoView({block:'start'});},0)", go2:'Strokes Gained', d:()=>{ const y=v=>ydNum(v), f=v=>ftNum(v);
      return `Approaches ${y(50)}–${y(100)}, ${y(100)}–${y(150)}, ${y(150)}–${y(200)}, ${y(200)}+ ${ydUnit()}; putts ${f(0)}–${f(3)}, ${f(3)}–${f(6)}, ${f(6)}–${f(10)}, ${f(10)}–${f(20)}, ${f(20)}+ ${ftUnit()}; from fairway, rough, sand and trouble — your biggest leak and best band named.`; } },
  { t:'Course fit', s:'now', d:'What each course and each hole costs you with your pattern, from your round plans.', go:"showGroupPage('gameplan','gameplan')", go2:'Plan' },
  { t:'Plan value', s:'later', d:'Strokes your plan saved against aiming at the pin or the middle — the worth of thinking before you swing.' },
  { t:'Practice return', s:'next', d:'Strokes gained per hour of practice, part by part — measured before and after each practice plan.' },
  { t:'Conditions & pressure', s:'later', d:'Cold, wind and altitude; front nine against back; after a bogey; tournament against casual.' }
];
function buildAnalytics(){
  const w=document.getElementById('analytics-wrap'); if(!w) return;
  const lbl={now:'Now', next:'Next', later:'Later'};
  w.innerHTML=`<div class="an">
      <div class="an-intro"><h3>StrongerGolf Analytics <span>in development</span></h3>
        <p>DataGolf has set the bar for golf analytics: skill estimates and predictions built on millions of tour shots. StrongerGolf's edge is different — it knows <b>your</b> clubs, your pattern, your plan and what every shot was meant to do, so it can separate a bad decision from a bad swing, which no public model can. These are the first measures; each will be shaped by your own reasoning before it is called StrongerGolf Analytics.</p></div>
      ${tsHTML()}
      <div class="an-grid">${ST_ANALYTICS.map(a=>`<div class="an-card an-${a.s}">
          <div class="an-h"><b>${a.t}</b><span class="an-s">${lbl[a.s]}</span></div><p>${typeof a.d==='function'?a.d():a.d}</p>
          ${a.go?`<button type="button" class="hm4-idxlink" onclick="${a.go}">Open ${a.go2}<span class="hm2-chev" aria-hidden="true">›</span></button>`:''}</div>`).join('')}</div>
    </div>`;
}

Object.assign(window, { TS_ROUNDS, TS_HALF_LIFE, TS_PRIOR_SD, TS_Z, TS_AREAS, tsShots, tsPrior, tsEstimate, tsHTML, SGB_MIN, SGB_APP, SGB_ARG, SGB_PUTT_FT, SGB_LIES, sgBuckets, sgBucketsHTML, buildStats, ST_ROUNDS, stDrives, stTrad, buildTradStats, SC_SRC, scDiff, scLedger, scIndex, scFmt, scAdd, scDel, scGo,
  scColHTML, buildScores, ST_ANALYTICS, buildAnalytics });
