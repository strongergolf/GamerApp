// Shared StrongerGolf visual marks — reuse across every SVG in the app so the ball
// and the target always read the same way.
//   sgBall(cx,cy,r)                      → white golf ball with a black outline (the ball, always)
//   sgFlagstick(baseX,baseY,topX,topY,d) → thin pole + red flag (the target / hole)
// Colours are codified here so they can't drift between views.

const SG_RED = '#e0202a';          /* flag red */
const SG_BALL_FILL = '#ffffff';
const SG_BALL_STROKE = '#141414';

function sgBall(cx,cy,r){
  r=r||7;
  const sw=Math.max(0.9,(r*0.18)).toFixed(1);
  return `<circle cx="${(+cx).toFixed(1)}" cy="${(+cy).toFixed(1)}" r="${r}" fill="${SG_BALL_FILL}" stroke="${SG_BALL_STROKE}" stroke-width="${sw}"/>`;
}
/* Pole runs from (baseX,baseY) on the ground to (topX,topY); flag flies toward `dir`
   (+1 right / −1 left). Pass screen coords (project 3D first if needed). */
function sgFlagstick(baseX,baseY,topX,topY,dir){
  dir = dir===-1 ? -1 : 1;
  const fw=11, fh=7.5;
  const tx=(+topX), ty=(+topY);
  return `<circle cx="${(+baseX).toFixed(1)}" cy="${(+baseY).toFixed(1)}" r="2.3" fill="${SG_BALL_STROKE}"/>`
    + `<line x1="${(+baseX).toFixed(1)}" y1="${(+baseY).toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="#c9c9c9" stroke-width="1.5" stroke-linecap="round"/>`
    + `<polygon points="${tx.toFixed(1)},${ty.toFixed(1)} ${(tx+dir*fw).toFixed(1)},${(ty+fh*0.5).toFixed(1)} ${tx.toFixed(1)},${(ty+fh).toFixed(1)}" fill="${SG_RED}"/>`;
}

/* ---- Data provenance ----
   Every data point in the app is one of four states. Calculations inherit the weakest
   provenance of their inputs: derived-from-Captured = Verified (trustworthy); derived
   from Input or Presumed stays Input/Presumed (not Verified).
     captured = measured by a device (launch monitor, GPS, putt timer)
     verified = calculated directly from captured data
     synced   = pulled from an authoritative external record the golfer authenticated to
     input    = typed in by the user (specs, baselines, typical-round stats)
     presumed = assumed / interviewed / app default — NOT measured */
const SG_PROV = {
  captured: { label:'Captured', color:'var(--green)', bg:'rgba(0,133,63,.12)' },
  /* SYNCED — pulled from an authoritative external record the golfer authenticated to, rather
     than typed. A handicap index from GHIN or Golf Canada is the case this exists for: no
     device measured it, so it is not Captured, and it is not calculated from Captured data, so
     it is not Verified — but it is a federation's audited record of posted scores, which is a
     long way above a number somebody typed. Stretching Verified to cover it would have broken
     that label's one rule, so it gets its own. */
  synced:   { label:'Synced',   color:'var(--sky)',   bg:'rgba(26,90,170,.18)' },
  verified: { label:'Verified', color:'var(--green)', bg:'rgba(0,133,63,.12)' },
  input:    { label:'Input',    color:'var(--sky)',   bg:'rgba(26,90,170,.12)' },
  presumed: { label:'Presumed', color:'var(--dp-loft)', bg:'rgba(196,150,30,.16)' }
};
/* Inline provenance badge. kind ∈ captured|verified|input|presumed. */
function sgProv(kind){
  const p=SG_PROV[kind]||SG_PROV.presumed;
  const tick=kind==='verified'?'✓ ':kind==='synced'?'↻ ':'';
  return `<span class="sg-prov" style="color:${p.color};background:${p.bg}">${tick}${p.label}</span>`;
}
/* Resolve the provenance of a calculation from its inputs' provenance (weakest wins;
   all-captured promotes to verified). */
function sgProvOf(...kinds){
  if(kinds.includes('presumed')) return 'presumed';
  if(kinds.includes('input')) return 'input';
  if(kinds.includes('synced')) return 'synced';      /* between typed and measured */
  return kinds.length ? 'verified' : 'presumed';
}

/* ---- Theme (light / dark) — persisted in localStorage, applied on load ---- */
const SG_THEME_KEY='strongergolf_theme';
function sgApplyTheme(){
  let t='light';
  try{ t=localStorage.getItem(SG_THEME_KEY)||'light'; }catch(e){}
  if(document.body) document.body.classList.toggle('theme-dark', t==='dark');
  const cb=document.getElementById('set-dark'); if(cb) cb.checked=(t==='dark');
}
function sgToggleTheme(on){
  try{ localStorage.setItem(SG_THEME_KEY, on?'dark':'light'); }catch(e){}
  if(document.body) document.body.classList.toggle('theme-dark', !!on);
}
sgApplyTheme();

