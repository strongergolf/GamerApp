// features/caddybook.js — THE CADDY BOOK: the round plan as a pocket yardage book, on paper.
//
// ALWAYS TOURNAMENT-COMPLIANT (Mark, 2026-10-03). Rules of Golf, Interpretation 4.3a/1: any book
// or paper with an image of a putting green may be no larger than 4 1/4 x 7 in, and any image of a
// putting green no larger than 3/8 in to 5 yd (1:480). So the book is 4 1/4 x 5 1/2 in cards (a
// quarter of a letter sheet), and every green close-up is held under the scale limit
// (CB_GREEN_MIN_YD). Handwritten notes in it must be the player's or the caddie's.
//
// 40 pages on 20 cards, 5 letter sheets printed double-sided: the cover; your numbers | notes;
// then each hole as a spread, THE HOLE on the left and ITS GREEN on the right, 1 to 18; the back
// cover. Cut each sheet into quarters, stack the cards in order, bind on the left. Imposed for a
// long-edge flip (every back side mirrored left-to-right). A reading-order layout for proofing.
//
// Each hole page: the diagram (the planned line, where the tee shot lands as your 86% pattern,
// reach / carry numbers on the hazards from the tee, your notes); the tee shot (club, aim, where
// tee shots finish, what has to be carried); from the landing spot (front / middle / back, the
// shot into the green, its target and the odds); IF IT GOES WRONG (the next-shot model run from
// your two likeliest misses); the hole note; and boxes to write in on the day.
//
// Everything is the plan you built (Play -> Plan this round) on your own pattern and the
// expected-strokes data; the odds and the miss plays are modelled, and the cover says so.

/* 40 pages of 4¼ × 5½ on 10 half-sheets (5 letter sheets, both sides, cut once across), folded and
   nested into one saddle-stitched booklet (Mark, 2026-10-04: fold and staple, like a printed
   yardage book; one cut a sheet is fine). CB_CARDS is the book's 20 leaves. */
const CB_PAGES = 40, CB_CARDS = 20, CB_NOTES = 1, CB_HALVES = CB_PAGES/4;
/* the scale limit: 3/8 in to 5 yd. The green map prints 3.69 in wide at most, so its frame is at
   least 3.69 / (0.375/5) = 49.2 yd across; 52 leaves room for a printer's rounding. */
