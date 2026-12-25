// Get Fit Get Lit offline helper. Bump CACHE when the app changes.
const CACHE = 'getfitgetlit-v3';
// Every exercise animation (night _anim and day _animd), about 500 KB in all, so a new install works fully offline.
// Add the key here when a new animation is added to img/.
const ANIMS = ['bicep','bridge','bug','cable','calf','chest','curl','dpress','ext','face','floor','fly','foot','goblet',
  'irow','kick','lat','legpress','out','plank','pull','push','raise','rdl','rfly','rrow','side','single','split',
  'spress','strap','thrust'].flatMap(k => ['img/' + k + '_anim.gif', 'img/' + k + '_animd.gif']);
const SHELL = ['./','./index.html','./manifest.json','./retro.woff2','img/icon.png','img/icon-192.png','img/icon-512.png','img/icon-maskable-192.png','img/icon-maskable-512.png', ...ANIMS];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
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
