/* StrongerGolf service worker — the app keeps working with no signal on the course.

   What it caches: ONLY this site's own files — the page, the built script and stylesheet (whose
   names change every build), the sample courses, the manifest and icons. Your data never passes
   through here: it lives in the browser's own storage (localStorage / IndexedDB) and was always
   offline. Nothing from another site is touched — map imagery (Esri's terms do not allow storing
   it), Supabase sync, OpenStreetMap course import and geocoding all go to the network as before.

   How:
   - the page: network first (so a new deploy shows up on the next load), falling back to the
     cached copy when the network fails or is slower than PAGE_TIMEOUT_MS — on a weak signal a
     cached page beats a spinner;
   - /assets/*: cache first — a build's file names are unique, so a cached one is never stale;
   - everything else of ours (sample courses, icons): the cached copy at once, refreshed behind.
   When a new page is fetched, script/style files it no longer names are dropped. */
/* Every lookup ignores Vary: a <script crossorigin> sends an Origin header that the file was not
   cached with, and a server that answers "Vary: Origin" would otherwise make the cached copy a
   miss — found offline, where the miss falls through to a network that is not there. */
const CACHE = 'sg-app-v1';
const PAGE_TIMEOUT_MS = 3500;

/* the script and style files a page names */
const assetsOf = html => [...new Set([...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m => m[1]))];

async function cachePage(res){
  const c = await caches.open(CACHE);
  const html = await res.clone().text();
  await c.put('/', res.clone());
  const want = assetsOf(html);
  await Promise.all(want.map(u => c.match(u, {ignoreVary: true}).then(hit => hit || c.add(u).catch(() => {}))));
  /* drop the old build's files */
  const keys = await c.keys();
  await Promise.all(keys.filter(r => { const p = new URL(r.url).pathname; return p.startsWith('/assets/') && !want.includes(p); })
                        .map(r => c.delete(r)));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try{ const res = await fetch('/', {cache: 'no-store'}); if(res.ok) await cachePage(res); }catch(_){}
    const c = await caches.open(CACHE);
    await Promise.all(['/preset-courses.json', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png']
      .map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin) return;          // other sites: not ours to cache
  if(url.pathname === '/sw.js') return;                    // the browser checks this itself, for updates

  if(req.mode === 'navigate'){
    e.respondWith((async () => {
      const net = fetch(req).then(async res => { if(res.ok){ try{ await cachePage(res.clone()); }catch(_){} } return res; });
      const timeout = new Promise(r => setTimeout(r, PAGE_TIMEOUT_MS));
      try{
        const res = await Promise.race([net, timeout]);
        if(res) return res;
      }catch(_){}
      const hit = await caches.match('/', {ignoreVary: true});
      return hit || net;                                       // nothing cached yet: wait for the network
    })());
    return;
  }

  if(url.pathname.startsWith('/assets/')){
    e.respondWith(caches.match(req, {ignoreVary: true}).then(hit => hit || fetch(req).then(res => {
      if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }

  /* our other files: cached copy now, refreshed in the background */
  e.respondWith((async () => {
    const hit = await caches.match(req, {ignoreSearch: true, ignoreVary: true});
    const net = fetch(req).then(res => {
      if(res.ok){ const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.pathname, copy)); }
      return res;
    }).catch(() => hit || Response.error());
    return hit || net;
  })());
});