const CB_SCALE_IN_PER_5YD = 0.375, CB_GREEN_MIN_YD = 52;
const CB_MARK = `<div class="cb-mark"><span class="s">Stronger</span><span class="g">Golf</span></div>`;
const cbE = s => String(s==null?'':s).replace(/[&<>"]/g, ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
const cbYd = v => (typeof ydNum==='function') ? ydNum(v) : Math.round(v);
const cbPc = x => x==null ? '—' : x<0.005 ? '0' : x<0.01 ? '<1' : String(Math.round(x*100));

/* ---------------- THE NUMBERS FOR ONE HOLE ---------------- */
function cbHoleData(course, h, row){
  const line=(typeof prPlanLine==='function'?prPlanLine(row):[])||[];
  const par=+h.par||4, d={ h, row, line, par, num:h.num, si:h.si||null };
  d.exp=(typeof pmPlanExp==='function')?pmPlanExp(row):null;
  d.yards=(h.tee&&cfPin(h))?cfDistYd(h,h.tee,cfPin(h)):(+h.yards||null);
  if(!line.length || !h.tee || !cfHasScale(h)) return d;
  const s1=line[0];
  /* the tee shot over your pattern: where it finishes, and the hole from the tee */
  try{
    const r1=stratScoreShot(h, s1.from, s1.aim, null, {keep:true});
    if(r1 && !r1.blocked){
      d.r1=r1; d.teeMix=r1.lieMix||{};
      d.oddsTee=stratOdds(h, r1, 1, par);
    }
  }catch(e){ console.error(e); }
  d.teeCovers=(cfCoverNumbers(h, s1.from, s1.aim)||[]).filter(c=>c.cover>8 && !c.inside).slice(0,3);
  if(par>=4){ try{ d.fwWidth=cbFairwayWidth(h, s1.from, s1.aim); d.runOut=cbRunOut(h, s1.from, s1.aim); }catch(e){ console.error(e); } }
  /* from the landing spot: the shot into the green starts where the line's last shot starts */
  const last=line[line.length-1];
  if(line.length>=2){
    d.landing=line[1].from;
    d.approachFrom=last.from;
    d.gn=(typeof pmGreenNumbers==='function')?pmGreenNumbers(h, last.from):null;
    d.greenCovers=(cfCoverNumbers(h, last.from, cfPin(h))||[]).filter(c=>c.cover>4 && !c.inside).slice(0,3);
    d.layups=line.slice(1, -1);
  }
  d.approach=last; d.oddsIn=last.odds||null;
  d.misses=cbMisses(h, d);
  /* a one-shot line (a par 3): the tee shot IS the shot into the green */
  if(line.length===1){ d.rIn=d.r1; d.approachFrom=s1.from; d.gn=(typeof pmGreenNumbers==='function')?pmGreenNumbers(h, s1.from):null;
    d.greenCovers=(cfCoverNumbers(h, s1.from, cfPin(h))||[]).filter(c=>c.cover>4 && !c.inside).slice(0,3); }
  /* THE CADDY VIEW from where the shot into the green is played (Play's Caddy tab, worked out
     before the round): the alternatives to the planned shot, and that shot's misses around the
     green. On a par 3 that spot is the tee. */
  try{
    const from=last.from, nIn=line.length;
    const P=(typeof stratApproachPlan==='function')?stratApproachPlan(h, from, {hcp:PLAYER, nThis:nIn}):null;
    if(P && !P.blocked && P.options){
      const ypu=cfYardsPerUnit(h)||1, near=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y)*ypu<3;
      d.alts=P.options.filter(o=>!near(o.r.aim, last.aim)).map(o=>({ label:o.label, club:o.r.shot?o.r.shot.label:'', yd:o.r.playsYd||o.r.geoYd,
        exp:nIn+o.r.mean, parPlus:(o.odds.par||0)+(o.odds.birdie||0)+(o.odds.eagle||0), target:o.r.vsPin }));
      d.biasLat=(P.best&&P.best.sig&&+P.best.sig.biasLat)||0;
      if(nIn>=2){
        const r2=stratScoreShot(h, from, last.aim, null, {keep:true});
        if(r2 && !r2.blocked){ d.rIn=r2; d.greenMisses=cbMisses(h, { r1:r2, line:[{from, aim:last.aim}], par, into:true, nThis:nIn }); }
      }
    }
  }catch(e){ console.error(e); }
  return d;
}
/* THE LIKELIEST MISSES of the tee shot, and the play from each.
   Par 4 and 5: the tee shots that miss the fairway, split left and right of the line; each side
   that holds 8%+ of the pattern is played from where those misses centre, by the next-shot model.
   Par 3: the tee shots that miss the green, split short / long / left / right of the flag, each
   priced as the up-and-down from where they centre. */
function cbMisses(h, d){
  const r=d.r1; if(!r||!r.samples) return [];
  const s1=d.line[0], par=d.par, ypu=cfYardsPerUnit(h)||1, pin=cfPin(h);
  /* into the green: a par 3's tee shot, a one-shot line — or, live (the caddy view), whatever the
     caller says the shot is */
  const into = d.into!=null ? !!d.into : (par<=3 || d.line.length===1);
  const L=Math.hypot(s1.aim.x-s1.from.x, s1.aim.y-s1.from.y)||1, vx=(s1.aim.x-s1.from.x)/L, vy=(s1.aim.y-s1.from.y)/L;
  const groups={};
  let W=0; r.samples.forEach(s=>{ W+=s.w; });
  r.samples.forEach(s=>{
    if(!s.pt) return;
    if(into ? s.lie==='green' : (s.lie==='fairway'||s.lie==='green')) return;
    const dx=s.pt.x-(into?pin.x:s1.aim.x), dy=s.pt.y-(into?pin.y:s1.aim.y);
    const lat=(-vy*dx+vx*dy), along=(dx*vx+dy*vy);
    const k = into ? (Math.abs(lat)>=Math.abs(along) ? (lat>0?'right':'left') : (along>0?'long':'short')) : (lat>0?'right':'left');
    const g=groups[k]=groups[k]||{k, w:0, x:0, y:0, lies:{}};
    g.w+=s.w; g.x+=s.pt.x*s.w; g.y+=s.pt.y*s.w; g.lies[s.lie]=(g.lies[s.lie]||0)+s.w;
  });
  const out=[];
  /* a par 3's misses spread four ways round the green, so each side carries less */
  Object.values(groups).filter(g=>g.w/W>=(into?0.05:0.08)).sort((a,b)=>b.w-a.w).slice(0,2).forEach(g=>{
    const pt={x:g.x/g.w, y:g.y/g.w};
    const lie=Object.entries(g.lies).sort((a,b)=>b[1]-a[1])[0][0];
    const m={ side:g.k, share:g.w/W, lie };
    try{
      if(cfIsPenalty(lie)){ m.txt='penalty — take relief'; }
      else {
        const dp=cfDistToPinYd(h, pt);
        if(dp!=null && dp>=20){
          const P=stratApproachPlan(h, pt, {hcp:PLAYER, nThis:(d.nThis||1)+1});
          if(P && P.best){ m.club=P.best.shot?P.best.shot.label:''; m.yd=P.best.playsYd||P.best.geoYd; m.target=P.best.vsPin;
            m.layup=P.best.tag==='layup'||P.best.tag==='recovery'; m.odds=P.options[0].odds; }
        } else {
          /* around the green: the up-and-down, priced like any spot (stratOdds on one point) */
          const E=cfExpectedStrokes(h, pt, PLAYER, lie);
          const o=stratOdds(h, {samples:[{lie, w:1, e:E, dp:dp||0, pt}], cal:0, lieMix:{}}, d.nThis||1, par);
          /* UP AND DOWN = down in two more from there, whatever the par (on a par 5 played in two
             that is a birdie, not a par) */
          const n0=d.nThis||1; m.ud=o?Object.entries(o.dist).filter(([sc])=>+sc<=n0+2).reduce((a,[,p])=>a+p,0):null;
          m.chip=true; m.dp=dp; m.odds=o;
        }
      }
    }catch(e){ console.error(e); }
    out.push(m);
  });
  return out;
}


/* ---------------- FAIRWAY WIDTH AND RUN-OUT, at the tee shot's landing spot ----------------
   WIDTH: across the line of the shot, through the aim, the stretch of fairway the aim sits in (or
   the nearest one), and how much of it lies each side of the aim — "28 wide at 300, 8 left /
   20 right". RUN-OUT: along the line beyond the aim, where the ball runs out of fairway, and the
   first bunker or water it would run into — "290 R/O". Both from the map, 1 yd at a time. */
function cbInFairway(h, q){ return [h.fairway].concat(h.fairways||[]).some(P=>P&&P.length>2&&cfPointInPoly(q,P)); }
function cbFairwayWidth(h, from, aim){
  const ypu=cfYardsPerUnit(h)||1, L=Math.hypot(aim.x-from.x, aim.y-from.y)||1;
  const vx=(aim.x-from.x)/L, vy=(aim.y-from.y)/L, ux=-vy, uy=vx;
  const runs=[]; let cur=null;
  for(let t=-70;t<=70;t++){
    const q={x:aim.x+ux*t/ypu, y:aim.y+uy*t/ypu}, inn=cbInFairway(h,q);
    if(inn){ if(!cur) cur={a:t,b:t}; else cur.b=t; } else if(cur){ runs.push(cur); cur=null; }
  }
  if(cur) runs.push(cur);
  if(!runs.length) return null;
  const r=runs.find(r=>r.a<=0&&r.b>=0) || runs.slice().sort((a,b)=>Math.min(Math.abs(a.a),Math.abs(a.b))-Math.min(Math.abs(b.a),Math.abs(b.b)))[0];
  return { wide:r.b-r.a, left:Math.max(0,-r.a), right:Math.max(0,r.b), atYd:L*ypu, inside:r.a<=0&&r.b>=0 };
}
function cbRunOut(h, from, aim){
  const ypu=cfYardsPerUnit(h)||1, L=Math.hypot(aim.x-from.x, aim.y-from.y)||1, D=L*ypu;
  const vx=(aim.x-from.x)/L, vy=(aim.y-from.y)/L;
  let fwEnd=null;
  if(cbInFairway(h, aim)) for(let t=1;t<=80;t++){ const q={x:aim.x+vx*t/ypu, y:aim.y+vy*t/ypu}; if(!cbInFairway(h,q)){ fwEnd=D+t; break; } }
  const ext={x:aim.x+vx*80/ypu, y:aim.y+vy*80/ypu};
  const hz=(cfCoverNumbers(h, from, ext)||[]).filter(c=>c.starts>=D-15).sort((a,b)=>a.starts-b.starts)[0]||null;
  return { fwEnd, hazard:hz?{label:hz.label, at:hz.starts}:null };
}

/* ---------------- THE DIAGRAM ---------------- */
function cbHoleSVG(course, h, pl, d){
  let svg=(typeof prHoleSVG==='function')?prHoleSVG(course, h, pl):'';
  const m=svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/); if(!m||!d.r1) return svg;
  const B={x:+m[1], y:+m[2], w:+m[3], h:+m[4]}, u=B.w/(typeof PR_BOOK_W!=='undefined'?PR_BOOK_W:160);
  const ypu=cfYardsPerUnit(h)||1, s1=d.line[0];
  let o='';
  /* where the tee shot lands: your 86% pattern, centred where it is aimed to finish */
  const sig=d.r1.sig||{};
  if(sig.sigmaYd && typeof aimSigmaLat==='function'){
    const rx=aimSigmaLat(sig.sigmaYd)*(sig.latMult||1)*1.48/ypu, dS=aimDepthSpan(sig,1.48), ry=dS.r/ypu;
    const dx=s1.aim.x-s1.from.x, dy=s1.aim.y-s1.from.y, L=Math.hypot(dx,dy)||1, b=(+sig.biasLat||0)/ypu;
    const cx=s1.aim.x+(-dy/L)*b+dx/L*dS.off/ypu, cy=s1.aim.y+(dx/L)*b+dy/L*dS.off/ypu, ang=Math.atan2(dy,dx)*180/Math.PI+90;
    o+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${ang.toFixed(1)} ${cx} ${cy})" fill="#0C2340" fill-opacity=".07" stroke="#0C2340" stroke-width="${0.7*u}" stroke-dasharray="${2*u},${1.5*u}"/>`;
  }
  /* reach / carry from the tee on the hazards in the tee shot's range, as a yardage book has them */
  const T=h.tee, mid=cfGreenMid(h)||cfPin(h);
  const far=(Math.hypot(s1.aim.x-T.x, s1.aim.y-T.y)*ypu)+30;
  (h.hazards||[]).filter(z=>z.type==='sand'||z.type==='water').forEach(z=>{
    const P=z.pts||[]; if(P.length<3) return;
    const ds=P.map(q=>Math.hypot(q.x-T.x, q.y-T.y)*ypu), near=Math.min(...ds), cov=Math.max(...ds);
    const c={x:P.reduce((a,q)=>a+q.x,0)/P.length, y:P.reduce((a,q)=>a+q.y,0)/P.length};
    const toGreen=mid?Math.hypot(c.x-mid.x, c.y-mid.y)*ypu:999;
    if(near<120 || near>far || toGreen<40) return;      /* greenside ones are in the text, from the landing spot */
    o+=`<text x="${c.x}" y="${c.y}" text-anchor="middle" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-size="${6.4*u}" font-weight="700" fill="#0C2340" stroke="#ffffff" stroke-width="${1.8*u}" paint-order="stroke">${cbYd(near)}/${cbYd(cov)}</text>`;
  });
  /* DISTANCE ARCS from the tee, every 25 yd through the driving zone, across the corridor of the
     line (labelled at the left end) — and YARDAGE LINES to the middle of the green, 100 / 150
     (and 200 on a par 5), across the fairway short of the green (labelled at the right end) */
  const arc=(c, R, dir, half, col, lab, labLeft)=>{
    const a0=Math.atan2(dir.y, dir.x), sp=Math.asin(Math.min(1, half/R));
    let pts=[]; for(let k=-10;k<=10;k++){ const a=a0+sp*k/10; pts.push(`${(c.x+Math.cos(a)*R/ypu).toFixed(1)},${(c.y+Math.sin(a)*R/ypu).toFixed(1)}`); }
    const e=pts[labLeft?0:pts.length-1].split(',').map(Number);
    return `<polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="${0.6*u}" stroke-dasharray="${1.6*u},${1.4*u}" opacity=".85"/>
      <text x="${e[0]+(labLeft?-2:2)*u}" y="${e[1]+2*u}" text-anchor="${labLeft?'end':'start'}" font-family="Arial,Helvetica,sans-serif" font-size="${5.6*u}" font-weight="700" fill="${col}" stroke="#ffffff" stroke-width="${1.4*u}" paint-order="stroke">${lab}</text>`;
  };
  const holeLen=mid?Math.hypot(mid.x-T.x, mid.y-T.y)*ypu:0;
  if(d.par>=4 && mid){
    const dirT={x:(s1.aim.x-T.x), y:(s1.aim.y-T.y)}, longest=((typeof aimClubs==='function'?aimClubs()[0]:null)||{}).total||300;
    for(let R=200; R<=Math.min(longest+10, holeLen-40); R+=25) o+=arc(T, R, dirT, 35, '#5a6f86', cbYd(R), true);
    const dirG={x:(T.x-mid.x), y:(T.y-mid.y)};
    [100,150].concat(d.par>=5?[200]:[]).forEach(R=>{ if(R<holeLen-30) o+=arc(mid, R, dirG, 30, '#00853F', cbYd(R), false); });
  }
  /* the yardages at each aim: from where it is played, and what is left to the middle */
  d.line.forEach((s,i)=>{ if(i===d.line.length-1 && d.line.length>1) return;
    const left=mid?Math.hypot(mid.x-s.aim.x, mid.y-s.aim.y)*ypu:null;
    if(left!=null && left>25) o+=`<text x="${s.aim.x+5*u}" y="${s.aim.y+2*u}" font-family="Arial,Helvetica,sans-serif" font-size="${7.2*u}" font-weight="800" fill="#00853F" stroke="#ffffff" stroke-width="${1.8*u}" paint-order="stroke">${cbYd(left)}</text>`; });
  return svg.replace('</svg>', o+'</svg>');
}

