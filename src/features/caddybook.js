// features/caddybook.js — THE CADDY BOOK: the round plan as a pocket yardage book, on paper.
//
// One hole per book page, a book page being a quarter of a letter sheet (4.25 x 5.5 in), so
// four to a side. 24 book pages: a cover, the 18 holes, four pages for notes and a back cover —
// six sides, three sheets printed double-sided. Printed as a BOOKLET by default: each sheet is
// cut into quarters, the 12 cards stacked in order and bound on the left, and the book reads
// cover, then 1|2, 3|4 ... 17|18 as spreads, the notes, and the back cover. For that, every
// back side is mirrored left-to-right (the printer flips the sheet on its long edge). A second
// layout prints the same pages in reading order, single-sided, for proofing.
//
// Each hole page: the diagram (the planned line, where the tee shot lands as your 86% pattern,
// reach / carry numbers on the hazards from the tee, your notes); the tee shot (club, aim, where
// tee shots finish, what has to be carried); from the landing spot (front / middle / back, the
// shot into the green, its target and the odds); IF IT GOES WRONG (the next-shot model run from
// your two likeliest misses); the hole note; and boxes to write in on the day.
//
// Everything is the plan you built (Play -> Plan this round) on your own pattern and the
// expected-strokes data; the odds and the miss plays are modelled, and the cover says so.

const CB_PAGES = 24, CB_NOTES = 4;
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
        if(r2 && !r2.blocked) d.greenMisses=cbMisses(h, { r1:r2, line:[{from, aim:last.aim}], par, into:true, nThis:nIn });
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
    const rx=aimSigmaLat(sig.sigmaYd)*(sig.latMult||1)*1.48/ypu, ry=aimSigmaDist(sig.sigmaYd)*(sig.depthMult||1)*1.48/ypu;
    const dx=s1.aim.x-s1.from.x, dy=s1.aim.y-s1.from.y, L=Math.hypot(dx,dy)||1, b=(+sig.biasLat||0)/ypu;
    const cx=s1.aim.x+(-dy/L)*b, cy=s1.aim.y+(dx/L)*b, ang=Math.atan2(dy,dx)*180/Math.PI+90;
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
      ${(d.teeCovers||[]).map(c=>`<div class="cb-l cb-s">Carry <b>${cbYd(c.cover)}</b> to clear the ${cbE(c.label)} <i>(${cbYd(c.starts)} to reach)</i></div>`).join('')}` : '';
  /* the shot into the green */
  const gn=d.gn, ap=d.approach;
  const lay=(d.layups||[]).map(s=>`<div class="cb-l">Lay up: <b>${cbE(cbClub(s))}</b> ${cbYd(s.yd)} <i>${cbE(s.aimTxt||'')}</i></div>`).join('');
  const into = (ap && d.line.length>=2) ? `${lay}
      ${gn?`<div class="cb-fmb"><span>F <b>${gn.front!=null?cbYd(gn.front):'—'}</b></span><span>M <b>${gn.mid!=null?cbYd(gn.mid):'—'}</b></span><span>B <b>${gn.back!=null?cbYd(gn.back):'—'}</b></span>${gn.pin!=null?`<span>Pin <b>${cbYd(gn.pin)}</b></span>`:''}</div>`:''}
      <div class="cb-big"><b>${cbE(cbClub(ap))}</b> ${cbYd(ap.yd)} <i>${cbE(ap.aimTxt||'')}</i></div>
      ${(d.greenCovers||[]).map(c=>`<div class="cb-l cb-s">Carry <b>${cbYd(c.cover)}</b> over the ${cbE(c.label)}</div>`).join('')}
      ${cbOdds(d.oddsIn)}
      ${cbAltsHTML(d)}` : '';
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
          ${d.par<=3?cbAltsHTML(d):''}
          ${sec(d.par<=3?'If it goes wrong':'If the tee shot goes wrong', miss)}
          ${sec('Around the green', around)}
          ${note?sec('Note', `<div class="cb-l cb-note">${cbE(note)}</div>`):''}
        </div>
      </div>
      <div class="cb-write"><span>Pin <i></i> on <i></i> from L/R</span><span>Wind <i></i></span><span>Club <i></i></span><span>Score <i></i></span></div>
      <div class="cb-pno">${pageNo}</div>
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
      <div class="cb-cover-note">Made ${cbE(new Date(pl.madeAt).toLocaleDateString([], {month:'short', day:'numeric', year:'numeric'}))}${pl.sheet?` · pins: ${cbE(pl.sheet)}`:' · pins: middle of each green'}. Every number is your plan on your own pattern; the odds and the misses are modelled from the expected-strokes data, not measured.</div>
    </div>`;
}
function cbNotes(i){
  return `<div class="cb-page cb-notes"><div class="cb-notes-h">Notes</div>${Array.from({length:18},()=>'<div class="cb-line"></div>').join('')}<div class="cb-pno">${20+i}</div></div>`;
}
function cbBack(course, D){
  const yu=(typeof ydUnit==='function')?ydUnit():'yd';
  const nine=(a,b,lbl)=>{ const S=D.slice(a,b); if(!S.length) return '';
    return `<table class="cb-sc"><tr><th>${lbl}</th>${S.map(d=>`<th>${d.num}</th>`).join('')}<th>Tot</th></tr>
      <tr><td>Par</td>${S.map(d=>`<td>${d.par}</td>`).join('')}<td>${S.reduce((x,d)=>x+d.par,0)}</td></tr>
      <tr><td>${yu}</td>${S.map(d=>`<td>${d.yards?cbYd(d.yards):''}</td>`).join('')}<td>${S.reduce((x,d)=>x+(d.yards||0),0)?cbYd(S.reduce((x,d)=>x+(d.yards||0),0)):''}</td></tr>
      <tr><td>Plan</td>${S.map(d=>`<td>${d.exp!=null?d.exp.toFixed(1):''}</td>`).join('')}<td>${S.reduce((x,d)=>x+(d.exp||0),0).toFixed(1)}</td></tr>
      <tr class="cb-sc-w"><td>Score</td>${S.map(()=>'<td></td>').join('')}<td></td></tr></table>`; };
  return `<div class="cb-page cb-back">
      <div class="cb-notes-h">Scorecard</div>
      ${nine(0,9,'Out')}${nine(9,18,'In')}
      <div class="cb-found"><b>If found, please return to</b><div class="cb-line"></div><div class="cb-line"></div></div>
      ${CB_MARK}
    </div>`;
}

