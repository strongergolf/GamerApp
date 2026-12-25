// ROUGH: a range of strikes, not a number (Mark, 2026-12-25).
//
// A ball in the rough has no known cost. What the lie does is widen what can happen: how much ball speed
// gets through the grass, and how much spin. So a lie here is a spread of ball speed and a spread of spin,
// and the whole spread is flown (physics/trajectory.js) with the club's own launch. What comes out is
// lopsided by itself: a bad strike loses a lot, and a flyer gains only a little.
//
// It replaced: rough = 6 yd at 150, sitting down 8, buried 12, a separate "flyer" lie you had to predict, and an
// engine pattern stretched 35% the same way long and short.
//
// PROVENANCE. The flight is the app's own. The spreads are PRESUMED: the one published test (Abraham, TrackMan,
// single shots from about 160) had a flyer go 172 and a ball sitting down 139, and both fall inside them. The
// shares of ROUGH_MIX are presumed too. Shots logged from the rough in Play take over as they come in (roughFit).
// The range is the LIE only: the golfer's own swing-to-swing spread is separate, and the engine adds it.
//
// speed / spin = [middle, one sd] as a share of the clean strike; up = degrees of launch added at the middle spin.
const ROUGH_LIES = {
  up:     { label:'Sitting up',   speed:[0.985,0.012], spin:[0.80,0.15], up:1.5 },
  down:   { label:'Sitting down', speed:[0.930,0.045], spin:[0.65,0.18], up:2.0 },
  buried: { label:'Buried',       speed:[0.840,0.070], spin:[0.55,0.18], up:2.0 }
};
/* Not sure, or not known yet (a map cannot see how the ball sits): how often each happens. */
const ROUGH_MIX = { up:0.50, down:0.40, buried:0.10 };
const ROUGH_SPEED = [0.40,1.01], ROUGH_SPIN = [0.30,1.05];      /* nothing past a clean strike, nothing absurd */
const ROUGH_LO = 0.10, ROUGH_HI = 0.90;                         /* "short" and "long": 8 shots in 10 between them */
const ROUGH_NV = 7, ROUGH_NS = 3;                               /* strikes flown per lie: speed by spin, equal chances */

/* standard normal, both ways (Acklam's inverse; the tails are not needed past 4 sd) */
function normCdf(z){ const t=1/(1+0.2316419*Math.abs(z)), d=0.3989422804*Math.exp(-z*z/2);
  const p=d*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429)))); return z>0?1-p:p; }
function normInv(p){ let lo=-6, hi=6; for(let i=0;i<44;i++){ const m=(lo+hi)/2; if(normCdf(m)<p) lo=m; else hi=m; } return (lo+hi)/2; }

/* ---- your own shots: how far the ball really came out, blended in by how many there are ---- */
const ROUGH_FIT_K = 25, ROUGH_FIT_MIN = 5;
let roughFitKey=null, roughFitVal={n:0, w:0, shift:0, widen:1, measured:null};
const roughLog = ()=>(typeof pmRoughShots==='function') ? pmRoughShots() : {key:'none', list:[]};
function roughFit(){
  const D=roughLog(), key=(window.stratCacheEpoch||0)+'|'+D.key; if(key===roughFitKey) return roughFitVal;
  roughFitKey=key; const n=D.list.length; let out={n, w:0, shift:0, widen:1, measured:null};
  if(n>=ROUGH_FIT_MIN){
    /* each shot as a share of that club's stock total; the model's mix over the same clubs beside it */
    const q=D.list.map(x=>x.yd/x.stock-1).sort((a,b)=>a-b), med=n%2?q[(n-1)/2]:(q[n/2-1]+q[n/2])/2, mean=q.reduce((a,b)=>a+b,0)/n;
    const own=D.list.reduce((a,x)=>a+Math.pow(aimSigmaDist(x.stock)/x.stock,2)+x.mv/(x.stock*x.stock),0)/n;   /* the swing's own spread, and the position error */
    const vLie=Math.max(0, q.reduce((a,b)=>a+(b-mean)*(b-mean),0)/(n-1)-own);
    let m0=0, v0=0; D.list.forEach(x=>{ const r=roughRaw(x.stock); m0+=r.med/n; v0+=r.sd*r.sd/n; });
    const w=n/(n+ROUGH_FIT_K);
    out={ n, w, shift:Math.max(-0.2,Math.min(0.1,w*(med-m0))), widen:v0>0?Math.max(0.4,Math.min(1.8,Math.sqrt(((1-w)*v0+w*vLie)/v0))):1,
          measured:{med, sd:Math.sqrt(vLie), modelMed:m0, modelSd:Math.sqrt(v0)} };
  }
  return (roughFitVal=out);
}