/* ---------------- THE PAGES ---------------- */
const CB_ODDS=[['eagle','E','#b8860b'],['birdie','B','#2e9a50'],['par','P','#7f9bb8'],['bogey','Bo','#d9a441'],['dbl','D+','#c0392b']];
function cbOdds(o){
  if(!o) return '';
  const K=CB_ODDS.filter(([k])=>o[k]>=0.005);
  return `<div class="cb-odds"><div class="cb-odds-bar">${K.map(([k,,c])=>`<span style="flex:${o[k].toFixed(3)};background:${c}"></span>`).join('')}</div>
    <div class="cb-odds-t">${K.map(([k,l])=>`<span>${l} <b>${cbPc(o[k])}</b></span>`).join('')}</div></div>`;
}
function cbMixTxt(mix){
  if(!mix) return '';
  const fw=(mix.fairway||0)+(mix.green||0), tr=(mix.trees||0)+(mix.water||0)+(mix.oob||0);
  return `Fwy <b>${cbPc(fw)}%</b> · rough ${cbPc(mix.rough||0)}% · sand ${cbPc(mix.sand||0)}%${tr>0.005?` · <b>trouble ${cbPc(tr)}%</b>`:''}`;
}
/* the alternatives to the planned shot into the green, and the side miss it allows for */
function cbAltsHTML(d){
  const A=(d.alts||[]).slice(0,3);
  const bias=Math.abs(d.biasLat||0)>=1?`<div class="cb-l cb-s">Allows your ${cbYd(Math.abs(d.biasLat))} ${d.biasLat>0?'R':'L'} miss</div>`:'';
  if(!A.length) return bias;
  return `${bias}<div class="cb-alts">${A.map(a=>`<div class="cb-l cb-s"><b>${cbE(a.label)}</b> ${cbE(a.club)} ${cbYd(a.yd)} · ${a.exp.toFixed(2)} · par+ ${cbPc(a.parPlus)}%</div>`).join('')}</div>`;
}
function cbClub(s){ return (typeof pmPlanClubTxt==='function')?pmPlanClubTxt(s):(s.club||''); }
function cbHolePage(course, pl, d, pageNo){
  const h=d.h, yu=(typeof ydUnit==='function')?ydUnit():'yd';
  const note=((pl&&pl.notes)||{})[h.num]||'';
  const s1=d.line[0];
  const sec=(t,body)=>body?`<div class="cb-sec"><div class="cb-sec-h">${t}</div>${body}</div>`:'';
  /* the tee */
  const tee = s1 ? `<div class="cb-big"><b>${cbE(cbClub(s1))}</b> ${cbYd(s1.yd)}</div>
      <div class="cb-l">${cbE(s1.aimTxt||'')}</div>
      ${d.teeMix&&d.par>3?`<div class="cb-l cb-s">${cbMixTxt(d.teeMix)}</div>`:''}
      ${d.fwWidth?`<div class="cb-l cb-s">Fairway <b>${cbYd(d.fwWidth.wide)}</b> wide at ${cbYd(d.fwWidth.atYd)}${d.fwWidth.inside?` <i>(${cbYd(d.fwWidth.left)} L · ${cbYd(d.fwWidth.right)} R of the aim)</i>`:' <i>(the aim is off it)</i>'}</div>`:''}
      ${d.runOut&&(d.runOut.fwEnd||d.runOut.hazard)?`<div class="cb-l cb-s">R/O ${[d.runOut.fwEnd?`fairway ends <b>${cbYd(d.runOut.fwEnd)}</b>`:'', d.runOut.hazard?`${cbE(d.runOut.hazard.label)} at <b>${cbYd(d.runOut.hazard.at)}</b>`:''].filter(Boolean).join(' · ')}</div>`:''}
      ${(d.teeCovers||[]).map(c=>`<div class="cb-l cb-s">Carry <b>${cbYd(c.cover)}</b> to clear the ${cbE(c.label)} <i>(${cbYd(c.starts)} to reach)</i></div>`).join('')}` : '';
  /* the shot into the green */
  const gn=d.gn, ap=d.approach;
  const lay=(d.layups||[]).map(s=>`<div class="cb-l">Lay up: <b>${cbE(cbClub(s))}</b> ${cbYd(s.yd)} <i>${cbE(s.aimTxt||'')}</i></div>`).join('');
  const into = (ap && d.line.length>=2) ? `${lay}
      ${gn?`<div class="cb-fmb"><span>F <b>${gn.front!=null?cbYd(gn.front):'—'}</b></span><span>M <b>${gn.mid!=null?cbYd(gn.mid):'—'}</b></span><span>B <b>${gn.back!=null?cbYd(gn.back):'—'}</b></span>${gn.pin!=null?`<span>Pin <b>${cbYd(gn.pin)}</b></span>`:''}</div>`:''}
      <div class="cb-big"><b>${cbE(cbClub(ap))}</b> ${cbYd(ap.yd)} <i>${cbE(ap.aimTxt||'')}</i></div>
      ${cbOdds(d.oddsIn)}` : '';
  /* if it goes wrong: the tee shot's misses, then (par 4 / 5) the approach's, round the green */
  const missLine=m=>{
    const head=`<b>${m.side[0].toUpperCase()+m.side.slice(1)}</b> <i>${cbPc(m.share)}% · ${cbE(m.lie)}</i>`;
    if(m.txt) return `<div class="cb-l">${head}: ${cbE(m.txt)}</div>`;
    if(m.chip) return `<div class="cb-l">${head}: up and down <b>${cbPc(m.ud!=null?m.ud:0)}%</b></div>`;
    return `<div class="cb-l">${head}: ${m.layup?'out to ':''}<b>${cbE(m.club||'')}</b> ${m.yd?cbYd(m.yd):''} <i>${cbE(m.target||'')}</i>${m.odds?` · par ${cbPc(m.odds.par+m.odds.birdie+m.odds.eagle)}%`:''}</div>`;
  };
  const around=(d.greenMisses||[]).map(missLine).join('');
  const miss=(d.misses||[]).map(m=>{
    const head=`<b>${m.side[0].toUpperCase()+m.side.slice(1)}</b> <i>${cbPc(m.share)}% · ${cbE(m.lie)}</i>`;
    if(m.txt) return `<div class="cb-l">${head}: ${cbE(m.txt)}</div>`;
    if(m.chip) return `<div class="cb-l">${head}: up and down <b>${cbPc(m.ud!=null?m.ud:0)}%</b></div>`;
    return `<div class="cb-l">${head}: ${m.layup?'out to ':''}<b>${cbE(m.club||'')}</b> ${m.yd?cbYd(m.yd):''} <i>${cbE(m.target||'')}</i>${m.odds?` · par ${cbPc(m.odds.par+m.odds.birdie+m.odds.eagle)}%`:''}</div>`;
  }).join('');
  return `<div class="cb-page cb-hole">
      <div class="cb-hh"><span class="cb-num">${h.num}</span>
        <span class="cb-hm">Par <b>${d.par}</b> · ${d.yards?`${cbYd(d.yards)} ${yu}`:''}${d.si?` · SI ${d.si}`:''}</span>
        <span class="cb-exp">${d.exp!=null?`<b>${d.exp.toFixed(2)}</b><i>plan</i>`:''}</span></div>
      ${d.oddsTee?`<div class="cb-hodds"><span>From the tee</span>${cbOdds(d.oddsTee)}</div>`:''}
      <div class="cb-body">
        <div class="cb-map">${(typeof prHoleSVG==='function')?cbHoleSVG(course, h, pl, d):''}</div>
        <div class="cb-txt">
          ${sec(d.par<=3?'Tee — into the green':'Tee', tee)}
          ${sec('Into the green', into)}
          ${d.par<=3&&d.oddsIn?cbOdds(d.oddsIn):''}
          ${d.par<=3?'':sec('If the tee shot goes wrong', miss)}
          ${(()=>{ const M=(typeof cfHoleRefs==='function')?cfHoleRefs(h):[];
            if(!M.length || typeof mkRefFMB!=='function') return '';
            return sec('Yardage marks <span class="cb-sec-s">F · M · B</span>', M.map(m=>{ const v=mkRefFMB(h,m); return `<div class="cb-l"><b>${cbE(m.s||'')}</b> ${v?`${v.f!=null?cbYd(v.f):'—'} · <b>${cbYd(v.m)}</b> · ${v.b!=null?cbYd(v.b):'—'}`:'<i>on the green</i>'}</div>`; }).join('')); })()}
          ${note?sec('Note', `<div class="cb-l cb-note">${cbE(note)}</div>`):''}
        </div>
      </div>
      <div class="cb-write"><span>Wind <i></i></span><span>Tee club <i></i></span><span>Score <i></i></span></div>
    </div>`;
}

