const CACHE = 'wordhouse-kairo-v9';
const FILES = [
  './',
  './index.html',
  './css/style.css',
  './js/data.js',
  './js/nce-data.js',
  './js/world.js',
  './js/painting.js',
  './js/kairo-room.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/courtyard.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/room-2d-empty.jpg',
  './assets/sprites/bed.png',
  './assets/sprites/bookshelf.png',
  './assets/sprites/cat_scratcher.png',
  './assets/sprites/cat_sit.png',
  './assets/sprites/cat_sleep.png',
  './assets/sprites/cat_walk.png',
  './assets/sprites/cat_yarn.png',
  './assets/sprites/coffee_table.png',
  './assets/sprites/dog_sit.png',
  './assets/sprites/dog_sleep.png',
  './assets/sprites/dog_walk.png',
  './assets/sprites/easel.png',
  './assets/sprites/fish_tank.png',
  './assets/sprites/garden_carrot.png',
  './assets/sprites/garden_flower.png',
  './assets/sprites/garden_seedling.png',
  './assets/sprites/garden_strawberry.png',
  './assets/sprites/gramophone.png',
  './assets/sprites/piano.png',
  './assets/sprites/plant.png',
  './assets/sprites/pouf_cushion.png',
  './assets/sprites/rabbit_hop.png',
  './assets/sprites/rabbit_sit.png',
  './assets/sprites/rabbit_sleep.png',
  './assets/sprites/rug.png',
  './assets/sprites/sofa.png',
  './assets/sprites/study_desk.png',
  './assets/sprites/tent.png',
  './assets/sprites/wall_picture.png',
  './assets/sprites/wardrobe.png'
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
        return /^wordhouse-(?:v\d+|kairo-v\d+)$/.test(k) && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var request = e.request;
  if (!request.url.startsWith(self.registration.scope)) return;
  var pathname = '';
  try { pathname = new URL(request.url).pathname; } catch (err) { pathname = ''; }
  var isAppShell = request.mode === 'navigate' || /\.(?:html|css|js)$/i.test(pathname);

  if (isAppShell) {
    e.respondWith(
      caches.open(CACHE).then(function (cache) {
        return fetch(request).then(function (response) {
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        }).catch(function (error) {
          return cache.match(request, { ignoreSearch: true }).then(function (cached) {
            if (cached) return cached;
            if (request.mode === 'navigate') return cache.match('./index.html');
            throw error;
          });
        });
      })
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        return fetch(request).then(function (response) {
          if (response && response.ok) cache.put(request, response.clone());
          return response;
        });
      });
    })
  );
});
