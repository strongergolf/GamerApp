// Driver Optimizer — the best launch and spin for YOUR ball speed and YOUR attack angle.

/* ============================================================
   DRIVER OPTIMIZER (rebuilt 2026-12-24)
   Every carry is the app's one flight model (ballCarry, physics/trajectory.js). "Best" is searched
   for, not looked up, and only along combinations a driver can produce:

     launch and spin do not move separately. Add loft at the same attack angle and the ball goes up
     AND spins more. In TrackMan's own optimizer output (two club speeds, attack -5 / 0 / +5) the spin
     is the same multiple every time: spin = 1.745 x ball speed (mph) x (launch - attack), within 1%.
     So a degree of launch costs 1.745 x ball speed in rpm: about 290 at 165 mph.

   The search therefore runs along the line through the numbers on the sliders: same ball speed, same
   attack, more or less loft. Along it this finds TrackMan's optimum to within 0.8 deg and 190 rpm on
   all six rows (trajectory_validation.mjs).

   It replaced a fixed target of 12 deg with the LOWEST spin in a Foresight reference window, which no
   swing delivers together and which could come out shorter than the drive it was grading.

   NOT IN IT: the little ball speed extra loft costs (leaving it out matches TrackMan better), and what
   hitting up more is worth. TrackMan has that at 2 to 3 yd of carry a degree; this model gives about 1,
   its known shortness on high, low-spin drives, so no figure is shown for it.
   ============================================================ */
const DRV_SPIN_K = 1.745;      /* rpm per mph of ball speed per degree of (launch - attack) */
const DRV_LOFT_SHARE = 0.85;   /* degrees of launch per degree of loft at impact */
function driverCarryModel(bspd, launch, spin){ const c=ballCarry(bspd, launch, spin); return c==null?0:c; }
/* The attack angle these three numbers imply. Not a measurement: a strike high or low on the face
   moves launch and spin too, and reads here as attack. */
function driverImpliedAttack(bspd, launch, spin){ return launch - spin/(DRV_SPIN_K*bspd); }
const DRV_BEST = new Map();
function driverBest(bspd, launch, spin){
  const key=[bspd,launch,spin].join('|'); if(DRV_BEST.has(key)) return DRV_BEST.get(key);
  const k=DRV_SPIN_K*bspd, now=driverCarryModel(bspd,launch,spin), spinAt=L=>spin+k*(L-launch);
  const at=L=>({launch:L, spin:spinAt(L), carry:driverCarryModel(bspd,L,spinAt(L))});
  let best={launch, spin, carry:now};
  const pts=[]; for(let L=3;L<=24;L+=0.5){ if(spinAt(L)<1200||spinAt(L)>7000) continue; const r=at(L); pts.push(r); if(r.carry>best.carry) best=r; }
  const c=best.launch; for(let L=c-0.4;L<=c+0.41;L+=0.1){ if(spinAt(L)<1200) continue; const r=at(L); if(r.carry>best.carry) best=r; }
  const near=pts.filter(r=>r.carry>=best.carry-1);      /* everything within a yard of it is as good */
  const out={ launch:best.launch, spin:best.spin, carry:best.carry, now, gain:Math.max(0,best.carry-now),
    lo:near.length?Math.min(...near.map(r=>r.launch)):best.launch, hi:near.length?Math.max(...near.map(r=>r.launch)):best.launch,
    attack:driverImpliedAttack(bspd,launch,spin), rpmPerDeg:k, loft:(best.launch-launch)/DRV_LOFT_SHARE };
  if(DRV_BEST.size>300) DRV_BEST.clear(); DRV_BEST.set(key,out); return out;
}

/* START FROM THE GOLFER'S OWN DRIVER. The three sliders opened at 153 mph / 11° / 2,400 rpm
   whoever you were — a generic tour-ish driver — so the first thing the panel told you was
   somebody else's ball flight, and finding your own meant dragging three sliders before the
   tool said anything true. It is attached to a club whose measured numbers are one argument
   away, so it opens on them and the sliders explore from there. Falls back to the generic
   set when the club has no stored numbers. */
