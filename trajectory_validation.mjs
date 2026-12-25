// BALL-FLIGHT MODEL — validation against measured tour data.
// Boots the built bundle under jsdom and checks physics/trajectory.js against TrackMan's
// published PGA Tour averages: twelve clubs, each a measured (ball speed, launch, spin) and
// the carry it produced. Run after touching trajectory.js:
//     npm run build && node trajectory_validation.mjs
// Fails if mean absolute carry error exceeds 3 yd or any club is out by more than 8.
import { JSDOM } from 'jsdom';
import fs from 'fs';
const html = fs.readFileSync('dist/index.html','utf8');
const dom = new JSDOM(html, { runScripts:'outside-only', pretendToBeVisual:true, url:'http://localhost/' });
const { window } = dom;
global.window = window; global.document = window.document;
global.localStorage = { _d:{}, getItem(k){return this._d[k]||null;}, setItem(k,v){this._d[k]=v;}, removeItem(k){delete this._d[k];} };
const js = fs.readdirSync('dist/assets').filter(f=>f.startsWith('index-')&&f.endsWith('.js')).map(f=>'dist/assets/'+f)[0];
new window.Function(fs.readFileSync(js,'utf8')).call(window);
window.document.dispatchEvent(new window.Event('DOMContentLoaded'));

/* club, ball speed mph, launch deg, spin rpm, carry yd, apex ft, land deg */
const TM=[['Driver',167,10.9,2686,275,102,38],['3 wood',158,9.2,3655,243,95,43],['5 wood',152,9.4,4350,230,96,44],
['Hybrid',146,10.2,4437,225,93,45],['3 iron',142,10.4,4630,212,92,46],['4 iron',137,11.0,4836,203,93,46],
['5 iron',132,12.1,5361,194,94,47],['6 iron',127,14.1,6231,183,96,48],['7 iron',120,16.3,7097,172,96,49],
['8 iron',115,18.1,7998,160,95,50],['9 iron',109,20.4,8647,148,93,51],['PW',102,24.2,9304,136,90,52]];

let sum=0, worst=0, worstClub='';
console.log('club       ball  launch   spin |  carry  model   diff |  apex model |  land model');
for(const [name,b,l,s,carry,apex,land] of TM){
  const f=window.ballFlight(b,l,s);
  const d=f.carry-carry; sum+=Math.abs(d);
  if(Math.abs(d)>worst){ worst=Math.abs(d); worstClub=name; }
  console.log(name.padEnd(10), String(b).padStart(4), String(l).padStart(7), String(s).padStart(6), '|',
    String(carry).padStart(6), f.carry.toFixed(1).padStart(6), d.toFixed(1).padStart(6), '|',
    String(apex).padStart(5), f.apexFt.toFixed(0).padStart(5), '|', String(land).padStart(5), f.landAngle.toFixed(0).padStart(5));
}
const mae=sum/TM.length;
console.log(`\ncarry MAE ${mae.toFixed(2)} yd · worst ${worst.toFixed(1)} yd (${worstClub})`);

/* CARRY ALONE DOES NOT PIN THE MODEL DOWN, and this is the guard that says so.
   An exhaustive grid search over the same coefficients found a fit with a BETTER carry error
   than the one shipped (MAE 2.27 against 2.30, on the no-drag-crisis form) whose tour driver
   apexed at 286 ft — nearly three times the measured 102 — and whose every iron peaked above
   160. It fitted the distances by ballooning the ball and letting it fall out of the sky.
   Two coefficient sets, same carries, completely different flights: the shape has to be
   constrained too, or a future refit can wander into that branch and nothing would notice. */
let apexWorst=0, landWorst=0, apexClub='', landClub='';
for(const [name,b,l,s,carry,apex,land] of TM){
  const f=window.ballFlight(b,l,s);
  const ae=Math.abs(f.apexFt-apex)/apex*100, le=Math.abs(f.landAngle-land);
  if(ae>apexWorst){ apexWorst=ae; apexClub=name; }
  if(le>landWorst){ landWorst=le; landClub=name; }
}
console.log(`shape: apex worst ${apexWorst.toFixed(0)}% (${apexClub}) · landing angle worst ${landWorst.toFixed(1)}° (${landClub})`);