/* The strikes of a lie: [{w, k ball speed, s spin, up degrees}], and the middle one. `raw` leaves your own shots out. */
const ROUGH_NODES = new Map();
function roughStrikes(lie, raw){
  const F=raw?{shift:0, widen:1}:roughFit(), key=[lie,F.shift.toFixed(4),F.widen.toFixed(3)].join('|');
  if(ROUGH_NODES.has(key)) return ROUGH_NODES.get(key); if(ROUGH_NODES.size>60) ROUGH_NODES.clear();
  const kf=F.shift?speedRatioForCarry(1+F.shift):1, clamp=(v,[a,b])=>Math.max(a,Math.min(b,v));
  const strike=(L,zv,zs)=>{ const s=clamp(L.spin[0]+L.spin[1]*F.widen*zs,ROUGH_SPIN);
    return { k:clamp(L.speed[0]+L.speed[1]*F.widen*zv,ROUGH_SPEED)*kf, s, up:L.up*(1-s)/(1-L.spin[0]) }; };
  const parts=lie==='mix' ? Object.entries(ROUGH_MIX) : [[ROUGH_LIES[lie]?lie:'down',1]], nodes=[];
  parts.forEach(([id,share])=>{ const L=ROUGH_LIES[id];
    for(let i=0;i<ROUGH_NV;i++) for(let j=0;j<ROUGH_NS;j++)
      nodes.push(Object.assign({w:share/(ROUGH_NV*ROUGH_NS)}, strike(L, normInv((i+0.5)/ROUGH_NV), normInv((j+0.5)/ROUGH_NS)))); });
  let mid;
  if(parts.length===1) mid=strike(ROUGH_LIES[parts[0][0]],0,0);
  else {                                       /* the middle OUTCOME of the mix: the strikes whose 7-iron finishes nearest the middle, averaged */
    const H=nodes.map(n=>{ const r=ballFlight(119*n.k,18.5+n.up,7000*n.s); return {n, w:n.w, v:r.carry+dpRollEst(r.landAngle,7000*n.s,r.carry)}; });
    const q=roughQuant(H,[0.5])[0]; let c=0; const N=H.sort((a,b)=>Math.abs(a.v-q)-Math.abs(b.v-q)).filter(h=>{ const ok=c<0.2; c+=h.w; return ok; });
    const W=N.reduce((a,h)=>a+h.w,0), m=f=>N.reduce((a,h)=>a+h.n[f]*h.w,0)/W; mid={k:m('k'), s:m('s'), up:m('up')};
  }
  const out={nodes, mid}; ROUGH_NODES.set(key,out); return out;
}
const roughMid = lie=>roughStrikes(lie).mid;
/* weighted quantiles of [{v,w}], read between the middles of neighbouring values */
function roughQuant(list, ps){
  const a=list.slice().sort((x,y)=>x.v-y.v), W=a.reduce((s,x)=>s+x.w,0); let c=0; const at=a.map(x=>{ const m=(c+x.w/2)/W; c+=x.w; return m; });
  return ps.map(p=>{ let i=at.findIndex(q=>q>=p); if(i===0) return a[0].v; if(i<0) return a[a.length-1].v;
    const t=(p-at[i-1])/((at[i]-at[i-1])||1); return a[i-1].v+(a[i].v-a[i-1].v)*t; });
}

/* ONE CLUB'S RANGE FROM THIS LIE, in these conditions: where the short and long ones finish and pitch, in yards from
   the middle one. `mod` is the shot (plMod, playslike.js) and carries the lie as mod.rough. */