const DRV_FALLBACK={bspd:153, launch:11, spin:2400};
function buildDriverOptimizerHTML(p){
  const v=k=>{ const n=p&&p[k]!=null?parseFloat(p[k]):NaN; return isFinite(n)?n:DRV_FALLBACK[k]; };
  const clamp=(n,lo,hi,step)=>Math.min(hi,Math.max(lo,Math.round(n/step)*step));
  const bspd=clamp(v('bspd'),100,200,1), launch=clamp(v('launch'),6,20,0.5), spin=clamp(v('spin'),1500,4500,50);
  return `<div class="drv-opt-section">
    <div class="drv-opt-wrap">
      <div class="drv-opt-body">
        <div class="drv-result-display" id="drv-carry-display">
          <div class="drv-carry-num" id="drv-carry-num">—</div>
          <div class="drv-carry-lbl">${isMetric('distance')?'metres':'yards'} carry</div>
          <div class="drv-carry-sub" id="drv-carry-sub"></div>
          ${p&&p.carry!=null?`<div class="drv-carry-meas" title="What this driver actually carries, from your stock shot. The flight model reads a few yards short on drivers; the gain below compares the model with itself, so that cancels out.">you carry <b>${ydNum(p.carry)}</b> ${ydUnit()}</div>`:''}
        </div>
        <div class="drv-controls">
          <div class="drv-slider-group">
            <div class="drv-slider-label"><span>Ball Speed</span><span class="drv-val" id="drv-bspd-val">${fmtMph(bspd)}</span></div>
            <input type="range" class="drv-slider" id="drv-bspd" min="100" max="200" step="1" value="${bspd}" oninput="updateDriverOpt()">
            <div class="drv-slider-limits"><span>${mphNum(100)}</span><span>${fmtMph(200)}</span></div>
          </div>
          <div class="drv-slider-group">
            <div class="drv-slider-label"><span>Launch Angle</span><span class="drv-val" id="drv-launch-val">${launch}°</span></div>
            <input type="range" class="drv-slider" id="drv-launch" min="6" max="20" step="0.5" value="${launch}" oninput="updateDriverOpt()">
            <div class="drv-slider-limits"><span>6°</span><span>20°</span></div>
          </div>
          <div class="drv-slider-group">
            <div class="drv-slider-label"><span>Spin Rate</span><span class="drv-val" id="drv-spin-val">${spin.toLocaleString()} rpm</span></div>
            <input type="range" class="drv-slider" id="drv-spin" min="1500" max="4500" step="50" value="${spin}" oninput="updateDriverOpt()">
            <div class="drv-slider-limits"><span>1500</span><span>4500 rpm</span></div>
          </div>
        </div>
      </div>
      <div class="drv-opt-zones" id="drv-opt-zones"></div>
      <div class="drv-traj-wrap"><div class="drv-traj-label">Trajectory</div><div id="drv-traj-svg"></div></div>
      <div id="drv-lm-wrap" class="drv-lm-wrap">${typeof lmSectionHTML==='function'?lmSectionHTML():''}</div>
    </div></div>`;
}
function updateDriverOpt(){
  if(!document.getElementById('drv-bspd')) return;   // only present in the Driver's Stock Shots dropdown
  const bspd  = parseInt(document.getElementById('drv-bspd').value)  || 153;
  const launch= parseFloat(document.getElementById('drv-launch').value) || 11;
  const spin  = parseInt(document.getElementById('drv-spin').value)   || 2400;

  document.getElementById('drv-bspd-val').textContent   = fmtMph(bspd);
  document.getElementById('drv-launch-val').textContent = launch + '°';
  document.getElementById('drv-spin-val').textContent   = spin.toLocaleString() + ' rpm';

  const B = driverBest(bspd, launch, spin), there = B.gain < 1;
  document.getElementById('drv-carry-num').textContent = ydNum(B.now);
  const sub = document.getElementById('drv-carry-sub');
  sub.textContent = there ? 'At your best' : fmtYd(B.gain)+' to gain';
  sub.style.color = there ? 'var(--green)' : B.gain<5 ? 'var(--sky)' : 'var(--gold)';

  const half=v=>Math.round(v*2)/2, rpm=v=>(Math.round(v/50)*50).toLocaleString();
  const inLaunch = launch>=B.lo-0.01 && launch<=B.hi+0.01;
  const zone=(ok,label,val,note)=>`<div class="drv-zone ${ok?'best':'lose'}"><div class="drv-zone-label">${label}</div><div class="drv-zone-val">${val}</div><div class="drv-zone-delta" style="color:var(--ink2)">${note}</div></div>`;
  const att = Math.round(B.attack), attTxt = att===0?'level':(att>0?'about '+att+'° up':'about '+(-att)+'° down');
  const odd = B.attack>8 ? ' That is more than a swing gives: spin this low for the launch usually means a strike high on the face.'
            : B.attack<-6 ? ' That is more than a swing gives: spin this high for the launch usually means a strike low on the face.' : '';
  document.getElementById('drv-opt-zones').innerHTML =
     zone(inLaunch,'Best launch',half(B.launch)+'°',`${half(B.lo)}–${half(B.hi)}° is within ${fmtYd(1)}`)
    +zone(inLaunch,'Best spin',rpm(B.spin)+'<small> rpm</small>','what that launch brings')
    +zone(true,'Best carry',fmtYd(B.carry),`at ${fmtMph(bspd)}`)
    +zone(there,'You would gain',there?'0 '+ydUnit():fmtYd(B.gain),there?'already there':`${Math.max(1,Math.round(Math.abs(B.loft)))}° ${B.loft>0?'more':'less'} loft at impact`)
    +`<p class="drv-how">Best for this ball speed at your attack angle, which your launch and spin put at <b>${attTxt}</b>. Launch and spin move together: each degree higher adds about <b>${Math.round(B.rpmPerDeg/10)*10} rpm</b>.${odd}</p>`;

  document.getElementById('drv-traj-svg').innerHTML = buildDriverTrajSVG(bspd, launch, spin, B);
}