/* the solvers must invert the model: feed a carry back in and get the input out again */
const rt=[];
for(const [name,b,l,s,carry] of TM){
  const spin=window.solveSpinForCarry(b,l,carry);
  const bs=window.solveBallSpeedForCarry(l,s,carry);
  if(spin!=null) rt.push(Math.abs(window.ballCarry(b,l,spin)-carry));
  if(bs!=null) rt.push(Math.abs(window.ballCarry(bs,l,s)-carry));
}
const rtMax=rt.length?Math.max(...rt):0;
console.log(`solvers: ${rt.length} inversions, worst carry residual ${rtMax.toFixed(2)} yd`);

/* WIND, against every published figure that could be found (Dec 2026). Calm carry, launch and spin are
   the source's where stated and typical for that carry where not; yards the carry changes.
   [source, calm carry, launch, spin, mph, from (0 into, 180 behind), published] */
const WD=[['TrackMan 6i',183,14.1,6231,20,0,-39],['TrackMan 6i',183,14.1,6231,20,180,23],
['TrackMan tour driver',300,10.9,2500,20,0,-41],['TrackMan tour driver',300,10.9,2500,20,180,33],
['Ping tour driver',269,10.9,2686,30,0,-75],['Ping tour driver',269,10.9,2686,30,180,44],
['Ping/Tutelman driver',269,10.9,2500,30,0,-55],['Ping/Tutelman driver',269,10.9,2500,30,180,25],
['Foresight 7i',166,16.3,7097,10,0,-17],['Foresight 7i',166,16.3,7097,10,180,13],
['Foresight 7i',166,16.3,7097,30,0,-64],['Foresight 7i',166,16.3,7097,30,180,25],
['Golf Australia 7i',166,16.3,7097,10,0,-16.4],['Golf Australia 7i',166,16.3,7097,20,0,-40.5],['Golf Australia 7i',166,16.3,7097,30,0,-68.9],
['Golf Australia 7i',166,16.3,7097,10,180,15.3],['Golf Australia 7i',166,16.3,7097,20,180,27.3],['Golf Australia 7i',166,16.3,7097,30,180,33.9],
['Foresight avg driver',222,12,2900,10,0,-12],['Foresight avg driver',222,12,2900,10,180,9],
['Foresight avg 6i',152,16,5500,10,0,-12],['Foresight avg 6i',152,16,5500,10,180,8],['Foresight avg 6i',152,16,5500,15,0,-20],['Foresight avg 6i',152,16,5500,15,180,12],
['Scottsdale 153',153,16.5,6000,10,0,-13],['Scottsdale 153',153,16.5,6000,20,0,-30],['Scottsdale 153',153,16.5,6000,10,180,8],['Scottsdale 153',153,16.5,6000,20,180,12],
['TrackMan Univ 140',140,19,7500,5,0,-5.4],['TrackMan Univ 140',140,19,7500,25,0,-38.4],['TrackMan Univ 140',140,19,7500,5,180,4.4],['TrackMan Univ 140',140,19,7500,25,180,12.5]];
let wSum=0,wWorst=0,wName='',hP=0,hM=0,tP=0,tM=0;
for(const [n,c,l,s,w,f,pub] of WD){ const m=window.flightShift(l,s,c,{wind:w,from:f}).windCarry, e=Math.abs(m-pub);
  if(f===0){hP+=pub;hM+=m;} else {tP+=pub;tM+=m;}
  wSum+=e; if(e>wWorst){wWorst=e;wName=`${n} ${w} mph ${f?'down':'into'}: published ${pub}, model ${m.toFixed(1)}`;} }
