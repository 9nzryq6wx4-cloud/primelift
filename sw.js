// Service worker: network-first with offline fallback.
// Bump CACHE when shipping a new version so old assets are dropped.
const CACHE = 'primelift-v8';
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/styles.css',
  'js/app.js',
  'js/ui.js',
  'js/store.js',
  'js/seed.js',
  'js/stats.js',
  'js/charts.js',
  'js/generator.js',
  'js/training.js',
  'js/views/generate.js',
  'js/views/home.js',
  'js/views/program.js',
  'js/views/history.js',
  'js/views/progress.js',
  'js/views/more.js',
  'js/views/exercises.js',
  'js/views/workout.js',
  'js/views/admin.js',
  'icons/logo.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // Give the network 3 s (gym Wi-Fi is often bad), then fall back to cache.
      const res = await Promise.race([
        fetch(req),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
      ]);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) || (await cache.match('index.html'));
    }
  })());
});
