/* 单词小屋 · 2.5D 开罗像素风等距房间、比例尺网格与角色状态机 */
(function () {
  'use strict';

  var GRID = 8;
  var OUT = '#4B3322';
  var DESK_CELLS = [{ gx: 0, gy: 1 }, { gx: 0, gy: 2 }];
  var DOOR_CELLS = [{ gx: 6, gy: 0 }, { gx: 7, gy: 0 }];

  var THEMES = {
    cream: { wallL: '#FFF3D6', wallR: '#F5E4BE', stripe: '#EAD4A8', floorA: '#E5BC87', floorB: '#D8AC75', grass: '#8BC36A', grassDark: '#73AB53' },
    mint:  { wallL: '#E4F6EC', wallR: '#CFEBD9', stripe: '#B8DEC7', floorA: '#DFBE92', floorB: '#D0AC7E', grass: '#88C478', grassDark: '#6CA85E' },
    pink:  { wallL: '#FFE9F0', wallR: '#F8D4E0', stripe: '#ECBECE', floorA: '#E8C398', floorB: '#DAB184', grass: '#92C772', grassDark: '#75AD57' }
  };

  /* ---------------- 等距投影与房间几何 ---------------- */
  function computeMetrics(width, height) {
    var w = Math.max(280, width || 360);
    var h = Math.max(240, height || 280);
    var ux = Math.min(w * 0.048, h * 0.088);
    var uy = ux * 0.51;
    var wallH = Math.round(ux * 3.15);
    var doorH = Math.round(wallH * 0.80);
    var sillH = Math.round(wallH * 0.48);
    var ox = w * 0.50;
    var oy = Math.max(wallH + 14, h * 0.34);
    if (oy + GRID * 2 * uy + ux * 1.4 > h) {
      ux = Math.max(12, (h - wallH - 22) / (GRID * 1.02 + 1.4));
      uy = ux * 0.51;
      wallH = Math.round(ux * 3.15);
      doorH = Math.round(wallH * 0.80);
      sillH = Math.round(wallH * 0.48);
      oy = wallH + 12;
    }
    return {
      width: w, height: h, ux: ux, uy: uy,
      ox: ox, oy: oy, wallH: wallH, doorH: doorH, sillH: sillH
    };
  }

  function gridToScreen(gx, gy, m) {
    return {
      x: m.ox + (gx - gy) * m.ux,
      y: m.oy + (gx + gy) * m.uy
    };
  }

  function screenToGrid(px, py, m) {
    var dx = (px - m.ox) / m.ux;
    var dy = (py - m.oy) / m.uy;
    return {
      gx: (dx + dy) / 2,
      gy: (dy - dx) / 2
    };
  }

  /* ---------------- 墙面与桌面插槽 ---------------- */
  function wallSlots(m) {
    // 左墙避开窗户 (gy: 3.3..5.2) 和 WALL CLOCK (gy: 1.1)
    // 右墙避开门 (gx: 5.5..7.5)
    var defs = [
      { id: 'L0', wall: 'left', gy: 2.1, yRatio: 0.46 },
      { id: 'L1', wall: 'left', gy: 6.2, yRatio: 0.46 },
      { id: 'L2', wall: 'left', gy: 7.1, yRatio: 0.52 },
      { id: 'L3', wall: 'left', gy: 0.9, yRatio: 0.58 },
      { id: 'R0', wall: 'right', gx: 1.3, yRatio: 0.46 },
      { id: 'R1', wall: 'right', gx: 2.8, yRatio: 0.46 },
      { id: 'R2', wall: 'right', gx: 4.3, yRatio: 0.46 },
      { id: 'R3', wall: 'right', gx: 6.5, yRatio: 0.17 } // 门上方横额位
    ];
    return defs.map(function (d) {
      var pt = d.wall === 'left' ? gridToScreen(0, d.gy, m) : gridToScreen(d.gx, 0, m);
      return {
        id: d.id,
        wall: d.wall,
        gx: d.gx || 0,
        gy: d.gy || 0,
        x: pt.x,
        y: pt.y - m.wallH * (1 - d.yRatio)
      };
    });
  }

  function surfaceSlots(m, placedList) {
    var slots = [];
    // 常驻学习书桌 (0,1) 与 (0,2) 两个桌面插槽
    var d0 = gridToScreen(0.55, 1.45, m);
    var d1 = gridToScreen(0.55, 2.35, m);
    slots.push({ id: 'desk-0', host: 'desk', slot: 0, x: d0.x, y: d0.y - m.ux * 0.72, z: 22 });
    slots.push({ id: 'desk-1', host: 'desk', slot: 1, x: d1.x, y: d1.y - m.ux * 0.72, z: 23 });
    // 已摆放的小圆桌 f_table 提供 1 个桌面插槽
    (placedList || []).forEach(function (p) {
      if (p.item === 'f_table' && Number.isInteger(p.gx) && Number.isInteger(p.gy)) {
        var tp = gridToScreen(p.gx + 1, p.gy + 0.5, m);
        slots.push({
          id: 'table-0',
          host: 'f_table',
          slot: 0,
          x: tp.x,
          y: tp.y - m.ux * 0.76,
          z: 20 + (p.gx + p.gy) * 2 + 2
        });
      }
    });
    return slots;
  }

  /* ---------------- 严格比例尺换算 ---------------- */
  function itemRenderBox(item, m) {
    var ux = m.ux, uy = m.uy, Hdoor = m.doorH, Hwall = m.wallH;
    var g = item.scaleGroup || 'floor_sm';
    if (g === 'rug') {
      return { width: Math.round(ux * 3.85), height: Math.round(uy * 3.85), shadow: false };
    }
    if (g === 'surface') {
      var sh = Math.round(Hdoor * 0.22);
      return { width: sh, height: sh, shadow: true };
    }
    if (g === 'floor_sm') {
      var fh = Math.round(Hdoor * 0.32); // 严格 <= 1/3 门高
      return { width: fh, height: fh, shadow: true };
    }
    if (g === 'floor_md') {
      var mw = Math.round(ux * 2.55); // 占 2 格宽度
      var mh = Math.round(Hwall * 0.50); // 高度与窗台齐平
      return { width: Math.max(mw, mh), height: mh, shadow: true };
    }
    if (g === 'floor_lg') {
      var lh = Math.round(Hwall * 0.65); // 严格 <= 2/3 墙面
      return { width: Math.round(ux * 3.35), height: lh, shadow: true };
    }
    if (g === 'wall_md') {
      return { width: Math.round(ux * 2.05), height: Math.round(Hwall * 0.34), shadow: false };
    }
    // wall_sm
    return { width: Math.round(ux * 1.25), height: Math.round(Hwall * 0.32), shadow: false };
  }

  /* ---------------- 网格占用检测与吸附 ---------------- */
  function cellBlocked(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) return true;
    for (var i = 0; i < DESK_CELLS.length; i++) {
      if (DESK_CELLS[i].gx === gx && DESK_CELLS[i].gy === gy) return true;
    }
    for (var j = 0; j < DOOR_CELLS.length; j++) {
      if (DOOR_CELLS[j].gx === gx && DOOR_CELLS[j].gy === gy) return true;
    }
    return false;
  }

  function buildFloorOccupancy(placedList, furnMap, ignoreItemId, forRug) {
    var occ = {};
    (placedList || []).forEach(function (p) {
      if (p.item === ignoreItemId) return;
      var item = furnMap[p.item];
      if (!item || item.placement !== 'floor') return;
      if (Boolean(item.isRug) !== Boolean(forRug)) return;
      if (!Number.isInteger(p.gx) || !Number.isInteger(p.gy)) return;
      var gs = item.gridSize || [1, 1];
      for (var dx = 0; dx < gs[0]; dx++) {
        for (var dy = 0; dy < gs[1]; dy++) {
          occ[(p.gx + dx) + ',' + (p.gy + dy)] = p.item;
        }
      }
    });
    return occ;
  }

  function canPlaceFloorAt(item, gx, gy, placedList, furnMap, ignoreItemId) {
    var gs = item.gridSize || [1, 1];
    if (gx < 0 || gy < 0 || gx + gs[0] > GRID || gy + gs[1] > GRID) return false;
    var occ = buildFloorOccupancy(placedList, furnMap, ignoreItemId, !!item.isRug);
    for (var dx = 0; dx < gs[0]; dx++) {
      for (var dy = 0; dy < gs[1]; dy++) {
        var cx = gx + dx, cy = gy + dy;
        if (!item.isRug && cellBlocked(cx, cy)) return false;
        if (item.isRug && (cx === 0 && (cy === 1 || cy === 2))) return false;
        if (occ[cx + ',' + cy]) return false;
      }
    }
    return true;
  }

  function findFreeFloorCell(item, placedList, furnMap, ignoreItemId) {
    var gs = item.gridSize || [1, 1];
    for (var gy = 1; gy <= GRID - gs[1]; gy++) {
      for (var gx = 1; gx <= GRID - gs[0]; gx++) {
        if (canPlaceFloorAt(item, gx, gy, placedList, furnMap, ignoreItemId)) {
          return { gx: gx, gy: gy };
        }
      }
    }
    for (var y = 0; y <= GRID - gs[1]; y++) {
      for (var x = 0; x <= GRID - gs[0]; x++) {
        if (canPlaceFloorAt(item, x, y, placedList, furnMap, ignoreItemId)) {
          return { gx: x, gy: y };
        }
      }
    }
    return null;
  }

  function snapPlacement(item, screenX, screenY, m, placedList, furnMap, ignoreItemId) {
    var placeType = item.placement || 'floor';
    if (placeType === 'wall') {
      var slots = wallSlots(m);
      var used = {};
      (placedList || []).forEach(function (p) {
        if (p.item !== ignoreItemId && p.slotId) used[p.slotId] = true;
      });
      var best = null, bestDist = Infinity;
      slots.forEach(function (s) {
        var d = Math.hypot(screenX - s.x, screenY - s.y);
        if (!used[s.id] && d < bestDist) { bestDist = d; best = s; }
      });
      if (!best) return null;
      return { valid: true, placement: 'wall', slotId: best.id, wall: best.wall, x: best.x, y: best.y };
    }

    if (placeType === 'surface') {
      var sSlots = surfaceSlots(m, placedList);
      var sUsed = {};
      (placedList || []).forEach(function (p) {
        if (p.item !== ignoreItemId && p.host && p.slot !== undefined) {
          sUsed[p.host + '-' + p.slot] = true;
        }
      });
      var sBest = null, sDist = Infinity;
      sSlots.forEach(function (s) {
        var d = Math.hypot(screenX - s.x, screenY - s.y);
        if (!sUsed[s.id] && d < sDist) { sDist = d; sBest = s; }
      });
      if (!sBest) return null;
      return {
        valid: true, placement: 'surface', host: sBest.host, slot: sBest.slot,
        x: sBest.x, y: sBest.y, z: sBest.z
      };
    }

    // 地面网格吸附
    var gs = item.gridSize || [1, 1];
    var raw = screenToGrid(screenX, screenY, m);
    var targetGx = Math.max(0, Math.min(GRID - gs[0], Math.floor(raw.gx - (gs[0] - 1) * 0.5)));
    var targetGy = Math.max(0, Math.min(GRID - gs[1], Math.floor(raw.gy - (gs[1] - 1) * 0.5)));
    var directValid = canPlaceFloorAt(item, targetGx, targetGy, placedList, furnMap, ignoreItemId);
    if (directValid) {
      return { valid: true, placement: 'floor', gx: targetGx, gy: targetGy };
    }
    // 找距离指针最近的合法格子
    var nearest = null, minD = Infinity;
    for (var gy = 0; gy <= GRID - gs[1]; gy++) {
      for (var gx = 0; gx <= GRID - gs[0]; gx++) {
        if (!canPlaceFloorAt(item, gx, gy, placedList, furnMap, ignoreItemId)) continue;
        var pt = gridToScreen(gx + gs[0] * 0.5, gy + gs[1] * 0.5, m);
        var dist = Math.hypot(screenX - pt.x, screenY - pt.y);
        if (dist < minD) { minD = dist; nearest = { gx: gx, gy: gy }; }
      }
    }
    return {
      valid: false,
      placement: 'floor',
      gx: targetGx,
      gy: targetGy,
      fallback: nearest
    };
  }

  function placementScreenPos(placed, item, m, placedList) {
    if (item.placement === 'wall') {
      var slots = wallSlots(m);
      var found = slots.find(function (s) { return s.id === placed.slotId; }) || slots[0];
      return { x: found.x, y: found.y, z: 4, wall: found.wall };
    }
    if (item.placement === 'surface') {
      var sSlots = surfaceSlots(m, placedList);
      var sf = sSlots.find(function (s) { return s.host === placed.host && s.slot === placed.slot; }) || sSlots[0];
      return sf ? { x: sf.x, y: sf.y, z: sf.z } : { x: m.ox, y: m.oy, z: 22 };
    }
    var gs = item.gridSize || [1, 1];
    var gx = Number.isInteger(placed.gx) ? placed.gx : 3;
    var gy = Number.isInteger(placed.gy) ? placed.gy : 3;
    var center = gridToScreen(gx + gs[0] * 0.5, gy + gs[1] * 0.5, m);
    var z = item.isRug ? 2 : 10 + (gx + gs[0] - 1 + gy + gs[1] - 1) * 2;
    return { x: center.x, y: center.y + m.uy * 0.25, z: z };
  }

  /* ---------------- 2.5D 等距木屋与像素庭院渲染 ---------------- */
  function buildStageSvg(m, themeId, sky, lights, houseName) {
    var th = THEMES[themeId] || THEMES.cream;
    var top = gridToScreen(0, 0, m);
    var right = gridToScreen(GRID, 0, m);
    var bottom = gridToScreen(GRID, GRID, m);
    var left = gridToScreen(0, GRID, m);
    var wh = m.wallH;

    // 屋外天空与草地颜色（夜间偏柔暗）
    var grassA = sky === 'night' ? '#4C7441' : (sky === 'sunset' ? '#7AA658' : th.grass);
    var grassB = sky === 'night' ? '#3E6034' : (sky === 'sunset' ? '#678F47' : th.grassDark);
    var wallL = sky === 'night' && !lights ? '#B7A98E' : th.wallL;
    var wallR = sky === 'night' && !lights ? '#A4967B' : th.wallR;

    var parts = [];
    parts.push('<svg class="iso-stage-svg" viewBox="0 0 ' + m.width + ' ' + m.height + '" shape-rendering="crispEdges" aria-hidden="true">');

    // 屋外像素庭院草地
    parts.push('<rect x="0" y="0" width="' + m.width + '" height="' + m.height + '" fill="' + grassA + '"/>');
    // 像素草丛纹理点
    for (var gi = 0; gi < 22; gi++) {
      var gpx = Math.round(((gi * 97) % 100) / 100 * m.width);
      var gpy = Math.round(((gi * 53 + 17) % 100) / 100 * m.height);
      parts.push('<rect x="' + gpx + '" y="' + gpy + '" width="8" height="4" fill="' + grassB + '"/>');
      if (gi % 3 === 0) parts.push('<rect x="' + (gpx + 2) + '" y="' + (gpy - 3) + '" width="4" height="4" fill="#FFE066"/>');
    }

    // 庭院右侧小树灌木与门口石板路径
    var doorFront = gridToScreen(6.5, 8.8, m);
    parts.push('<polygon points="' +
      (right.x - 16) + ',' + (right.y + 8) + ' ' +
      (right.x + 28) + ',' + (right.y + 30) + ' ' +
      (bottom.x + 42) + ',' + (bottom.y + 24) + ' ' +
      (bottom.x + 8) + ',' + (bottom.y + 4) +
      '" fill="#D5C6A8" stroke="' + OUT + '" stroke-width="2"/>');

    // 屋外左/右两棵像素小树与灌木
    var treeL = { x: Math.max(24, left.x - m.ux * 1.4), y: left.y - m.uy * 1.5 };
    var treeR = { x: Math.min(m.width - 28, right.x + m.ux * 1.5), y: right.y - m.uy * 1.2 };
    [treeL, treeR].forEach(function (tr) {
      parts.push('<rect x="' + (tr.x - 5) + '" y="' + (tr.y + 8) + '" width="10" height="14" fill="#8B5A3C" stroke="' + OUT + '" stroke-width="2"/>');
      parts.push('<rect x="' + (tr.x - 16) + '" y="' + (tr.y - 12) + '" width="32" height="22" rx="4" fill="#5D9E4A" stroke="' + OUT + '" stroke-width="2"/>');
      parts.push('<rect x="' + (tr.x - 10) + '" y="' + (tr.y - 18) + '" width="20" height="10" fill="#77BC5E" stroke="' + OUT + '" stroke-width="2"/>');
    });

    // 半切角木屋底座厚度（前左、前右木墙断面）
    var drop = Math.round(m.uy * 1.15);
    parts.push('<polygon points="' + left.x + ',' + left.y + ' ' + bottom.x + ',' + bottom.y + ' ' + bottom.x + ',' + (bottom.y + drop) + ' ' + left.x + ',' + (left.y + drop) + '" fill="#9B6741" stroke="' + OUT + '" stroke-width="2"/>');
    parts.push('<polygon points="' + bottom.x + ',' + bottom.y + ' ' + right.x + ',' + right.y + ' ' + right.x + ',' + (right.y + drop) + ' ' + bottom.x + ',' + (bottom.y + drop) + '" fill="#7E5130" stroke="' + OUT + '" stroke-width="2"/>');

    // 前侧入口木台阶（靠近右下门沿）
    var stA = gridToScreen(5.6, 8.0, m);
    var stB = gridToScreen(7.3, 8.0, m);
    parts.push('<polygon points="' + stA.x + ',' + (stA.y + 2) + ' ' + stB.x + ',' + (stB.y + 2) + ' ' + (stB.x + 10) + ',' + (stB.y + 12) + ' ' + (stA.x + 10) + ',' + (stA.y + 12) + '" fill="#C8935B" stroke="' + OUT + '" stroke-width="2"/>');

    // 8x8 菱形像素木地板
    for (var gy = 0; gy < GRID; gy++) {
      for (var gx = 0; gx < GRID; gx++) {
        var c0 = gridToScreen(gx, gy, m);
        var c1 = gridToScreen(gx + 1, gy, m);
        var c2 = gridToScreen(gx + 1, gy + 1, m);
        var c3 = gridToScreen(gx, gy + 1, m);
        var fill = (gx + gy) % 2 === 0 ? th.floorA : th.floorB;
        parts.push('<polygon points="' + c0.x + ',' + c0.y + ' ' + c1.x + ',' + c1.y + ' ' + c2.x + ',' + c2.y + ' ' + c3.x + ',' + c3.y + '" fill="' + fill + '" stroke="#C2915E" stroke-width="0.7"/>');
      }
    }
    // 地板外轮廓
    parts.push('<polygon points="' + top.x + ',' + top.y + ' ' + right.x + ',' + right.y + ' ' + bottom.x + ',' + bottom.y + ' ' + left.x + ',' + left.y + '" fill="none" stroke="' + OUT + '" stroke-width="2"/>');

    // 左后墙与右后墙
    parts.push('<polygon points="' + left.x + ',' + left.y + ' ' + top.x + ',' + top.y + ' ' + top.x + ',' + (top.y - wh) + ' ' + left.x + ',' + (left.y - wh) + '" fill="' + wallL + '" stroke="' + OUT + '" stroke-width="2"/>');
    parts.push('<polygon points="' + top.x + ',' + top.y + ' ' + right.x + ',' + right.y + ' ' + right.x + ',' + (right.y - wh) + ' ' + top.x + ',' + (top.y - wh) + '" fill="' + wallR + '" stroke="' + OUT + '" stroke-width="2"/>');

    // 后墙顶沿厚木梁（45° 半切角屋檐边）
    var beamH = Math.max(5, Math.round(m.uy * 0.55));
    parts.push('<polygon points="' + left.x + ',' + (left.y - wh) + ' ' + top.x + ',' + (top.y - wh) + ' ' + top.x + ',' + (top.y - wh - beamH) + ' ' + left.x + ',' + (left.y - wh - beamH) + '" fill="#8C5B39" stroke="' + OUT + '" stroke-width="2"/>');
    parts.push('<polygon points="' + top.x + ',' + (top.y - wh) + ' ' + right.x + ',' + (right.y - wh) + ' ' + right.x + ',' + (right.y - wh - beamH) + ' ' + top.x + ',' + (top.y - wh - beamH) + '" fill="#73482B" stroke="' + OUT + '" stroke-width="2"/>');

    // 踢脚线
    var sk = Math.max(4, Math.round(m.uy * 0.5));
    parts.push('<polygon points="' + left.x + ',' + left.y + ' ' + top.x + ',' + top.y + ' ' + top.x + ',' + (top.y - sk) + ' ' + left.x + ',' + (left.y - sk) + '" fill="#B57E4E" stroke="' + OUT + '" stroke-width="1.2"/>');
    parts.push('<polygon points="' + top.x + ',' + top.y + ' ' + right.x + ',' + right.y + ' ' + right.x + ',' + (right.y - sk) + ' ' + top.x + ',' + (top.y - sk) + '" fill="#9F6B40" stroke="' + OUT + '" stroke-width="1.2"/>');

    // 常驻靠墙学习书桌 (0,1)-(0,2)
    var dk0 = gridToScreen(0.1, 1.05, m);
    var dk1 = gridToScreen(0.95, 1.05, m);
    var dk2 = gridToScreen(0.95, 2.85, m);
    var dk3 = gridToScreen(0.1, 2.85, m);
    var dh = Math.round(m.ux * 0.72);
    // 桌腿
    parts.push('<rect x="' + (dk1.x - 3) + '" y="' + (dk1.y - dh) + '" width="4" height="' + dh + '" fill="#7D4F30" stroke="' + OUT + '" stroke-width="1.5"/>');
    parts.push('<rect x="' + (dk2.x - 3) + '" y="' + (dk2.y - dh) + '" width="4" height="' + dh + '" fill="#7D4F30" stroke="' + OUT + '" stroke-width="1.5"/>');
    parts.push('<rect x="' + (dk3.x - 2) + '" y="' + (dk3.y - dh) + '" width="4" height="' + dh + '" fill="#6A4024" stroke="' + OUT + '" stroke-width="1.5"/>');
    // 书桌台面
    parts.push('<polygon points="' +
      dk0.x + ',' + (dk0.y - dh) + ' ' +
      dk1.x + ',' + (dk1.y - dh) + ' ' +
      dk2.x + ',' + (dk2.y - dh) + ' ' +
      dk3.x + ',' + (dk3.y - dh) +
      '" fill="#D59B62" stroke="' + OUT + '" stroke-width="2"/>');
    // 书桌前侧立面
    parts.push('<polygon points="' +
      dk3.x + ',' + (dk3.y - dh) + ' ' +
      dk2.x + ',' + (dk2.y - dh) + ' ' +
      dk2.x + ',' + (dk2.y - dh + 7) + ' ' +
      dk3.x + ',' + (dk3.y - dh + 7) +
      '" fill="#B77B46" stroke="' + OUT + '" stroke-width="1.5"/>');
    // 书桌上的小本子与笔筒
    var nb = gridToScreen(0.55, 1.9, m);
    parts.push('<rect x="' + (nb.x - 7) + '" y="' + (nb.y - dh - 4) + '" width="12" height="7" fill="#FFF8E7" stroke="' + OUT + '" stroke-width="1.5"/>');
    parts.push('<rect x="' + (nb.x - 1) + '" y="' + (nb.y - dh - 4) + '" width="2" height="7" fill="#D5B88E"/>');

    parts.push('</svg>');
    return parts.join('');
  }

  function positionFixedProps(m) {
    // 定位左墙窗户、时钟，右墙门、门牌、开关，以及顶沿串灯
    var winEl = document.getElementById('window');
    if (winEl) {
      var wPt = gridToScreen(0, 4.35, m);
      var wW = Math.round(m.ux * 2.25);
      var wH = Math.round(m.wallH * 0.44);
      winEl.style.left = (wPt.x - wW * 0.45) + 'px';
      winEl.style.top = (wPt.y - m.sillH - wH) + 'px';
      winEl.style.width = wW + 'px';
      winEl.style.height = wH + 'px';
    }
    var clkEl = document.getElementById('wallClock');
    if (clkEl) {
      var cPt = gridToScreen(0, 1.15, m);
      var cSize = Math.max(20, Math.round(m.ux * 1.1));
      clkEl.style.left = (cPt.x - cSize * 0.5) + 'px';
      clkEl.style.top = (cPt.y - m.wallH * 0.80) + 'px';
      clkEl.style.width = cSize + 'px';
      clkEl.style.height = cSize + 'px';
    }
    var doorEl = document.getElementById('door');
    var signEl = document.getElementById('doorSign');
    if (doorEl) {
      var dPt = gridToScreen(6.5, 0, m);
      var dW = Math.round(m.ux * 1.75);
      var dH = m.doorH;
      doorEl.style.left = (dPt.x - dW * 0.5) + 'px';
      doorEl.style.top = (dPt.y - dH) + 'px';
      doorEl.style.width = dW + 'px';
      doorEl.style.height = dH + 'px';
      if (signEl) {
        signEl.style.left = dPt.x + 'px';
        signEl.style.top = (dPt.y - dH * 0.84) + 'px';
      }
    }
    var swEl = document.getElementById('lightSwitch');
    if (swEl) {
      var sPt = gridToScreen(5.2, 0, m);
      swEl.style.left = sPt.x + 'px';
      swEl.style.top = (sPt.y - m.doorH * 0.48) + 'px';
    }
    var slEl = document.getElementById('stringLights');
    if (slEl) {
      var top = gridToScreen(0, 0, m);
      var lPt = gridToScreen(0, 7.6, m);
      var rPt = gridToScreen(7.6, 0, m);
      slEl.style.left = lPt.x + 'px';
      slEl.style.top = (top.y - m.wallH - 4) + 'px';
      slEl.style.width = (rPt.x - lPt.x) + 'px';
    }
  }

  /* ---------------- 统一开罗像素风 SVG 精灵库 ---------------- */
  function px(x, y, w, h, fill, stroke) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + fill + '"' +
      (stroke ? ' stroke="' + OUT + '" stroke-width="' + stroke + '"' : '') + '/>';
  }

  function svgWrap(vbW, vbH, body) {
    return '<svg class="pixel-sprite" viewBox="0 0 ' + vbW + ' ' + vbH + '" shape-rendering="crispEdges" aria-hidden="true">' + body + '</svg>';
  }

  var SPRITES = {
    /* 墙面挂饰 */
    f_picture: function () {
      return svgWrap(24, 24, px(2, 3, 20, 18, '#B87B49', 1.5) + px(4, 5, 16, 14, '#A9D6F5') + px(15, 6, 4, 4, '#FFD65A') + px(4, 13, 16, 6, '#76B85C') + px(8, 10, 6, 4, '#599646'));
    },
    f_stars: function () {
      return svgWrap(24, 24, px(11, 2, 2, 6, '#8B6B4D') + px(9, 8, 6, 6, '#FFE066', 1.2) + px(4, 14, 5, 5, '#FFF099', 1.2) + px(15, 15, 4, 4, '#FFD65A', 1.2));
    },
    f_moon: function () {
      return svgWrap(24, 24, px(11, 2, 2, 4, '#8B6B4D') + px(7, 6, 10, 12, '#FFE066', 1.5) + px(12, 8, 6, 8, '#FFF8DC'));
    },
    f_butterfly: function () {
      return svgWrap(24, 24, px(3, 4, 18, 16, '#FFF7E4', 1.5) + px(6, 7, 5, 5, '#68B4E8', 1) + px(13, 7, 5, 5, '#68B4E8', 1) + px(7, 13, 4, 4, '#F5A664', 1) + px(13, 13, 4, 4, '#F5A664', 1) + px(11, 7, 2, 10, OUT));
    },
    f_map: function () {
      return svgWrap(32, 22, px(2, 2, 28, 18, '#EED7A8', 1.5) + px(4, 4, 24, 14, '#8AC8E8') + px(6, 6, 7, 6, '#87C268') + px(17, 5, 8, 8, '#95CC72') + px(15, 13, 5, 4, '#87C268'));
    },
    f_photo: function () {
      return svgWrap(32, 22, px(2, 5, 28, 2, '#7D5436') + px(4, 6, 7, 10, '#FFFDF8', 1.2) + px(5, 7, 5, 6, '#F295A9') + px(13, 7, 7, 10, '#FFFDF8', 1.2) + px(14, 8, 5, 6, '#80C2E6') + px(22, 6, 7, 10, '#FFFDF8', 1.2) + px(23, 7, 5, 6, '#A3D175'));
    },
    f_shelf: function () {
      return svgWrap(32, 22, px(2, 14, 28, 4, '#A97045', 1.5) + px(5, 5, 4, 9, '#E36B6B', 1) + px(9, 4, 4, 10, '#5FA7D8', 1) + px(13, 6, 4, 8, '#F2C14E', 1) + px(21, 7, 5, 7, '#7AC272', 1));
    },
    f_cloud: function () {
      return svgWrap(24, 24, px(5, 10, 14, 7, '#FFFFFF', 1.5) + px(8, 7, 8, 6, '#FFFFFF', 1.5) + px(8, 17, 2, 3, '#FFE066') + px(14, 17, 2, 3, '#FFE066'));
    },
    f_garland: function () {
      return svgWrap(24, 24, px(2, 7, 20, 2, '#6BA35A') + px(4, 8, 5, 5, '#F59BB8', 1.2) + px(10, 10, 5, 5, '#FFE066', 1.2) + px(16, 8, 5, 5, '#F59BB8', 1.2));
    },
    f_mirror: function () {
      return svgWrap(24, 24, px(6, 3, 12, 18, '#B87B49', 1.5) + px(8, 5, 8, 14, '#CBEAF7') + px(9, 6, 2, 9, '#FFFFFF'));
    },
    f_boat: function () {
      return svgWrap(24, 24, px(11, 4, 2, 11, '#7D5436') + px(12, 5, 7, 8, '#FFFDF8', 1.2) + px(6, 7, 5, 6, '#F27D6B', 1.2) + px(4, 15, 16, 5, '#A97045', 1.5));
    },
    f_flag: function () {
      return svgWrap(32, 22, px(2, 4, 28, 2, OUT) + px(4, 6, 5, 9, '#E86A6A', 1.2) + px(11, 6, 5, 9, '#F3C14E', 1.2) + px(18, 6, 5, 9, '#6CB8D8', 1.2) + px(25, 6, 5, 9, '#88C46D', 1.2));
    },
    f_record: function () {
      return svgWrap(24, 24, px(4, 4, 16, 16, '#3B3F54', 1.5) + px(9, 9, 6, 6, '#E86A6A', 1) + px(11, 11, 2, 2, '#FFFDF8'));
    },

    /* 桌面摆件 */
    f_cactus: function () {
      return svgWrap(24, 24, px(7, 15, 10, 7, '#D47F4E', 1.5) + px(10, 5, 4, 10, '#6AB55B', 1.5) + px(6, 8, 4, 4, '#6AB55B', 1.2) + px(14, 7, 4, 4, '#6AB55B', 1.2) + px(11, 3, 2, 2, '#FF7FA0'));
    },
    f_books: function () {
      return svgWrap(24, 24, px(4, 16, 16, 5, '#5FA7D8', 1.5) + px(5, 11, 14, 5, '#F2C14E', 1.5) + px(6, 6, 12, 5, '#E36B6B', 1.5));
    },
    f_musicbox: function () {
      return svgWrap(24, 24, px(4, 10, 16, 11, '#D38B5A', 1.5) + px(6, 6, 12, 4, '#E8B584', 1.2) + px(10, 13, 4, 4, '#FFE066'));
    },
    f_lamp: function () {
      return svgWrap(24, 24, px(6, 5, 12, 8, '#FFE38E', 1.5) + px(11, 13, 2, 5, '#9B6741') + px(7, 18, 10, 4, '#B87B49', 1.5));
    },
    f_nightlight: function () {
      return svgWrap(24, 24, px(6, 4, 12, 12, '#7D68C4', 1.5) + px(9, 7, 2, 2, '#FFE066') + px(13, 10, 2, 2, '#FFE066') + px(7, 16, 10, 5, '#554B88', 1.5));
    },
    f_fish: function () {
      return svgWrap(24, 24, px(4, 5, 16, 15, '#A7E4F8', 1.5) + px(4, 17, 16, 3, '#E8C589') + px(7, 10, 5, 4, '#F58A42', 1) + px(13, 12, 4, 3, '#FFD15C', 1));
    },

    /* 1x1 地面小型家具 */
    f_cushion: function () {
      return svgWrap(24, 24, px(4, 12, 16, 8, '#F6C85F', 1.5) + px(6, 10, 12, 4, '#FFE08A', 1.2));
    },
    f_plant: function () {
      return svgWrap(24, 24, px(8, 14, 8, 8, '#C9754A', 1.5) + px(6, 8, 5, 6, '#65B257', 1.2) + px(13, 8, 5, 6, '#65B257', 1.2) + px(9, 4, 6, 8, '#7DC96E', 1.2));
    },
    f_ball: function () {
      return svgWrap(24, 24, px(6, 8, 12, 12, '#FFFDF8', 1.5) + px(10, 11, 4, 4, '#3B4259') + px(7, 14, 3, 3, '#3B4259') + px(14, 14, 3, 3, '#3B4259'));
    },
    f_balloon: function () {
      return svgWrap(24, 24, px(11, 13, 2, 9, '#8B6B4D') + px(7, 3, 10, 11, '#F26B7A', 1.5) + px(9, 5, 3, 3, '#FFA9B3'));
    },
    f_slippers: function () {
      return svgWrap(24, 24, px(4, 12, 7, 9, '#F39CB5', 1.5) + px(13, 12, 7, 9, '#F39CB5', 1.5) + px(5, 13, 5, 3, '#FFF8EC') + px(14, 13, 5, 3, '#FFF8EC'));
    },
    f_basket: function () {
      return svgWrap(24, 24, px(5, 11, 14, 10, '#D49A60', 1.5) + px(7, 8, 5, 4, '#F28AA8', 1) + px(12, 8, 5, 4, '#80C2E6', 1));
    },
    f_chair: function () {
      return svgWrap(24, 24, px(6, 4, 12, 7, '#B87B49', 1.5) + px(6, 11, 12, 4, '#D59B62', 1.5) + px(7, 15, 3, 7, '#8B5A3C', 1.2) + px(14, 15, 3, 7, '#8B5A3C', 1.2));
    },
    f_fan: function () {
      return svgWrap(24, 24, px(6, 4, 12, 12, '#9AD4EA', 1.5) + px(9, 7, 6, 6, '#FFFDF8', 1.2) + px(11, 16, 2, 3, '#7C8A99') + px(7, 19, 10, 3, '#5E7A8A', 1.5));
    },
    f_bear: function () {
      return svgWrap(24, 24, px(6, 4, 4, 4, '#C6854B', 1.2) + px(14, 4, 4, 4, '#C6854B', 1.2) + px(7, 6, 10, 8, '#D5965C', 1.5) + px(6, 14, 12, 8, '#C6854B', 1.5) + px(10, 10, 4, 3, '#FFE9C8'));
    },
    f_donut: function () {
      return svgWrap(24, 24, px(4, 9, 16, 11, '#E6A86E', 1.5) + px(5, 9, 14, 6, '#F48FB1', 1.2) + px(10, 12, 4, 4, '#FFF8EC', 1));
    },
    f_skate: function () {
      return svgWrap(24, 24, px(5, 11, 14, 5, '#68B4E8', 1.5) + px(7, 16, 3, 4, '#F5A642', 1.2) + px(14, 16, 3, 4, '#F5A642', 1.2));
    },
    f_rabbit: function () {
      return svgWrap(24, 24, px(7, 3, 3, 7, '#FFFDF8', 1.2) + px(14, 3, 3, 7, '#FFFDF8', 1.2) + px(6, 9, 12, 12, '#FFFDF8', 1.5) + px(9, 13, 2, 2, OUT) + px(13, 13, 2, 2, OUT) + px(11, 15, 2, 2, '#F58DA8'));
    },
    f_cat: function () {
      return svgWrap(24, 24, px(6, 5, 4, 4, '#F3B469', 1.2) + px(14, 5, 4, 4, '#F3B469', 1.2) + px(6, 8, 12, 13, '#F8C47E', 1.5) + px(9, 12, 2, 2, OUT) + px(13, 12, 2, 2, OUT) + px(10, 16, 4, 3, '#E86E6E'));
    },
    f_umbrella: function () {
      return svgWrap(24, 24, px(11, 10, 2, 11, '#8B5A3C') + px(4, 5, 16, 6, '#6BADE8', 1.5) + px(8, 3, 8, 3, '#89C5F5', 1.2));
    },
    f_unicorn: function () {
      return svgWrap(24, 24, px(11, 2, 2, 5, '#FFE066', 1) + px(6, 7, 12, 14, '#FFFFFF', 1.5) + px(4, 8, 4, 8, '#F48FB1', 1.2) + px(10, 11, 2, 2, OUT) + px(14, 11, 2, 2, OUT));
    },

    /* 2x1 中型家具 */
    f_table: function () {
      return svgWrap(32, 24, px(7, 13, 4, 9, '#8B5A3C', 1.5) + px(21, 13, 4, 9, '#8B5A3C', 1.5) + px(3, 8, 26, 7, '#DDA368', 1.5) + px(13, 4, 6, 5, '#FFFDF8', 1.2));
    },
    f_guitar: function () {
      return svgWrap(32, 24, px(17, 3, 4, 10, '#7D4E30', 1.2) + px(8, 10, 14, 11, '#E28A48', 1.5) + px(13, 13, 4, 4, '#593622'));
    },
    f_sofa: function () {
      return svgWrap(32, 24, px(3, 5, 26, 9, '#73B389', 1.5) + px(2, 10, 5, 10, '#5E9C73', 1.5) + px(25, 10, 5, 10, '#5E9C73', 1.5) + px(6, 12, 20, 8, '#88C99D', 1.5) + px(9, 9, 6, 4, '#FFE07D', 1));
    },
    f_easel: function (easelPainting) {
      var board = easelPainting
        ? '<foreignObject x="6" y="4" width="20" height="14"><div xmlns="http://www.w3.org/1999/xhtml" class="art-board has-painting" style="position:static;width:100%;height:100%;border:0;border-radius:0;"><img class="art-painting" src="' + easelPainting + '" alt=""/></div></foreignObject>'
        : (px(6, 4, 20, 14, '#FFF8DF') + px(18, 6, 3, 3, '#F2C14E') + px(7, 12, 18, 6, '#8BC374'));
      return '<svg class="pixel-sprite art-easel" viewBox="0 0 32 26" shape-rendering="crispEdges" aria-hidden="true">' +
        px(14, 1, 4, 22, '#9B6741', 1.2) +
        px(7, 17, 4, 8, '#8B5A3C', 1.2) +
        px(21, 17, 4, 8, '#8B5A3C', 1.2) +
        px(5, 3, 22, 16, '#C8925C', 1.5) +
        board +
        '</svg>';
    },
    f_telescope: function () {
      return svgWrap(32, 24, px(14, 12, 3, 10, '#7C8A99', 1.2) + px(9, 13, 3, 9, '#7C8A99', 1.2) + px(19, 13, 3, 9, '#7C8A99', 1.2) + px(6, 5, 20, 6, '#5D9CD4', 1.5) + px(23, 4, 5, 8, '#FFD65A', 1.2));
    },
    f_piano: function () {
      return svgWrap(32, 24, px(3, 4, 26, 17, '#4B3A35', 1.5) + px(5, 11, 22, 5, '#FFFDF8', 1.2) + px(7, 11, 2, 3, OUT) + px(11, 11, 2, 3, OUT) + px(17, 11, 2, 3, OUT) + px(21, 11, 2, 3, OUT));
    },
    f_bigplant: function () {
      return svgWrap(32, 24, px(11, 15, 10, 7, '#C67449', 1.5) + px(7, 7, 8, 8, '#5DA84E', 1.2) + px(17, 7, 8, 8, '#5DA84E', 1.2) + px(11, 3, 10, 9, '#79C468', 1.2));
    },

    /* 2x2 大型家具与地毯 */
    f_rug: function () {
      return svgWrap(36, 20, px(2, 4, 32, 12, '#E5AF7E', 1.5) + px(5, 6, 26, 8, '#F6D9B2', 1));
    },
    f_bed: function () {
      return svgWrap(36, 32, px(3, 6, 30, 11, '#A97045', 1.5) + px(3, 14, 30, 14, '#FFF8EC', 1.5) + px(5, 10, 10, 6, '#FFE08A', 1.2) + px(12, 14, 21, 11, '#7DBB88', 1.2) + px(16, 14, 4, 11, '#A2D4AA'));
    },
    f_bookshelf: function () {
      return svgWrap(36, 34, px(4, 3, 28, 28, '#A97045', 1.5) + px(6, 5, 24, 7, '#6F462A') + px(6, 14, 24, 7, '#6F462A') + px(6, 23, 24, 6, '#6F462A') +
        px(7, 6, 4, 6, '#E36B6B') + px(12, 6, 4, 6, '#5FA7D8') + px(17, 6, 4, 6, '#F2C14E') +
        px(8, 15, 4, 6, '#7AC272') + px(14, 15, 5, 6, '#9B7BD3') + px(21, 15, 4, 6, '#F295A9') +
        px(9, 24, 5, 5, '#5FA7D8') + px(16, 24, 5, 5, '#F2C14E'));
    },
    f_wardrobe: function () {
      return svgWrap(36, 34, px(5, 3, 26, 28, '#C98F5B', 1.5) + px(17, 5, 2, 24, OUT) + px(14, 15, 2, 3, '#FFE066') + px(20, 15, 2, 3, '#FFE066'));
    },
    f_tent: function () {
      return svgWrap(36, 34, '<polygon points="18,3 33,30 3,30" fill="#F29E6E" stroke="' + OUT + '" stroke-width="2"/>' +
        '<polygon points="18,14 25,30 11,30" fill="#5F4332" stroke="' + OUT + '" stroke-width="1.5"/>' +
        px(16, 1, 4, 4, '#FFE066', 1));
    }
  };

  function renderItemSvg(item, easelPainting) {
    if (!item) return '';
    if (item.id === 'f_easel') return SPRITES.f_easel(easelPainting);
    var fn = SPRITES[item.id];
    if (fn) return fn();
    return svgWrap(24, 24, px(4, 4, 16, 16, '#E8C589', 1.5));
  }

  function renderHeroSvg() {
    return svgWrap(24, 30,
      px(6, 2, 12, 4, '#593C28', 1.2) + // 头发
      px(7, 5, 10, 9, '#FFE0C2', 1.5) + // 脸
      px(9, 9, 2, 2, OUT) + px(13, 9, 2, 2, OUT) + // 眼睛
      px(7, 14, 10, 9, '#6BA8E5', 1.5) + // 蓝毛衣
      px(10, 14, 4, 3, '#FFF8EC') + // 领子
      px(7, 23, 4, 5, '#4A556E', 1.2) + px(13, 23, 4, 5, '#4A556E', 1.2) // 裤子鞋
    );
  }

  function renderPetSvg(kindId, scarf, stage) {
    var scale = stage === 'baby' ? 0.82 : (stage === 'teen' ? 0.92 : 1);
    var body = '';
    if (kindId === 'dog') {
      body = px(5, 6, 4, 7, '#B57B48', 1.2) + px(15, 6, 4, 7, '#B57B48', 1.2) +
        px(6, 5, 12, 11, '#E8BA7E', 1.5) + px(6, 14, 12, 9, '#D8A262', 1.5) +
        px(9, 9, 2, 2, OUT) + px(13, 9, 2, 2, OUT) + px(11, 11, 2, 2, OUT);
    } else if (kindId === 'rabbit') {
      body = px(7, 1, 3, 7, '#FFFDF8', 1.2) + px(14, 1, 3, 7, '#FFFDF8', 1.2) +
        px(6, 7, 12, 10, '#FFFDF8', 1.5) + px(7, 15, 10, 8, '#F6EFE6', 1.5) +
        px(9, 11, 2, 2, OUT) + px(13, 11, 2, 2, OUT) + px(11, 13, 2, 2, '#F48FB1');
    } else {
      body = px(6, 4, 4, 4, '#F5B86D', 1.2) + px(14, 4, 4, 4, '#F5B86D', 1.2) +
        px(6, 7, 12, 10, '#FAD092', 1.5) + px(7, 15, 10, 8, '#F5BC72', 1.5) +
        px(9, 10, 2, 2, OUT) + px(13, 10, 2, 2, OUT) + px(11, 12, 2, 2, '#E8747C');
    }
    if (scarf) body += px(6, 15, 12, 3, '#E26B74', 1);
    return '<svg class="pixel-sprite" style="transform:scale(' + scale + ')" viewBox="0 0 24 26" shape-rendering="crispEdges" aria-hidden="true">' + body + '</svg>';
  }

  /* ---------------- 角色自主状态机（零外部 API） ---------------- */
  var HERO_SPEECHES = {
    study:   { icon: '📖', en: 'Time to read!', zh: '该读书啦！' },
    piano:   { icon: '🎵', en: 'Let\'s play music!', zh: '一起来弹琴吧！' },
    easel:   { icon: '🎨', en: 'I love your painting!', zh: '我好喜欢你的画！' },
    books:   { icon: '📚', en: 'So many English words!', zh: '书架里有好多单词！' },
    rest:    { icon: 'Zzz', en: 'Cozy room, sweet rest!', zh: '小屋真舒服，休息一下！' },
    walk:    { icon: '✨', en: 'What a nice room!', zh: '这间小屋真棒！' }
  };

  var PET_SPEECHES = {
    fish:    { icon: '🐟', en: 'Look at the fish!', zh: '快看那两条小鱼！' },
    rest:    { icon: 'Zzz', en: 'Warm rug nap time.', zh: '在地毯上打个盹～' },
    play:    { icon: '❤️', en: 'Play with me!', zh: '快来和我一起玩！' },
    greet:   { icon: '🐾', en: 'Nice to see you!', zh: '见到你真开心！' },
    walk:    { icon: '💭', en: 'Exploring the room!', zh: '正在小屋里探险！' }
  };

  function pickHeroState(placedList, currentRoom) {
    var here = (placedList || []).filter(function (p) { return (p.room || 'main') === currentRoom; });
    var actions = [{ kind: 'study', gx: 1.2, gy: 1.8 }];
    here.forEach(function (p) {
      if (!Number.isInteger(p.gx) || !Number.isInteger(p.gy)) return;
      if (p.item === 'f_piano' || p.item === 'f_guitar') actions.push({ kind: 'piano', gx: p.gx + 0.5, gy: p.gy + 1.1 });
      if (p.item === 'f_easel') actions.push({ kind: 'easel', gx: p.gx + 0.5, gy: p.gy + 1.1 });
      if (p.item === 'f_bookshelf') actions.push({ kind: 'books', gx: p.gx + 0.5, gy: p.gy + 2.0 });
      if (p.item === 'f_bed' || p.item === 'f_sofa') actions.push({ kind: 'rest', gx: p.gx + 0.5, gy: p.gy + 1.6 });
    });
    actions.push({ kind: 'walk', gx: 3 + Math.floor(Math.random() * 3), gy: 3 + Math.floor(Math.random() * 3) });
    var pick = actions[Math.floor(Math.random() * actions.length)];
    return {
      kind: pick.kind,
      gx: Math.min(6.5, pick.gx),
      gy: Math.min(6.8, pick.gy),
      speech: HERO_SPEECHES[pick.kind] || HERO_SPEECHES.study
    };
  }

  function pickPetSpeech(activity, placedList, currentRoom) {
    var here = (placedList || []).filter(function (p) { return (p.room || 'main') === currentRoom; });
    var hasFish = here.some(function (p) { return p.item === 'f_fish'; });
    if (hasFish && Math.random() < 0.35) return PET_SPEECHES.fish;
    return PET_SPEECHES[activity] || PET_SPEECHES.greet;
  }

  window.WORD_HOUSE_ISO = {
    GRID: GRID,
    computeMetrics: computeMetrics,
    gridToScreen: gridToScreen,
    screenToGrid: screenToGrid,
    wallSlots: wallSlots,
    surfaceSlots: surfaceSlots,
    itemRenderBox: itemRenderBox,
    canPlaceFloorAt: canPlaceFloorAt,
    findFreeFloorCell: findFreeFloorCell,
    snapPlacement: snapPlacement,
    placementScreenPos: placementScreenPos,
    buildStageSvg: buildStageSvg,
    positionFixedProps: positionFixedProps,
    renderItemSvg: renderItemSvg,
    renderHeroSvg: renderHeroSvg,
    renderPetSvg: renderPetSvg,
    pickHeroState: pickHeroState,
    pickPetSpeech: pickPetSpeech
  };
})();