Object.assign(window, { SG_RED, SG_BALL_FILL, SG_BALL_STROKE, sgBall, sgFlagstick, SG_PROV, sgProv, sgProvOf, sgApplyTheme, sgToggleTheme });

/* ============================================================
   THE ANATOMY OF A SHOT — Impact, Launch, Flight

   Mark's framing, and it is the right one because it is CAUSAL: what the club does to the
   ball, what the ball leaves at, where it ends up. Each stage has three numbers and no more,
   because the horizontal half of each is deliberately zeroed out — centred contact, square
   face and path, no spin axis — so what is left is the vertical story that actually differs
   between a 9-iron and a wedge, or between a full swing and a 9 o'clock one.

     IMPACT   Vert. Face   Vert. Path   Club Speed
     LAUNCH   Launch       Ball Speed   Spin
     FLIGHT   Apex         Carry        Total          (+ the lateral tendency, which is the
                                                        one horizontal number worth keeping)

   The display rule this serves: the ONE line a golfer reads standing over the ball is always
   visible; the full picture is one tap away and never more than one tap away. A shot card is
   a headline with a body, not a wall.

   A stage's cell may be null, and prints as an em dash rather than a guess — a number with
   nothing in the app standing behind it is worse than a gap. (Chip speeds are no longer
   gaps: they are estimated from launch and carry, shown dim, and say so on hover.) */
const SHOT_STAGES = ['Impact','Launch','Flight'];
/* COLUMNS, not rows: the three stages sit side by side, each a stack of three, so reading
   down a column is one stage and reading across is cause to effect. The rows this replaced
   wrapped at different points on every card, which made the same number move around.
   Anything past the nine — the lateral tendency, a landing description, a roll — is a
   property of the whole shot rather than of one stage, so it rides in `stages.extra`
   under all three columns instead of stretching one of them.
   A trailing unit ("95 mph", "1,200 rpm") is split off and set small, so the number keeps
   the weight and a column stays narrow enough for a phone.
   `names` lets another tab reuse the layout with its own stages (Putting's working). */
function saValue(v){
  if(v==null||v==='') return '&mdash;';
  const m=String(v).match(/^(.*\d)\s+([^\d<]+)$/);
  return m ? `${m[1]}<small>${m[2]}</small>` : v;
}
function saCell(c){
  return `<span class="sa-cell${c.dim?' dim':''}${c.key?' sa-key':''}"${c.title?` title="${escapeHtml(c.title)}"`:''}>
      ${c.k?`<span class="sa-k">${c.k}</span>`:''}
      <span class="sa-v">${saValue(c.v)}</span>
    </span>`;
}
function shotStageHTML(stages, names){
  const cols=(names||SHOT_STAGES).map(name=>{
    const cells=stages[name.toLowerCase()]||[];
    if(!cells.length) return '';
    return `<div class="sa-stage">
      <span class="sa-stage-name">${name}</span>
      <div class="sa-cells">${cells.map(saCell).join('')}</div>
    </div>`;
  }).join('');
  const extra=(stages.extra||[]).filter(Boolean);
  return `<div class="shot-anatomy">${cols}${extra.length?`<div class="sa-extra">${extra.map(saCell).join('')}</div>`:''}</div>`;
}
Object.assign(window, { SHOT_STAGES, shotStageHTML, saCell, saValue });

/* ============================================================
   THE STRONGERGOLF MARK — three flights (Mark, 2026-10-24: the official logo)
   ============================================================
   A driver, a 7-iron and a lob wedge, on one distance scale, each to its own apex, with its
   roll: the whole bag from one tee. The shape is the app's locked trajectory for the driver
   (long climb, late peak, steep fall) and grows more symmetric and steeper with loft. The same
   drawing is the player's own on Home (Your Shots: their clubs, their apexes, today's air);
   the logo is it with fixed, representative numbers so it never changes.

   sgFlightsSVG(F, o) — F: [{label, type:'wood'|'iron'|'wedge', carry, total, apex (ft), loft}]
     o.W, o.H        canvas; o.G ground y; o.X0 tee x; o.R right margin; o.apexPx tallest apex
     o.colors        {wood, iron, wedge} fixed colours (the logo), or none: CSS classes
                     hm4-t-<type> colour it (Home), so dark mode follows
     o.labels        the club letter under each ball; o.ground / o.tee the ground line, tee dot
     o.anim          stagger delays for the draw-on (Home, once a visit); o.cls the svg's class
     o.sw, o.ballR   stroke width, ball radius; o.aria its label */
