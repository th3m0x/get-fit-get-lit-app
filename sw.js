// Get Fit Get Lit offline helper. Bump CACHE when the app changes.
const CACHE = 'getfitgetlit-v15';
// Exercise animations, redrawn in Aseprite: one sheet per move and body. List each new sheet here.
const ANIMS = ['bband', 'bbug', 'bcalf', 'bcbridge', 'bcpush', 'bfloor', 'bgob', 'bicep', 'birow', 'bkick', 'braise', 'bridge', 'bug', 'cable', 'calf', 'cbird', 'cbridge', 'ccalf', 'ccgpush', 'cclimb', 'cdip', 'cflow', 'chest', 'chinge', 'clunge', 'cpike', 'cplank', 'cpush', 'cside', 'csldl', 'csquat', 'cswim', 'curl', 'cwalk', 'cwallsit', 'cwpull', 'cyraise', 'dpress', 'drow', 'ext', 'face', 'floor', 'fly', 'foot', 'goblet', 'irow', 'kick', 'lat', 'legpress', 'out', 'plank', 'pull', 'push', 'raise', 'rdl', 'rfly', 'rrow', 'side', 'single', 'split', 'spress', 'strap', 'thrust']
  .flatMap(k => ['img/' + k + '_m_sheet.png', 'img/' + k + '_f_sheet.png']).concat('img/sprites.json');
// Live drawing of body builds (live.js): every move's poses and props, and the two body frames.
const LIVE = ['live.js', 'img/live/moves.json', 'img/live/bodies.json', 'img/live/owner_m.png', 'img/live/owner_f.png', 'img/live/bg.png', 'img/live/front_m.png', 'img/live/front_f.png', 'img/live/front.json'];
const SHELL = ['./','./index.html','./manifest.json','./retro.woff2','img/icon.png','img/icon-192.png','img/icon-512.png','img/icon-maskable-192.png','img/icon-maskable-512.png', ...ANIMS, ...LIVE];
self.addEventListener('install', e => {
  // cache: 'reload' skips the browser's own HTTP cache, so a new version never saves an older copy of a file
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
// The page itself: newest from the network first, so updates show straight away; the saved copy only when offline.
// Pictures and fonts: saved copy first, refreshed in the background.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const page = e.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (page) {
      try { const res = await fetch(e.request, {cache: 'no-store'}); if (res.ok) cache.put(e.request, res.clone()); return res; }
      catch (err) { return (await cache.match(e.request)) || cache.match('./index.html'); }
    }
    const cached = await cache.match(e.request);
    const network = fetch(e.request).then(res => { if (res.ok) cache.put(e.request, res.clone()); return res; }).catch(() => cached);
    return cached || network;
  }));
});