/* ---------------- IMPOSITION: 4 book pages a side, cut and stacked ---------------- */
function cbSheets(pages, booklet){
  const P=pages.slice(); while(P.length<CB_PAGES) P.push('<div class="cb-page"></div>');
  const side=(q4)=>`<div class="cb-sheet">${q4.map(p=>`<div class="cb-q">${p}</div>`).join('')}<div class="cb-cut-v"></div><div class="cb-cut-h"></div></div>`;
  let out='';
  if(booklet){
    /* card c (12 of them): front = page 2c, back = page 2c+1. Sheet s holds cards 4s..4s+3 as
       TL TR BL BR. The back of a sheet flipped on its long edge puts TL behind TR, so the back
       side lists the backs as TR TL BR BL. */
    for(let s=0;s<3;s++){
      const c=k=>4*s+k;
      out+=side([P[2*c(0)], P[2*c(1)], P[2*c(2)], P[2*c(3)]]);
      out+=side([P[2*c(1)+1], P[2*c(0)+1], P[2*c(3)+1], P[2*c(2)+1]]);
    }
  } else {
    for(let i=0;i<P.length;i+=4) out+=side(P.slice(i,i+4));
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
    .cb-cut-v{position:absolute;left:4.25in;top:0;bottom:0;border-left:.5px dashed #c8d2dc}
    .cb-cut-h{position:absolute;top:5.5in;left:0;right:0;border-top:.5px dashed #c8d2dc}
    .cb-q{width:4.25in;height:5.5in;overflow:hidden}
    .cb-page{position:relative;width:100%;height:100%;padding:.3in .28in .26in;display:flex;flex-direction:column;font-size:7pt;line-height:1.3}
    .cb-pno{position:absolute;bottom:.12in;right:.28in;font-size:6pt;color:#8aa0b6}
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
    @media print{
      body{background:#fff}.cb-bar{display:none}
      .cb-sheet{margin:0;box-shadow:none;page-break-after:always;break-after:page}
    }`;
  const book=cbSheets(pages, true), order=cbSheets(pages, false);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Caddy Book — ${cbE(course.name||'')}</title><style>${css}</style></head>
    <body class="bk">
      <div class="cb-bar">
        <b>Caddy Book · ${cbE(course.name||'')}</b>
        <button type="button" class="on" id="cb-bk" onclick="document.body.className='bk';this.classList.add('on');document.getElementById('cb-ro').classList.remove('on')">Booklet</button>
        <button type="button" id="cb-ro" onclick="document.body.className='ro';this.classList.add('on');document.getElementById('cb-bk').classList.remove('on')">In reading order</button>
        <button type="button" onclick="window.print()">Print</button>
        <p><b>Booklet:</b> print double-sided, <b>flip on long edge</b>, letter paper, scale 100% (not "fit"). Three sheets. Cut each along the dashed lines into four cards, stack the cards in order — sheet 1 top-left, top-right, bottom-left, bottom-right, then sheet 2, then sheet 3 — and bind on the left (clip, ring or staple). It reads cover, then holes 1|2 … 17|18 as spreads, notes, back cover. <b>In reading order</b> prints the same pages one after another, single-sided, for checking.</p>
      </div>
      <div class="cb-set bk">${book}</div>
      <div class="cb-set ro">${order}</div>
    </body></html>`;
}

/* ---------------- THE BUTTON ---------------- */
/* Opened at once (a window opened later is a blocked pop-up), filled hole by hole — the miss plays
   take a moment each — then written in full. */
function cbPrintCaddyBook(){
  const course=(typeof pmSetupCourse==='function')?pmSetupCourse():null;
  const pl=course&&(typeof pmPlans==='function')?pmPlans()[pmCourseKey(course)]:null;
  if(!course || !pl){ if(typeof toast==='function') toast('Plan this round first — the caddy book is made from the plan'); return; }
  const w=window.open('','_blank');
  if(!w){ if(typeof toast==='function') toast('Allow pop-ups to open the caddy book'); return; }
  w.document.open(); w.document.write(`<!doctype html><title>Caddy Book</title><body style="font-family:Arial,sans-serif;padding:30px;color:#0C2340"><h2>Preparing your caddy book…</h2><p id="p">Hole 1</p></body>`); w.document.close();
  const holes=(course.holes||[]).slice().sort((a,b)=>(a.num||0)-(b.num||0)).slice(0,18);
  const D=[]; let i=0;
  const step=()=>{
    if(w.closed) return;
    if(i<holes.length){
      const h=holes[i], row=pl.holes[h.num];
      let d; try{ d=row?cbHoleData(course, h, row):{h, line:[], par:+h.par||4, num:h.num}; }catch(e){ console.error(e); d={h, line:[], par:+h.par||4, num:h.num}; }
      D.push(d); i++;
      try{ const p=w.document.getElementById('p'); if(p) p.textContent=`Hole ${Math.min(i+1,holes.length)} of ${holes.length}`; }catch(_){}
      setTimeout(step, 0); return;
    }
    const pages=[cbCover(course, pl, D)];
    D.forEach((d,k)=>pages.push(cbHolePage(course, pl, d, k+2)));
    for(let n=0;n<CB_NOTES;n++) pages.push(cbNotes(n));
    while(pages.length<CB_PAGES-1) pages.push(cbNotes(pages.length-19));
    pages.push(cbBack(course, D));
    w.document.open(); w.document.write(cbDocHTML(course, pages)); w.document.close(); w.focus();
  };
  setTimeout(step, 50);
}

Object.assign(window, { cbAltsHTML, CB_PAGES, CB_NOTES, cbHoleData, cbMisses, cbHoleSVG, CB_ODDS, cbOdds, cbMixTxt, cbClub, cbHolePage, cbCover, cbNotes, cbBack, cbSheets, cbDocHTML, cbPrintCaddyBook });