const wMae=wSum/WD.length;
console.log(`wind: ${WD.length} published figures, mean error ${wMae.toFixed(1)} yd, worst ${wWorst.toFixed(1)} (${wName}); all headwind ${(100*hM/hP).toFixed(0)}% of published, all tailwind ${(100*tM/tP).toFixed(0)}%`);
/* and the behaviour: more spin, more effect, both ways and across; drift goes downwind */
const sp=[3000,6000,9000].map(s=>[0,180,90].map(f=>window.flightShift(16.3,s,165,{wind:15,from:f})));
const wShape = sp[0][0].windYd>sp[1][0].windYd && sp[1][0].windYd>sp[2][0].windYd && sp[0][1].windYd<sp[2][1].windYd
  && sp[0][2].driftYd<0 && sp[0][2].driftYd>sp[2][2].driftYd;
console.log('wind behaviour (more spin = more effect):', wShape?'ok':'WRONG');

/* CURVE, against TrackMan's published figures: [ball speed, launch, spin, axis, published yards per yard of carry] */
const CV=[['150 at 2',107,16.5,7000,2,2.2/150],['150 at 10',107,16.5,7000,10,11/150],['200 at 2',135,11.5,4900,2,3/200],['200 at 5',135,11.5,4900,5,7/200],
['200 at 10',135,11.5,4900,10,15/200],['tour drive, 2 yd a degree',167,10.9,2686,5,10/275]];
let cWorst=0,cName=''; const cR=[];
for(const [n,b,l,s,a,pub] of CV){ const f=window.ballFlight(b,l,s,{axis:a}), r=f.driftYd/f.carry/pub; cR.push(r); if(Math.abs(r-1)>cWorst){cWorst=Math.abs(r-1);cName=n;} }
const mir=window.ballFlight(120,16.3,7097,{axis:-6,hLaunch:-2}), mi2=window.ballFlight(120,16.3,7097,{axis:6,hLaunch:2});
/* the Lab flies the same ball as everything else */
const lab=TM.map(([n,b,l,s])=>Math.abs(window.dpFlightSim(b,l,0,s,0).carry-window.ballCarry(b,l,s)));
const cOk = cWorst<0.2 && Math.abs(mir.driftYd+mi2.driftYd)<1e-6 && mi2.driftYd>0 && Math.max(...lab)<1e-6;
console.log(`curve: ${CV.length} TrackMan figures, average ${(100*cR.reduce((a,b)=>a+b,0)/cR.length).toFixed(0)}% of published, furthest ${(100*cWorst).toFixed(0)}% off (${cName}); left and right mirror, Lab = main model:`, cOk?'ok':'WRONG');

/* THE STOCK BAG has to describe one shot: each club's ball speed, launch and spin fly its carry (the
   driver short by the model's own 5.7), driver to P peak at 90-110 ft, the stored apex is that height,
   and the Lab's impact numbers give the stored launch. */
let bBad=[]; for(const c of window.STATE.clubs){ if(c.type==='putter') continue; const p=window.perf(c.id), d=window.STATE.dplane[c.id], f=window.ballFlight(p.bspd,p.launch,p.spin);
  const gap=f.carry-p.carry+(c.id==='D'?5.7:0), L=window.dpSolve(+d.hFace||0,+d.hPath||0,+d.vFace,+d.aoa||0,150).vLaunch;
  if(Math.abs(gap)>1||Math.abs(f.apexFt-p.ht)>1.5||Math.abs(L-p.launch)>0.5||(p.carry>=128&&(f.apexFt<90||f.apexFt>110))) bBad.push(`${c.label}: gap ${gap.toFixed(1)} apex ${f.apexFt.toFixed(0)}/${p.ht} launch ${L.toFixed(1)}/${p.launch}`); }
let aB=0; for(const [,b,l,q,,a] of TM) aB+=(window.ballFlight(b,l,q).apexFt/a-1)*100/TM.length;
const bOk=!bBad.length && Math.abs(aB)<2;
console.log(`stock bag: every club flies its own carry and height; tour heights ${aB.toFixed(1)}% off on average:`, bOk?'ok':'WRONG '+bBad.join('; '));

