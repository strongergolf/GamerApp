// What a shot PLAYS: lie, slope underfoot, shot type, wind and a raised or lowered green, all from the flight itself.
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
// THE SHOT ITSELF (2026-12-25). Slope, lie and shot type used to be flat yards: a hill was 10 or 20 for every
// club, rough 6 from anywhere. Each is now a change to launch, spin, speed or direction, and is flown:
//   slope along the line   swinging with the hill, launch moves by the hill's own angle. GEOMETRY.
//   ball above / below     the whole swing leans over with the slope, so the ball starts and curves toward the
//                          low side: more with loft. GEOMETRY above; below is taken at half, since you cannot
//                          lengthen the club to match (PRESUMED).
//   rough                  a RANGE of ball speeds and spins, physics/rough.js; the number here is its middle strike.
//   other lies             lost speed. The size is the old presumed figure at 150 yd, now in proportion.
//   shot types             PL_SHOT below. PRESUMED launch and spin; the distance follows from them.
// Each is counted where the ball FINISHES: the change in carry plus the change in roll, the roll from the
// landing angle and spin (dpRollEst).
//
// NOT MODELLED: gusts, wind that changes with height or behind trees, and the wider pattern a headwind
// gives a mis-hit.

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
/* Shot types against the same club's stock shot. lm / sm = launch and spin, add = degrees of launch on top. Speed: 'tq' is your own 10:00
   swing's (these are held-back shots; the little that less loft adds is left out, as gripping down costs
   about the same), 'loft' is what the extra loft leaves of a full one (expectedSmash). */
const PL_SHOT = {
  stock:     { lm:1.00, sm:1.00 },
  stinger:   { lm:0.50, sm:0.75, speed:'tq' },
  knockdown: { lm:0.60, sm:0.80, speed:'tq' },
  high:      { lm:1.00, add:3.5, sm:1.08, speed:'loft' },   /* Mark: 3-4 deg above stock, about one club */
  flop:      { lm:1.60, sm:1.15, speed:'loft' }
};
const PL_SIDE_BELOW = 0.5;                       /* how much of a ball-below slope reaches the swing */
const PL_GRIP = { above:0.027, below:0.013 };    /* distance lost at 10 deg of side slope: gripping down / reaching */
const PL_LIE_REF = 150;                          /* the distance the lie figures (EY_SITUATION, EY_LIE) are quoted at */
/* The share of the ball speed a lie leaves, so that the shot FINISHES (carry and roll) 150 / (150 + yd) as far. */
const PL_LIE = new Map();
function plLieSpeed(b0, launch, spin, yd){
  const k=[b0.toFixed(1),launch.toFixed(1),Math.round(spin),yd].join('|'); if(PL_LIE.has(k)) return PL_LIE.get(k);
  const fin=q=>{ const r=ballFlight(b0*q,launch,spin); return r?r.carry+plRoll(r,spin):0; }, want=fin(1)*PL_LIE_REF/(PL_LIE_REF+yd);
  let lo=0.5, hi=1.2; for(let i=0;i<14;i++){ const m=(lo+hi)/2; if(fin(m)<want) lo=m; else hi=m; }
  return plPut(PL_LIE,k,(lo+hi)/2);
}
/* A calm shot changed by `mod`: { slope deg (+ uphill), side deg (+ ball above the feet), lieYd (yards it plays
   longer at 150), rough (a lie of ROUGH_LIES or 'mix'; strike = one strike of it), shot }. `f` is the bag entry it came from (tq, vf). */