/* Both drives as the flight model flies them, one scale for height and distance. */
function buildDriverTrajSVG(bspd, launch, spin, B){
  const W=340, PAD=14, GY=84, YD=1.0936133;
  const fly=(L,s)=>{ const path=[]; ballFlight(bspd,L,s,{path}); return path.map(q=>[q.z*YD,q.y*YD]); };
  const cur=fly(launch,spin), opt=B.gain>=1?fly(B.launch,B.spin):null, all=opt?cur.concat(opt):cur;
  const k=Math.min((W-2*PAD-8)/Math.max(...all.map(q=>q[0]),1), (GY-20)/Math.max(...all.map(q=>q[1]),1));
  const draw=(pts,col,op)=>{ const e=pts[pts.length-1];
    return `<path d="M ${pts.map(q=>(PAD+q[0]*k).toFixed(1)+','+(GY-q[1]*k).toFixed(1)).join(' L ')}" fill="none" stroke="${col}" stroke-width="2" opacity="${op}" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${(PAD+e[0]*k).toFixed(1)}" cy="${GY}" r="3" fill="${col}" opacity="${op}"/>`; };
  const key=(y,col,txt)=>`<text x="${PAD}" y="${y}" font-family="Arial,sans-serif" font-size="11" font-weight="700" fill="${col}">${txt}</text>`;
  return `<svg viewBox="0 0 ${W} ${GY+10}" style="width:100%;display:block" xmlns="http://www.w3.org/2000/svg">
    <line x1="${PAD-6}" y1="${GY}" x2="${W-PAD+6}" y2="${GY}" stroke="var(--border2)" stroke-width="1"/>
    ${opt?draw(opt,'var(--green)',0.75):''}${draw(cur,'var(--c-wood)',0.95)}
    ${key(12,'var(--c-wood)',`${opt?'Now':'Now, and your best'} ${fmtYd(B.now)}`)}${opt?key(26,'var(--green)',`Best ${fmtYd(B.carry)}`):''}
  </svg>`;
}


/* ============================================================
   LAUNCH-MONITOR DRIVER SESSIONS — manual entry, dated saved sessions, CSV/JSON import.
   Lives inside the Driver Optimizer (Stock Shots → Driver dropdown). Persists on STATE.lmSessions.
   ============================================================ */
