// Navigation, toast, renderAll orchestrator, init.

/* ============================================================
   NAV + TOAST + INIT
   ============================================================ */
/* group → ordered list of {id,label} sub-tabs */
const GROUPS={
  /* Home (features/home.js): where the app opens. No button in the nav; the logo goes there. */
  home:[{id:'home', label:'Home'}],
  /* Shots: the four stock-shot surfaces. D-Plane passed through here as a fifth tab and has
     gone back to Causation → 2 Ball Flight, where the impact geometry it renders is the
     level's own subject rather than a neighbour of the yardage tools. */
  play:[
    {id:'bag',      label:'Stock Shots'},
    {id:'partials', label:'Approach'},
    {id:'shortgame',label:'Short Game'},
    {id:'putting',  label:'Putting'}
  ],
  /* PRACTICE GOLF (Mark, 2026-10-24): the combines, the practice plan, and The Chain. On-Course
     Games moved to Play Golf → Play (a door, not a tab). Learning opens The Chain's map; each
     level then opens in the Learning group below, with its own row of eight. */
  games:[
    {id:'games',    label:'Combines'},
    {id:'routines', label:'Routines'},
    {id:'chain',    label:'Learning'}
  ],
  /* YOUR STATS: one page for now; Mark designs it out later */
  /* YOUR STATS (2026-10-25): four pages, features/stats.js */
  stats:[
    {id:'stats',     label:'Strokes Gained'},
    {id:'tradstats', label:'Traditional Stats'},
    {id:'scores',    label:'Scores'},
    {id:'analytics', label:'Analytics'}
  ],
  /* Strategy (was Gameplan) follows the round arc, one sub-tab per phase — Hole Overlay
     leads because it's the tool actually used, not a reference section. (Was labelled
     "Strategy" itself before the main tab took that name — renamed to avoid the dupe.) */
  /* PLAY GOLF (2026-10-24): Play — start or resume a round, plan one, the caddy book, Sim Golf,
     On-Course Games — then the round arc. Five tabs: the cap (see the nav memory). */
  gameplan:[
    {id:'golfhome',  label:'Play'},
    {id:'gameplan',  label:'Plan'},
    {id:'preshot',   label:'Pre-Shot'},
    {id:'postshot',  label:'Post-Shot'},
    {id:'postround', label:'Post-Round'}
  ],
  diagnose:[
    {id:'chain',label:'The Chain'},
    {id:'ch1',label:'1 Score'},{id:'ch2',label:'2 Ball Flight'},{id:'ch3',label:'3 Forces'},
    {id:'ch4',label:'4 Sequence'},{id:'ch5',label:'5 Body'},{id:'ch6',label:'6 Mind'},{id:'ch7',label:'7 Strategy'}
  ],
  /* Settings: the bag you play, the rest of the collection, you, and the app itself.
     Page ids keep their old names so deep links and saved data are untouched. */
  /* My Clubs is Current Bag and Locker Room merged: one list of every club owned, the
     fourteen in play at the top and the collection below. Two tabs answered "what have I
     got?" in two places and made a swap a trip between them. */
  /* YOUR CLUBS (2026-10-25): My Clubs on its own — the gamers and the backups. Settings (the
     gear) keeps the rest, and Help & FAQ, where the app's explainers live. */
  clubs:[{id:'specs', label:'Current Gamers'}, {id:'backups', label:'Backups & Others'}],
  setup:[
    {id:'profile',  label:'Golfer Profile'},
    /* My Courses moved here from Strategy (2026-10-03): courses are set up once, like clubs;
       picking one to plan is a dropdown on the Plan page itself. */
    {id:'gpcourses',label:'Golf Courses'},
    {id:'reference',label:'App & Data Settings'},
    {id:'help',     label:'Help & FAQ'}
  ]
};
let currentGroup='home';

