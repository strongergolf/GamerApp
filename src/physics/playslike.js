// What a shot PLAYS in wind and to a raised or lowered green, from the flight itself.
//
// WHY. The app used to carry three rules of thumb: a headwind cost 1% per mph, a tailwind gave 0.5%,
// a crosswind moved every club 2 yd per mph. They cannot be right for a whole bag, because the wind
// acts on the FLIGHT: how fast the air passes the ball, how much lift its spin makes of that, and how
// long it is up there. Same speed and launch, a 20 mph headwind takes 16% off a 7-iron spinning 3,000
// and 28% off one spinning 9,000. So every club is flown (physics/trajectory.js) with its own launch
// and spin, once calm and once in the wind, and the difference is the answer.
//
// PROVENANCE. The flight is checked against published wind numbers (trajectory_validation.mjs).
// Head and tail wind have those; CROSSWIND DRIFT DOES NOT: only rules of thumb of about 1 to 1.2 yd
// per mph are published, and this gives 1.3 for a wedge up to 1.8 for a driver. It follows from the
// same forces, but nobody has measured it here. See OUTSTANDING.md.
//
// NOT MODELLED: gusts, wind that changes with height or behind trees, how the run-out changes in
// wind, and the wider pattern a headwind gives a mis-hit.

/* Against the 16 published headwind figures the raw flight loses 8% too much in all (15 of the 16
   overshoot; it holds its lift a little too well, the residual trajectory.js already states). Tailwind
   figures split either side of it, so they are left alone. */
const WIND_HEAD_FIT = 0.92;
const PL_SHAPE = new Map(), PL_SHIFT = new Map();
const plPut = (m,k,v)=>{ if(m.size>4000) m.clear(); m.set(k,v); return v; };

/* The ball speed that makes this launch and spin carry exactly this number. The bag's carries are
   trusted; its ball speeds are not all measured, so the flight is fitted to the carry. */
function plShape(launch, spin, carry){
  const k=[launch.toFixed(1),Math.round(spin),carry.toFixed(1)].join('|');
  if(PL_SHAPE.has(k)) return PL_SHAPE.get(k);
  let lo=20, hi=230;
  for(let i=0;i<18;i++){ const m=(lo+hi)/2, c=ballCarry(m,launch,spin); if(c==null||c<carry) lo=m; else hi=m; }
  return plPut(PL_SHAPE,k,(lo+hi)/2);
}
/* One shot, calm against the conditions. windYd / elevYd = yards the carry CHANGES (− = shorter);
   driftYd + = moved right. */
function flightShift(launch, spin, carry, cond, vmax){
  const w=cond.wind||0, from=cond.from||0, rise=cond.riseYd||0;
  const k=[launch.toFixed(1),Math.round(spin),carry.toFixed(1),w,from,rise.toFixed(2),vmax?vmax.toFixed(1):''].join('|');
  if(PL_SHIFT.has(k)) return PL_SHIFT.get(k);
  /* vmax: a high shot cannot be given speed the player does not have; short of the number, it is
     judged on the flight it does make, in proportion */
  const b=Math.min(plShape(launch,spin,carry), vmax||999), a=ballFlight(b,launch,spin), q=a?carry/a.carry:1;
  if(!a) return plPut(PL_SHIFT,k,null);
  const wo={wind:w, windFrom:from};
  const v=w?ballFlight(b,launch,spin,wo):a;
  if(!v) return plPut(PL_SHIFT,k,null);
  const h=rise?ballFlight(b,launch,spin,Object.assign({landHeightFt:rise*3},wo)):v;
  /* a green above the ball's apex cannot be reached on this flight: carry on down the landing angle */
  const elev=h ? h.carry-v.carry : -rise/Math.tan(v.landAngle*Math.PI/180);
  /* Into the wind never adds and downwind never takes away. Under about 70 yards a low part wedge
     moves a yard or two either way, which is inside what the model can tell. */
  let wy=(v.carry-a.carry)*q; const head=Math.cos(from*Math.PI/180);
  if(wy<0) wy*=WIND_HEAD_FIT;
  if(head>0.05) wy=Math.min(0,wy); else if(head<-0.2) wy=Math.max(0,wy);
  return plPut(PL_SHIFT,k,{ windYd:wy, elevYd:elev, driftYd:(h||v).driftYd*q,
                            landAngle:(h||v).landAngle, apexFt:v.apexFt });
}
/* Every calm flight the bag offers, shortest first: each club's full swing, and below the shortest of
   those its own part swings, so a 50-yard shot is judged as a part wedge and not a full one. */
