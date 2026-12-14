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
        fx: Number(clamp(x, 0.045, 0.955).toFixed(4)),
        fy: Number(clamp(y, 0.14, 0.59).toFixed(4))
      };
    }

    if (item && item.isRug) {
      return {
        fx: Number(clamp(x, 0.12, 0.88).toFixed(4)),
        fy: Number(clamp(y, 0.64, 0.94).toFixed(4))
      };
    }

    return {
      fx: Number(clamp(x, 0.045, 0.955).toFixed(4)),
      fy: Number(clamp(y, 0.64, 0.94).toFixed(4))
    };
  }

  /**
   * 兼容早期 v5 预览版（含 gx/gy、side/t/heightRatio 或 slotId），映射回 2D 墙面/地板范围内
   */
  function resolvePlacedFreePos(entry, item, placedInRoom) {
    if (entry && entry.support === 'desk' && item.placement === 'surface' &&
        ['main','study'].includes(entry.room || 'main')) {
      return tableTop({item:'desk', fx:DESK_POS.fx, fy:DESK_POS.fy, room:entry.room}, item, entry.offset);
    }
    if (entry && entry.support && accepts(entry.support, item)) {
      var support = placedInRoom.find(function (p) { return p.item === entry.support; });
      if (support && Number.isFinite(support.fx) && Number.isFinite(support.fy)) {
        return tableTop(support, item, entry.offset);
      }
    }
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
    var ratio = item.spriteRatio || (item.sprite && SPRITE_RATIOS[item.sprite]) || 1.0;
    var group = item.scaleGroup || (item.placement === 'wall' ? 'wall_sm' : 'floor_sm');
    var h;

    if (group === 'rug' || item.isRug) {
      var rw = Math.round(m.width * 0.22);
      return { width: rw, height: Math.round(rw / ratio), isFloorShadow: false };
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

    h *= item.spriteScale || 1;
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

  // Distance from the floor anchor to the top, divided by room height.
  var tops = { f_cozy_nightstand: .424 * .33 * .94 * .81, f_cozy_dresser: .578 * .48 * .95 * .81, f_table: .424 * .42 * .68, f_home_tvstand: .578 * .48 * .52 * .81,
    f_home_drawers: .578 * .48 * .84 * .81 };

  function accepts(id, item) {
    return Object.prototype.hasOwnProperty.call(tops, id) &&
      (item.placement === 'surface' || item.fitsOn === id);
  }

  function tableTop(table, item, offset) {
    var objectH = itemRenderBox(item, 1344, 684).height;
    var rise = table.item === 'desk' ? (table.room === 'study' ? .106 : .122) : tops[table.item];
    offset = Number.isFinite(offset) ? clamp(offset,-.055,.055) : 0;
    return { fx: table.fx + offset, fy: table.fy - rise - .12 * objectH / 684, support: table.item, offset: offset };
  }

  // Calculate forbidden anchor rectangles in stage coordinates. The nearest
  // free point lies at the requested point, an edge or an edge intersection.
  function findLanding(item, x, y, entries, catalog, width, height, roomId) {
    // A cabinet can arrive with an object from a different room.
    // Other furniture in the source room must not block its destination.
    if (roomId) entries = entries.filter(function (p) {
      return (p.room || 'main') === roomId || p.support === item.id;
    });
    var box = itemRenderBox(item, width, height);
    var slot = null;
    if (item.placement === 'surface' || item.fitsOn) {
      var tables = entries.filter(function (p) { return accepts(p.item,item); });
      if (item.placement === 'surface' && (!roomId || roomId === 'main' || roomId === 'study')) {
        tables.push({item:'desk',fx:DESK_POS.fx,fy:DESK_POS.fy,room:roomId});
      }
      tables.forEach(function (table) {
        var center = tableTop(table,item);
        if (Math.abs(x-center.fx) > .085 || Math.abs(y-center.fy) > .105) return;
        var loads = entries.filter(function (p) { return p.support === table.item && p.item !== item.id; });
        var span = table.item === 'desk' ? .075 : table.item === 'f_table' ? .064 : 0;
        if (!span && loads.length) return;
        var limit = Math.max(0,span - box.width / width / 2);
        var offsets = [clamp(x-center.fx,-limit,limit),-limit,limit];
        loads.forEach(function (p) {
          var gap = (box.width + itemRenderBox(catalog[p.item],width,height).width) / (2*width) + .01;
          offsets.push((p.offset || 0)-gap,(p.offset || 0)+gap);
        });
        offsets.forEach(function (offset) {
          if (Math.abs(offset)>limit || loads.some(function (p) {
            return Math.abs(offset-(p.offset || 0)) < (box.width + itemRenderBox(catalog[p.item],width,height).width)/(2*width) + .009;
          })) return;
          var pos = tableTop(table,item,offset);
          if (!slot || Math.hypot(x-pos.fx,y-pos.fy) < Math.hypot(x-slot.fx,y-slot.fy)) slot = pos;
        });
      });
    }
    var wall = item.placement === 'wall', flat = wall || item.isRug;
    var half = box.width / width / 2;
    var top = box.height / height * (flat ? .5 : .88);
    var bottom = box.height / height - top;
    if (item.providesSurface) {
      entries.forEach(function (passenger) {
      if (passenger.support !== item.id) return;
      if (passenger && catalog[passenger.item]) {
        var load = itemRenderBox(catalog[passenger.item],width,height);
        top = Math.max(top, tops[item.id] + load.height / height);
        half = Math.max(half, Math.abs(passenger.offset || 0) + load.width / width / 2);
      }
      });
    }
    var xmin = Math.max(item.isRug ? .12 : .045, half + .025), xmax = 1 - xmin;
    if (slot && (slot.fx < xmin || slot.fx > xmax)) slot = null;
    var ymin = wall ? .135 + top : item.isRug ? .63 + top : .645;
    var ymax = wall ? .59 - bottom : Math.min(.94, .975 - bottom);
    if (xmin > xmax || ymin > ymax) return null;
    var xs = [clamp(x, xmin, xmax)], ys = [clamp(y, ymin, ymax)], blocks = [];
    function avoid(left, upper, right, lower) {
      var a = left - half - .009, b = upper - bottom - .012;
      var c = right + half + .009, d = lower + top + .012;
      if (slot && slot.fx > a && slot.fx < c && slot.fy > b && slot.fy < d) slot = null;
      if (a >= xmax || c <= xmin || b >= ymax || d <= ymin) return;
      blocks.push([a,b,c,d]);
      if (a >= xmin) xs.push(a);
      if (c <= xmax) xs.push(c);
      if (b >= ymin) ys.push(b);
      if (d <= ymax) ys.push(d);
    }
    function obstacle(pos, size, centered) {
      var hw = size.width / (2 * width), h = size.height / height;
      var base = pos.fy + h * (centered ? .5 : .12);
      avoid(pos.fx - hw, base - h, pos.fx + hw, base);
    }
    if (!item.isRug) {
      if (roomId === 'living') avoid(.084,.094,.325,.45);
      else avoid(.105,.11,.305,.42);
      avoid(.475,.13,.525,.23); // clock
      avoid(.788,.19,.914,.625); // door
      avoid(.757,.37,.784,.433); // switch
      if (roomId === 'living') avoid(.393,.264,.607,.638);
      if (roomId === 'study') {
        avoid(.558,.08,.748,.621);
        avoid(.02,.08,.099,.621);
      }
      if (roomId === 'attic') {
        avoid(.02,.13,.105,.40);
        avoid(.916,.13,.98,.40);
      }
      var onDesk = slot && slot.support === "desk";
      if (!onDesk) obstacle(DESK_POS, deskRenderBox(width,height,roomId), false);
      var supportEntry;
      entries.forEach(function (entry) {
        if (slot && slot.support === entry.item) { supportEntry = entry; return; }
        var other = catalog[entry.item];
        if (!other || other.id === item.id || other.isRug || entry.support === item.id) return;
        obstacle(resolvePlacedFreePos(entry,other,entries),
          itemRenderBox(other,width,height), other.placement === 'wall');
      });
      if (slot) return slot;
      if (onDesk) obstacle(DESK_POS, deskRenderBox(width,height,roomId), false);
      if (supportEntry) obstacle(supportEntry, itemRenderBox(catalog[supportEntry.item],width,height), false);
    }
    var best = null, distance = Infinity;
    xs.forEach(function (fx) {
      ys.forEach(function (fy) {
        var cost = Math.pow((fx-x)*width,2) + Math.pow((fy-y)*height,2);
        if (cost >= distance || blocks.some(function (r) {
          return fx > r[0] && fx < r[2] && fy > r[1] && fy < r[3];
        })) return;
        best = {fx:fx, fy:fy};
        distance = cost;
      });
    });
    return best;
  }

  var fixtures = {
    main: { src:'assets/sprites/study_desk.png', zh:'书桌', en:'study desk', ratio:1.074, width:.151 },
    living: { src:'assets/rooms/settee.png', zh:'双人沙发', en:'sofa', ratio:1.64, width:.19 },
    study: { src:'assets/rooms/secretary.png', zh:'写字台', en:'writing desk', ratio:1.213, width:.177 },
    attic: { src:'assets/rooms/trunks.png', zh:'旅行箱', en:'suitcases', ratio:1.604, width:.16 }
  };

  function deskRenderBox(stageW, stageH, roomId) {
    var piece = fixtures[roomId] || fixtures.main;
    var w = stageW * piece.width, h = w / piece.ratio;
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

    // 1. 各房间的固定家具
    var fixture = fixtures[current] || fixtures.main;
    var deskBox = deskRenderBox(stageW, stageH, current);
    var deskEl = document.createElement('div');
    deskEl.className = 'room-prop-desk';
    deskEl.style.left = (DESK_POS.fx * 100) + '%';
    deskEl.style.top = (DESK_POS.fy * 100) + '%';
    deskEl.style.width = deskBox.width + 'px';
    deskEl.style.height = deskBox.height + 'px';
    deskEl.style.zIndex = String(10 + Math.round(DESK_POS.fy * 100));
    deskEl.setAttribute('role', 'button');
    deskEl.tabIndex = 0;
    deskEl.setAttribute('aria-label', fixture.zh + ' ' + fixture.en);
    deskEl.innerHTML = '<div class="kairo-floor-shadow"></div>' +
      '<img class="kairo-sprite" src="' + fixture.src + '" alt="" draggable="false">';
    if (opts.onDeskClick) {
      deskEl.addEventListener('click', function (e) {
        e.stopPropagation();
        opts.onDeskClick(deskEl, fixture);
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
      el.style.zIndex = String(pos.support ? 115 : itemZIndex(item, pos.fy));
      if (item.providesSurface && placedInRoom.some(function (e) { return e.support === item.id; })) {
        el.classList.add('occupied');
      }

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
    return 'assets/sprites/cat_sit.png';
  }

  // 48 × 42 逻辑像素。腿根据实际位移迈步，着地期足端相对地面静止。
  // 左右多留 24 像素，供爪子、毛线球伸出；不扩大按钮命中范围。
  // 同一份像素图用于坐姿、头像和运动时的肩部绘制。
  var scarfRows = [
    '....kk..............',
    '...khrkk............',
    '...khhrrkkk.......kk',
    '..kkrrhhhrrkkkkkkkrk',
    '.khrkddrrhhhhhhhrrdk',
    '.khrrodkdrrrrrrrddk.',
    '..kdddk..kddddddkk..',
    '..krkrdk..kkkkkk....',
    '.khrkrrk............',
    '.krdkhrk............',
    'krgk.krdk...........',
    'kgdk.kggk...........',
    'kkk..krrk...........',
    '.....kdk............'
  ];
  var scarfColors = {k:'#762138',d:'#ab2339',r:'#e64346',h:'#ff8570',g:'#ffdb8a',o:'#ffbd51'};
  function drawScarf(pixel) {
    scarfRows.forEach(function (row,y) {
      row.replace(/([a-z])\1*/g,function (run,key,x) {
        pixel(x,y,run.length,1,scarfColors[key]);
        return run;
      });
    });
  }
  var scarfSvg = '<svg viewBox="0 0 20 14" shape-rendering="crispEdges" aria-hidden="true">';
  drawScarf(function (x,y,w,h,color) {
    scarfSvg += '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="1" fill="'+color+'"/>';
  });
  scarfSvg += '</svg>';

  function paintStride(canvas, body, kind, phase, amplitude, play, dip) {
    if (!body.complete || !body.naturalWidth) return false;
    var c = canvas.getContext('2d');
    var dog = kind === 'dog';
    var wave = Math.sin(phase * 2 * Math.PI);
    var bob = Math.round(Math.abs(wave) * 1.6 * amplitude - (dip || 0));
    var playing = play > 0 && play < 1;
    var crouch = playing ? Math.min(1, play * 6, (1 - play) * 6) : 0;
    var beat = clamp((play - .17) / .66, 0, 1) * 3;
    var stroke = Math.sin((beat % 1) * Math.PI);
    var reach = crouch * (6 + 8 * Math.pow(stroke, 4));
    var shoulder = Math.round(crouch * 4 + reach * .14);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 96, 48);
    c.translate(24, 6);
    c.imageSmoothingEnabled = true;
    function rect(x, y, w, h, color) {
      c.fillStyle = color;
      c.fillRect(Math.round(x), Math.round(y), w, h);
    }
    function leg(front, far) {
      var hip = front ? (dog ? 27 : 29) : (dog ? 10 : 11);
      var p = (phase + (far ? .5 : 0) + (front ? (dog ? .5 : .36) : 0)) % 1;
      var swing = clamp((p - .55) / .45, 0, 1);
      var stride = p < .55 ? 6.6 - 24 * p : -6.6 * Math.cos(swing * Math.PI);
      var bat = front && !far ? reach : 0;
      var x = hip + (far ? -2 : 1) + stride * amplitude + bat;
      var y = (far ? 38 : 40) - Math.sin(Math.PI * swing) * 5 * amplitude - bat * .32;
      var start = 26 - bob + (front ? shoulder : 0);
      var fur = far ? '#ae6335' : dog ? '#efb36c' : '#f7ab56';
      var rim = far ? '#80472c' : '#9d522c';
      var paw = far ? '#d9ac82' : dog ? '#ffd78c' : '#fff5db';
      var bend = (front ? -1 : 1) * (1 + Math.sin(Math.PI * swing) * 2 * amplitude);
      // 沿上腿、腕、足垫逐层画，落脚时四只脚分别承担重量。
      for (var i = 0; i <= 16; i++) {
        var t = i / 16;
        var px = hip + (x - hip) * t + bend * Math.sin(t * Math.PI);
        var py = start + (y - start) * t;
        var r = i < 6 ? 4 : i > 13 ? 2 : 3;
        rect(px - r, py - 1, r * 2, 3, rim);
        rect(px - r + 1, py - 1, r * 2 - 2, 2, i > 14 ? paw : fur);
      }
      // 小圆趾和暗色脚底，抬脚时只在趾尖保留一小块奶油色。
      rect(x - 2, y - 1, 6, 2, rim);
      rect(x - 1, y + 1, 4, 1, rim);
      rect(x - 1, y - 1, 3, 2, paw);
      rect(x + 2, y, 1, 1, far ? '#ce9465' : dog ? '#ffcd80' : '#ffdaae');
      rect(x - 1, y - 2, 3, 1, far ? '#bd7f50' : dog ? '#ffce80' : '#ffcf96');
    }
    leg(false, true);
    leg(true, true);
    rect(9, 28 - bob, 22, 5, '#90492c');
    rect(8, 27 - bob, 22, 5, dog ? '#edaf64' : '#ffdeb0');
    leg(false, false);
    leg(true, false);
    c.save();
    c.transform(1, shoulder / 32, 0, 1, 0, -bob - shoulder * .3);
    // 尾根固定，尾尖跟随步伐轻摆，俯身拍球时摆幅加大。
    var sx = body.naturalWidth / 48, sy = body.naturalHeight / 42;
    var angle = dog ? .16 * Math.sin(phase * 4 * Math.PI) * amplitude
      : .14 * wave * amplitude + .19 * Math.sin(beat * 2 * Math.PI) * crouch;
    c.save();
    var tailW = dog ? 11 : 9, tailH = dog ? 18 : 20;
    c.translate(7, tailH);
    c.rotate(angle);
    c.drawImage(body, 0, 0, sx * tailW, sy * (tailH + 1), -7, -tailH, tailW, tailH + 1);
    c.restore();
    c.drawImage(body, sx * tailW, 0, sx * (48 - tailW), sy * tailH, tailW, 0, 48 - tailW, tailH);
    c.drawImage(body, 0, sy * tailH, sx * 48, sy * (30 - tailH), 0, tailH, 48, 30 - tailH);
    // 在肩部变换内绘制，围巾随步伐和俯身同步。
    if (canvas.closest && canvas.closest('.has-scarf')) {
      if (!dog) {
        drawScarf(function (x,y,w,h,color) { rect(20+x,22+y,w,h,color); });
      } else {
      var nx = 25, ny = 18;
      rect(nx,ny,12,4,'#943548');
      rect(nx,ny,12,2,'#ed6672');
      rect(nx+8,ny+2,3,5,'#bd384f');
      }
    }
    c.restore();
    if (!playing) return;
    // 线球从前爪下滚出，每次拨动后稍滞后回滚，最后收回。
    var roll = Math.pow(Math.sin(Math.max(0, beat - .12) * Math.PI), 4);
    var bx = Math.round(32 + 13 * crouch + 9 * roll);
    var by = 36 - Math.round(roll * 2);
    c.save();
    c.translate(bx, by);
    c.scale(crouch, crouch);
    c.rotate((bx - 32) / 6);
    c.fillStyle = '#8b3941';
    c.beginPath();
    c.arc(0, 0, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ee7360';
    c.beginPath();
    c.arc(0, -.5, 5, 0, Math.PI * 2);
    c.fill();
    for (var j = -3; j <= 3; j += 3) {
      c.strokeStyle = '#ffe4a0';
      c.beginPath();
      c.moveTo(-3, j - 1);
      c.quadraticCurveTo(0, j + 2, 3, j);
      c.stroke();
    }
    c.restore();
  }

  function petDestination(state, map, kind, fx, requested, previous) {
    var room = state.currentRoom || 'main';
    var placed = (state.placed || []).filter(function (p) {
      return (p.room || 'main') === room && map[p.item];
    });
    var choices = placed.filter(function (p) {
      return p.item !== previous && /^f_(rug|cushion|plant|bigplant|fish|piano|cat|easel|sofa|bed|musicbox|tent)$/.test(p.item);
    });
    var key = requested;
    if (!key && choices.length && Math.random() < .72) {
      key = choices[Math.floor(Math.random() * choices.length)].item;
    }
    var obj = placed.find(function (p) { return p.item === key; });
    var item = obj && map[key];
    var pos = obj && resolvePlacedFreePos(obj, item, placed);
    var cozy = key === 'f_rug' || key === 'f_cushion';
    var target = { fx: .34 + Math.random() * .51, fy: .71 + Math.random() * .18, mood: 'sit', itemKey: key };
    if (key === 'desk') {
      target.fx = DESK_POS.fx + .12;
      target.fy = DESK_POS.fy + .04;
      target.facing = -1;
      target.bubble = room === 'attic' ? '🧸' : room === 'living' ? '♥' : '📖';
    } else if (pos) {
      var side = pos.fx < .34 ? 1 : pos.fx > .78 ? -1 : fx < pos.fx ? -1 : 1;
      var box = itemRenderBox(item, 1000, 1000 / ROOM_ASPECT);
      target.fx = pos.fx + (cozy ? 0 : side * (box.width / 2000 + .022));
      target.fy = item.placement === 'wall' ? .74 : pos.fy + (cozy ? .01 : .045);
      target.facing = cozy ? 0 : -side;
      if (cozy) {
        target.mood = 'rest';
        target.lift = key === 'f_cushion' ? box.height * ROOM_ASPECT * .58 / 1000 : 0;
        target.bubble = 'Zzz';
      } else if (/^f_(piano|musicbox|record|home_radio|home_speaker|cozy_drums|cozy_violin|guitar)$/.test(key)) {
        target.mood = 'dance';
        target.bubble = '♫';
      } else {
        target.mood = 'sniff';
        target.bubble = ({ f_plant:'🌿', f_bigplant:'🌿', f_fish:'🐟', f_cat:'🐾', f_easel:'🎨' })[key] || '♡';
      }
    } else if (kind === 'cat' && Math.random() < .45) {
      target.mood = 'play';
    }
    target.fx = clamp(target.fx, .09, .91);
    target.fy = clamp(target.fy, .68, .91);
    if (target.fx < .31 && target.fy < .85 && !cozy) target.fy = .86;
    return target;
  }

  function createActors(config) {
    if (actorController) actorController.destroy();
    var el = config.petEl, stage = config.stageEl, chat = config.chatEl;
    var x = .55, y = .8, facing = 1, mood = 'sit', lift = 0;
    var frame, idle, chatTimer, bubbleTimer, kind, room, activity, clicks = 0;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var walk = new Image();
    el.innerHTML = '<div class="kairo-floor-shadow"></div>' +
      '<div class="pet-sprite-flip"><img class="kairo-sprite kairo-pet-sprite" alt="" draggable="false">' +
      '<canvas width="96" height="48" aria-hidden="true"></canvas>' +
      '<span class="pet-scarf" aria-hidden="true">' + scarfSvg + '</span></div><span class="actor-bubble"></span>';
    var flip = el.querySelector('.pet-sprite-flip');
    var img = flip.querySelector('img');
    var canvas = flip.querySelector('canvas');
    var bubble = el.querySelector('.actor-bubble');

    function visible() {
      return !document.hidden && document.getElementById('screen-home').classList.contains('active');
    }

    function position() {
      el.style.left = (x * 100) + '%';
      el.style.top = ((y - lift) * 100) + '%';
    }

    function pose(next) {
      mood = next;
      var standing = next === 'walk' || next === 'stand' || (next === 'play' && kind === 'cat');
      var sprite = pickPetSprite(kind, standing ? 'walk' : next);
      var h = Math.max(19, Math.round((stage.clientHeight || 320) * (next === 'rest' ? (kind === 'cat' ? .106 : .087) : .116)));
      el.style.width = Math.round(h * (SPRITE_RATIOS[sprite] || 1)) + 'px';
      el.style.height = h + 'px';
      el.dataset.kind = kind;
      el.dataset.activity = next;
      if (img.getAttribute('src') !== sprite) img.setAttribute('src', sprite);
      flip.classList.toggle('flip-x', facing !== PET_BASE_FACING[sprite]);
      var drawing = standing && kind !== 'rabbit' && !reduced.matches && walk.complete && walk.naturalWidth;
      flip.classList.toggle('articulated', !!drawing);
      if (drawing && next === 'stand') paintStride(canvas, walk, kind, 0, 0, 0);
      position();
    }

    function showChat(anchor, en, zh) {
      if (!chat) return;
      var w = stage.clientWidth;
      chat.innerHTML = '<b>' + escapeHtml(en) + '</b><span>' + escapeHtml(zh) + '</span>';
      chat.style.left = clamp(x * w, 75, Math.max(75, w - 75)) + 'px';
      chat.style.top = Math.max(5, (y - lift) * stage.clientHeight - anchor.offsetHeight - 60) + 'px';
      chat.classList.remove('hidden');
      clearTimeout(chatTimer);
      chatTimer = setTimeout(function () { chat.classList.add('hidden'); }, 2200);
    }

    function cancel() {
      cancelAnimationFrame(frame);
      clearTimeout(idle);
      clearTimeout(chatTimer);
      clearTimeout(bubbleTimer);
      if (chat) chat.classList.add('hidden');
      bubble.classList.remove('show');
      activity = null;
    }

    function schedule(ms) {
      clearTimeout(idle);
      idle = setTimeout(function () {
        if (kind && visible() && !stage.closest('.placing')) visit();
        else schedule(1400);
      }, ms);
    }

    // 每个动作只有一个可取消的时钟。中途点击沿用当前坐标，不会跳到旧终点。
    function animate(ms, draw, done) {
      if (reduced.matches) { draw(1); done(); return; }
      var start = performance.now();
      function tick(time) {
        if (!visible()) {
          lift = 0;
          activity = null;
          pose('sit');
          schedule(1300);
          return;
        }
        var t = clamp((time - start) / ms, 0, 1);
        draw(t);
        if (t < 1) frame = requestAnimationFrame(tick);
        else done();
      }
      frame = requestAnimationFrame(tick);
    }

    // 给伸出的爪子和球留出空间，尤其是猫刚走到盆栽或鱼缸旁的情况。
    function playFacing() {
      var state = config.getState(), map = config.getFurnMap();
      var left = x, right = 1 - x;
      function obstacle(cx, cy, width, height) {
        if (cy < y - lift - .05 || cy - height > y - lift) return;
        var gap = Math.abs(cx - x) - width / 2;
        if (cx < x) left = Math.min(left, gap);
        else right = Math.min(right, gap);
      }
      obstacle(DESK_POS.fx, DESK_POS.fy + .04, .16, .28);
      (state.placed || []).forEach(function (p) {
        var item = map[p.item];
        if (!item || item.isRug || item.placement === 'wall' ||
            (p.room || 'main') !== (state.currentRoom || 'main')) return;
        var size = itemRenderBox(item, 1000, 1000 / ROOM_ASPECT);
        obstacle(p.fx, p.fy + .02, size.width / 1000, size.height * ROOM_ASPECT / 1000);
      });
      return Math.min(left, right) > .066 ? facing : left > right ? -1 : 1;
    }

    function settle(target) {
      if (target.mood === 'play') facing = playFacing();
      if (target.facing) facing = target.facing;
      pose('stand');
      var from = lift;
      animate(target.lift ? 390 : 165, function (t) {
        lift = from + ((target.lift || 0) - from) * t + (target.lift ? .042 * Math.sin(Math.PI * t) : 0);
        if (kind !== 'rabbit' && !reduced.matches) {
          paintStride(canvas, walk, kind, 0, 0, 0, Math.sin(Math.PI * t) * 2);
        }
        position();
      }, function () {
        pose(target.mood);
        if (target.bubble) {
          bubble.textContent = target.bubble;
          bubble.classList.add('show');
          bubbleTimer = setTimeout(function () { bubble.classList.remove('show'); }, 1700);
        }
        if (target.mood === 'play' && kind === 'cat') {
          animate(3300, function (t) {
            if (!reduced.matches) paintStride(canvas, walk, kind, 0, 0, t);
          }, function () {
            pose('stand');
            idle = setTimeout(function () { pose('sit'); schedule(1600); }, 260);
          });
        } else {
          schedule(target.mood === 'rest' ? 6600 : 2950 + Math.random() * 1400);
        }
      });
    }

    function travel(target, done) {
      var sx = x, sy = y, from = lift, dx = target.fx - x, dy = target.fy - y;
      var w = stage.clientWidth, h = stage.clientHeight;
      var distance = Math.hypot(dx * w, dy * h);
      if (distance < 1) { done(); return; }
      if (Math.abs(dx) > .005) facing = dx > 0 ? 1 : -1;
      pose('stand');
      var rabbit = kind === 'rabbit';
      var stride = parseFloat(el.style.width) * (rabbit ? .82 : .5);
      var steps = rabbit ? Math.ceil(distance / stride) : distance / stride;
      var ms = Math.max(320, steps * (rabbit ? 460 : kind === 'cat' ? 405 : 320));
      animate(155, function (t) {
        if (!rabbit && !reduced.matches) paintStride(canvas, walk, kind, 0, 0, 0, 3 * (1 - t));
      }, function () {
        pose('walk');
        animate(ms, function (t) {
          // 短暂加减速，步频与路程同步，兔子只在腾空时前进。
          var u = t < .1 ? 5 * t * t : t > .9 ? .9 - 5 * (1 - t) * (1 - t) : t - .05;
          u /= .9;
          var phase = u * steps;
          var hop = 0;
          if (rabbit) {
            var jump = clamp((phase % 1 - .12) / .76, 0, 1);
            hop = Math.sin(jump * Math.PI) * .037;
            u = (Math.floor(phase) + jump) / steps;
          } else if (!reduced.matches) {
            var amplitude = Math.min(1, phase * 3, (steps - phase) * 3);
            paintStride(canvas, walk, kind, phase, amplitude, 0);
          }
          x = sx + dx * u;
          y = sy + dy * u;
          lift = from * Math.max(0, 1 - t * ms / 280) + hop;
          position();
        }, done);
      });
    }

    function visit(key) {
      if (!kind || !visible()) return;
      var state = config.getState();
      var target = petDestination(state, config.getFurnMap(), kind, x, key, activity);
      cancel();
      activity = target.itemKey;
      function approach() { travel(target, function () { settle(target); }); }
      if ((x < .31 && target.fy < .85) || (target.fx < .31 && y < .85)) {
        travel({ fx: .32, fy: .86 }, approach);
      } else approach();
    }

    function releaseFurniture(key) {
      if (!kind || activity !== key) return;
      cancel();
      lift = 0;
      pose('stand');
      schedule(650);
    }

    function greet(e) {
      e.stopPropagation();
      if (!kind) return;
      cancel();
      lift = 0;
      var lines = PET_LINES[kind];
      var index = (clicks++ + (kind === 'cat' ? 1 : 0)) % lines.length;
      var line = lines[index];
      settle({ mood: kind === 'cat' && index ? 'play' : 'dance', lift: lift });
      showChat(el, line.en, line.zh);
      if (config.speak) config.speak(line.en);
    }

    function refresh() {
      var state = config.getState();
      var pet = state.world && state.world.pet;
      el.classList.toggle('hidden', !pet);
      if (!pet) { cancel(); kind = null; return; }
      if (kind !== pet.kind || room !== state.currentRoom ||
          (activity && activity !== 'desk' && !(state.placed || []).some(function (p) {
            return p.item === activity && (p.room || 'main') === (state.currentRoom || 'main');
          }))) {
        cancel();
        kind = pet.kind;
        room = state.currentRoom;
        walk.src = pickPetSprite(kind, 'walk');
        x = .55; y = .8; lift = 0; mood = 'sit';
        schedule(1200);
      }
      el.classList.toggle('has-scarf', !!pet.scarf);
      pose(mood);
    }

    el.addEventListener('click', greet);
    refresh();
    actorController = {
      refresh: refresh, poke: refresh, visit: visit, showChat: showChat,
      releaseFurniture: releaseFurniture,
      destroy: function () { cancel(); el.removeEventListener('click', greet); }
    };
    return actorController;
  }

  window.WORD_HOUSE_KAIRO = {
    scarfSvg: scarfSvg,
    ROOM_ASPECT: ROOM_ASPECT,
    DESK_POS: DESK_POS,
    metrics: metrics,
    findLanding: findLanding,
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