/* DRIVER BEST, against TrackMan's optimizer output: [ball speed, attack, launch, spin]. Started from a
   drive with the wrong loft at that attack, the search has to come back to TrackMan's numbers. */
const DB=[[154,-5,8.7,3680],[154,0,11.2,3040],[154,5,14.5,2560],[178,-5,6.1,3430],[178,0,9.3,2890],[178,5,12.6,2340]];
let dL=0,dS=0,dBad=0;
for(const [b,a,L,sp] of DB) for(const off of [-2,0,3]){ const L0=L+off, s0=window.DRV_SPIN_K*b*(L0-a), r=window.driverBest(b,L0,s0);
  dL=Math.max(dL,Math.abs(r.launch-L)); dS=Math.max(dS,Math.abs(r.spin-sp)); if(r.carry<r.now-1e-9) dBad++; }
/* and whatever is on the sliders, best is never shorter than now */
for(let b=110;b<=190;b+=40) for(let L=6;L<=20;L+=7) for(let q=1500;q<=4500;q+=1500){ const r=window.driverBest(b,L,q); if(!(r.gain>=0)||r.carry<r.now-1e-9||r.launch<2||r.launch>25) dBad++; }
const dOk=dL<=1 && dS<=250 && !dBad;
console.log(`driver best: TrackMan's optimum found within ${dL.toFixed(1)} deg and ${Math.round(dS)} rpm on ${DB.length} rows; never shorter than now:`, dOk?'ok':'WRONG '+dBad);

/* PLAYS-LIKE TERMS: signs, sizes, and that Approach and Pre-Shot are the same flight. + = more club. */
const P=window.psShot, D=window.psDelta, EYA=window.EY.approach, set=o=>Object.assign(P,{static:150,lie:'fairway',stanceX:0,stanceY:0,windspd:'',windAngle:0,elev:'',shot:'stock'},o);
const eyset=o=>Object.assign(EYA,{situation:'fairway',lieq:'standard',stance:0,elev:0,elevUnit:'yd',wind:0,windFrom:0},o);
const sg=[]; const chk=(n,o,k,lo,hi)=>{ set(o); const v=D(k); if(!(v>=lo&&v<=hi)) sg.push(`${n} ${v.toFixed(1)} (${lo}..${hi})`); return v; };
/* the lie figures hold at 150, within half a yard, and shrink and grow with the shot */
const SI=window.EY_SITUATION, LI=window.EY_LIE, near=(n,o,w)=>chk(n,o,'lie',w-0.6,w+0.6);
near('heavy rough',{lie:'heavyrough'},SI.rough); near('bunker',{lie:'bunker'},SI.bunker); near('tee',{lie:'tee'},SI.tee); near('hardpan',{lie:'hardpan'},LI.hardpan);
const r60=chk('rough from 60',{lie:'heavyrough',static:60},'lie',0.5,4), r190=chk('rough from 190',{lie:'heavyrough',static:190},'lie',5,11); if(Math.abs(r190/r60-190/60)>0.8) sg.push('rough not in proportion');
chk('flyer 7-iron',{lie:'lightrough',static:167},'lie',-16,-4); chk('flyer 5-iron',{lie:'lightrough',static:193},'lie',-2,1);
/* slope: uphill longer; a wedge's hill is smaller than a long iron's; steeper is more */
const u5=chk('uphill 5',{stanceY:0.5},'stance',2,12), u10=chk('uphill 10',{stanceY:1},'stance',5,24); if(!(u10>u5)) sg.push('steeper hill not more');
chk('downhill 5',{stanceY:-0.5},'stance',-12,0);
chk('above',{stanceX:-1},'stance',0.5,12); chk('below',{stanceX:1},'stance',0,8);
const dirOf=o=>{ set(o); return window.psDirection().stanceFinishYd; };
const ab=dirOf({stanceX:-1}), be=dirOf({stanceX:1}), abW=dirOf({stanceX:-1,static:99})/99, abL=dirOf({stanceX:-1,static:206})/206;
if(!(ab<-10&&be>4&&-ab>be)) sg.push(`side slope ${ab.toFixed(0)}/${be.toFixed(0)}`); if(!(abW<abL)) sg.push('wedge should move more per yard than a hybrid');
/* flat, straight, stock: nothing at all */
set({}); if(['lie','stance','shot','wind','topo'].some(k=>Math.abs(D(k))>1e-9)||Math.abs(window.psEffective()-150)>1e-9) sg.push('plain shot is not itself');
chk('knockdown',{shot:'knockdown'},'shot',-3,20); /* high = one club, 3-4 deg up (Mark) */ for(const S of [128,154,167,180,193]) chk('high '+S,{shot:'high',static:S},'shot',6,17); chk('flop 40',{shot:'flop',static:40},'shot',8,90);
chk('into',{windspd:10},'wind',4,30); chk('down',{windspd:10,windAngle:180},'wind',-25,-2); chk('up',{elev:10},'topo',4,14); chk('below',{elev:-10},'topo',-14,-4);
/* terms add up to a shot that finishes at the number, and the two pages agree */
const mix=[['up',{stanceY:0.6},{stance:6}],['down',{stanceY:-0.4},{stance:-4}],['rough + wind',{lie:'heavyrough',windspd:12,windAngle:30},{situation:'rough',wind:12,windFrom:30}],['bunker up into',{lie:'bunker',stanceY:0.5,windspd:15,elev:8},{situation:'bunker',stance:5,wind:15,elev:8}]];
for(const [n,a,b] of mix) for(const S of [80,150,190]){ set({static:S,...a}); eyset(b); const x=window.psEffective(), y=S+window.eyTotal('approach',S); if(Math.abs(x-y)>0.1) sg.push(`${n} ${S}: Pre-Shot ${x.toFixed(1)} Approach ${y.toFixed(1)}`); }
eyset({}); if(window.eyTotal('approach',150)!==0) sg.push('Approach plain shot is not itself'); set({});
console.log('plays-like terms:', sg.length?'WRONG '+sg.join(', '):'ok');