const LM_BRANDS=['','Trackman 4','Trackman iO','Foresight GCQuad','Foresight GC3','Foresight GCHawk','FlightScope Mevo+','FlightScope X3','Full Swing Kit','SkyTrak+','Bushnell Launch Pro','Garmin Approach R10','Ernest Sports ES Tour','Other'];
function lmSessions(){ if(!Array.isArray(STATE.lmSessions)) STATE.lmSessions=[]; return STATE.lmSessions; }
function lmSectionHTML(){
  const ss=lmSessions(), today=new Date().toISOString().slice(0,10);
  const fld=(id,label,attrs)=>`<label class="lm-fld"><span>${label}</span><input id="lm-${id}" ${attrs}></label>`;
  const brandOpts=LM_BRANDS.map(b=>`<option value="${b}">${b||'Monitor'}</option>`).join('');
  const rows = ss.length
    ? ss.map((s,i)=>({s,i})).reverse().slice(0,8).map(({s,i})=>`<div class="lm-row">
        <div class="lm-row-nums"><b>${s.ballSpeed||'—'}</b> mph · ${s.launch||'—'}° · ${s.spin?(+s.spin).toLocaleString():'—'} rpm
          <span class="lm-row-sub">${[s.date,s.brand,s.smash?'smash '+s.smash:''].filter(Boolean).join(' · ')}</span></div>
        <div class="lm-row-btns"><button class="btn lm-mini" onclick="lmLoadSession(${i})">Load</button><button class="btn lm-mini" onclick="lmDeleteSession(${i})">✕</button></div>
      </div>`).join('')
    : `<div class="lm-empty">No saved sessions yet. Save the TrackMan numbers above, or enter another monitor's.</div>`;
  return `<div class="lm-head">Launch Monitor — Driver Sessions</div>
    ${lmTmCardHTML()}
    <div class="lm-sub">Or enter another monitor's numbers</div>
    <div class="lm-grid">
      <label class="lm-fld"><span>Date</span><input id="lm-date" type="date" value="${today}"></label>
      <label class="lm-fld"><span>Monitor</span><select id="lm-brand">${brandOpts}</select></label>
      ${fld('bspd','Ball Speed','type="number" placeholder="mph"')}
      ${fld('launch','Launch','type="number" step="0.1" placeholder="°"')}
      ${fld('spin','Spin','type="number" placeholder="rpm"')}
      ${fld('aoa','Attack','type="number" step="0.1" placeholder="°"')}
      ${fld('path','Path','type="number" step="0.1" placeholder="°"')}
      ${fld('face','Face','type="number" step="0.1" placeholder="°"')}
      ${fld('smash','Smash','type="number" step="0.01" placeholder="1.48"')}
      <label class="lm-fld lm-wide"><span>Notes</span><input id="lm-notes" placeholder="fitter · conditions · goals"></label>
    </div>
    <div class="lm-actions">
      <button class="btn btn-accent" onclick="lmSaveSession()">Save session</button>

    </div>
    <div class="lm-list">${rows}</div>`;
}
/* ---- FROM TRACKMAN ----
   The optimizer used to take one row of a CSV. It now reads the TrackMan sessions imported in
   Sim Golf (sim.js), which already found the driver among the clubs, set mishits aside, and
   averaged the clean shots. The newest session with driver shots is offered first; any can be
   loaded into the sliders or saved as a dated session below. Manual entry stays, for other
   launch monitors. */
