/* ============================================================
   StrongerGolf — Player's App
   Entry point. Imports every module in dependency order.

   ARCHITECTURE NOTE (staged migration):
   During the move from the original single-file app, each module
   attaches its top-level declarations to `window` (see the
   Object.assign(window, {...}) at the foot of each file). This lets
   the existing inline onclick handlers in index.html and the dense
   cross-module function calls keep working unchanged.

   The next refactoring step (do this in Claude Code, one module at a
   time, running `npm run dev` to verify after each) is to replace the
   window-globals with explicit `export`/`import` statements and remove
   the inline onclick handlers in favour of addEventListener. See
   CLAUDE.md for the recommended sequence.
   ============================================================ */

import './ui/fold.js';
import './data/defaults.js';
import './state/store.js';
import './state/storage.js';
import './state/cloud.js';

import './ui/brand.js';
import './ui/panzoom.js';

import './physics/conditions.js';
import './physics/dplane.js';
import './physics/dispersion.js';
import './physics/sg.js';
import './physics/chip.js';
import './physics/shortgame-vars.js';
import './physics/putting.js';
import './physics/trajectory.js';
import './physics/playslike.js';
import './physics/rough.js';
import './physics/driver.js';

import './features/bag.js';
import './features/approach.js';
import './features/sg-tracking.js';
import './features/diagnose.js';
import './features/dplane-lab.js';
import './features/courses.js';
import './features/course-sync.js';
import './features/imagery.js';
import './features/markup.js';
import './features/strategy.js';
import './features/planshot.js';
import './features/effyards.js';
import './features/print.js';
import './features/caddybook.js';
import './features/bag-specs.js';
import './features/ballflight-check.js';
import './features/play/core.js';
import './features/play/plan.js';
import './features/play/shots.js';
import './features/play/patterns.js';
import './features/play/review.js';
import './features/play/autohole.js';
import './features/play/map.js';
import './features/play/caddy.js';
import './features/sim.js';
import './features/whs.js';
import './features/rounds.js';
import './features/home.js';
import './features/stats.js';
import './features/shortgame.js';
import './features/putting.js';
import './features/club-form.js';
import './features/charts.js';
import './features/expected-shots.js';
import './features/skills.js';
import './features/games.js';
import './features/games-round.js';

import './ui/nav.js';

/* Boot — mirrors the original init sequence (loadState → renderAll → initConditions → initCalc). */
window.addEventListener('DOMContentLoaded', async () => {
  /* the newer of the quick copy and the device database (state/storage.js); the old
     synchronous load if the database cannot be opened */
  try{ await psBootLoad(); }catch(e){ if(window.psState) psState.booted=true; loadState(); }
  renderAll();
  /* shipped courses: refresh any that are out of date, add the new ones (after the first paint) */
  if(typeof csPresetSync==='function') csPresetSync().catch(()=>{});
  initConditions();
  if (typeof initCalc === 'function') initCalc();
  /* a round left open resumes straight into Play — see pmBoot */
  if (typeof pmBoot === 'function') pmBoot();
});
/* THE LOGO: three flights over the wordmark (ui/brand.js sgLogoMarkSVG) */
window.addEventListener('DOMContentLoaded', () => {
  const m=document.getElementById('brand-mark');
  if(m && typeof sgLogoMarkSVG==='function') m.innerHTML=sgLogoMarkSVG('dark');
});
/* OFFLINE: the service worker keeps the app's own files so it opens with no signal on the course
   (public/sw.js). Production only — in development it would serve stale modules over hot reload. */
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
