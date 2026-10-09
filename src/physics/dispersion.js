// Lateral dispersion model (90% CI) and club-type colour/label helpers.

/* ============================================================
   HELPERS
   ============================================================ */
const MAX_CARRY = 270;
/* Lateral dispersion as a 90% CI half-width (≈1.645σ). Calibrated to a typical +3
   handicap (elite amateur — tighter than scratch, a touch wider than Tour):
   1σ L/R ≈ 4yd@100, 5@125, 6.5@150, 8@175, 9.5@200, 11.5@230, 14@260.
   sigma1 (1σ) = this × 0.608. Refine from the player's own multi-session data. */
function getDispersionBase(carry){
  /* Below 75 yd, taper linearly to the origin instead of holding flat. A flat 4.9 meant a
     30-yard pitch was modelled as wide as a 75-yard shot, which is not how a face works:
     lateral miss is an ANGLE, so it shrinks with the shot. This line is the same 2.3° of
     face/path error the 75-yd value implies, carried down, with a small floor so a chip
     still has some spread. It joins the old curve exactly at 75. */
  if(carry<=75)  return Math.max(1.2, carry*(4.9/75));
  if(carry<=100) return 4.9 + (carry-75)/25  * 1.7;   // → 6.6
  if(carry<=125) return 6.6 + (carry-100)/25 * 1.6;   // → 8.2
  if(carry<=150) return 8.2 + (carry-125)/25 * 2.5;   // → 10.7
  if(carry<=175) return 10.7 + (carry-150)/25 * 2.5;  // → 13.2
  if(carry<=200) return 13.2 + (carry-175)/25 * 2.4;  // → 15.6
  if(carry<=230) return 15.6 + (carry-200)/30 * 3.3;  // → 18.9
  if(carry<=270) return 18.9 + (carry-230)/40 * 4.6;  // → 23.5
  return 23.5;
}
/* THE PLAYER'S OWN PATTERN. Both curves above are a typical +3. Once enough shots have been
   measured on the course (Post-Round, On-course dispersion), STATE.dispCal scales them to
   this golfer: lat for width, dep for length. 1 (or absent) is the +3 curve unchanged. */
/* ---------- THE STANDARD PATTERN FOR A HANDICAP (2026-10-03) ----------
   The curves above were labelled "a typical +3", and they are a CLEAN pattern: no mishits, no
   tails. Two independent checks say they are tighter than even the Tour's real pattern:
     scoring  — played to a middle pin on a standard green, the pattern has to be ~1.3x wider
                before a Tour player's approach scores what the Tour scores from there (the
                expected-strokes table, Broadie), and wider again for every handicap above;
     fairways — the driver curve finds a 32-yd fairway 74% of the time. The Tour hits ~60%,
                which takes 1.33x. The two agree.
   Solving the scoring check at 75-200 yd for Tour, +3, +2, scratch, 5, 10 and 18 fits one rule
   to within a couple of percent:
        standard width = curve x DISP_STD_TOUR x (1 + DISP_STD_SLOPE x (handicap + 6))
   Tour 1.30, +2 1.42, scratch 1.48, 10 1.78, 18 2.02. The SCORING fixes the size, not the
   shape, so length and width scale together and the lateral/depth shape stays the curves'.
   PRESUMED: derived from the app's own scoring table on a reference green with a middle pin.

   ONCE APPLIED (STATE.dispersion.std), the standard for your index is the prior and your own
   measured pattern (the course, TrackMan — STATE.dispCalSources) updates it, each counting in
   proportion to its degrees of freedom, the standard as DISP_STD_PRIOR_DOF of them:
        factor^2 = (K x standard^2 + sum dof_i x measured_i^2) / (K + sum dof_i)
   so a few shots nudge it and a season of them decides it. Not applied, the model is the
   curve times STATE.dispCal as before. */
const DISP_STD_TOUR = 1.30, DISP_STD_SLOPE = 0.023, DISP_STD_PRIOR_DOF = 30;
function dispStdFactor(hcp){ const h=Math.max(-8, Math.min(36, +hcp||0)); return DISP_STD_TOUR*(1+DISP_STD_SLOPE*(h+6)); }
function dispPlayerHcp(){ const pf=(typeof STATE!=='undefined'&&STATE&&STATE.profile)||{}; return typeof parseHcp==='function'?parseHcp(pf.handicap||0):0; }
/* ON BY DEFAULT (Mark, 2026-10-09: "in the absence of actual dispersion data"). The standard for
   your index is the prior, so with nothing measured the model is the standard pattern, and your
   own shots take over as they come in (dispBlend). Only an explicit {on:false} — Settings → My
   Data, "Use the clean curve" — turns it off. */