function plMod(f, mod, b0){
  let L=f.launch, s=f.spin, k=1, hl=0, ax=0;
  if(mod.rough){ const r=mod.strike||roughMid(mod.rough); L+=r.up; s*=r.s; k*=r.k; }
  if(mod.lieYd) k*=plLieSpeed(b0, f.launch, f.spin, mod.lieYd);
  const T=PL_SHOT[mod.shot];
  if(T&&T!==PL_SHOT.stock){
    const L0=L; L=L*T.lm+(T.add||0); s*=T.sm;
    if(T.speed==='tq') k*=speedRatioForCarry(f.tq||0.92);
    if(T.speed==='loft'){ const v=f.vf||f.launch*1.5; k*=expectedSmash(v+(L-L0)/0.85)/expectedSmash(v); }
  }
  if(mod.slope){ L+=mod.slope; hl-=mod.slope*0.1; }          /* uphill pulls a touch, downhill pushes (PRESUMED) */
  L=Math.max(2,Math.min(65,L));
  if(mod.side){
    const g=mod.side>0?mod.side:mod.side*PL_SIDE_BELOW, r=g*Math.PI/180, l=L*Math.PI/180;
    hl-=Math.atan(Math.tan(l)*Math.sin(r))*180/Math.PI; ax=-g;
    L=Math.asin(Math.sin(l)*Math.cos(r))*180/Math.PI;
    k*=speedRatioForCarry(1-(mod.side>0?PL_GRIP.above:PL_GRIP.below)*Math.abs(mod.side)/10);
  }
  return { launch:L, spin:s, k, opt:(hl||ax)?{hLaunch:hl, axis:ax}:{} };
}
const plRoll = (r,s)=> dpRollEst(r.landAngle, s, r.carry);
/* One shot, calm against the conditions. modYd / windYd / elevYd = yards the FINISH changes (− = shorter) for the
   shot itself (mod), the wind and the hill to the green; windCarry is the wind's share of the carry alone, the part
   the published figures measure; sideYd / driftYd = sideways, + = right, from the lie and from the wind. */
function flightShift(launch, spin, carry, cond, mod, f){
  const w=cond.wind||0, from=cond.from||0, rise=cond.riseYd||0;
  const k=[launch.toFixed(1),Math.round(spin),carry.toFixed(1),w,from,rise.toFixed(2),mod?JSON.stringify(mod)+(f&&f.tq||'')+'/'+(f&&f.vf||'')+(mod.rough?roughFit().shift.toFixed(4)+'/'+roughFit().widen.toFixed(3):''):''].join('|');
  if(PL_SHIFT.has(k)) return PL_SHIFT.get(k);
  const b0=plShape(launch,spin,carry), a0=ballFlight(b0,launch,spin);
  if(!a0) return plPut(PL_SHIFT,k,null);
  const m=mod?plMod(Object.assign({},f,{launch,spin}),mod,b0):{launch,spin,k:1,opt:{}};
  const b=b0*m.k, fly=o=>ballFlight(b,m.launch,m.spin,Object.assign({},m.opt,o));
  const a=mod?fly():a0;
  if(!a) return plPut(PL_SHIFT,k,null);
  const wo={wind:w, windFrom:from};
  const v=w?fly(wo):a;
  if(!v) return plPut(PL_SHIFT,k,null);
  const h=rise?fly(Object.assign({landHeightFt:rise*3},wo)):v;
  const ra=plRoll(a,m.spin), rv=w?plRoll(v,m.spin):ra;
  /* a green above the ball's apex cannot be reached on this flight: carry on down the landing angle */
  const elev=h ? h.carry-v.carry : -rise/Math.tan(v.landAngle*Math.PI/180);
  /* Into the wind never adds and downwind never takes away. Under about 70 yards a low part wedge
     moves a yard or two either way, which is inside what the model can tell. */
  let wy=v.carry-a.carry; const head=Math.cos(from*Math.PI/180);
  if(wy<0) wy*=WIND_HEAD_FIT;
  const only=x=>head>0.05?Math.min(0,x):head<-0.2?Math.max(0,x):x;
  wy=only(wy);
  return plPut(PL_SHIFT,k,{ modYd:mod?a.carry-a0.carry+ra-plRoll(a0,spin):0, modRoll:mod?ra-plRoll(a0,spin):0,
                            windYd:only(wy+rv-ra), windCarry:wy, elevYd:elev, sideYd:a.driftYd, driftYd:(h||v).driftYd-a.driftYd,
                            landAngle:(h||v).landAngle, apexFt:v.apexFt });
}
/* Every calm flight the bag offers, shortest first: each club's full swing, and below the shortest of
   those its own part swings, so a 50-yard shot is judged as a part wedge and not a full one. */