function lmTrackmanDriver(){
  const d=(typeof bagDriver==='function')?bagDriver():null;
  if(!d || typeof simClubStats!=='function') return [];
  return (((STATE.sim||{}).sessions)||[]).map(s=>{
    const L=(s.shots||[]).filter(x=>x.club===d.id); if(!L.length) return null;
    const st=simClubStats(d.id, L);
    return { id:s.id, at:s.at, name:s.name||'', n:st.n, out:st.out,
             bspd:st.bspd, cspd:st.cspd, smash:(st.bspd&&st.cspd)?st.bspd/st.cspd:null, launch:st.launch, spin:st.spin,
             aoa:st.aoa, path:st.path, face:st.face, carry:st.carry, total:st.total };
  }).filter(Boolean).sort((a,b)=>b.at-a.at);
}
function lmTmCardHTML(){
  const L=lmTrackmanDriver();
  const day=t=>new Date(t).toLocaleDateString([], {month:'short', day:'numeric', year:'numeric'});
  const f=(v,dp)=>v==null?'\u2014':(+v).toFixed(dp||0);
  if(!L.length) return `<div class="lm-tm"><div class="lm-tm-h">From TrackMan</div>
      <p class="lm-empty">No TrackMan session with driver shots yet. Import one in Sim Golf and its driver numbers appear here, averaged from the clean shots.</p>
      <button type="button" class="btn lm-mini" onclick="lmOpenTrackman()">Import a TrackMan session</button></div>`;
  const s=L[0];
  const older=L.slice(1,4).map((x,i)=>`<div class="lm-row"><div class="lm-row-nums"><b>${f(x.bspd,1)}</b> mph \u00b7 ${f(x.launch,1)}\u00b0 \u00b7 ${x.spin!=null?Math.round(x.spin).toLocaleString():'\u2014'} rpm
      <span class="lm-row-sub">${day(x.at)} \u00b7 ${x.n} shots</span></div>
      <div class="lm-row-btns"><button class="btn lm-mini" onclick="lmLoadTM(${i+1})">Load</button></div></div>`).join('');
  return `<div class="lm-tm"><div class="lm-tm-h">From TrackMan <span>${day(s.at)} \u00b7 ${s.n} driver shots${s.out?` \u00b7 ${s.out} mishit${s.out===1?'':'s'} set aside`:''}</span></div>
      <div class="lm-tm-grid">
        <div><span>Ball speed</span><b>${f(s.bspd,1)}</b><i>mph</i></div>
        <div><span>Launch</span><b>${f(s.launch,1)}\u00b0</b></div>
        <div><span>Spin</span><b>${s.spin!=null?Math.round(s.spin).toLocaleString():'\u2014'}</b><i>rpm</i></div>
        <div><span>Smash</span><b>${f(s.smash,2)}</b></div>
        <div><span>Vert. Path</span><b>${f(s.aoa,1)}\u00b0</b></div>
        <div><span>Path</span><b>${f(s.path,1)}\u00b0</b></div>
        <div><span>Face</span><b>${f(s.face,1)}\u00b0</b></div>
        <div><span>Carry</span><b>${f(s.carry)}</b><i>yd</i></div>
      </div>
      <div class="lm-actions"><button class="btn btn-accent" onclick="lmLoadTM(0)">Load into optimizer</button>
        <button class="btn" onclick="lmSaveTM(0)">Save as a session</button>
        <button class="btn lm-mini" onclick="lmOpenTrackman()">Import another</button></div>
      ${older?`<div class="lm-tm-older">Earlier sessions</div>${older}`:''}
    </div>`;
}
function lmLoadTM(i){
  const s=lmTrackmanDriver()[i]; if(!s) return;
  const set=(id,v,mn,mx)=>{ const el=document.getElementById(id); if(el&&v!=null&&isFinite(v)){ el.value=Math.max(mn,Math.min(mx,v)); return v<mn||v>mx; } return false; };
  const clipped=[set('drv-bspd',Math.round(s.bspd),100,200), set('drv-launch',Math.round(s.launch*2)/2,6,20), set('drv-spin',Math.round(s.spin/50)*50,1500,4500)].some(Boolean);
  if(typeof updateDriverOpt==='function') updateDriverOpt();
  if(typeof toast==='function') toast(clipped?'Loaded; a value was outside the optimizer\u2019s range and was clipped':'TrackMan driver numbers loaded into the optimizer');
}
function lmSaveTM(i){
  const s=lmTrackmanDriver()[i]; if(!s) return;
  const r1=v=>v==null?'':String(Math.round(v*10)/10);
  const dt=new Date(s.at), pad=n=>String(n).padStart(2,'0');   /* the local date, as the card shows it */
  const rec={ date:`${dt.getFullYear()}-${pad(dt.getMonth()+1)}-${pad(dt.getDate())}`, brand:'Trackman', ballSpeed:r1(s.bspd), launch:r1(s.launch), spin:s.spin!=null?String(Math.round(s.spin)):'',
              aoa:r1(s.aoa), path:r1(s.path), face:r1(s.face), smash:s.smash!=null?String(Math.round(s.smash*100)/100):'',
              notes:`${s.n} clean driver shots, TrackMan import${s.name?' '+s.name:''}`, tmSession:s.id };
  if(lmSessions().some(x=>x.tmSession===s.id)){ if(typeof toast==='function') toast('That session is already saved'); return; }
  lmSessions().push(rec); saveState(); lmRenderSection();
  if(typeof toast==='function') toast('Saved to your driver sessions');
}
function lmOpenTrackman(){ if(typeof simOpen==='function'){ simOpen(); simSetView('tm'); } }
function lmRenderSection(){ const w=document.getElementById('drv-lm-wrap'); if(w) w.innerHTML=lmSectionHTML(); }
function lmSaveSession(){
  const g=id=>{ const el=document.getElementById('lm-'+id); return el?String(el.value).trim():''; };
  const s={ date:g('date'), brand:g('brand'), ballSpeed:g('bspd'), launch:g('launch'), spin:g('spin'), aoa:g('aoa'), path:g('path'), face:g('face'), smash:g('smash'), notes:g('notes') };
  if(!s.ballSpeed && !s.launch && !s.spin){ if(typeof toast==='function') toast('Enter at least ball speed, launch or spin'); return; }
  lmSessions().push(s); saveState(); lmRenderSection();
  if(typeof toast==='function') toast('Session saved');
}
function lmLoadSession(i){
  const s=lmSessions()[i]; if(!s) return;
  const set=(id,v,mn,mx)=>{ const el=document.getElementById(id); const n=parseFloat(v); if(el&&!isNaN(n)) el.value=Math.max(mn,Math.min(mx,n)); };
  set('drv-bspd',s.ballSpeed,100,200); set('drv-launch',s.launch,6,20); set('drv-spin',s.spin,1500,4500);
  if(typeof updateDriverOpt==='function') updateDriverOpt();
  if(typeof toast==='function') toast('Loaded into optimizer');
}
function lmDeleteSession(i){ const ss=lmSessions(); if(i>=0&&i<ss.length){ ss.splice(i,1); saveState(); lmRenderSection(); } }
function lmImportFile(input){
  const file=input.files&&input.files[0]; if(!file) return;
  const reader=new FileReader();
  reader.onload=()=>{ try{ lmParseImport(String(reader.result||''), file.name); }catch(e){ if(typeof toast==='function') toast('Could not parse that file'); } input.value=''; };
  reader.readAsText(file);
}
function lmMapFields(o){
  const keys={}; Object.keys(o||{}).forEach(k=>{ keys[String(k).toLowerCase().replace(/[^a-z]/g,'')]=o[k]; });
  const pick=(...names)=>{ for(const n of names){ const v=keys[n]; if(v!=null&&String(v).trim()!=='') return String(v).trim(); } return ''; };
  const rec={ bspd:pick('ballspeed','ballspeedmph','clubballspeed','ballspd'),
    launch:pick('launchangle','launch','verticallaunch','launchv','vla'),
    spin:pick('spinrate','backspin','totalspin','spin'),
    aoa:pick('attackangle','angleofattack','aoa','attack'),
    path:pick('clubpath','path'),
    face:pick('faceangle','face'),
    smash:pick('smashfactor','smash') };
  return (rec.bspd||rec.launch||rec.spin)?rec:null;
}
function lmParseImport(text,name){
  let rec=null;
  if(/\.json$/i.test(name)||/^\s*[\[{]/.test(text)){ const j=JSON.parse(text); rec=lmMapFields(Array.isArray(j)?(j[0]||{}):j); }
  else {
    const lines=text.split(/\r?\n/).filter(l=>l.trim()); if(lines.length<2){ if(typeof toast==='function') toast('No data rows found'); return; }
    const delim=lines[0].indexOf('\t')>=0?'\t':',';
    const head=lines[0].split(delim).map(h=>h.trim()), row=lines[1].split(delim), obj={};
    head.forEach((h,i)=>obj[h]=row[i]); rec=lmMapFields(obj);
  }
  if(!rec){ if(typeof toast==='function') toast('No recognised launch-monitor columns'); return; }
  ['bspd','launch','spin','aoa','path','face','smash'].forEach(k=>{ const el=document.getElementById('lm-'+k); if(el&&rec[k]) el.value=rec[k]; });
  if(typeof toast==='function') toast('Imported — review, then Save session');
}

Object.assign(window, { LM_BRANDS, DRV_FALLBACK, DRV_SPIN_K, buildDriverOptimizerHTML, buildDriverTrajSVG, driverCarryModel, driverImpliedAttack, driverBest, updateDriverOpt,
  lmTrackmanDriver, lmTmCardHTML, lmLoadTM, lmSaveTM, lmOpenTrackman,
  lmSessions, lmSectionHTML, lmRenderSection, lmSaveSession, lmLoadSession, lmDeleteSession, lmImportFile, lmMapFields, lmParseImport });