/* SHAPE NINE judges height by launch: 2 deg either side of stock, for every club, and the app's own high and
   knockdown shots must count. A shot typed in as a height before 2026-12-25 keeps its old score. */
const sn=[]; for(const c of window.STATE.clubs.filter(c=>c.type!=='putter')){
  const p=window.STATE.performance[c.id]; if(!p||!p.launch) continue;
  const pt=(ht,shot)=>window.simShapeScore({club:c.id,calls:[{sh:'straight',ht}],shots:[[{side:'L',curve:0,...shot}],[]]},0,0)-1;
  const L=p.launch, want=(n,got,w)=>{ if(got!==w) sn.push(`${c.id} ${n} ${got}`); };
  want('high +3.5',pt('high',{la:L+3.5}),1); want('high +2',pt('high',{la:L+2}),1); want('high +1.9',pt('high',{la:L+1.9}),0);
  want('low -2',pt('low',{la:L-2}),1); want('low -1.9',pt('low',{la:L-1.9}),0); want('stock',pt('mid',{la:L+1.9}),1); want('stock +2',pt('mid',{la:L+2}),0);
  want('knockdown',pt('low',{la:Math.round(L*window.PL_SHOT.knockdown.lm*10)/10}),1);
  if(p.ht){ want('old high',pt('high',{ht:p.ht*1.2}),1); want('old mid',pt('mid',{ht:p.ht}),1); }
}
console.log('Shape Nine launch:', sn.length?'WRONG '+sn.join(', '):'ok');

/* Apex is allowed 25% because the model is known to hold its lift a little too well late in
   the flight (~8–17% high across this set); the ballooning branch misses by 180%. */
const fail = mae>3 || worst>8 || rtMax>1 || apexWorst>25 || landWorst>6 || wMae>5 || wWorst>16 || !wShape || sg.length>0 || sn.length>0 || !cOk || !dOk || !bOk;
console.log(fail ? 'TRAJECTORY VALIDATION: FAIL' : 'TRAJECTORY VALIDATION: PASS');
process.exit(fail?1:0);