const plExtra=id=>{ const L=apLadder(id), d=(STATE.dplane||{})[id]||{}, p=perf(id);
  return { tq:L.tq&&L.full?L.tq.total/L.full.total:0.92, vfk:d.vFace!=null&&p.launch>0?d.vFace/p.launch:1.5 }; };
function plBag(){
  const out=[];
  wedgeModel(true).forEach(c=>{ const L=apLadder(c.id), x=plExtra(c.id);
    RUNG_KEYS.forEach(k=>{ const r=L[k]; if(r&&r.carry>0&&c.carries[k]!=null) out.push({key:k, carry:r.carry, launch:c.launch[k], spin:c.spin[k], tq:x.tq, vf:c.launch[k]*x.vfk}); }); });
  (STATE.clubs||[]).forEach(c=>{ if(c.type==='putter'||!(typeof isDriverClub==='function'&&isDriverClub(c))) return;
    const p=perf(c.id), x=plExtra(c.id); if(p.carry>0) out.push({key:'full', carry:window.adjustOn?adjCarry(p.carry):p.carry, launch:p.launch||12, spin:p.spin||2700, tq:x.tq, vf:(p.launch||12)*x.vfk}); });
  const full=out.filter(f=>f.key==='full').sort((a,b)=>a.carry-b.carry);
  if(!full.length) return [];
  return out.filter(f=>f.key!=='full'&&f.carry<full[0].carry-3).sort((a,b)=>a.carry-b.carry).concat(full);
}
/* S yards in these conditions plays as `plays` yards of stock shot on a calm, level day.
     cond    { wind, from, riseYd }
     stages  [[name, mod], ...]: the shot's own changes in the order they are counted
     parts   what each stage adds (+ = plays longer); with windYd and elevYd they sum exactly
     aimYd   where to start it for the wind (+ = right); sideYd  where the lie moves it (+ = right)
   Each is solved for the shot actually hit: 150 into the wind is judged on the longer club it takes. `over` = the
   number is past the longest club in the bag. */