function dispStdOn(){
  const D=(typeof STATE!=='undefined'&&STATE&&STATE.dispersion)||{};
  return !(D.std===false || (D.std && D.std.on===false));
}
/* the standard blended with your own sources, for one axis ('lat' | 'dep') */
function dispBlend(k, sources, mode){
  const std=dispStdFactor(dispPlayerHcp()), S=sources||{}, m=mode||'combine';
  const use = m==='course' ? ['course'] : m==='trackman' ? ['trackman'] : ['course','trackman'];
  let num=DISP_STD_PRIOR_DOF*std*std, den=DISP_STD_PRIOR_DOF;
  use.forEach(s=>{ const x=S[s], d=x&&+x[k+'Dof']; if(x && +x[k]>0 && d>0){ num+=d*x[k]*x[k]; den+=d; } });
  return Math.sqrt(num/den);
}
function dispCalFactor(k){
  if(dispStdOn()) return dispBlend(k, STATE.dispCalSources, STATE.dispCalMode);
  const c=(typeof STATE!=='undefined'&&STATE&&STATE.dispCal)||null; const v=c?+c[k]:NaN; return v>0?v:1;
}
function getDispersion(carry){ return getDispersionBase(carry)*dispCalFactor('lat'); }
/* Single "86% L/R" lateral half-width — the band that catches ~86% of shots (≈1.48σ).
   getDispersion is the 90% CI (1.645σ), so 86% ≈ ×0.90. Replaces the old 1σ/2σ pair app-wide. */
function disp86(carry){ return Math.round(getDispersion(carry)*0.90*10)/10; }

/* ---- DEPTH (front-back / distance-control) dispersion — 90% CI half-width, yards ----
   Same basis and same +3-handicap calibration as getDispersion above, so the two can be
   used as the two axes of one error ellipse. Replaces the old flat ±8 yd, which was only
   ever right for a mid-iron: it was far too loose for a wedge and far too tight for a driver.

   Shape: distance error is roughly PROPORTIONAL to shot length for full swings (~3% of
   carry, driven by strike quality), but the percentage climbs sharply under ~100 yd where
   you are controlling swing LENGTH rather than repeating one full motion. So the absolute
   1σ grows slowly (≈3.8 → 8.1 yd) while the percentage falls (≈7.5% → 3.0%):
     50yd 7.5% · 75yd 5.5% · 100yd 4.5% · 150yd 3.3% · 200yd 3.1% · 270yd 3.0%
   Deliberately passes through ≈8 yd at 150 so mid-irons match the previous fixed value.

   Consequence, and the reason this matters: depth beats lateral under ~115 yd (short shots
   miss long/short far more than left/right — Broadie finds amateur short-game patterns run
   ~3x longer than wide), and lateral beats depth above it. The oval flips from tall to wide
   at that crossover, which the overhead view already assumed but could not express.

   PRESUMED (research-informed, not measured from this golfer). Refine from a player's own
   multi-session launch-monitor carry data — that promotes it to Captured. */
function getDepthDispersionBase(carry){
  carry=+carry||0;
  /* Same correction on the depth axis. Holding 6.2 flat below 50 implied a 30-yard pitch
     with a 1σ of 3.8 yd — finishing anywhere from 22 to 38 — because a fixed yardage turns
     into a runaway PERCENTAGE as the shot shortens. Tapering to the origin keeps it at a
     constant ~7.5% of the shot, which is what controlling swing length actually looks like.
     Joins the old curve exactly at 50. */
  if(carry<=50)  return Math.max(1.5, carry*(6.2/50));
  if(carry<=75)  return 6.2 + (carry-50)/25  * 0.6;   // → 6.8
  if(carry<=100) return 6.8 + (carry-75)/25  * 0.6;   // → 7.4
  if(carry<=125) return 7.4 + (carry-100)/25 * 0.4;   // → 7.8
  if(carry<=150) return 7.8 + (carry-125)/25 * 0.3;   // → 8.1
  if(carry<=175) return 8.1 + (carry-150)/25 * 1.0;   // → 9.1
  if(carry<=200) return 9.1 + (carry-175)/25 * 1.1;   // → 10.2
  if(carry<=230) return 10.2 + (carry-200)/30 * 1.3;  // → 11.5
  if(carry<=270) return 11.5 + (carry-230)/40 * 1.8;  // → 13.3
  return 13.3;
}
function getDepthDispersion(carry){ return getDepthDispersionBase(carry)*dispCalFactor('dep'); }
/* 86% depth half-width — the depth twin of disp86(), for the overhead oval. */
function depth86(carry){ return Math.round(getDepthDispersion(carry)*0.90*10)/10; }

