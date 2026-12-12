/* 单词小屋 · Kairosoft 2D 正面平视自由摆放房间引擎 */
(function () {
  'use strict';

  var ROOM_ASPECT = 1344 / 684;
  var DESK_POS = { fx: 0.21, fy: 0.78 };

  // 各精灵图自然宽高比（12件2D正视家具已按新切图更新，用于等比缩放避免拉伸）
  var SPRITE_RATIOS = {
    'assets/sprites/bed.png': 0.86,
    'assets/sprites/bookshelf.png': 0.60,
    'assets/sprites/cat_scratcher.png': 0.72,
    'assets/sprites/cat_sit.png': 0.81,
    'assets/sprites/cat_sleep.png': 1.21,
    'assets/sprites/cat_walk.png': 1.15,
    'assets/sprites/cat_yarn.png': 1.14,
    'assets/sprites/coffee_table.png': 1.37,
    'assets/sprites/dog_sit.png': 0.97,
    'assets/sprites/dog_sleep.png': 1.98,
    'assets/sprites/dog_walk.png': 1.20,
    'assets/sprites/easel.png': 0.49,
    'assets/sprites/fish_tank.png': 0.94,
    'assets/sprites/gramophone.png': 0.69,
    'assets/sprites/piano.png': 1.05,
    'assets/sprites/plant.png': 0.72,
    'assets/sprites/pouf_cushion.png': 1.34,
    'assets/sprites/rabbit_hop.png': 1.17,
    'assets/sprites/rabbit_sit.png': 0.82,
    'assets/sprites/rabbit_sleep.png': 1.34,
    'assets/sprites/rug.png': 1.58,
    'assets/sprites/sofa.png': 1.45,
    'assets/sprites/study_desk.png': 1.07,
    'assets/sprites/tent.png': 0.99,
    'assets/sprites/wall_picture.png': 1.37,
    'assets/sprites/wardrobe.png': 0.75
  };

  var PET_BASE_FACING = {
    'assets/sprites/cat_walk.png': 1,
    'assets/sprites/cat_sit.png': 1,
    'assets/sprites/cat_yarn.png': -1,
    'assets/sprites/cat_sleep.png': -1,
    'assets/sprites/dog_walk.png': 1,
    'assets/sprites/dog_sit.png': -1,
    'assets/sprites/dog_sleep.png': 1,
    'assets/sprites/rabbit_hop.png': 1,
    'assets/sprites/rabbit_sit.png': -1,
    'assets/sprites/rabbit_sleep.png': 1
  };

  var PET_SPEEDS = { cat: 60, dog: 86, rabbit: 72 };

  var PET_LINES = {
    cat: [
      { en: 'Meow! Purr...', zh: '喵呜～好舒服！', bubble: '🐟' },
      { en: 'Play with me!', zh: '来陪我玩毛线球吧！', bubble: '🧶' }
    ],
    dog: [
      { en: 'Woof! Happy to see you!', zh: '汪汪！见到你真开心！', bubble: '❤️' },
      { en: 'Let us learn together!', zh: '一起加油背单词！', bubble: '📖' }
    ],
    rabbit: [
      { en: 'Hop hop! Hello!', zh: '蹦蹦跳跳！你好呀！', bubble: '🥕' },
      { en: 'Your room is warm!', zh: '小屋里好暖和！', bubble: '❤️' }
    ]
  };

  function clamp(n, a, b) {
    return Math.min(b, Math.max(a, n));
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function metrics(stageW, stageH) {
    var w = Math.max(240, Number(stageW) || 640);
    var h = (Number(stageH) > 0) ? Number(stageH) : (w / ROOM_ASPECT);
    return {
      width: w,
      height: h,
      wallH: 0.578 * h,
      doorH: 0.424 * h
    };
  }

  /**
   * 2D 正视矩形自由摆放边界限制：
   * - wall: 墙面区间 fx ∈ [0.08, 0.92], fy ∈ [0.14, 0.54]
   * - rug: 地毯区间 fx ∈ [0.12, 0.88], fy ∈ [0.68, 0.90]
   * - floor / surface: 地板区间 fx ∈ [0.08, 0.92], fy ∈ [0.64, 0.94]
   */
  function clampFreePos(item, fx, fy) {
    var x = Number.isFinite(fx) ? fx : 0.50;
    var y = Number.isFinite(fy) ? fy : 0.78;

    if (item && item.placement === 'wall') {
      return {
        fx: Number(clamp(x, 0.08, 0.92).toFixed(4)),
        fy: Number(clamp(y, 0.14, 0.54).toFixed(4))
      };
    }

    if (item && item.isRug) {
      return {
        fx: Number(clamp(x, 0.12, 0.88).toFixed(4)),
        fy: Number(clamp(y, 0.68, 0.90).toFixed(4))
      };
    }

    return {
      fx: Number(clamp(x, 0.08, 0.92).toFixed(4)),
      fy: Number(clamp(y, 0.64, 0.94).toFixed(4))
    };
  }

  /**
   * 兼容早期 v5 预览版（含 gx/gy、side/t/heightRatio 或 slotId），映射回 2D 墙面/地板范围内
   */
  function resolvePlacedFreePos(entry, item, placedInRoom) {
    if (entry && Number.isFinite(entry.fx) && Number.isFinite(entry.fy)) {
      return clampFreePos(item, entry.fx, entry.fy);
    }
    if (entry && item && item.placement === 'wall' && Number.isFinite(entry.t)) {
      var side = entry.side || 'right';
      var t = clamp(entry.t, 0, 1);
      var hr = Number.isFinite(entry.heightRatio) ? clamp(entry.heightRatio, 0.1, 0.9) : 0.55;
      var wx = side === 'left' ? (0.12 + 0.36 * t) : (0.52 + 0.36 * t);
      var wy = 0.54 - 0.36 * hr;
      return clampFreePos(item, wx, wy);
    }
    if (entry && Number.isFinite(entry.gx) && Number.isFinite(entry.gy)) {
      var nx = 0.14 + clamp(entry.gx, 0, 7) / 7 * 0.72;
      var ny = 0.66 + clamp(entry.gy, 0, 7) / 7 * 0.26;
      return clampFreePos(item, nx, ny);
    }
    if (entry && entry.slotId) {
      if (entry.slotId === 'desk-0') return clampFreePos(item, DESK_POS.fx - 0.04, DESK_POS.fy - 0.02);
      if (entry.slotId === 'desk-1') return clampFreePos(item, DESK_POS.fx + 0.04, DESK_POS.fy - 0.02);
      var table = (placedInRoom || []).find(function (p) { return p.item === 'f_table'; });
      if (table && Number.isFinite(table.fx) && Number.isFinite(table.fy)) {
        return clampFreePos(item, table.fx, table.fy);
      }
    }
    return clampFreePos(item, 0.50, item && item.placement === 'wall' ? 0.32 : 0.78);
  }

  function itemRenderBox(item, stageW, stageH) {
    var m = metrics(stageW, stageH);
    var ratio = (item.sprite && SPRITE_RATIOS[item.sprite]) || 1.0;
    var group = item.scaleGroup || (item.placement === 'wall' ? 'wall_sm' : 'floor_sm');
    var h;

    if (group === 'rug' || item.isRug) {
      var rw = Math.round(m.width * 0.22);
      return { width: rw, height: Math.round(rw / (SPRITE_RATIOS['assets/sprites/rug.png'] || 1.58)), isFloorShadow: false };
    }
    if (group === 'surface') {
      h = m.doorH * 0.22;
    } else if (item.kind === 'table') {
      h = m.doorH * 0.42;
    } else if (group === 'floor_sm') {
      h = m.doorH * 0.33;
    } else if (group === 'floor_md') {
      h = m.wallH * 0.48;
    } else if (group === 'floor_lg') {
      h = m.wallH * 0.64;
    } else if (group === 'wall_md') {
      h = m.wallH * 0.34;
    } else {
      h = m.wallH * 0.28;
    }

    var w = h * ratio;
    if (group === 'floor_md' && w > m.width * 0.16) {
      w = m.width * 0.16;
      h = w / ratio;
    }
    if (group === 'floor_lg' && w > m.width * 0.20) {
      w = m.width * 0.20;
      h = w / ratio;
    }

    return {
      width: Math.max(18, Math.round(w)),
      height: Math.max(18, Math.round(h)),
      isFloorShadow: item.placement === 'floor' && !item.isRug
    };
  }

  function deskRenderBox(stageW, stageH) {
    var m = metrics(stageW, stageH);
    var h = m.wallH * 0.48;
    var w = h * SPRITE_RATIOS['assets/sprites/study_desk.png'];
    return { width: Math.round(w), height: Math.round(h) };
  }

  function itemZIndex(item, fy) {
    if (item && item.isRug) return 2;
    if (item && item.placement === 'wall') return 4;
    return 10 + Math.round((Number(fy) || 0.78) * 100);
  }

  function renderSpriteHtml(item, state) {
    if (item.sprite) {
      var html = '<img class="kairo-sprite" src="' + escapeHtml(item.sprite) + '" alt="" draggable="false">';
      if (item.kind === 'easel' && state && state.easelPainting) {
        html += '<img class="easel-painting-overlay" src="' + escapeHtml(state.easelPainting) + '" alt="" draggable="false">';
      }
      return html;
    }
    return '<div class="kairo-fallback-badge" title="' + escapeHtml(item.name) + '"><span>' +
      escapeHtml(item.emoji || '🪑') + '</span></div>';
  }

  function syncEaselOverlay(state) {
    var src = state && state.easelPainting;
    var items = document.querySelectorAll('.room-item[data-item="f_easel"]');
    items.forEach(function (el) {
      var img = el.querySelector('.easel-painting-overlay');
      if (src) {
        if (!img) {
          img = document.createElement('img');
          img.className = 'easel-painting-overlay';
          img.alt = '';
          img.draggable = false;
          el.appendChild(img);
        }
        if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      } else if (img) {
        img.remove();
      }
    });
  }

  function renderRoom(opts) {
    var stageEl = opts.stageEl;
    var itemsEl = opts.itemsEl;
    var state = opts.state;
    var furnMap = opts.furnMap;
    if (!stageEl || !itemsEl || !state) return 640;

    var stageW = stageEl.clientWidth || 640;
    var stageH = stageEl.clientHeight || Math.round(stageW / ROOM_ASPECT);
    var current = state.currentRoom || 'main';
    var placedInRoom = (state.placed || []).filter(function (p) {
      return (p.room || 'main') === current;
    });

    itemsEl.innerHTML = '';

    // 1. 永久像素书桌（左窗下靠左木地板）
    var deskBox = deskRenderBox(stageW, stageH);
    var deskEl = document.createElement('div');
    deskEl.className = 'room-prop-desk';
    deskEl.style.left = (DESK_POS.fx * 100) + '%';
    deskEl.style.top = (DESK_POS.fy * 100) + '%';
    deskEl.style.width = deskBox.width + 'px';
    deskEl.style.height = deskBox.height + 'px';
    deskEl.style.zIndex = String(10 + Math.round(DESK_POS.fy * 100));
    deskEl.setAttribute('role', 'button');
    deskEl.tabIndex = 0;
    deskEl.setAttribute('aria-label', '书桌 study desk');
    deskEl.innerHTML = '<div class="kairo-floor-shadow"></div>' +
      '<img class="kairo-sprite" src="assets/sprites/study_desk.png" alt="" draggable="false">';
    if (opts.onDeskClick) {
      deskEl.addEventListener('click', function (e) {
        e.stopPropagation();
        opts.onDeskClick(deskEl);
      });
    }
    itemsEl.appendChild(deskEl);

    // 2. 已摆放家具（2D 正视全自由坐标 fx, fy）
    placedInRoom.forEach(function (p) {
      var item = furnMap[p.item];
      if (!item) return;
      var pos = resolvePlacedFreePos(p, item, placedInRoom);
      p.fx = pos.fx;
      p.fy = pos.fy;
      var box = itemRenderBox(item, stageW, stageH);

      var el = document.createElement('div');
      el.className = 'room-item' +
        (item.isRug ? ' is-rug' : '') +
        (item.placement === 'wall' ? ' is-wall' : '') +
        (item.placement === 'surface' ? ' is-surface' : '') +
        (p.active === true ? ' item-active' : '');
      el.dataset.item = p.item;
      el.style.left = (pos.fx * 100) + '%';
      el.style.top = (pos.fy * 100) + '%';
      el.style.width = box.width + 'px';
      el.style.height = box.height + 'px';
      el.style.zIndex = String(itemZIndex(item, pos.fy));

      var shadowHtml = box.isFloorShadow ? '<div class="kairo-floor-shadow"></div>' : '';
      el.innerHTML = shadowHtml + renderSpriteHtml(item, state);
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('aria-label', item.name + (item.kind === 'easel' ? '，打开画纸' : ''));
      if (opts.onItemPointerDown) {
        el.addEventListener('pointerdown', function (e) { opts.onItemPointerDown(e, el, p); });
      }
      if (opts.onItemKeyDown) {
        el.addEventListener('keydown', function (e) { opts.onItemKeyDown(e, el, p); });
      }
      if (opts.selectedId && opts.selectedId === p.item) el.classList.add('selected');
      itemsEl.appendChild(el);
    });

    return stageW;
  }

  /* ---------------- 宠物自主活动与自然习性引擎 ---------------- */
  var actorController = null;

  function pickPetSprite(kind, mood) {
    if (kind === 'dog') {
      if (mood === 'walk') return 'assets/sprites/dog_walk.png';
      if (mood === 'rest') return 'assets/sprites/dog_sleep.png';
      return 'assets/sprites/dog_sit.png';
    }
    if (kind === 'rabbit') {
      if (mood === 'walk') return 'assets/sprites/rabbit_hop.png';
      if (mood === 'rest') return 'assets/sprites/rabbit_sleep.png';
      return 'assets/sprites/rabbit_sit.png';
    }
    if (mood === 'walk') return 'assets/sprites/cat_walk.png';
    if (mood === 'rest') return 'assets/sprites/cat_sleep.png';
    if (mood === 'play') return 'assets/sprites/cat_yarn.png';
    return 'assets/sprites/cat_sit.png';
  }

  function pickPetBubble(kind, mood, itemKey) {
    if (mood === 'rest') return 'Zzz';
    if (itemKey === 'f_fish') return '🐟';
    if (itemKey === 'f_easel') return '🎨';
    if (itemKey === 'f_plant' || itemKey === 'f_bigplant') return '🌿';
    if (itemKey === 'desk') return '📖';
    if (itemKey === 'door') return '🚪';
    if (itemKey === 'window') return '☀️';
    if (kind === 'cat') return mood === 'play' ? '🧶' : '☀️';
    if (kind === 'dog') return mood === 'play' ? '❤️' : '🐾';
    return mood === 'curious' ? '👀' : '🥕';
  }

  function pickInterestTarget(state, kind, curFx, curFy, furnMap) {
    var current = (state && state.currentRoom) || 'main';
    var placedInRoom = ((state && state.placed) || []).filter(function (p) {
      return (p.room || 'main') === current;
    });

    function spotOf(ids) {
      for (var i = 0; i < ids.length; i++) {
        var found = placedInRoom.find(function (p) { return p.item === ids[i]; });
        if (found) {
          var item = furnMap && furnMap[found.item];
          var pos = resolvePlacedFreePos(found, item, placedInRoom);
          return { item: found.item, fx: pos.fx, fy: pos.fy };
        }
      }
      return null;
    }

    function clampFloorPt(fx, fy) {
      var cx = clamp(fx, 0.14, 0.88);
      var cy = clamp(fy, 0.68, 0.90);
      // 避开左下固定书桌区域，防止宠物穿桌或走到桌面上面
      if (cx < 0.29 && cy < 0.82) {
        cx = 0.30;
      }
      return {
        fx: Number(cx.toFixed(4)),
        fy: Number(cy.toFixed(4))
      };
    }

    function randomWander(maxStep) {
      if (maxStep > 0) {
        var pt = clampFloorPt(
          curFx + (Math.random() * 2 - 1) * maxStep,
          curFy + (Math.random() * 2 - 1) * (maxStep * 0.45)
        );
        return { fx: pt.fx, fy: pt.fy, mood: 'sit', itemKey: '' };
      }
      var rpt = clampFloorPt(0.16 + Math.random() * 0.68, 0.70 + Math.random() * 0.19);
      return {
        fx: rpt.fx,
        fy: rpt.fy,
        mood: 'sit',
        itemKey: ''
      };
    }

    var useInterest = Math.random() < 0.65;
    if (!useInterest) {
      var w = randomWander(kind === 'rabbit' ? 0.28 : 0);
      w.bubble = pickPetBubble(kind, w.mood, '');
      return w;
    }

    var pool = [];
    var deskPt = clampFloorPt(DESK_POS.fx + 0.09, DESK_POS.fy + 0.02);
    var winPt = { fx: 0.31, fy: 0.70 };
    var doorPt = { fx: 0.84, fy: 0.70 };

    if (kind === 'cat') {
      var cozy = spotOf(['f_rug', 'f_bed', 'f_cushion', 'f_sofa']);
      if (cozy) pool.push({ fx: cozy.fx, fy: clamp(cozy.fy + 0.02, 0.68, 0.90), mood: 'rest', itemKey: cozy.item });
      var fish = spotOf(['f_fish']);
      if (fish) pool.push({ fx: clamp(fish.fx + 0.05, 0.14, 0.88), fy: clamp(fish.fy + 0.04, 0.68, 0.90), mood: 'curious', itemKey: 'f_fish' });
      var easel = spotOf(['f_easel']);
      if (easel) pool.push({ fx: clamp(easel.fx + 0.05, 0.14, 0.88), fy: clamp(easel.fy + 0.04, 0.68, 0.90), mood: 'curious', itemKey: 'f_easel' });
      pool.push({ fx: winPt.fx, fy: winPt.fy, mood: 'sit', itemKey: 'window' });
      pool.push({ fx: deskPt.fx, fy: deskPt.fy, mood: 'sit', itemKey: 'desk' });
      var scratch = spotOf(['f_cat']);
      pool.push({
        fx: scratch ? clamp(scratch.fx + 0.04, 0.14, 0.88) : Number((0.28 + Math.random() * 0.44).toFixed(4)),
        fy: scratch ? clamp(scratch.fy + 0.03, 0.68, 0.90) : Number((0.73 + Math.random() * 0.14).toFixed(4)),
        mood: 'play',
        itemKey: scratch ? 'f_cat' : ''
      });
    } else if (kind === 'dog') {
      pool.push({ fx: doorPt.fx, fy: doorPt.fy, mood: 'sit', itemKey: 'door' });
      pool.push({ fx: deskPt.fx, fy: deskPt.fy, mood: 'sit', itemKey: 'desk' });
      var restSpot = spotOf(['f_rug', 'f_cushion', 'f_sofa', 'f_bed']);
      if (restSpot) {
        var dogMood = Math.random() < 0.45 ? 'rest' : 'play';
        pool.push({ fx: restSpot.fx, fy: clamp(restSpot.fy + 0.02, 0.68, 0.90), mood: dogMood, itemKey: restSpot.item });
      }
    } else {
      // 小兔子：偏好短距离蹦跳（±0.28 内）
      var plant = spotOf(['f_plant', 'f_bigplant']);
      if (plant) pool.push({ fx: clamp(plant.fx - 0.05, 0.14, 0.88), fy: clamp(plant.fy + 0.03, 0.68, 0.90), mood: 'curious', itemKey: plant.item });
      var soft = spotOf(['f_cushion', 'f_tent', 'f_rug']);
      if (soft) pool.push({ fx: soft.fx, fy: clamp(soft.fy + 0.02, 0.68, 0.90), mood: Math.random() < 0.55 ? 'rest' : 'sit', itemKey: soft.item });
      var sofa = spotOf(['f_sofa']);
      if (sofa) pool.push({ fx: sofa.fx, fy: clamp(sofa.fy + 0.04, 0.68, 0.90), mood: 'sit', itemKey: 'f_sofa' });
      pool.push({ fx: deskPt.fx, fy: deskPt.fy, mood: 'sit', itemKey: 'desk' });

      // 优先挑选距离在 ±0.28 内的近距离兴趣点，超出则朝目标短跳一步
      var nearPool = pool.filter(function (p) {
        return Math.abs(p.fx - curFx) <= 0.28 && Math.abs(p.fy - curFy) <= 0.20;
      });
      if (nearPool.length) {
        pool = nearPool;
      } else if (pool.length) {
        var far = pool[Math.floor(Math.random() * pool.length)];
        var hopPt = clampFloorPt(
          curFx + clamp(far.fx - curFx, -0.26, 0.26),
          curFy + clamp(far.fy - curFy, -0.14, 0.14)
        );
        far = { fx: hopPt.fx, fy: hopPt.fy, mood: 'sit', itemKey: '' };
        pool = [far];
      }
    }

    var pick = pool.length ? pool[Math.floor(Math.random() * pool.length)] : randomWander(kind === 'rabbit' ? 0.24 : 0);
    pick.bubble = pickPetBubble(kind, pick.mood, pick.itemKey);
    return pick;
  }

  function createActors(config) {
    if (actorController) actorController.destroy();

    var moveTimer = null;
    var arriveTimer = null;
    var bubbleTimer = null;
    var chatTimer = null;
    var petState = {
      fx: 0.55,
      fy: 0.80,
      facing: 1,
      mood: 'sit',
      bubble: '',
      bubbleShown: false,
      moving: false
    };

    function isHomeVisible() {
      if (document.hidden) return false;
      var home = document.getElementById('screen-home');
      return !!(home && home.classList.contains('active'));
    }

    function showChat(anchorEl, en, zh) {
      var chat = config.chatEl;
      var stage = config.stageEl;
      if (!chat || !stage || !anchorEl) return;
      var w = stage.clientWidth || 640;
      var h = stage.clientHeight || Math.round(w / ROOM_ASPECT);
      var left = petState.fx * w;
      var top = petState.fy * h;
      chat.innerHTML = '<b>' + escapeHtml(en) + '</b><span>' + escapeHtml(zh) + '</span>';
      chat.style.left = clamp(left, 68, Math.max(72, w - 68)) + 'px';
      chat.style.top = Math.max(24, top - (anchorEl.offsetHeight || 42) - 10) + 'px';
      chat.classList.remove('hidden');
      clearTimeout(chatTimer);
      chatTimer = setTimeout(function () { chat.classList.add('hidden'); }, 2400);
    }

    function showBubbleTemporarily(glyph) {
      clearTimeout(bubbleTimer);
      petState.bubble = glyph || '';
      petState.bubbleShown = !!glyph;
      renderActors();
      if (glyph) {
        bubbleTimer = setTimeout(function () {
          petState.bubbleShown = false;
          renderActors();
        }, 3200);
      }
    }

    function renderActors() {
      var state = config.getState();
      var stage = config.stageEl;
      var petEl = config.petEl;
      if (!state || !stage || !petEl) return;

      var stageW = stage.clientWidth || 640;
      var stageH = stage.clientHeight || Math.round(stageW / ROOM_ASPECT);
      var m = metrics(stageW, stageH);
      var pet = state.world && state.world.pet;
      petEl.classList.toggle('hidden', !pet);
      if (!pet) return;

      var spritePath = pickPetSprite(pet.kind, petState.mood);
      var heightRatio = 0.28;
      if (petState.mood === 'rest') {
        if (pet.kind === 'dog') heightRatio = 0.21;
        else if (pet.kind === 'rabbit') heightRatio = 0.22;
        else heightRatio = 0.25;
      }
      var ph = Math.max(20, Math.round(m.doorH * heightRatio));
      var pw = Math.round(ph * (SPRITE_RATIOS[spritePath] || 1));

      petEl.style.left = (petState.fx * 100) + '%';
      petEl.style.top = (petState.fy * 100) + '%';
      petEl.style.width = pw + 'px';
      petEl.style.height = ph + 'px';
      petEl.style.zIndex = String(11 + Math.round(petState.fy * 100));
      petEl.dataset.kind = pet.kind;
      petEl.dataset.activity = petState.mood;
      petEl.classList.toggle('has-scarf', !!pet.scarf);

      var flipWrap = petEl.querySelector('.pet-sprite-flip');
      if (!flipWrap) {
        petEl.innerHTML = '<div class="kairo-floor-shadow"></div>' +
          '<div class="pet-sprite-flip"><img class="kairo-sprite kairo-pet-sprite" src="' + spritePath + '" alt="" draggable="false"></div>' +
          '<span class="pet-scarf" aria-hidden="true"></span>' +
          '<span class="actor-bubble"></span>';
        flipWrap = petEl.querySelector('.pet-sprite-flip');
      }

      var img = flipWrap.querySelector('img.kairo-pet-sprite');
      if (img && img.getAttribute('src') !== spritePath) {
        img.setAttribute('src', spritePath);
      }
      var baseFacing = PET_BASE_FACING[spritePath] || 1;
      flipWrap.classList.toggle('flip-x', petState.facing !== baseFacing);

      var pb = petEl.querySelector('.actor-bubble');
      if (pb) {
        if (petState.bubble) pb.textContent = petState.bubble;
        pb.classList.toggle('show', !!(petState.bubbleShown && petState.bubble));
      }
    }

    function idleDelayFor(kind, mood) {
      if (mood === 'rest') return 9000 + Math.random() * 5000;
      if (kind === 'cat') return 5800 + Math.random() * 3000;
      return 4800 + Math.random() * 3200;
    }

    function stepAI() {
      clearTimeout(arriveTimer);
      if (!isHomeVisible()) {
        scheduleMove(2200);
        return;
      }
      var state = config.getState();
      var pet = state && state.world && state.world.pet;
      if (!pet) {
        scheduleMove(2600);
        return;
      }

      var furnMap = config.getFurnMap ? config.getFurnMap() : null;
      var target = pickInterestTarget(state, pet.kind, petState.fx, petState.fy, furnMap);
      var dx = target.fx - petState.fx;
      var dy = target.fy - petState.fy;
      var distNorm = Math.hypot(dx, dy);

      if (distNorm < 0.04) {
        petState.moving = false;
        petState.mood = target.mood;
        if (config.petEl) config.petEl.style.transition = 'none';
        renderActors();
        showBubbleTemporarily(target.bubble);
        scheduleMove(idleDelayFor(pet.kind, target.mood));
        return;
      }

      var stage = config.stageEl;
      var stageW = (stage && stage.clientWidth) || 640;
      var stageH = (stage && stage.clientHeight) || Math.round(stageW / ROOM_ASPECT);
      var distPx = Math.hypot(dx * stageW, dy * stageH);
      var speed = PET_SPEEDS[pet.kind] || 65;
      var dur = clamp(Math.round(distPx / speed * 1000), 650, 3200);
      var ease = pet.kind === 'rabbit'
        ? 'cubic-bezier(.25,.7,.45,.98)'
        : 'cubic-bezier(.35,.05,.65,.95)';

      if (Math.abs(dx) > 0.005) petState.facing = dx >= 0 ? 1 : -1;
      petState.moving = true;
      petState.mood = 'walk';
      petState.bubbleShown = false;
      clearTimeout(bubbleTimer);
      if (config.petEl) {
        config.petEl.style.transition = 'left ' + dur + 'ms ' + ease + ', top ' + dur + 'ms ' + ease;
      }
      petState.fx = target.fx;
      petState.fy = target.fy;
      renderActors();

      arriveTimer = setTimeout(function () {
        petState.moving = false;
        petState.mood = target.mood;
        renderActors();
        showBubbleTemporarily(target.bubble);
        scheduleMove(idleDelayFor(pet.kind, target.mood));
      }, dur);
    }

    function scheduleMove(delay) {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(stepAI, delay);
    }

    if (config.petEl) {
      config.petEl.addEventListener('click', function (e) {
        e.stopPropagation();
        var state = config.getState();
        var pet = state && state.world && state.world.pet;
        if (!pet) return;
        clearTimeout(arriveTimer);
        clearTimeout(moveTimer);
        petState.moving = false;
        config.petEl.style.transition = 'none';
        var list = PET_LINES[pet.kind] || PET_LINES.cat;
        var line = list[Math.floor(Math.random() * list.length)];
        petState.mood = 'play';
        renderActors();
        showBubbleTemporarily(line.bubble);
        showChat(config.petEl, line.en, line.zh);
        if (config.speak) config.speak(line.en);
        scheduleMove(4800);
      });
    }

    renderActors();
    scheduleMove(2400);

    actorController = {
      refresh: renderActors,
      poke: function () {
        renderActors();
        if (!petState.moving) scheduleMove(2400);
      },
      showChat: showChat,
      destroy: function () {
        clearTimeout(moveTimer);
        clearTimeout(arriveTimer);
        clearTimeout(bubbleTimer);
        clearTimeout(chatTimer);
      }
    };
    return actorController;
  }

  window.WORD_HOUSE_KAIRO = {
    ROOM_ASPECT: ROOM_ASPECT,
    DESK_POS: DESK_POS,
    metrics: metrics,
    clampFreePos: clampFreePos,
    resolvePlacedFreePos: resolvePlacedFreePos,
    itemRenderBox: itemRenderBox,
    deskRenderBox: deskRenderBox,
    itemZIndex: itemZIndex,
    renderSpriteHtml: renderSpriteHtml,
    syncEaselOverlay: syncEaselOverlay,
    renderRoom: renderRoom,
    createActors: createActors
  };
})();