function playsLike(S, cond, stages){
  const none={ plays:S, parts:{}, windYd:0, elevYd:0, aimYd:0, sideYd:0, rollYd:0, landAngle:null, over:false };
  const bag=plBag(); if(!(S>0)||!bag.length) return none;
  const KEYS=['modYd','modRoll','windYd','elevYd','sideYd','driftYd','landAngle'];
  const at=(X,c,mod)=>{
    const one=f=>flightShift(Math.max(3,Math.min(60,f.launch)), f.spin, f.carry, c, mod, f);
    let i=bag.findIndex(f=>f.carry>=X);
    if(i<=0){ const e=i===0?bag[0]:bag[bag.length-1], r=one(e); if(!r) return null; const q=X/e.carry;   /* off either end: in proportion */
      const o={}; KEYS.forEach(k=>{ o[k]=(k==='elevYd'||k==='landAngle')?r[k]:r[k]*q; }); return o; }
    const A=bag[i-1], B=bag[i], a=one(A), b=one(B); if(!a||!b) return a||b;
    const t=(X-A.carry)/((B.carry-A.carry)||1), o={}; KEYS.forEach(k=>{ o[k]=a[k]+(b[k]-a[k])*t; }); return o;
  };
  const solve=(c,mod)=>{ let X=S, r=null; for(let i=0;i<40;i++){ r=at(X,c,mod); if(!r) return null; const n=S-r.modYd-r.windYd-r.elevYd; if(Math.abs(n-X)<0.02){ X=n; break; } X+=(n-X)*0.6; X=Math.max(1,Math.min(600,X)); } return {X:Math.max(1,X), r}; };
  const calm={wind:0, from:0, riseYd:0}, parts={}; let X=S, mod=null, r=null;
  const step=(c)=>{ const q=solve(c,mod); if(!q) return 0; const d=q.X-X; X=q.X; r=q.r; return d; };
  (stages||[]).forEach(([name,m])=>{ if(!m){ parts[name]=0; return; } mod=Object.assign({},mod,m,m.lieYd&&mod&&mod.lieYd?{lieYd:m.lieYd+mod.lieYd}:{}); parts[name]=step(calm); });
  const side=r?r.sideYd:0, roll=r?r.modRoll:0;
  const windYd=cond.wind?step({wind:cond.wind, from:cond.from||0, riseYd:0}):0;
  const elevYd=cond.riseYd?step({wind:cond.wind||0, from:cond.from||0, riseYd:cond.riseYd}):0;
  if(!r) r=at(S,calm,null);
  /* from the rough: where the short and long ones finish, flown with the club that plays the number */
  let range=null;
  if(mod&&mod.rough){ const f=bag.find(b=>b.carry>=X)||bag[bag.length-1], g=roughRange(Math.max(3,Math.min(60,f.launch)), f.spin, f.carry, cond, mod, f), q=X/f.carry;
    if(g) range={ short:S+g.short*q, long:S+g.long*q }; }
  return { plays:X, range, parts, windYd, elevYd, aimYd:r?-r.driftYd:0, sideYd:side, rollYd:roll, landAngle:r?r.landAngle:null, over:X>bag[bag.length-1].carry+5 };
}
/* The same question for ONE practised swing (an Approach option): what must this club, on this rung,
   be swung to so it finishes S away? `total` is the rung's own number; the shot and the wind work in proportion to
   how far it is hit, the hill to the green does not. */
function rungNeeds(club, key, total, S, cond){
  const L=apLadder(club.id)[key], carry=L?L.carry:total, x=plExtra(club.id);
  const r=flightShift(club.launch[key], club.spin[key], Math.max(10,carry), cond, cond.mod||null, {tq:x.tq, vf:club.launch[key]*x.vfk});
  if(!r) return { plays:S, aimYd:0 };
  const plays=(S-r.elevYd)/Math.max(0.3, 1+(r.windYd+r.modYd)/total);
  return { plays, aimYd:-(r.driftYd+r.sideYd)*plays/total };
}
/* That swing's short and long from the rough: where they finish and pitch (roughRange, physics/rough.js). Flown only for
   the options shown, and kept: it is the same for every distance that swing is asked for. */
function rungRange(club, key, total, plays, S, cond){
  if(!cond||!cond.mod||!cond.mod.rough) return null;
  const L=apLadder(club.id)[key], x=plExtra(club.id), q=plays/total;
  const g=roughRange(club.launch[key], club.spin[key], Math.max(10,L?L.carry:total), cond, cond.mod, {tq:x.tq, vf:club.launch[key]*x.vfk});
  return g&&{ short:S+g.short*q, long:S+g.long*q, carryShort:(g.midCarry+g.carryShort)*q, carryLong:(g.midCarry+g.carryLong)*q, apexLow:g.apexLow, apexHigh:g.apexHigh };
}
/* 0 = into, + = off the right, − = off the left, ±180 = behind */
function windFromTxt(deg){
  let a=((parseFloat(deg)||0)%360+540)%360-180; const m=Math.abs(a), side=a>0?'right':'left';
  return m<=10?'into':m<80?`into, off the ${side}`:m<=100?`off the ${side}`:m<170?`helping, off the ${side}`:'helping';
}

Object.assign(window, { WIND_HEAD_FIT, PL_SHOT, PL_LIE_REF, plMod, plShape, flightShift, playsLike, rungNeeds, rungRange, windFromTxt, plBag });
