const CACHE = 'wordhouse-v27';
const FILES = [
  './',
  './index.html',
  './css/style.css',
  './js/data.js',
  './js/nce-data.js',
  './js/world.js',
  './js/painting.js',
  './js/iso-room.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/courtyard.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) {
        return c.addAll(FILES.map(function (file) {
          return new Request(file, { cache: 'reload' });
        }));
      })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return /^wordhouse-v\d+$/.test(k) && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var request = e.request;
  if (!request.url.startsWith(self.registration.scope)) return;
  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        return fetch(request).catch(function (error) {
          if (request.mode === 'navigate') return cache.match('./index.html');
          throw error;
        });
      });
    })
  );
});