const SG_LOGO_FLIGHTS = [
  {label:'D', type:'wood',  carry:275, total:300, apex:100, loft:8},
  {label:'7', type:'iron',  carry:167, total:172, apex:85,  loft:35},
  {label:'X', type:'wedge', carry:70,  total:70,  apex:69,  loft:65}
];
const SG_LOGO_COLORS = {
  dark:  {wood:'#e88494', iron:'#5aa0e8', wedge:'#27d077', ground:'rgba(244,240,232,.28)', ball:'#0C2340'},
  light: {wood:'#d96070', iron:'#1a5aaa', wedge:'#00853F', ground:'rgba(12,35,64,.22)',   ball:'#ffffff'}
};
function sgFlightsSVG(F, o){
  o=o||{}; if(!F||!F.length) return '';
  const W=o.W||480, H=o.H||150, G=o.G!=null?o.G:H-18, X0=o.X0!=null?o.X0:22, R=o.R!=null?o.R:30, span=W-X0-R;
  const maxTot=Math.max(...F.map(f=>f.total||f.carry)), maxApex=Math.max(...F.map(f=>f.apex));
  const xs=v=>X0+span*v/(maxTot*1.02), pxFt=(o.apexPx||96)/maxApex, C=o.colors||null;
  /* fixed colours go inline, as style: the page's own .hm4-* rules would otherwise win */
  const st=(css, delay)=>{ const v=(C?css:'')+(delay||''); return v?` style="${v}"`:''; };
  const body=F.map((f,i)=>{
    const car=Math.min(f.carry||f.total, f.total||f.carry), tot=Math.max(car, f.total||car);
    const xc=xs(car), xt=xs(tot), S=xc-X0, w=Math.max(0, Math.min(1, ((f.loft||30)-10)/50));
    const c1x=0.70-0.25*w, c2x=0.78-0.18*w, c1y=0.42+0.5*w, c2y=1.33;
    /* scale the rise so the drawn peak IS this club's apex */
    let pk=0; for(let t=0;t<=1;t+=0.01){ const y=3*(1-t)*(1-t)*t*c1y+3*(1-t)*t*t*c2y; if(y>pk) pk=y; }
    const K=f.apex*pxFt/pk, t=f.type||'iron';
    const d=`M ${X0},${G} C ${(X0+c1x*S).toFixed(1)},${(G-c1y*K).toFixed(1)} ${(X0+c2x*S).toFixed(1)},${(G-c2y*K).toFixed(1)} ${xc.toFixed(1)},${G}`;
    const del=o.anim?`animation-delay:${(0.15+0.35*i).toFixed(2)}s`:'', del2=o.anim?`animation-delay:${(1.5+0.35*i).toFixed(2)}s`:'', ck=C?(C[t]||C.iron):'';
    const sw=o.sw||2.4;
    return `<g class="hm4-fl hm4-t-${t}">
        <path class="hm4-flight" d="${d}" pathLength="1" fill="none" stroke-width="${sw}" stroke-linecap="round"${st(`stroke:${ck};stroke-width:${sw}px;`, del)}/>
        <g class="hm4-after"${st('', del2)}>
          ${xt-xc>1?`<line class="hm4-roll" x1="${xc.toFixed(1)}" y1="${G}" x2="${xt.toFixed(1)}" y2="${G}" stroke-width="${(sw*0.8).toFixed(1)}" stroke-dasharray="${(sw*1.2).toFixed(1)} ${(sw*1.6).toFixed(1)}"${st(`stroke:${ck};stroke-width:${(sw*0.8).toFixed(1)}px;stroke-dasharray:${(sw*1.2).toFixed(1)} ${(sw*1.6).toFixed(1)};opacity:.9;`)}/>`:''}
          <circle class="hm4-ball" cx="${xt.toFixed(1)}" cy="${G}" r="${o.ballR||4.2}" stroke-width="${(sw*0.75).toFixed(1)}"${st(`fill:${C?C.ball||'#fff':''};stroke:${ck};stroke-width:${(sw*0.75).toFixed(1)}px;`)}/>
          ${o.labels?`<text x="${xt.toFixed(1)}" y="${G+16}" text-anchor="middle" class="hm4-club-t">${escapeHtml(f.label)}</text>`:''}
        </g>
      </g>`;
  }).join('');
  return `<svg class="${o.cls||'hm4-arc'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="${o.par||'xMidYMax meet'}" role="img" aria-label="${escapeHtml(o.aria||'Three ball flights: driver, 7-iron, lob wedge')}">
      ${o.ground!==false?`<line class="hm4-ground" x1="${o.groundX0!=null?o.groundX0:0}" y1="${G}" x2="${W}" y2="${G}"${st(`stroke:${C?C.ground:''};stroke-width:1px;`)}/>`:''}
      ${o.tee!==false?`<circle class="hm4-tee" cx="${X0}" cy="${G}" r="${o.teeR||3.2}"${st(`fill:${C?C.ground:''};`)}/>`:''}
      ${body}
    </svg>`;
}
/* the logo's mark alone: 'dark' for the navy header, 'light' for paper and icons */
function sgLogoMarkSVG(theme, o){
  return sgFlightsSVG(SG_LOGO_FLIGHTS, Object.assign({W:240, H:70, G:62, X0:10, R:12, apexPx:52, sw:3, ballR:3.6, teeR:2.4,
    groundX0:4, colors:SG_LOGO_COLORS[theme==='light'?'light':'dark'], cls:'sg-mark', par:'xMidYMax meet', aria:'StrongerGolf'}, o||{}));
}
Object.assign(window, { SG_LOGO_FLIGHTS, SG_LOGO_COLORS, sgFlightsSVG, sgLogoMarkSVG });