function plBag(){
  const out=[];
  wedgeModel(true).forEach(c=>{ const L=apLadder(c.id);
    RUNG_KEYS.forEach(k=>{ const r=L[k]; if(r&&r.carry>0&&c.carries[k]!=null) out.push({key:k, carry:r.carry, launch:c.launch[k], spin:c.spin[k]}); }); });
  (STATE.clubs||[]).forEach(c=>{ if(c.type==='putter'||!(typeof isDriverClub==='function'&&isDriverClub(c))) return;
    const p=perf(c.id); if(p.carry>0) out.push({key:'full', carry:window.adjustOn?adjCarry(p.carry):p.carry, launch:p.launch||12, spin:p.spin||2700}); });
  const full=out.filter(f=>f.key==='full').sort((a,b)=>a.carry-b.carry);
  if(!full.length) return [];
  return out.filter(f=>f.key!=='full'&&f.carry<full[0].carry-3).sort((a,b)=>a.carry-b.carry).concat(full);
}
/* S yards in these conditions plays as `plays` yards on a calm, level day.
     windYd / elevYd  what each adds (+ = plays longer), and they sum exactly
     aimYd            where to start it (+ = aim right)
   `shot` {lm, sm} scales launch and spin for a flighted or a high shot.
   It is solved for the shot actually hit: 150 into the wind is judged on the longer club it takes. */
function playsLike(S, cond, shot){
  const none={ plays:S, windYd:0, elevYd:0, aimYd:0, landAngle:null };
  const bag=plBag(); if(!(S>0)||!bag.length) return none;
  const lm=(shot&&shot.lm)||1, sm=(shot&&shot.sm)||1;
  const at=(X,c)=>{
    const one=f=>flightShift(Math.max(3,Math.min(60,f.launch*lm)), f.spin*sm, f.carry, c, shot?plShape(f.launch,f.spin,f.carry)*1.2:0);
    let i=bag.findIndex(f=>f.carry>=X);
    if(i<=0){ const e=i===0?bag[0]:bag[bag.length-1], r=one(e); if(!r) return null; const q=X/e.carry;   /* off either end: in proportion */
      return { windYd:r.windYd*q, elevYd:r.elevYd, driftYd:r.driftYd*q, landAngle:r.landAngle }; }
    const A=bag[i-1], B=bag[i], a=one(A), b=one(B); if(!a||!b) return a||b;
    const t=(X-A.carry)/((B.carry-A.carry)||1), m=k=>a[k]+(b[k]-a[k])*t;
    return { windYd:m('windYd'), elevYd:m('elevYd'), driftYd:m('driftYd'), landAngle:m('landAngle') };
  };
  const solve=c=>{ let X=S, r=null; for(let i=0;i<14;i++){ r=at(X,c); if(!r) return null; const n=S-r.windYd-r.elevYd; if(Math.abs(n-X)<0.02){ X=n; break; } X+=(n-X)*0.8; } return {X:Math.max(1,X), r}; };
  const w=(cond.wind)?solve({wind:cond.wind, from:cond.from||0, riseYd:0}):{X:S, r:null};
  const h=solve({wind:cond.wind||0, from:cond.from||0, riseYd:cond.riseYd||0});
  if(!w||!h) return none;
  return { plays:h.X, windYd:w.X-S, elevYd:cond.riseYd?h.X-w.X:0, aimYd:h.r?-h.r.driftYd:0, landAngle:h.r?h.r.landAngle:null };
}
/* The same question for ONE practised swing (an Approach option): what must this club, on this rung,
   be swung to so it finishes S away? `total` is the rung's own number; the wind works on the carry
   in proportion to how far it is hit, the hill does not. */
function rungNeeds(club, key, total, S, cond){
  const L=apLadder(club.id)[key], carry=L?L.carry:total;
  const r=flightShift(club.launch[key], club.spin[key], Math.max(10,carry), cond);
  if(!r) return { plays:S, aimYd:0 };
  const plays=(S-r.elevYd)/Math.max(0.3, 1+r.windYd/total);
  return { plays, aimYd:-r.driftYd*plays/total };
}
/* 0 = into, + = off the right, − = off the left, ±180 = behind */
function windFromTxt(deg){
  let a=((parseFloat(deg)||0)%360+540)%360-180; const m=Math.abs(a), side=a>0?'right':'left';
  return m<=10?'into':m<80?`into, off the ${side}`:m<=100?`off the ${side}`:m<170?`helping, off the ${side}`:'helping';
}

Object.assign(window, { WIND_HEAD_FIT, flightShift, playsLike, rungNeeds, windFromTxt, plBag });