function showGroup(group,el){
  if(typeof pfMaybeSave==='function') pfMaybeSave();   // commit any unsaved Locker Room edits
  /* deep links pass only the group name — resolve the nav button by data-group so
     links survive main-tab reordering (never reference .ngroup by index) */
  if(!el) el=document.querySelector(`.ngroup[data-group="${group}"]`);
  currentGroup=group;
  document.querySelectorAll('.ngroup').forEach(g=>g.classList.remove('active'));
  if(el)el.classList.add('active');
  const sub=document.getElementById('nav-sub');
  const tabs=GROUPS[group];
  /* single-surface groups don't need a sub-strip */
  if(tabs.length<=1){ sub.innerHTML=''; showPage(tabs[0].id); }
  else { sub.innerHTML=tabs.map((t,i)=>`<div class="nav-tab${i===0?' active':''}" data-tab="${t.id}" onclick="showPage('${t.id}',this)">${t.label}</div>`).join(''); showPage(tabs[0].id); }
  updateSubScrollCue();
}
/* Deep-link into a specific sub-tab of another main group (e.g. The Chain → Shots'
   D-Plane sub-tab) — showGroup alone always lands on that group's first sub-tab. */
function showGroupPage(group,pageId){
  showGroup(group);
  showPage(pageId, document.querySelector(`#nav-sub .nav-tab[data-tab="${pageId}"]`));
}
/* Show the right-edge fade only when the sub-tab strip actually overflows (cue that it scrolls). */
function updateSubScrollCue(){
  const sub=document.getElementById('nav-sub'); if(!sub) return;
  requestAnimationFrame(()=>sub.classList.toggle('is-scroll', sub.scrollWidth>sub.clientWidth+2));
}
function showPage(id,tab){
  if(typeof pfMaybeSave==='function') pfMaybeSave();   // commit any unsaved Locker Room edits
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-tab').forEach(t=>t.classList.remove('active'));
  const pg=document.getElementById('page-'+id); if(pg)pg.classList.add('active');
  document.body.classList.toggle('sub-page', id!=='home');   /* compact header + ‹ Home everywhere but Home */
  /* the tab that owns this page lights up whether it was tapped or not — showGroup and every
     deep link arrive here without it, and that left the strip with no tab marked (Mark) */
  if(!tab) tab=document.querySelector(`#nav-sub .nav-tab[data-tab="${id}"]`);
  if(tab)tab.classList.add('active');
  /* and a strip wider than the phone scrolls so that tab is in view */
  if(tab && tab.parentElement){ const st=tab.parentElement; if(st.scrollWidth>st.clientWidth) st.scrollLeft=Math.max(0, tab.offsetLeft-(st.clientWidth-tab.offsetWidth)/2); }
  /* the overlay depends on the bag, the handicap and the courses — any of which may have
     changed on another tab — so rebuild it on show rather than serving a stale render */
  /* Home reads the rounds, the plans and the practice plan, any of which may have changed */
  if(id==='home'&&typeof buildHome==='function') buildHome();
  /* Add a Club / Edit Golf Ball / the club data buttons belong to whichever Your Clubs page is open */
  if(id==='specs'||id==='backups'){ const A=document.getElementById('clubs-admin'); if(A&&pg&&A.parentElement!==pg) pg.appendChild(A); }
  if(id==='golfhome'&&typeof buildGolfHome==='function') buildGolfHome();
  if(id==='stats'&&typeof buildStats==='function') buildStats();
  if(id==='tradstats'&&typeof buildTradStats==='function') buildTradStats();
  if(id==='scores'&&typeof buildScores==='function') buildScores();
  if(id==='analytics'&&typeof buildAnalytics==='function') buildAnalytics();
  if(id==='routines'&&typeof buildRoutines==='function') buildRoutines();
  /* the debriefs fill themselves from Play, so they are drawn fresh each time */
  if(id==='postshot'&&typeof buildPostShot==='function') buildPostShot();
  if(id==='postround'&&typeof buildPostRound==='function') buildPostRound();
  if(id==='gameplan'&&typeof buildHoleOverlay==='function') setTimeout(()=>{ buildHoleOverlay(); if(typeof stratScrollToTitle==='function') stratScrollToTitle(); },0);
}
let toastTimer;
function toast(msg){ const t=document.getElementById('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),1900); }
function toggleRefMore(el){ const m=el.querySelector('.ref-more'); if(m) m.style.display=m.style.display==='block'?'none':'block'; }
function triggerImportFile(){ document.getElementById('import-file').click(); }

/* Rebuild every data-dependent surface from current STATE — WITHOUT changing the active
   tab. Called after Locker Room edits so changes propagate everywhere relevant. */
function refreshAll(){
  /* the aim optimiser memoises the bag's shapes and club selections — drop them first, or a
     Locker Room edit re-renders every surface against the previous swing */
  if(typeof aimShapeReset==='function') aimShapeReset();
  buildEnvPanels();
  buildLadder();
  buildPartialsTable();
  if(typeof apSyncUnitLabels==='function') apSyncUnitLabels();
  if(typeof ncSyncUnitLabels==='function') ncSyncUnitLabels();
  /* Sync approach stimp control from STATE (values are in static HTML so can't use template literals) */
  const _psv=document.getElementById('partials-stimp-val'); if(_psv) _psv.textContent=STATE.stimp.toFixed(1);
  const _psr=document.getElementById('partials-stimp-range'); if(_psr) _psr.value=STATE.stimp;
  buildShortGame();
  buildEyPanel('approach');
  buildEyPanel('shortgame');
  buildPutting();
  renderExpectedShots('es-150', 95, typeof approachLie==='function'?approachLie():'fairway');
  renderExpectedShots('es-short', 20, 'atg');
  renderExpectedShots('es-putting', 15, 'green');
  buildChainLanding();
  buildChainLevels();
  buildDplaneLab();
  buildDpShots();
  if(typeof buildDplaneTendencies==="function") buildDplaneTendencies();
  buildCourseStrategy();
  buildHoleOverlay();
  buildCourses();
  buildRoundTracker();
  buildPlanShot();
  buildPostShot();
  buildPostRound();
  if(typeof buildHome==='function') buildHome();
  if(typeof buildGolfHome==='function') buildGolfHome();
  if(typeof buildStats==='function') buildStats();
  if(typeof buildTradStats==='function') buildTradStats();
  if(typeof buildScores==='function') buildScores();
  if(typeof buildAnalytics==='function') buildAnalytics();
  if(typeof buildRoutines==='function') buildRoutines();
  buildSpecs();
  if(typeof buildBackups==='function') buildBackups();
  buildProfile();
  if(typeof buildImport==='function') buildImport();
  buildMyData();
  if(typeof buildImagery==='function') buildImagery();
  if(typeof buildEsCompareToggle==='function') buildEsCompareToggle();
  buildGames();
  buildRoundGames();
  /* the distance that is set, not a fixed 95: a refresh used to leave the options for 95 under a slider reading 110 */
  renderCalc(parseInt(document.getElementById('yard-slider')?.value)||95);
  updateDriverOpt();
}
function renderAll(){
  refreshAll();
  showGroup(currentGroup, document.querySelector('.ngroup.active'));
}
function initConditions(){ /* Environmental Adjustment panels use inline handlers now (see buildEnvPanels). */ }

loadState();
renderAll();
initConditions();
initCalc();

/* Mobile keyboards: give every numeric input the decimal keypad (spec/yardage entry). A
   debounced observer re-applies after the app's frequent dynamic re-renders. */
function applyInputmode(){ document.querySelectorAll('input[type=number]:not([inputmode])').forEach(i=>i.setAttribute('inputmode','decimal')); }
let _imScheduled=false;
function scheduleInputmode(){ if(_imScheduled) return; _imScheduled=true; requestAnimationFrame(()=>{ _imScheduled=false; applyInputmode(); }); }
try{ new MutationObserver(scheduleInputmode).observe(document.body,{childList:true,subtree:true}); }catch(e){}
applyInputmode();
window.addEventListener('resize', updateSubScrollCue);


// Expose top-level declarations on window so inline handlers and
// other modules can resolve them during the staged ES-module migration.
Object.assign(window, { GROUPS, currentGroup, initConditions, refreshAll, renderAll, showGroup, showPage, showGroupPage, toast, toastTimer, toggleRefMore, triggerImportFile });