const ROUGH_RANGE = new Map();
function roughRange(launch, spin, carry, cond, mod, f){
  if(!mod||!mod.rough) return null;
  const c=cond||{}, fit=roughFit(), key=[launch.toFixed(1),Math.round(spin),carry.toFixed(1),c.wind||0,c.from||0,(c.riseYd||0).toFixed(1),JSON.stringify(mod),f&&f.tq||'',f&&f.vf||'',fit.shift.toFixed(4),fit.widen.toFixed(3)].join('|');
  if(ROUGH_RANGE.has(key)) return ROUGH_RANGE.get(key); if(ROUGH_RANGE.size>1500) ROUGH_RANGE.clear();
  const b0=plShape(launch,spin,carry), S=roughStrikes(mod.rough), base=Object.assign({},f,{launch,spin});
  const o={}; if(c.wind){ o.wind=c.wind; o.windFrom=c.from||0; } if(c.riseYd) o.landHeightFt=c.riseYd*3;
  const hit=n=>{ const m=plMod(base, Object.assign({},mod,{strike:n}), b0), go=x=>ballFlight(b0*m.k, m.launch, m.spin, Object.assign({},m.opt,x));
    const r=go(o)||go(Object.assign({},o,{landHeightFt:0})); return r?{c:r.carry, t:r.carry+dpRollEst(r.landAngle,m.spin,r.carry), h:r.apexFt}:null; };
  const M=hit(S.mid); let out=null;
  if(M){ const H=S.nodes.map(n=>{ const h=hit(n); return h&&Object.assign(h,{w:n.w}); }).filter(Boolean);
    const q=k=>roughQuant(H.map(h=>({v:h[k]-M[k],w:h.w})),[ROUGH_LO,0.5,ROUGH_HI]), t=q('t'), cc=q('c'), h=q('h');
    out={ short:t[0], mid:t[1], long:t[2], carryShort:cc[0], carryMid:cc[1], carryLong:cc[2], apexLow:M.h+h[0], apexMid:M.h, apexHigh:M.h+h[2], midCarry:M.c, midFinish:M.t }; }
  ROUGH_RANGE.set(key,out); return out;
}

/* ---- FOR THE ENGINE: the mix, at any distance, as shares of that distance ----
   Every ~20 yards of the bag is flown once; a distance between two reads between them. `fr` = where equal shares of
   the shots finish against a clean one, `med` its middle, `sd` its spread. */