/* ---------- WHY THE PATTERN LEANS: strike correlation ----------
   A landing pattern is not axis-aligned, because hitting one long and hitting it left are
   not independent events — one miss causes both. A toe strike gears the ball into a draw and
   takes spin off it, so it flies further AND finishes left; a heel strike does the mirror,
   shorter and right. That is a single mechanism, and its strength scales with how much gear
   effect the head can produce: a great deal for a driver, almost none for a wedge.

   So the model is the CORRELATION between the depth error and the lateral error — which is
   what this actually is, a bivariate normal — rather than an angle. The lean then follows
   from the correlation and the two sigmas, so it varies club by club on its own, out of
   sigmas that are already calibrated, instead of being asserted club by club:
        tan θ = ρ · σdep / σlat

   That is the first-order lean, NOT the principal axis of the correlation ellipse. The
   textbook principal-axis angle, ½·atan2(2ρσlσd, σl²−σd²), is ill-conditioned exactly where
   this bag lives: as the pattern approaches circular the angle is barely determined, and it
   was measured swinging from +24° to −3.3° across a few yards of carry either side of the
   lateral/depth crossover — which is the middle of the wedges. The form above is monotone in
   ρ, bounded by atan(ρ), and agrees with the principal axis where the pattern is elongated
   enough for that to mean anything.

   This replaces a flat DISP_SLANT = 15°, applied identically to every club in the bag. That
   constant was never measured, and at driver distance it came to three times the size of the
   real ball-flight landing angle sitting underneath it — so it silently decided the answer
   to every question the app could ask about shot shape.

   PRESUMED, and editable in Locker Room → My App. ρ is the one number here a golfer can
   actually measure: track shots, regress lateral miss on distance miss, and the slope is it.
   ρ = 0 gives an upright pattern with no lean at all.

   TWO MECHANISMS, NOT ONE (2026-10-09). Gear effect, above, is the driver's. The other is the
   FACE: turning the face about a shaft that leans at the lie angle changes the loft it presents —
   by cos(lie) ≈ 0.47° per degree for a 62° lie, whatever the club — so a closed face is also a
   delofted one (lower launch, less spin, a touch more ball speed: further), and an open face adds
   loft (shorter). Measured with the app's own flight model (ballFlight + dpSolve), one degree of
   face closed, path held:
        driver   carry −0.8 yd for 24 yd left  → ≈ 0      (the lean is all gear effect)
        F/H/U    ≈ +0.1 yd per yd left          → ρ ≈ 0.12
        5–9i     0.2–0.4 yd per yd left         → ρ ≈ 0.15–0.25
        wedges   0.36–0.42 yd per yd left       → ρ ≈ 0.25–0.31
   (ρ = long-per-left × the face's share of the lateral miss, 0.6, × σlat/σdep, at the standard
   +2 pattern.) So the lean is weakest where the old table had it strongest only for the driver;
   for irons and wedges the face coupling dominates, and the old 0.18 / 0.08 — gear effect alone
   — understated it 2–3×. Golfers know the result as "long left, short right". Covariances add,
   so the defaults are the sum, rounded: */
const STRIKE_CORR = { wood:0.35, hybrid:0.30, iron:0.28, wedge:0.30, putter:0 };
/* The previous defaults. A value saved in the editor that is EXACTLY one of these was the old
   default carried along, not a choice — it reads as unset so the new default applies. */
const STRIKE_CORR_2026_08 = { wood:0.35, hybrid:0.28, iron:0.18, wedge:0.08 };
const DISP_TILT_MAX = 24;          // deg — a near-circular pattern would otherwise swing wildly
function strikeCorr(type){
  const s=(window.STATE&&STATE.dispersion&&STATE.dispersion.strikeCorr)||{};
  const v=s[type];
  if(typeof v==='number'&&isFinite(v) && v!==STRIKE_CORR_2026_08[type]) return Math.max(-0.9, Math.min(0.9, v));
  return STRIKE_CORR[type]!=null ? STRIKE_CORR[type] : 0.2;
}
/* Lean of the landing pattern in degrees, POSITIVE = long-and-left (the right-handed
   pattern; mirrored for a left-hander, because the gear effect causing it mirrors too). */
function dispTilt(type, sigmaLat, sigmaDep){
  const rho=strikeCorr(type);
  if(!rho || !(sigmaLat>0) || !(sigmaDep>0)) return 0;
  let deg=Math.atan2(rho*sigmaDep, sigmaLat)*180/Math.PI;
  deg=Math.max(-DISP_TILT_MAX, Math.min(DISP_TILT_MAX, deg));
  const lh=((window.STATE&&STATE.profile&&STATE.profile.handedness)||'RH')==='LH';
  return lh?-deg:deg;
}
/* The lean for a club, straight from its carry — the form both the ladder ovals and the aim
   optimiser want. `type` falls back to iron for anything unrecognised. */
function dispTiltFor(type, carry){
  return dispTilt(type||'iron', getDispersion(carry), getDepthDispersion(carry));
}
function typeLabel(t){ return t==='wood'?'Woods & Hybrids':t==='iron'?'Irons':t==='wedge'?'Wedges':'Putter'; }
function typeHex(t){ return t==='wood'?'#d96070':t==='iron'?'#1a5aaa':t==='wedge'?'#00853F':t==='putter'?'#6b7280':'#6b7280'; }
function perf(id){ return STATE.performance[id] || {}; }


// Expose top-level declarations on window so inline handlers and
// other modules can resolve them during the staged ES-module migration.
Object.assign(window, { STRIKE_CORR_2026_08, DISP_STD_TOUR, DISP_STD_SLOPE, DISP_STD_PRIOR_DOF, dispStdFactor, dispPlayerHcp, dispStdOn, dispBlend, dispCalFactor,
  getDispersionBase, getDepthDispersionBase, MAX_CARRY, getDispersion, disp86, getDepthDispersion, depth86, perf, typeHex, typeLabel,
  STRIKE_CORR, DISP_TILT_MAX, strikeCorr, dispTilt, dispTiltFor });
