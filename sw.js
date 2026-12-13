const CACHE = 'wordhouse-v29';
const FILES = [
  './',
  './index.html',
  './css/style.css',
  './css/furniture.css',
  './css/learn-fixes.css',
  './css/pet-motion.css',
  './css/room-edit.css',
  './css/rooms.css',

  './js/data.js',
  './js/home-items.js',
  './js/cozy-items.js',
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
  './assets/rooms/attic.png',
  './assets/rooms/living.png',
  './assets/rooms/secretary.png',
  './assets/rooms/settee.png',
  './assets/rooms/study.png',
  './assets/rooms/trunks.png',
  './assets/sprites/ball.png',
  './assets/sprites/balloon.png',
  './assets/sprites/basket.png',
  './assets/sprites/bear.png',
  './assets/sprites/bed.png',
  './assets/sprites/bigplant.png',
  './assets/sprites/boat.png',
  './assets/sprites/books.png',
  './assets/sprites/bookshelf.png',
  './assets/sprites/butterfly.png',
  './assets/sprites/cactus.png',
  './assets/sprites/cat_scratcher.png',
  './assets/sprites/cat_sit.png',
  './assets/sprites/cat_sleep.png',
  './assets/sprites/cat_walk.png',
  './assets/sprites/cat_yarn.png',
  './assets/sprites/chair.png',
  './assets/sprites/cloud.png',
  './assets/sprites/coffee_table.png',
  './assets/sprites/cozy_alarm.png',
  './assets/sprites/cozy_backpack.png',
  './assets/sprites/cozy_bike.png',
  './assets/sprites/cozy_blocks.png',
  './assets/sprites/cozy_bonsai.png',
  './assets/sprites/cozy_bunk.png',
  './assets/sprites/cozy_calculator.png',
  './assets/sprites/cozy_calendar.png',
  './assets/sprites/cozy_chalkboard.png',
  './assets/sprites/cozy_chime.png',
  './assets/sprites/cozy_computer.png',
  './assets/sprites/cozy_dream.png',
  './assets/sprites/cozy_dresser.png',
  './assets/sprites/cozy_drums.png',
  './assets/sprites/cozy_globe.png',
  './assets/sprites/cozy_hamper.png',
  './assets/sprites/cozy_horse.png',
  './assets/sprites/cozy_ivy.png',
  './assets/sprites/cozy_nightstand.png',
  './assets/sprites/cozy_pegboard.png',
  './assets/sprites/cozy_pencils.png',
  './assets/sprites/cozy_rack.png',
  './assets/sprites/cozy_rackets.png',
  './assets/sprites/cozy_rainbow.png',
  './assets/sprites/cozy_robot.png',
  './assets/sprites/cozy_sunflower.png',
  './assets/sprites/cozy_swivel.png',
  './assets/sprites/cozy_train.png',
  './assets/sprites/cozy_trunk.png',
  './assets/sprites/cozy_tulips.png',
  './assets/sprites/cozy_vanity.png',
  './assets/sprites/cozy_violin.png',
  './assets/sprites/cup.png',
  './assets/sprites/dog_sit.png',
  './assets/sprites/dog_sleep.png',
  './assets/sprites/dog_walk.png',
  './assets/sprites/donut.png',
  './assets/sprites/easel.png',
  './assets/sprites/fan.png',
  './assets/sprites/fan_blades.png',
  './assets/sprites/fish_tank.png',
  './assets/sprites/flag.png',
  './assets/sprites/garden_carrot.png',
  './assets/sprites/garden_flower.png',
  './assets/sprites/garden_seedling.png',
  './assets/sprites/garden_strawberry.png',
  './assets/sprites/garland.png',
  './assets/sprites/gramophone.png',
  './assets/sprites/guitar.png',
  './assets/sprites/home_ac.png',
  './assets/sprites/home_bathtub.png',
  './assets/sprites/home_bin.png',
  './assets/sprites/home_blender.png',
  './assets/sprites/home_board.png',
  './assets/sprites/home_broom.png',
  './assets/sprites/home_brush.png',
  './assets/sprites/home_bucket.png',
  './assets/sprites/home_cookies.png',
  './assets/sprites/home_cupboard.png',
  './assets/sprites/home_drawers.png',
  './assets/sprites/home_floorlamp.png',
  './assets/sprites/home_fridge.png',
  './assets/sprites/home_fruit.png',
  './assets/sprites/home_heater.png',
  './assets/sprites/home_laundry.png',
  './assets/sprites/home_microwave.png',
  './assets/sprites/home_mug.png',
  './assets/sprites/home_oven.png',
  './assets/sprites/home_pillow.png',
  './assets/sprites/home_plate.png',
  './assets/sprites/home_pot.png',
  './assets/sprites/home_radio.png',
  './assets/sprites/home_sink.png',
  './assets/sprites/home_soap.png',
  './assets/sprites/home_speaker.png',
  './assets/sprites/home_teapot.png',
  './assets/sprites/home_tissues.png',
  './assets/sprites/home_toaster.png',
  './assets/sprites/home_toilet.png',
  './assets/sprites/home_towel.png',
  './assets/sprites/home_tv.png',
  './assets/sprites/home_tvstand.png',
  './assets/sprites/home_vacuum.png',
  './assets/sprites/home_vase.png',
  './assets/sprites/home_washer.png',
  './assets/sprites/lamp.png',
  './assets/sprites/map.png',
  './assets/sprites/mirror.png',
  './assets/sprites/moon.png',
  './assets/sprites/musicbox.png',
  './assets/sprites/nightlight.png',
  './assets/sprites/photo.png',
  './assets/sprites/piano.png',
  './assets/sprites/plant.png',
  './assets/sprites/pouf_cushion.png',
  './assets/sprites/rabbit.png',
  './assets/sprites/rabbit_hop.png',
  './assets/sprites/rabbit_sit.png',
  './assets/sprites/rabbit_sleep.png',
  './assets/sprites/record.png',
  './assets/sprites/rug.png',
  './assets/sprites/shelf.png',
  './assets/sprites/skate.png',
  './assets/sprites/slippers.png',
  './assets/sprites/sofa.png',
  './assets/sprites/stars.png',
  './assets/sprites/study_desk.png',
  './assets/sprites/telescope.png',
  './assets/sprites/tent.png',
  './assets/sprites/umbrella.png',
  './assets/sprites/unicorn.png',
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