const ROUGH_FR_N = 25;
let roughRowsKey=null, roughRows=[], roughRawKey=null, roughRawRows=[];
function roughBuild(raw){
  const bag=plBag(), S=roughStrikes('mix',raw), rows=[]; let last=-99;
  bag.forEach((f,i)=>{ if(f.carry-last<18 && i!==bag.length-1) return; last=f.carry;
    const L=Math.max(3,Math.min(60,f.launch)), b0=plShape(L,f.spin,f.carry), base=ballFlight(b0,L,f.spin); if(!base) return;
    const T0=base.carry+dpRollEst(base.landAngle,f.spin,base.carry);
    const R0=T0-base.carry, V=S.nodes.map(n=>{ const r=ballFlight(b0*n.k, Math.min(65,L+n.up), f.spin*n.s); if(!r) return null;
      const g=dpRollEst(r.landAngle,f.spin*n.s,r.carry); return {v:(r.carry+g)/T0-1, w:n.w, g:(g-R0)/T0}; }).filter(Boolean).sort((a,b)=>a.v-b.v);
    /* how much more the ones that finish about there have run: it decides what they carried */
    let c=0; const W=V.reduce((a,x)=>a+x.w,0); V.forEach(x=>{ x.p=(c+x.w/2)/W; c+=x.w; });
    const run=Array.from({length:ROUGH_FR_N},(_,k)=>{ const p=(k+0.5)/ROUGH_FR_N; let a=0,b=0; V.forEach(x=>{ const t=Math.max(0,1-Math.abs(x.p-p)/0.12)*x.w; a+=x.g*t; b+=t; }); return b?a/b:0; });
    const m=V.reduce((a,x)=>a+x.v*x.w,0)/V.reduce((a,x)=>a+x.w,0);
    rows.push({ d:f.carry, run, fr:roughQuant(V, Array.from({length:ROUGH_FR_N},(_,k)=>(k+0.5)/ROUGH_FR_N)), med:roughQuant(V,[0.5])[0], mean:m,
                sd:Math.sqrt(V.reduce((a,x)=>a+x.w*(x.v-m)*(x.v-m),0)/V.reduce((a,x)=>a+x.w,0)) }); });
  return rows;
}
function roughAt(rows, d){
  if(!rows.length) return {fr:[0], run:[0], med:0, mean:0, sd:0};
  let i=rows.findIndex(r=>r.d>=d); if(i<0) i=rows.length-1; const B=rows[i], A=rows[Math.max(0,i-1)];
  const t=B.d===A.d?1:Math.max(0,Math.min(1,(d-A.d)/(B.d-A.d))), mix=(a,b)=>a+(b-a)*t;
  return { fr:A.fr.map((v,k)=>mix(v,B.fr[k])), run:A.run.map((v,k)=>mix(v,B.run[k])), med:mix(A.med,B.med), mean:mix(A.mean,B.mean), sd:mix(A.sd,B.sd) };
}
/* both read today's bag, so they are dropped with the engine's other caches (aimShapeReset bumps the epoch) */
function roughRaw(d){ const k=(window.stratCacheEpoch||0)+'|'+!!window.adjustOn; if(k!==roughRawKey){ roughRawKey=k; roughRawRows=roughBuild(true); } return roughAt(roughRawRows,d); }
function roughMix(d){ const F=roughFit(), k=roughFitKey+'|'+!!window.adjustOn; if(k!==roughRowsKey){ roughRowsKey=k; roughRows=F.w?roughBuild(false):(roughRaw(d),roughRawRows); ROUGH_DEPTH.clear(); } return roughAt(roughRows,d); }

/* Yards more club for the MIDDLE shot to finish `yd` away, and how far a club that totals `total` finishes. */
const roughReachYd = total=>total*(1+roughMix(total).med);
function roughCostYd(yd){ let X=yd; for(let i=0;i<8;i++) X=yd-X*roughMix(X).med; return X-yd; }
/* Long and short from the rough: the lie's spread and the swing's own together, in yards from the middle, at `z`
   standard deviations of chance. z = -1.28 is the shot that 1 in 10 finish short of. */
const ROUGH_DEPTH = new Map();
function roughDepth(shotYd, z){
  const d=Math.max(10,Math.round(shotYd/3)*3), M=roughMix(d), key=d+'|'+z.toFixed(3); if(ROUGH_DEPTH.has(key)) return ROUGH_DEPTH.get(key)*shotYd/d;
  const sg=aimSigmaDist(d), p=normCdf(z), cdf=y=>M.fr.reduce((a,v)=>a+normCdf((y-(v-M.med)*d)/sg),0)/M.fr.length;
  let lo=-d, hi=d*0.6; for(let i=0;i<30;i++){ const m=(lo+hi)/2; if(cdf(m)<p) lo=m; else hi=m; }
  if(ROUGH_DEPTH.size>6000) ROUGH_DEPTH.clear();
  const v=(lo+hi)/2; ROUGH_DEPTH.set(key,v); return v*shotYd/d;
}
/* and how many yards more than a clean shot it has run by then */
function roughRun(shotYd, z){ const M=roughMix(shotYd), x=normCdf(z)*M.run.length-0.5, i=Math.max(0,Math.min(M.run.length-1,Math.floor(x))), j=Math.min(M.run.length-1,i+1), t=Math.max(0,Math.min(1,x-i));
  return Math.max(0,(M.run[i]+(M.run[j]-M.run[i])*t)*shotYd); }

Object.assign(window, { ROUGH_LIES, ROUGH_MIX, ROUGH_FIT_K, ROUGH_FIT_MIN, roughFit, roughStrikes, roughMid, roughQuant, roughRange, roughRaw, roughMix, roughReachYd, roughCostYd, roughDepth, roughRun, normInv });
