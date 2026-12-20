const CACHE = 'getfitgetlit-v1';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './retro.woff2',
  'img/icon.png',
  'img/icon-192.png',
  'img/icon-512.png',
  'img/icon-maskable-192.png',
  'img/icon-maskable-512.png',
  'img/push_anim.gif',
  'img/push_animd.gif',
  'img/legpress_anim.gif',
  'img/legpress_animd.gif',
  'img/thrust_anim.gif',
  'img/thrust_animd.gif',
  'img/irow_anim.gif',
  'img/irow_animd.gif',
  'img/chest_anim.gif',
  'img/chest_animd.gif',
  'img/bicep_anim.gif',
  'img/bicep_animd.gif',
  'img/bug_anim.gif',
  'img/bug_animd.gif',
  'img/kick_anim.gif',
  'img/kick_animd.gif',
  'img/goblet_anim.gif',
  'img/goblet_animd.gif',
  'img/single_anim.gif',
  'img/single_animd.gif',
  'img/floor_anim.gif',
  'img/floor_animd.gif',
  'img/ext_anim.gif',
  'img/ext_animd.gif',
  'img/curl_anim.gif',
  'img/curl_animd.gif',
  'img/lat_anim.gif',
  'img/lat_animd.gif',
  'img/spress_anim.gif',
  'img/spress_animd.gif',
  'img/raise_anim.gif',
  'img/raise_animd.gif',
  'img/calf_anim.gif',
  'img/calf_animd.gif',
  'img/side_anim.gif',
  'img/side_animd.gif',
  'img/split_anim.gif',
  'img/split_animd.gif',
  'img/plank_anim.gif',
  'img/plank_animd.gif',
  'img/face_anim.gif',
  'img/face_animd.gif',
  'img/fly_anim.gif',
  'img/fly_animd.gif',
  'img/rdl_anim.gif',
  'img/rdl_animd.gif',
  'img/rfly_anim.gif',
  'img/rfly_animd.gif',
  'img/dpress_anim.gif',
  'img/dpress_animd.gif',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Stale-while-revalidate for same-origin GETs: instant from cache, refreshed in the background.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(e.request);
      const network = fetch(e.request).then(res => {
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
