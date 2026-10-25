// SG diamond chart, setPath helper, savePhysical.

/* ============================================================
   SG DIAMOND — 4-axis spider chart (OTT / APP / ATG / PUTT)
   ============================================================ */
/* PRESUMED AREA HANDICAPS → a starting shape for the star (Mark, 2026-10-25). Until rounds
   measure it, the profile's own estimate of each part of the game — "as a +2, driving +1.5,
   approach +1, short game +2.5, putting +3" — is turned into strokes gained a round by the app's
   own handicap rule: per category, SG = −0.012 × (area handicap − benchmark) × D, where D is that
   category's strokes in a round (the Tour's: about 14 tee shots, 19 approaches, 7 around the
   green, 29 putts). PRESUMED, drawn dashed, and gone once measured rounds exist. */
const SG_AREA_SHOTS = { ott:14, app:19, atg:7, putt:29 };
const SG_SEED_AREAS = { ott:'+1.5', app:'+1', atg:'+2.5', putt:'+3' };   /* Mark's own estimate — the default player only */
function sgAreaHcps(){
  const P=(STATE&&STATE.profile)||{}, A=P.areaHcp;
  if(A && Object.values(A).some(v=>String(v||'').trim())) return A;
  return (typeof psActive==='function' && psActive()==='default') ? SG_SEED_AREAS : null;
}
function sgPresumed(){
  const A=sgAreaHcps(); if(!A) return null;
  const b=(typeof esCmp==='function')?(esCmp().hcp||0):0, out={}; let any=false;
  ['ott','app','atg','putt'].forEach(k=>{ const v=String(A[k]||'').trim(); if(!v) return;
    const h=(typeof parseHcp==='function')?parseHcp(v):parseFloat(v); if(!isFinite(h)) return;
    out[k]=-0.012*(h-b)*SG_AREA_SHOTS[k]; any=true; });
  return any?out:null;
}
function buildSGDiamond(){
  /* the one log (sg-tracking.js sgLog): Play rounds lead whenever there are any; rounds logged
     by hand are drawn as their own dashed shape rather than averaged in with measured ones */
  const S=(typeof sgLead==='function') ? sgLead() : {lead:STATE.scoring.rounds.filter(r=>r.ott!=null||r.app!=null||r.atg!=null||r.putt!=null), other:[], src:'manual'};
  const rs=S.lead;
  /* no measured rounds yet: the presumed shape from the area handicaps, drawn dashed */
  const PR=(!rs.length && typeof sgPresumed==='function') ? sgPresumed() : null;
  const avg=cat=>{ if(PR) return PR[cat]!=null?PR[cat]:null; const vals=rs.map(r=>r[cat]).filter(v=>v!=null);return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;};
  const avgO=cat=>{const vals=S.other.map(r=>r[cat]).filter(v=>v!=null);return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null;};
  const W=260,cx=W/2,cy=W/2,R=90;
  /* 4 axes, clockwise from top-left in the order a hole is played — the strokes-gained
     categories' own order (Broadie; the PGA Tour lists them so): OTT top-left, APP top-right,
     ATG bottom-right, PUTT bottom-left. There is no standard placement for the shape itself;
     this one reads like the page and walks the hole (Mark, 2026-10-18). Angles: 0 = right, y down. */
  const axes=[
    /* coloured as Home's flights are, by the club that plays each (Mark, 2026-10-18): the driver's
       pink, the irons' blue, the wedges' green — and putting in ink (black, light in dark mode) */
    {cat:'ott', label:'Off Tee', color:'var(--c-wood)', angle:225},
    {cat:'app', label:'Approach', color:'var(--c-iron)', angle:-45},
    {cat:'atg', label:'Around Green', color:'var(--c-wedge)', angle:45},
    {cat:'putt',label:'Putting',  color:'var(--ink)', angle:135},
  ];
  const angOf=cat=>axes.find(a=>a.cat===cat).angle;
  /* SG range: −3 to +2; map to 0–R radius */
  const sgToR=v=>Math.min(R,Math.max(4,((v+3)/5)*R));
  const toXY=(angle,r)=>{
    const rad=angle*Math.PI/180;
    return [cx+r*Math.cos(rad), cy+r*Math.sin(rad)];
  };
  /* Grid rings at −2, −1, 0, +1, +2 */
  const gridVals=[-2,-1,0,1,2];
  const gridRings=gridVals.map(v=>{
    const r=sgToR(v);
    const pts=axes.map(a=>{const [x,y]=toXY(a.angle,r);return `${x.toFixed(1)},${y.toFixed(1)}`;}).join(' ');
    const isZero=v===0;
    return `<polygon points="${pts}" fill="none" stroke="${isZero?'var(--border2)':'var(--border)'}" stroke-width="${isZero?'1.2':'0.6'}" opacity="${isZero?'0.8':'0.5'}"/>`;
  }).join('');
  /* Axis lines */
  const axisLines=axes.map(a=>{
    const [x,y]=toXY(a.angle,R+16);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="0.7" opacity="0.5"/>`;
  }).join('');
  /* Goal ring — the same goals as Post-Round → All rounds: your per-category targets when you
     have set them, otherwise the expected-strokes model's figure for your goal handicap
     (rdGoalSuggest: the benchmark's expected round minus the goal handicap's, on the course you
     play most) split evenly. It replaced a −goalHcp/4 rule of thumb, which put a +6 at +6.0 a
     round when the model says about +3.8. Clamped to the chart's range. */
  let goalPolygon='', goalLabel='';
  let goalVals=null;
  const G=STATE.goals&&STATE.goals.cats;
  if(G) goalVals={ott:G.ott, app:G.app, atg:G.arg, putt:G.putt};
  else if(typeof rdGoalSuggest==='function'){ const s=rdGoalSuggest(); if(s){ const e=s.total/4; goalVals={ott:e, app:e, atg:e, putt:e}; } }
  if(goalVals){
    const gr=cat=>sgToR(Math.max(-3,Math.min(2,+goalVals[cat]||0)));
    const gpts=axes.map(a=>{const [x,y]=toXY(a.angle,gr(a.cat));return `${x.toFixed(1)},${y.toFixed(1)}`;}).join(' ');
    goalPolygon=`<polygon points="${gpts}" fill="none" stroke="var(--green)" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.9"/>`;
    const [glx,gly]=toXY(angOf('atg'),gr('atg'));
    goalLabel=`<text x="${glx.toFixed(1)}" y="${(gly+10).toFixed(1)}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="6.5" fill="var(--green)" opacity="0.9" font-weight="700">goal</text>`;
  }
  /* Data polygon */
  const hasData=axes.some(a=>avg(a.cat)!=null);
  let dataPolygon='', dots='';
  if(hasData){
    const pts=axes.map(a=>{
      const v=avg(a.cat);
      const r=v!=null?sgToR(v):sgToR(-3);
      const [x,y]=toXY(a.angle,r);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    dataPolygon=`<polygon points="${pts}" fill="rgba(196,66,122,${PR?'.07':'.12'})" stroke="var(--gold2)" stroke-width="1.8"${PR?' stroke-dasharray="5 3"':''}/>`;
    dots=axes.map(a=>{
      const v=avg(a.cat);
      if(v==null) return '';
      const r=sgToR(v);
      const [x,y]=toXY(a.angle,r);
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${a.color}" stroke="#fff" stroke-width="1.2"/>
        <text x="${x.toFixed(1)}" y="${(y-8).toFixed(1)}" text-anchor="middle" font-family="'Arial Narrow',Arial,sans-serif" font-size="8.5" font-weight="800" fill="${a.color}">${v>=0?'+':''}${v.toFixed(2)}</text>`;
    }).join('');
  }
  /* Labels */
  const labels=axes.map(a=>{
    const [x,y]=toXY(a.angle,R+22);
    const anchor=a.angle>90&&a.angle<270?'end':a.angle===90||a.angle===270?'middle':'start';
    return `<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" text-anchor="middle" font-family="ui-monospace,'SF Mono','Courier New',monospace" font-size="8" fill="${a.color}" font-weight="600">${a.label}</text>`;
  }).join('');
  /* Grid value labels along the top-right axis */
  const gridLabels=gridVals.map(v=>{
    const r=sgToR(v);
    const [x,y]=toXY(-45,r);
    return `<text x="${(x+4).toFixed(1)}" y="${(y-3).toFixed(1)}" font-family="ui-monospace,'SF Mono','Courier New',monospace" font-size="6" fill="var(--muted)" opacity="0.7">${v>=0?'+':''}${v}</text>`;
  }).join('');
  const placeholder=!hasData?`<text x="${cx}" y="${cy+4}" text-anchor="middle" font-family="ui-monospace,'SF Mono','Courier New',monospace" font-size="9" fill="var(--muted)" opacity="0.6">Log rounds with SG data to populate</text>`:'';
  /* the hand-logged rounds, when Play rounds lead: their own dashed shape, labelled below */
  let otherPolygon='';
  if(S.other.length && axes.some(a=>avgO(a.cat)!=null)){
    const pts=axes.map(a=>{ const v=avgO(a.cat); const [x,y]=toXY(a.angle, v!=null?sgToR(v):sgToR(-3)); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');
    otherPolygon=`<polygon points="${pts}" fill="none" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="2 3"/>`;
  }
  const n=rs.length;
  const legend=PR?`<text x="${cx}" y="${W-4}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="6.5" fill="var(--muted)">presumed, from your area handicaps (Golfer Profile)</text>`:n?`<text x="${cx}" y="${W-4}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="6.5" fill="var(--muted)">${S.src==='play'?`${n} played in the app, per 18`:`${n} logged by hand`}${otherPolygon?` \u00b7 dashed: ${S.other.length} by hand`:''}</text>`:'';
  return `<svg viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" class="sg-diamond-svg" xmlns="http://www.w3.org/2000/svg">
    ${gridRings}${axisLines}${gridLabels}${goalPolygon}${goalLabel}${otherPolygon}${dataPolygon}${dots}${labels}${placeholder}${legend}
  </svg>`;
}

/* setPath helper for nested swing data */
function setPath(obj,path,val){
  const keys=path.split('.');
  let cur=obj;
  for(let i=0;i<keys.length-1;i++){
    if(cur[keys[i]]==null) cur[keys[i]]={};
    cur=cur[keys[i]];
  }
  cur[keys[keys.length-1]]=val;
}

function savePhysical(){
  const pf=STATE.profile;
  pf.handedness=document.getElementById('pf-hand')?.value||pf.handedness;
  pf.ageRange=document.getElementById('pf-age')?.value||pf.ageRange;
  /* Metric shows one cm box, imperial shows ft + in — whichever is on screen is the one to
     read. Storage stays the feet+inches pair either way, so switching units never rewrites
     the stored height. */
  const cmEl=document.getElementById('pf-htcm');
  if(cmEl){
    const cm=parseFloat(cmEl.value);
    if(!isNaN(cm)&&cm>0){ const tot=cm/2.54; pf.heightFt=String(Math.floor(tot/12)); pf.heightIn=String(Math.round(tot-Math.floor(tot/12)*12)); }
  } else {
    pf.heightFt=document.getElementById('pf-htft')?.value||pf.heightFt;
    pf.heightIn=document.getElementById('pf-htin')?.value||pf.heightIn;
  }
  const atf=document.getElementById('pf-atf')?.value;
  if(atf!==undefined&&atf!==''){ const n=parseFloat(atf); if(!isNaN(n)) pf.armToFloor=String(typeof isMetric==='function'&&isMetric('height')?+(n/2.54).toFixed(2):n); }
  pf.gloveSize=document.getElementById('pf-glove')?.value||pf.gloveSize;
  saveState(); refreshAll(); toast('Physical profile saved');
}



// Expose top-level declarations on window so inline handlers and
// other modules can resolve them during the staged ES-module migration.
Object.assign(window, { SG_AREA_SHOTS, SG_SEED_AREAS, sgAreaHcps, sgPresumed, buildSGDiamond, savePhysical, setPath });