/* ---------------- THE GREEN CLOSE-UP ----------------
   The green and what surrounds it, filling the top quarter of the hole's strip: a 5-yd grid on
   the putting surface for sketching the slopes, the shot coming in and its 86% pattern, reach /
   carry on the greenside hazards from where that shot is played, today's hole if a pin sheet
   sets it, your marks near the green, and a 10-yd scale. Drawn tee-to-green up, like the hole. */
const CB_GREEN_W = 360, CB_GREEN_H = 300, CB_GREEN_PAD_YD = 13;
function cbGreenSVG(course, h, d){
  const G=h.green, ypu=cfYardsPerUnit(h)||1;
  if(!G || G.length<3) return `<div class="cb-nogreen">No green mapped</div>`;
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; G.forEach(q=>{ x0=Math.min(x0,q.x); x1=Math.max(x1,q.x); y0=Math.min(y0,q.y); y1=Math.max(y1,q.y); });
  const m=CB_GREEN_PAD_YD/ypu; x0-=m; x1+=m; y0-=m; y1+=m;
  let w=x1-x0, hh=y1-y0; const want=CB_GREEN_W/CB_GREEN_H;
  if(w/hh>want){ const nh=w/want; y0-=(nh-hh)/2; hh=nh; } else { const nw=hh*want; x0-=(nw-w)/2; w=nw; }
  /* THE SCALE LIMIT: never closer than CB_GREEN_MIN_YD across, however small the green */
  const minW=CB_GREEN_MIN_YD/ypu;
  if(w<minW){ const k=minW/w, cx=x0+w/2, cy=y0+hh/2; w*=k; hh*=k; x0=cx-w/2; y0=cy-hh/2; }
  const B={x:x0, y:y0, w, h:hh}, u=B.w/CB_GREEN_W;
  const pts=P=>P.map(q=>q.x+','+q.y).join(' ');
  const poly=(P,fill,stroke,sw,dash)=>(P&&P.length>2)?`<polygon points="${pts(P)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw*u}"${dash?` stroke-dasharray="${3*u},${2*u}"`:''}/>`:'';
  const Z=h.hazards||[];
  let s=`<defs><clipPath id="cbg${h.num}"><polygon points="${pts(G)}"/></clipPath></defs>`;
  s+=`<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="#f6f9f6"/>`;
  s+=Z.filter(z=>z.type==='trees').map(z=>poly(z.pts,'#e3ece3','none',0)).join('');
  s+=[h.fairway].concat(h.fairways||[]).map(f=>poly(f,'#dcefdd','#7fb38a',0.6)).join('');
  s+=poly(G,'#bfe5c6','#2e7d44',1.2);
  /* the grid, on the putting surface only */
  const step=5/ypu; let g='';
  for(let x=Math.ceil(B.x/step)*step; x<B.x+B.w; x+=step) g+=`<line x1="${x}" y1="${B.y}" x2="${x}" y2="${B.y+B.h}"/>`;
  for(let y=Math.ceil(B.y/step)*step; y<B.y+B.h; y+=step) g+=`<line x1="${B.x}" y1="${y}" x2="${B.x+B.w}" y2="${y}"/>`;
  s+=`<g clip-path="url(#cbg${h.num})" stroke="#2e7d44" stroke-opacity=".28" stroke-width="${0.5*u}">${g}</g>`;
  s+=Z.filter(z=>z.type==='sand').map(z=>poly(z.pts,'#f6e7b2','#b8964a',0.8)).join('');
  s+=Z.filter(z=>z.type==='water').map(z=>poly(z.pts,'#d3e6f8','#4a7fb8',0.8)).join('');
  s+=Z.filter(z=>z.type==='oob').map(z=>poly(z.pts,'none','#c0392b',0.9,true)).join('');
  /* reach / carry on the greenside hazards, from where the shot in is played */
  const F=d.approachFrom, mid=cfGreenMid(h)||cfPin(h);
  if(F) Z.filter(z=>z.type==='sand'||z.type==='water').forEach(z=>{
    const P=z.pts||[]; if(P.length<3) return;
    const c={x:P.reduce((a,q)=>a+q.x,0)/P.length, y:P.reduce((a,q)=>a+q.y,0)/P.length};
    if(c.x<B.x||c.x>B.x+B.w||c.y<B.y||c.y>B.y+B.h) return;
    const ds=P.map(q=>Math.hypot(q.x-F.x, q.y-F.y)*ypu);
    s+=`<text x="${c.x}" y="${c.y}" text-anchor="middle" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-size="${9*u}" font-weight="700" fill="#0C2340" stroke="#ffffff" stroke-width="${2.4*u}" paint-order="stroke">${cbYd(Math.min(...ds))}/${cbYd(Math.max(...ds))}</text>`;
  });
  /* the shot coming in, and where it finishes: the 86% pattern */
  const ap=d.approach, R=d.rIn;
  if(F && ap && ap.aim){
    s+=`<line x1="${F.x}" y1="${F.y}" x2="${ap.aim.x}" y2="${ap.aim.y}" stroke="#0C2340" stroke-width="${1.1*u}" stroke-dasharray="${5*u},${3*u}"/>`;
    const sig=(R&&R.sig)||{};
    if(sig.sigmaYd && typeof aimSigmaLat==='function'){
      const rx=aimSigmaLat(sig.sigmaYd)*(sig.latMult||1)*1.48/ypu, dS=aimDepthSpan(sig,1.48), ry=dS.r/ypu;
      const dx=ap.aim.x-F.x, dy=ap.aim.y-F.y, L=Math.hypot(dx,dy)||1, b=(+sig.biasLat||0)/ypu;
      const cx=ap.aim.x+(-dy/L)*b+dx/L*dS.off/ypu, cy=ap.aim.y+(dx/L)*b+dy/L*dS.off/ypu, ang=Math.atan2(dy,dx)*180/Math.PI+90;
      s+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${ang.toFixed(1)} ${cx} ${cy})" fill="#0C2340" fill-opacity=".06" stroke="#0C2340" stroke-width="${0.8*u}" stroke-dasharray="${2.5*u},${2*u}"/>`;
    }
    s+=`<circle cx="${ap.aim.x}" cy="${ap.aim.y}" r="${3*u}" fill="#ffffff" stroke="#0C2340" stroke-width="${1.1*u}"/>`;
  }
  /* the hole: the pin sheet's flag, else a mark at the middle */
  const key=course.id||course.name, sheet=(typeof cfActiveSheet==='function')?cfActiveSheet(key):null;
  const cut=sheet&&(sheet.pins||{})[String(h.num)], pin=cfPin(h);
  if(cut && pin) s+=`<line x1="${pin.x}" y1="${pin.y}" x2="${pin.x}" y2="${pin.y-16*u}" stroke="#0C2340" stroke-width="${1*u}"/><polygon points="${pin.x},${pin.y-16*u} ${pin.x+8*u},${pin.y-13*u} ${pin.x},${pin.y-10*u}" fill="#d33"/>`;
  else if(mid) s+=`<path d="M${mid.x-3*u},${mid.y}L${mid.x+3*u},${mid.y}M${mid.x},${mid.y-3*u}L${mid.x},${mid.y+3*u}" stroke="#0C2340" stroke-width="${0.8*u}"/>`;
  /* your marks near the green */
  const M=(((STATE.play||{}).marks||{})[key+'|'+h.num])||[], ink=col=>(typeof PR_INK!=='undefined'&&PR_INK[col])||col;
  const inB=q=>q.x>=B.x&&q.x<=B.x+B.w&&q.y>=B.y&&q.y<=B.y+B.h;
  M.forEach(mk=>{
    if(mk.t==='x' && inB(mk)){ const r=5*u; s+=`<path d="M${mk.x-r},${mk.y-r}L${mk.x+r},${mk.y+r}M${mk.x+r},${mk.y-r}L${mk.x-r},${mk.y+r}" stroke="${ink(mk.c)}" stroke-width="${2*u}" stroke-linecap="round"/>`; }
    else if(mk.t==='line' && mk.pts.some(inB)) s+=`<polyline points="${pts(mk.pts)}" fill="none" stroke="${ink(mk.c)}" stroke-width="${1.6*u}" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if(mk.t==='text' && inB(mk)) s+=`<text x="${mk.x}" y="${mk.y}" text-anchor="middle" dominant-baseline="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${9*u}" fill="${ink(mk.c)}" stroke="#ffffff" stroke-width="${2.2*u}" paint-order="stroke">${cbE(mk.s)}</text>`;
  });
  /* 10 yards, for scale */
  const sb=10/ypu, sx=B.x+8*u, sy=B.y+B.h-8*u;
  s+=`<line x1="${sx}" y1="${sy}" x2="${sx+sb}" y2="${sy}" stroke="#0C2340" stroke-width="${1.2*u}"/><text x="${sx+sb+4*u}" y="${sy+3*u}" font-family="Arial,Helvetica,sans-serif" font-size="${8*u}" fill="#3a5a7a">10 ${(typeof ydUnit==='function')?ydUnit():'yd'}</text>`;
  /* everything inside the frame: the box can be letterboxed, and shapes running past its edge
     (a fairway, a tree line) must not print into the margin */
  return `<svg viewBox="${B.x} ${B.y} ${B.w} ${B.h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="cbf${h.num}"><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"/></clipPath></defs><g clip-path="url(#cbf${h.num})">${s}</g><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="none" stroke="#c0cedd" stroke-width="${0.6*u}"/></svg>`;
}
/* the green's depth and width, measured in the line the shot comes in on */
function cbGreenSize(h, d){
  const G=h.green, F=d.approachFrom, ypu=cfYardsPerUnit(h)||1, mid=cfGreenMid(h);
  if(!G||G.length<3||!F||!mid) return null;
  const L=Math.hypot(mid.x-F.x, mid.y-F.y)||1, vx=(mid.x-F.x)/L, vy=(mid.y-F.y)/L;
  const al=G.map(q=>q.x*vx+q.y*vy), la=G.map(q=>-q.x*vy+q.y*vx);
  return { deep:(Math.max(...al)-Math.min(...al))*ypu, wide:(Math.max(...la)-Math.min(...la))*ypu };
}
function cbGreenPage(course, pl, d){
  const h=d.h, sz=cbGreenSize(h, d);
  const missLine=m=>{
    const head=`<b>${m.side[0].toUpperCase()+m.side.slice(1)}</b> <i>${cbPc(m.share)}% · ${cbE(m.lie)}</i>`;
    if(m.txt) return `<div class="cb-l">${head}: ${cbE(m.txt)}</div>`;
    if(m.chip) return `<div class="cb-l">${head}: up and down <b>${cbPc(m.ud!=null?m.ud:0)}%</b></div>`;
    return `<div class="cb-l">${head}: <b>${cbE(m.club||'')}</b> ${m.yd?cbYd(m.yd):''}${m.odds?` · par ${cbPc(m.odds.par+m.odds.birdie+m.odds.eagle)}%`:''}</div>`;
  };
  const around=((d.par<=3||d.line.length===1)?d.misses:d.greenMisses)||[];
  const sec=(t,b)=>b?`<div class="cb-sec"><div class="cb-sec-h">${t}</div>${b}</div>`:'';
  const carries=(d.greenCovers||[]).map(c=>`<div class="cb-l cb-s">Carry <b>${cbYd(c.cover)}</b> over the ${cbE(c.label)}</div>`).join('');
  /* the day's pin, as a pin sheet gives it — paces on, and from the nearer side */
  const key=course.id||course.name, sheet=(typeof cfActiveSheet==='function')?cfActiveSheet(key):null;
  const cut=sheet&&(sheet.pins||{})[String(h.num)], pp=cut&&typeof cfPinPaces==='function'?cfPinPaces(h):null;
  const pinTxt = pp ? `<b>${cbYd(pp.fromFront)}</b> on · <b>${cbYd(Math.min(pp.fromLeft, pp.fromRight))}</b> from ${pp.fromLeft<=pp.fromRight?'left':'right'} <i>(${cbYd(pp.depth)} deep there)</i>` : '';
  return `<div class="cb-page cb-green">
      <div class="cb-gh"><span class="cb-gnum">${h.num}</span><span class="cb-gt">Green</span>
        ${sz?`<span class="cb-gs"><b>${cbYd(sz.deep)}</b> deep · <b>${cbYd(sz.wide)}</b> wide</span>`:''}
        ${d.gn&&!d.gn.onGreen?`<span class="cb-gfmb">F <b>${d.gn.front!=null?cbYd(d.gn.front):'—'}</b> M <b>${cbYd(d.gn.mid)}</b> B <b>${d.gn.back!=null?cbYd(d.gn.back):'—'}</b></span>`:''}</div>
      ${pinTxt?`<div class="cb-gpin">Pin ${pinTxt}${sheet&&sheet.name?` · ${cbE(sheet.name)}`:''}</div>`:''}
      <div class="cb-gmap">${cbGreenSVG(course, h, d)}</div>
      <div class="cb-gtxt">
        <div class="cb-gcol">${sec('Coming in', `${carries}${cbAltsHTML(d)}`)}</div>
        <div class="cb-gcol">${sec('Around the green', around.map(missLine).join(''))}</div>
      </div>
      <div class="cb-write cb-write-g">${pinTxt?'':'<span>Pin <i></i> on <i></i> from L/R</span>'}<span>Club in <i></i></span><span>Putts <i></i></span></div>
    </div>`;
}
function cbCover(course, pl, D){
  const P=(STATE.profile||{}), tot=D.reduce((a,d)=>a+(d.exp||0),0), par=D.reduce((a,d)=>a+d.par,0);
  const sum=k=>D.reduce((a,d)=>a+((d.oddsTee&&d.oddsTee[k])||0),0);
  const danger=D.filter(d=>d.oddsTee).sort((a,b)=>b.oddsTee.dbl-a.oddsTee.dbl).slice(0,4);
  return `<div class="cb-page cb-cover">
      ${CB_MARK}
      <div class="cb-title">Caddy Book</div>
      <div class="cb-course">${cbE(course.name||'')}</div>
      <div class="cb-who">${cbE(P.name||'')}${P.handicap?` · ${cbE(P.handicap)}`:''}</div>
      <div class="cb-cover-box">
        <div><span>Plan</span><b>${tot.toFixed(1)}</b><i>${tot-par>=0?'+':''}${(tot-par).toFixed(1)} vs par ${par}</i></div>
        <div><span>Birdies</span><b>${(sum('birdie')+sum('eagle')).toFixed(1)}</b><i>expected</i></div>
        <div><span>Pars</span><b>${sum('par').toFixed(1)}</b><i>expected</i></div>
        <div><span>Bogeys</span><b>${sum('bogey').toFixed(1)}</b><i>expected</i></div>
        <div><span>Double+</span><b>${sum('dbl').toFixed(1)}</b><i>expected</i></div>
      </div>
      ${danger.length?`<div class="cb-danger"><b>Where the big numbers live</b>${danger.map(d=>`<span>${d.num} <i>double+ ${cbPc(d.oddsTee.dbl)}%</i></span>`).join('')}</div>`:''}
      <div class="cb-cover-fill"><span>Date <i></i></span><span>Tees <i></i></span><span>Target <i></i></span></div>
      <div class="cb-legal">${CB_RULES_NOTE}</div>
      <div class="cb-cover-note">Made ${cbE(new Date(pl.madeAt).toLocaleDateString([], {month:'short', day:'numeric', year:'numeric'}))}${pl.sheet?` · pins: ${cbE(pl.sheet)}`:' · pins: middle of each green'} · ${cbE(typeof planEnvTxt==='function'?planEnvTxt(pl.env):'stock yardages')}. Every number is your plan on your own pattern; the odds and the misses are modelled from the expected-strokes data, not measured.</div>
    </div>`;
}

/* ---------------- YOUR NUMBERS ----------------
   What a caddie carries for the player: each club's carry and total, the part swings, the 86%
   left-right band and any side miss the plans allow for. From the bag as it stands. */
function cbNumbers(pl){
  const yu=(typeof ydUnit==='function')?ydUnit():'yd';
  const clubs=(STATE.clubs||[]).filter(c=>c.type!=='putter').map(c=>({c, p:(typeof perf==='function'?perf(c.id):{})||{}, pr:(STATE.partials||{})[c.id]||{}}))
    .filter(x=>x.p.total||x.p.carry).sort((a,b)=>(b.p.total||b.p.carry)-(a.p.total||a.p.carry));
  const fb={tq:0.92, half:0.78, third:0.62};
  /* in the air the PLAN was made for (pl.env, today's when it is current), so the page agrees with
     every hole in the book: carry scales with the air, roll does not; a part swing keeps its
     club's carry-to-total split */
  const env=pl&&pl.env, f=(env&&env.on&&env.f)?env.f:1;
  clubs.forEach(x=>{ const c=x.p.carry, t=x.p.total||c, ratio=(c&&t)?c/t:0.97;
    x.a={ carry:c?c*f:c, total:t?(c?c*f:t*ratio*f)+Math.max(0,t-(c||t*ratio)):t,
          part:k=>{ const T=x.pr[k]!=null?x.pr[k]:(t*fb[k]); return T?T*ratio*f+T*(1-ratio):null; } }; });
  const part=(x,k)=>{ const t=x.a.part(k); return t?cbYd(t):'—'; };
  const AB=STATE.aimBias||{};
  const rows=clubs.map(x=>`<tr><td><b>${cbE(x.c.label)}</b>${x.c.loft?` <i>${cbE(String(x.c.loft).replace(/°/g,''))}°</i>`:''}</td>
      <td>${x.a.carry?cbYd(x.a.carry):'—'}</td><td><b>${cbYd(x.a.total||x.a.carry)}</b></td>
      <td>${part(x,'tq')}</td><td>${part(x,'half')}</td><td>${part(x,'third')}</td>
      <td>${x.a.carry&&typeof disp86==='function'?'±'+cbYd(disp86(x.a.carry)):'—'}</td>
      <td>${AB[x.c.id]&&Math.abs(AB[x.c.id].lat)>=1?`${cbYd(Math.abs(AB[x.c.id].lat))}${AB[x.c.id].lat>0?'R':'L'}`:''}</td></tr>`).join('');
  return `<div class="cb-page cb-nums">
      <div class="cb-notes-h">Your numbers <span>${yu} · ${env&&env.on?cbE(planEnvTxt(env)):'stock'}</span></div>
      <table class="cb-nt"><tr><th>Club</th><th>Carry</th><th>Total</th><th>¾</th><th>½</th><th>⅓</th><th>86% L/R</th><th>Miss</th></tr>${rows}</table>
      <div class="cb-cover-note">Part swings are totals. 86% L/R is the band that catches 86 of 100 full swings. Miss is the side miss your plans allow for.</div>
    </div>`;
}
function cbNotes(i){
  return `<div class="cb-page cb-notes"><div class="cb-notes-h">Notes</div>${Array.from({length:18},()=>'<div class="cb-line"></div>').join('')}</div>`;
}
function cbBack(course, D){
  const yu=(typeof ydUnit==='function')?ydUnit():'yd';
  const nine=(a,b,lbl)=>{ const S=D.slice(a,b); if(!S.length) return '';
    return `<table class="cb-sc"><tr><th>${lbl}</th>${S.map(d=>`<th>${d.num}</th>`).join('')}<th>Tot</th></tr>
      <tr><td>Par</td>${S.map(d=>`<td>${d.par}</td>`).join('')}<td>${S.reduce((x,d)=>x+d.par,0)}</td></tr>
      <tr><td>${yu}</td>${S.map(d=>`<td>${d.yards?cbYd(d.yards):''}</td>`).join('')}<td>${S.reduce((x,d)=>x+(d.yards||0),0)?cbYd(S.reduce((x,d)=>x+(d.yards||0),0)):''}</td></tr>
      <tr><td>Plan</td>${S.map(d=>`<td>${d.exp!=null?d.exp.toFixed(1):''}</td>`).join('')}<td>${S.reduce((x,d)=>x+(d.exp||0),0).toFixed(1)}</td></tr>
      <tr class="cb-sc-w"><td>Score</td>${S.map(()=>'<td></td>').join('')}<td></td></tr></table>`; };
  /* inside the front, opposite your numbers: the card, and lined notes under it */
  return `<div class="cb-page cb-back">
      <div class="cb-notes-h">Scorecard</div>
      ${nine(0,9,'Out')}${nine(9,18,'In')}
      <div class="cb-notes-h" style="margin-top:4px">Notes</div>
      ${Array.from({length:10},()=>'<div class="cb-line"></div>').join('')}
    </div>`;
}
/* THE BACK COVER: open notes — a light dot grid for writing or sketching — with the "if found"
   line and the mark at its foot */
/* the compliance statement printed on both covers (Mark, 2026-10-04) */
const CB_RULES_NOTE = 'These materials have been prepared in compliance with the Rules of Golf (Rule 4.3, Interpretation 4.3a/1): pages 4¼ × 5½ in, every green at or under 3/8 in to 5 yd, no magnification. Anything written in it must be the player\u2019s or the caddie\u2019s.';
function cbBackCover(){
  return `<div class="cb-page cb-backcover">
      <div class="cb-notes-h">Notes</div>
      <div class="cb-dots"></div>
      <div class="cb-found"><b>If found, please return to</b><div class="cb-line"></div></div>
      <div class="cb-legal">${CB_RULES_NOTE}</div>
      ${CB_MARK}
    </div>`;
}

/* ---------------- IMPOSITION: four cards a side, cut and stacked ----------------
   Card c (20 of them): front = page 2c, back = page 2c+1. Sheet s holds cards 4s..4s+3 as TL TR
   BL BR. Flipped on its long edge, TL's back prints behind TR, so a back side lists the backs as
   TR TL BR BL. Bound on the left, a spread is the back of one card and the front of the next:
   with the hole on an odd page and its green on the next even one, every hole opens as
   hole | green. */
/* SADDLE-STITCH IMPOSITION. Each letter sheet is two half-sheets (top, bottom), cut apart across
   the middle; each half folds down its centre into four pages, and the ten halves nest one inside
   the next — sheet 1 top outermost, sheet 5 bottom in the middle — stapled on the fold.
   Half k (0 = outermost) of an N-page book carries
     outside: left N−1−2k, right 2k          inside: left 2k+1, right N−2−2k
   so the outermost half is the back cover | cover outside and pages 1 | N−2 inside. The front of
   a sheet is the halves' outsides; the back their insides, as seen after a long-edge flip (behind
   the front's left page is the back's right). Pages carry their side in the spread (left page
   odd, right page even) for the gutter and the page number. */
function cbSheets(pages, booklet){
  const P=pages.slice(); while(P.length<CB_PAGES) P.push('<div class="cb-page"></div>');
  const N=P.length;
  const q=i=>`<div class="cb-q ${i%2?'cb-pl':'cb-pr'}">${P[i]}</div>`;
  const side=(ix, front)=>`<div class="cb-sheet">${ix.map(q).join('')}
      <div class="cb-fold" style="top:0"></div><div class="cb-fold" style="top:5.5in"></div>
      <div class="cb-cut-h"><span>✂ cut</span></div>${front?'<div class="cb-fold-l">fold</div><div class="cb-fold-l" style="top:5.56in">fold</div>':''}</div>`;
  let out='';
  if(booklet){
    for(let sh=0; sh<N/8; sh++){
      const t=2*sh, b=2*sh+1;
      out+=side([N-1-2*t, 2*t, N-1-2*b, 2*b], true);
      out+=side([2*t+1, N-2-2*t, 2*b+1, N-2-2*b], false);
    }
  } else {
    for(let k=0;k<N;k+=4) out+=side([k,k+1,k+2,k+3].filter(i=>i<N), false).replace(/<div class="cb-(fold|cut-h)"[^>]*>(<span>[^<]*<\/span>)?<\/div>/g, '');
  }
  return out;
}
function cbDocHTML(course, pages){
  const css=`
    *{box-sizing:border-box;margin:0;padding:0}
    @page{size:letter portrait;margin:0}
    body{font-family:Arial,Helvetica,sans-serif;color:#0C2340;background:#e9eef3}
    .cb-bar{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 14px;background:#0C2340;color:#f4f0e8;font-size:13px}
    .cb-bar button{padding:6px 12px;border-radius:16px;border:1px solid rgba(255,255,255,.4);background:transparent;color:#f4f0e8;font-weight:700;cursor:pointer}
    .cb-bar button.on{background:#f4f0e8;color:#0C2340}
    .cb-bar p{flex-basis:100%;font-size:11.5px;opacity:.85;line-height:1.4}
    .cb-set{display:none} body.bk .cb-set.bk, body.ro .cb-set.ro{display:block}
    .cb-sheet{position:relative;width:8.5in;height:11in;margin:14px auto;background:#fff;display:grid;grid-template-columns:4.25in 4.25in;grid-template-rows:5.5in 5.5in;box-shadow:0 2px 10px rgba(0,0,0,.15)}
    /* the fold: a dotted line down the centre of each half (it lands on the spine, between pages) */
    .cb-fold{position:absolute;left:4.25in;width:0;height:5.5in;border-left:1px dotted #9fb0c2;pointer-events:none}
    .cb-fold-l{position:absolute;left:4.25in;top:.06in;transform:translateX(-50%);background:#fff;padding:1px 3px;font-size:5pt;letter-spacing:.12em;text-transform:uppercase;color:#7f93a8}
    .cb-gh{display:flex;align-items:baseline;gap:6px;border-bottom:2px solid #00853F;padding-bottom:3px}
    .cb-gnum{font-size:16pt;font-weight:800;line-height:1}.cb-gt{font-size:6pt;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#00853F}
    .cb-gs{font-size:7pt;color:#3a5a7a}.cb-gs b{color:#0C2340;font-size:8.5pt}
    .cb-gfmb{margin-left:auto;font-size:6.5pt;color:#3a5a7a}.cb-gfmb b{font-size:9pt;color:#0C2340}
    .cb-gmap{flex:1;min-height:0;margin:4px 0}.cb-gmap svg{display:block;width:100%;height:100%}
    .cb-nogreen{display:flex;align-items:center;justify-content:center;height:100%;color:#8aa0b6;border:.5px dashed #c0cedd}
    .cb-gtxt{display:flex;gap:8px}.cb-gcol{flex:1;min-width:0}
    .cb-write-g{grid-template-columns:1.6fr 1fr 1fr}
    .cb-cut-h{position:absolute;top:5.5in;left:0;right:0;border-top:1px dotted #9fb0c2}
    .cb-cut-h span{position:absolute;left:.08in;top:-.07in;background:#fff;padding:0 3px;font-size:5.5pt;letter-spacing:.12em;text-transform:uppercase;color:#7f93a8}
    .cb-gpin{font-size:7pt;margin-top:2px}.cb-gpin i{font-style:normal;color:#3a5a7a}
    .cb-notes-h span{font-weight:400;letter-spacing:.02em;text-transform:none;color:#8aa0b6;margin-left:4px}
    .cb-nt{width:100%;border-collapse:collapse;font-size:7pt;text-align:center}
    .cb-nt th{background:#0C2340;color:#fff;padding:2px 1px;font-weight:700;font-size:6pt}
    .cb-nt td{border-bottom:.5px solid #dde5ee;padding:2.5px 1px}.cb-nt td:first-child{text-align:left}
    .cb-nt i{font-style:normal;color:#8aa0b6;font-size:5.5pt}
    .cb-legal{font-size:5.4pt;color:#8aa0b6;margin-top:6px;line-height:1.35}
    .cb-q{width:4.25in;height:5.5in;overflow:hidden}
    .cb-page{position:relative;width:100%;height:100%;padding:.3in .28in .26in;display:flex;flex-direction:column;font-size:7pt;line-height:1.3}
    .cb-pno{position:absolute;bottom:.12in;right:.28in;font-size:6pt;color:#8aa0b6}
    /* the gutter: a little more room on the fold side; page numbers on the outside edge */
    .cb-pl .cb-page{padding-right:.36in}.cb-pr .cb-page{padding-left:.36in}
    .cb-pl .cb-pno{right:auto;left:.28in}
    .cb-mark{font-family:'Arial Narrow',Arial,sans-serif;font-weight:800;font-size:16pt;text-align:center}.cb-mark .s{color:#00853F}.cb-mark .g{color:#d96070}
    .cb-hh{display:flex;align-items:baseline;gap:6px;border-bottom:2px solid #00853F;padding-bottom:3px}
    .cb-num{font-size:22pt;font-weight:800;line-height:1}
    .cb-hm{font-size:8pt;color:#3a5a7a}.cb-hm b{color:#0C2340}
    .cb-exp{margin-left:auto;text-align:right}.cb-exp b{font-size:12pt;font-weight:800}.cb-exp i{display:block;font-style:normal;font-size:5.5pt;color:#8aa0b6;text-transform:uppercase;letter-spacing:.08em}
    .cb-hodds{display:flex;align-items:center;gap:5px;margin:3px 0 2px}.cb-hodds>span{font-size:5.5pt;text-transform:uppercase;letter-spacing:.06em;color:#8aa0b6;white-space:nowrap}
    .cb-hodds .cb-odds{flex:1}
    .cb-body{flex:1;display:flex;gap:8px;min-height:0;margin-top:3px}
    .cb-map{flex:0 0 1.5in;min-height:0}.cb-map svg{display:block;width:100%;height:100%}
    .cb-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;overflow:hidden}
    .cb-sec-h{font-size:6pt;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#00853F;border-bottom:.5px solid #c0cedd;margin-bottom:1px}
    .cb-sec-s{font-weight:400;letter-spacing:.04em;color:#8aa0b6}
    .cb-big{font-size:9.5pt}.cb-big b{font-size:12pt;font-weight:800}.cb-big i{font-style:normal;font-size:6.5pt;color:#3a5a7a}
    .cb-l{font-size:7.4pt}.cb-l i{font-style:normal;color:#3a5a7a}.cb-s{color:#3a5a7a}.cb-s b{color:#0C2340}
    .cb-note{font-style:italic}
    .cb-alts{margin-top:2px;padding-top:2px;border-top:.5px dashed #c0cedd}
    .cb-fmb{display:flex;gap:7px;font-size:6.5pt;color:#3a5a7a}.cb-fmb b{font-size:9pt;color:#0C2340}
    .cb-odds-bar{display:flex;height:4px;border-radius:2px;overflow:hidden;background:#e6edf4;margin:1px 0}
    .cb-odds-bar span{display:block;height:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .cb-odds-t{display:flex;gap:6px;font-size:6.6pt;color:#3a5a7a;white-space:nowrap}.cb-odds-t b{color:#0C2340}
    .cb-write{display:grid;grid-template-columns:1.6fr 1fr;gap:3px 8px;margin-top:5px;font-size:6pt;color:#3a5a7a;border-top:.5px solid #c0cedd;padding-top:4px}
    .cb-write i{display:inline-block;min-width:.32in;border-bottom:.5px solid #8aa0b6;margin:0 2px;height:8px;vertical-align:bottom}
    .cb-cover{justify-content:center;text-align:center;gap:6px}
    .cb-cover .cb-mark{font-size:22pt}
    .cb-title{font-size:9pt;font-weight:800;letter-spacing:.3em;text-transform:uppercase;color:#3a5a7a}
    .cb-course{font-size:15pt;font-weight:800;margin-top:6px}
    .cb-who{font-size:8pt;color:#3a5a7a}
    .cb-cover-box{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:10px 0 4px}
    .cb-cover-box div{display:flex;flex-direction:column;border:.5px solid #c0cedd;border-radius:4px;padding:4px 2px}
    .cb-cover-box span{font-size:5.5pt;text-transform:uppercase;letter-spacing:.06em;color:#8aa0b6}.cb-cover-box b{font-size:11pt}.cb-cover-box i{font-style:normal;font-size:5pt;color:#8aa0b6}
    .cb-danger{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 10px;font-size:7pt}.cb-danger b{flex-basis:100%;font-size:6pt;letter-spacing:.08em;text-transform:uppercase;color:#c0392b}
    .cb-danger span{font-weight:800}.cb-danger i{font-style:normal;font-weight:400;color:#3a5a7a}
    .cb-cover-fill{display:flex;justify-content:center;gap:10px;margin-top:10px;font-size:7pt;color:#3a5a7a}
    .cb-cover-fill i{display:inline-block;min-width:.6in;border-bottom:.5px solid #8aa0b6;height:9px;vertical-align:bottom}
    .cb-cover-note{font-size:5.6pt;color:#8aa0b6;margin-top:10px;line-height:1.4}
    .cb-notes-h{font-size:7pt;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#00853F;border-bottom:1.5px solid #00853F;padding-bottom:2px;margin-bottom:6px}
    .cb-line{border-bottom:.5px solid #c8d2dc;height:.24in}
    .cb-sc{width:100%;border-collapse:collapse;margin-bottom:8px;font-size:6pt;text-align:center}
    .cb-sc th{background:#0C2340;color:#fff;padding:2px 1px;font-weight:700}
    .cb-sc td{border:.5px solid #c0cedd;padding:2px 1px}
    .cb-sc td:first-child{text-align:left;font-weight:700;padding-left:3px}
    .cb-sc-w td{height:.22in}
    .cb-found{margin-top:auto;margin-bottom:8px;font-size:7pt}
    .cb-backcover .cb-found{margin-top:6px;margin-bottom:4px}
    .cb-backcover .cb-mark{font-size:12pt}
    .cb-dots{flex:1;min-height:0;background-image:radial-gradient(circle, #b9c6d3 0.6px, transparent 0.8px);background-size:0.2in 0.2in;background-position:0 0;
      -webkit-print-color-adjust:exact;print-color-adjust:exact;border-radius:3px}
    @media print{
      body{background:#fff}.cb-bar{display:none}
      .cb-sheet{margin:0;box-shadow:none;page-break-after:always;break-after:page}
    }`;
  /* each layout gets its own clip-path ids: a clip defined inside the hidden layout does not apply,
     and both layouts carry the same pages */
  const ids=(html, tag)=>html.replace(/id="(cb[gf]\d+)"/g, `id="$1${tag}"`).replace(/url\(#(cb[gf]\d+)\)/g, `url(#$1${tag})`);
  const book=ids(cbSheets(pages, true), 'b'), order=ids(cbSheets(pages, false), 'r');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Caddy Book — ${cbE(course.name||'')}</title><style>${css}</style></head>
    <body class="bk">
      <div class="cb-bar">
        <b>Caddy Book · ${cbE(course.name||'')}</b>
        <button type="button" class="on" id="cb-bk" onclick="document.body.className='bk';this.classList.add('on');document.getElementById('cb-ro').classList.remove('on')">Booklet</button>
        <button type="button" id="cb-ro" onclick="document.body.className='ro';this.classList.add('on');document.getElementById('cb-bk').classList.remove('on')">In reading order</button>
        <button type="button" onclick="window.print()">Print / Save as PDF</button>
        <p><b>PDF:</b> in the print window choose <b>Save as PDF</b> as the printer (on a phone: Share → Print, then share or save the preview); keep it at 100% so the greens stay to scale. <b>Booklet:</b> print double-sided, <b>flip on long edge</b>, letter paper, scale 100% (not "fit"). Five sheets. <b>Cut</b> each across the middle, on the dotted line marked ✂ cut, into two halves. <b>Fold</b> each half on the dotted line down its centre (marked fold), printed side out. <b>Nest</b> them: sheet 1 top half outside, sheet 1 bottom inside it, then sheet 2 top, sheet 2 bottom … sheet 5 bottom in the middle. <b>Staple</b> twice on the fold (a long-reach stapler, or close the book and staple just inside the fold). It opens to your numbers, then every hole as a spread: the hole on the left, its green on the right. <b>Rules of Golf:</b> ${cbE(CB_RULES_NOTE)} <b>In reading order</b> shows the pages one after another, for checking.</p>
      </div>
      <div class="cb-set bk">${book}</div>
      <div class="cb-set ro">${order}</div>
    </body></html>`;
}

/* the 40 pages: cover · your numbers | scorecard + notes · hole | green, 1 to 18 · back cover (open notes) */
function cbBookPages(course, pl, D){
  const P=[cbCover(course, pl, D), cbNumbers(pl), cbBack(course, D)];
  D.forEach((d,k)=>{ P.push(cbHolePage(course, pl, d, k+2)); P.push(cbGreenPage(course, pl, d)); });
  while(P.length<CB_PAGES-1) P.push(cbNotes(P.length));
  P.push(cbBackCover());
  return P;
}
/* ---------------- THE BUTTON ---------------- */
/* Opened at once (a window opened later is a blocked pop-up), filled hole by hole — the miss plays
   take a moment each — then written in full. `course` defaults to the one set up in Play; with
   {pdf:true} the print window opens by itself once the book is written (Save as PDF from there —
   the browser's own PDF keeps the drawings as vectors, so the greens stay exactly to scale). */
function cbPrintCaddyBook(courseArg, opts){
  const course=(courseArg&&courseArg.holes)?courseArg:(typeof pmSetupCourse==='function')?pmSetupCourse():null;
  const pl=course&&(typeof pmPlans==='function')?pmPlans()[pmCourseKey(course)]:null;
  if(!course || !pl){ if(typeof toast==='function') toast('Plan this round first — the caddy book is made from the plan'); return; }
  if(typeof pmPlanStamp==='function' && !(typeof pmRound==='function' && pmRound()) && pmPlanStamp(course)!==pl.stamp){
    const fNow=(typeof planCarryFactor==='function')?planCarryFactor():1, fThen=(pl.env&&pl.env.f)||1;
    const air=Math.abs(fNow-fThen)>0.0005 || !!(pl.env&&pl.env.on)!==!!window.adjustOn;
    const why=air?`It was made for ${planEnvTxt(pl.env)}; today is ${planEnvTxt(planEnv())}.`:'Your clubs, pins, lines or preferences have changed since.';
    if(confirm(`This plan is out of date. ${why}\n\nOK: rebuild the plan now (then tap Caddy book again).\nCancel: make the book from the plan as it is.`)){
      const ci=(STATE.courses||[]).indexOf(course);
      window.pmSetupSel=Object.assign({}, window.pmSetupSel||{}, {c:ci<0?0:ci});
      pmOpen(); pmPlanOpen(); pmPlanBuild();
      return;
    }
  }
  /* PREPARED HERE, THEN OPENED. It used to open the window first and fill it from this page —
     but a phone puts this page behind the new tab, and Android Chrome pauses a page it is not
     showing, so the book never finished. Now the work runs here, in front, with the screen kept
     awake; the finished book is opened in one go (straight away when the tap still counts as
     the tap, else from an Open button). The finished book is kept until the plan changes. */
  const key=JSON.stringify([pmCourseKey(course), pl.madeAt, pl.stamp, pl.notes||{}, Object.values(pl.holes||{}).map(r=>r.pick||''),
                            (typeof ydUnit==='function')?ydUnit():'', CB_PAGES]);
  const pdf=!!(opts&&opts.pdf);
  if(window.cbReady && window.cbReady.key===key){ window.cbReady.pdf=pdf; return cbOpenBook(); }
  const holes=(course.holes||[]).slice().sort((a,b)=>(a.num||0)-(b.num||0)).slice(0,18);
  const job={key, i:0}; window.cbJob=job;
  const name=cbE(course.name||'Course');
  const prog=()=>cbOverlay(`<div class="cb-prep-h">Caddy book · ${name}</div>
      <div class="cb-prep-bar"><span style="width:${Math.round(100*job.i/Math.max(1,holes.length))}%"></span></div>
      <p>Preparing hole ${Math.min(job.i+1, holes.length)} of ${holes.length}… Keep this screen open; a phone can take a minute.</p>
      <div class="cb-prep-row"><button type="button" class="btn" onclick="cbCancel()">Cancel</button></div>`);
  prog(); if(typeof pmJobWake==='function') pmJobWake(true);
  const D=[];
  const step=()=>{
    if(window.cbJob!==job) return;
    if(job.i<holes.length){
      const h=holes[job.i], row=pl.holes[h.num];
      let d; try{ d=row?cbHoleData(course, h, row):{h, line:[], par:+h.par||4, num:h.num}; }catch(e){ console.error(e); d={h, line:[], par:+h.par||4, num:h.num}; }
      D.push(d); job.i++; prog();
      setTimeout(step, 10); return;
    }
    window.cbJob=null; if(typeof pmJobWake==='function') pmJobWake(false);
    window.cbReady={key, pdf, html:cbDocHTML(course, cbBookPages(course, pl, D))};
    /* still inside the tap's grace period (a desktop, usually): open it now; else ask for one more tap */
    if(navigator.userActivation && navigator.userActivation.isActive) return cbOpenBook();
    cbOverlay(`<div class="cb-prep-h">Caddy book · ${name}</div>
      <p>Your caddy book is ready.${pdf?' It opens with the print window: print it, or choose <b>Save as PDF</b>.':''}</p>
      <div class="cb-prep-row"><button type="button" class="btn btn-primary" onclick="cbOpenBook()">⎙ Open caddy book</button>
        <button type="button" class="btn" onclick="cbOverlay()">Close</button></div>`);
  };
  setTimeout(step, 30);
}
/* the in-app card the book is prepared under; cbOverlay() with nothing closes it */
function cbOverlay(html){
  let o=document.getElementById('cb-prep');
  if(!html){ if(o) o.remove(); return; }
  if(!o){ o=document.createElement('div'); o.id='cb-prep'; o.className='cb-prep'; document.body.appendChild(o); }
  o.innerHTML=`<div class="cb-prep-card" role="dialog" aria-label="Caddy book">${html}</div>`;
}
function cbCancel(){ window.cbJob=null; if(typeof pmJobWake==='function') pmJobWake(false); cbOverlay(); }
/* open the finished book in a new tab, written whole; the print window is asked for from INSIDE
   the book, so it does not depend on this page still running */
function cbOpenBook(){
  const R=window.cbReady; if(!R) return;
  const w=window.open('','_blank');
  if(!w){ if(typeof toast==='function') toast('Allow pop-ups to open the caddy book'); return; }
  const auto=R.pdf?'<script>addEventListener("load",function(){setTimeout(function(){window.print()},500)})<\/script>':'';
  w.document.open(); w.document.write(R.html.replace('</body>', auto+'</body>')); w.document.close();
  try{ w.focus(); }catch(_){}
  cbOverlay();
}

Object.assign(window, { cbBackCover, CB_CARDS, CB_HALVES, CB_SCALE_IN_PER_5YD, CB_GREEN_MIN_YD, cbInFairway, cbFairwayWidth, cbRunOut, cbNumbers, cbBookPages,
  CB_GREEN_W, CB_GREEN_H, CB_GREEN_PAD_YD, cbGreenSVG, cbGreenSize, cbGreenPage, cbAltsHTML, CB_PAGES, CB_NOTES, cbHoleData, cbMisses, cbHoleSVG, CB_ODDS, cbOdds, cbMixTxt, cbClub, cbHolePage, cbCover, cbNotes, cbBack, cbSheets, cbDocHTML, cbPrintCaddyBook, cbOverlay, cbCancel, cbOpenBook });
