/* 单词小屋 · 主程序 */
(function () {
  'use strict';

  var D = window.WORD_HOUSE_DATA;
  var WORLD = window.WORD_HOUSE_WORLD;
  var PAINTING = window.WORD_HOUSE_PAINTING;
  var KAIRO = window.WORD_HOUSE_KAIRO;
  var BOOKS = WORLD.availableBooks(D.words);
  var WORDS = BOOKS.reduce(function (words, book) { return words.concat(book.words); }, []);
  var FURNITURE = D.furniture;
  var THEMES = D.themes;
  var fullCoins = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) &&
    new URLSearchParams(location.search).get('coins') === 'full';
  var PLAY_BALANCE = 99999;
  var KEY = fullCoins ? 'wordhouse.play.full.v1' : 'wordhouse.save.v1';
  var COIN_ICON = '<span class="coin-icon" aria-hidden="true"></span>';
  var INTERVALS = [
    10 * 60 * 1000,
    24 * 60 * 60 * 1000,
    3 * 24 * 60 * 60 * 1000,
    7 * 24 * 60 * 60 * 1000,
    15 * 24 * 60 * 60 * 1000,
    30 * 24 * 60 * 60 * 1000
  ];

  var ROOMS = [
    { id: 'main', name: '卧室', emoji: '🛏️', cost: 0, theme: 'cream' },
    { id: 'living', name: '客厅', emoji: '🛋️', cost: 80, theme: 'mint' },
    { id: 'study', name: '书房', emoji: '📚', cost: 150, theme: 'pink' },
    { id: 'attic', name: '阁楼', emoji: '🪟', cost: 240, theme: 'cream' }
  ];
  var MAX_ROUNDS = 5;
  var NEW_PER_ROUND = 5;
  var MAX_NEW_PER_DAY = MAX_ROUNDS * NEW_PER_ROUND;
  var REVIEWS_PER_ROUND = 8;
  var MISTAKE_PER_SESSION = 5;
  var MISTAKE_BRICKS_PER_DAY = 5;
  var MISSION_REWARD = 3;
  var PET_REWARD = 2;
  var CHAPTER_REWARD = 12;
  var PET_SPOTS = [
    { x: 24, y: 89 }, { x: 64, y: 92 }, { x: 75, y: 86 }
  ];
  var PET_ACTIVITIES = [
    { id: 'walk', duration: 2900 },
    { id: 'look', duration: 3200 },
    { id: 'play', duration: 3800 },
    { id: 'rest', duration: 7100 }
  ];
  var PET_TRICKS = [
    { id: 'greet', label: '打招呼', en: 'Say hello!', bond: 2 },
    { id: 'walk', label: '叫它过来', en: 'Come here!', bond: 8 },
    { id: 'play', label: '小表演', en: 'Do a trick!', bond: 15 }
  ];
  var ROOM_MISSIONS = [
    { target: 'window', prompt: 'Touch the window.', hint: '点一下窗户。' },
    { target: 'door', prompt: 'Find the door.', hint: '找到门，点一下。' },
    { target: 'wallClock', prompt: 'Touch the clock.', hint: '点一下墙上的钟。' },
    { target: 'lightSwitch', prompt: 'Find the light switch.', hint: '找到墙上的电灯开关。' }
  ];

  var state = null;
  var painter = null;
  var actorsCtrl = null;
  var session = null;
  var roomMission = null;
  var petActivity = 'look';
  var petSpot = 1;
  var petTimer = null;
  var selectedSeed = 'flower';
  var mapBookId = WORLD.firstBook;
  var wordMap = {};
  var furnMap = {};
  var selectedPlaced = null;
  var pendingPlace = null;
  var shopZone = 'all';
  var bottomShopFilter = 'all';
  var isoMigrationNotice = false;
  var wordFilter = 'all';
  var wordQuery = '';
  var toastTimer = null;
  var enVoice = null;
  var audioCtx = null;
  var hintTimer = null;

  /* ---------------- 小工具 ---------------- */
  function byId(id) { return document.getElementById(id); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(n, a, b) { return Math.min(b, Math.max(a, n)); }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function daysUntil(ts) {
    var diff = ts - Date.now();
    if (diff <= 0) return 0;
    return Math.ceil(diff / 86400000);
  }

  /* ---------------- 状态 ---------------- */
  function defaultRooms() {
    var out = {};
    ROOMS.forEach(function (r) {
      out[r.id] = { unlocked: r.id === 'main', theme: r.theme };
    });
    return out;
  }

  function defaultState() {
    return {
      v: 5,
      bricks: 20,
      owned: ['f_rug', 'f_cushion', 'f_plant'],
      placed: [
        { item: 'f_rug', fx: 0.62, fy: 0.80, room: 'main' },
        { item: 'f_cushion', fx: 0.44, fy: 0.84, room: 'main' },
        { item: 'f_plant', fx: 0.71, fy: 0.69, room: 'main' }
      ],
      theme: 'cream',
      rooms: defaultRooms(),
      currentRoom: 'main',
      sky: 'day',
      lights: true,
      houseName: 'MY ROOM',
      settings: { newPerDay: MAX_NEW_PER_DAY, book: defaultBook().id, startLesson: 1, hasDailyNewLimit: true },
      progress: {},
      customWords: [],
      easelPainting: '',
      world: WORLD.normalizeWorld(),
      stats: {
        days: [], sessions: 0, correct: 0, bricksEarned: 0, extraDate: '', extraCount: 0,
        dayKey: '', roundsToday: 0, mistakeSessions: 0, mistakeBricks: 0, reviewedWordsToday: [],
        roomMissionDay: '', roomMissionsDone: 0
      },
      onboarded: false
    };
  }

  function normalizeState(raw) {
    var d = defaultState();
    if (!raw || typeof raw !== 'object') return d;
    var rawVersion = Number(raw.v) || 0;
    var s = {};
    for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) s[k] = raw[k] !== undefined ? raw[k] : d[k];
    s.v = d.v;
    s.settings = Object.assign({}, d.settings, raw.settings || {});
    s.stats = Object.assign({}, d.stats, raw.stats || {});
    s.world = WORLD.normalizeWorld(raw.world);
    s.easelPainting = PAINTING.normalize(raw.easelPainting);

    var validIds = new Set(FURNITURE.map(function (f) { return f.id; }));
    var ownedList = Array.isArray(raw.owned) ? raw.owned.filter(function (id) { return validIds.has(id); }) : d.owned.slice();
    var rawPlaced = Array.isArray(raw.placed) ? raw.placed : [];
    rawPlaced.forEach(function (p) {
      if (p && validIds.has(p.item) && ownedList.indexOf(p.item) < 0) {
        ownedList.push(p.item);
      }
    });
    s.owned = ownedList.filter(function (id, idx) { return ownedList.indexOf(id) === idx; });

    if (!Array.isArray(s.customWords)) s.customWords = [];
    if (!Array.isArray(s.stats.days)) s.stats.days = [];
    if (!s.progress || typeof s.progress !== 'object') s.progress = {};
    s.bricks = Math.max(0, Number(s.bricks) || 0);
    // 将原先的两个默认档升级到五轮的容量，沿用其他已设定的数字。
    var oldNewLimit = Math.round(Number(s.settings.newPerDay));
    var useNewDefault = !raw.settings || !raw.settings.hasDailyNewLimit ||
      (rawVersion < 4 && (oldNewLimit === 8 || oldNewLimit === 15));
    s.settings.newPerDay = useNewDefault
      ? MAX_NEW_PER_DAY
      : clamp(oldNewLimit || MAX_NEW_PER_DAY, 4, MAX_NEW_PER_DAY);
    s.settings.hasDailyNewLimit = true;
    var book = WORLD.findById(BOOKS, s.settings.book) || defaultBook();
    s.settings.book = book.id;
    s.settings.startLesson = clamp(Math.round(Number(s.settings.startLesson)) || 1, 1, book.lastLesson || 1);
    if (['cream', 'mint', 'pink'].indexOf(s.theme) < 0) s.theme = 'cream';
    if (['day', 'sunset', 'night'].indexOf(s.sky) < 0) s.sky = 'day';
    s.lights = !!s.lights;
    s.houseName = (typeof s.houseName === 'string' && s.houseName.trim()) ? s.houseName.trim().slice(0, 12) : 'MY ROOM';

    var rooms = defaultRooms();
    var rawRooms = raw.rooms || {};
    ROOMS.forEach(function (r) {
      var old = rawRooms[r.id];
      if (old) {
        rooms[r.id].unlocked = r.id === 'main' ? true : !!old.unlocked;
        if (['cream', 'mint', 'pink'].indexOf(old.theme) >= 0) rooms[r.id].theme = old.theme;
      }
    });
    // 旧存档：把原来的全局墙纸当作卧室墙纸
    if (!raw.rooms && ['cream', 'mint', 'pink'].indexOf(s.theme) >= 0) rooms.main.theme = s.theme;
    s.rooms = rooms;
    if (!s.currentRoom || !s.rooms[s.currentRoom] || !s.rooms[s.currentRoom].unlocked) s.currentRoom = 'main';

    // 旧存档迁移红线：v < 5 清空旧百分比坐标 placed，保留已拥有家具并提示重新摆放
    if (rawVersion < 5) {
      s.placed = [];
      if (raw.onboarded && s.owned.length > 0) {
        isoMigrationNotice = true;
      }
    } else {
      s.placed = rawPlaced.filter(function (p) {
        return p && validIds.has(p.item);
      }).map(function (p) {
        var copy = Object.assign({}, p);
        if (!copy.room || !s.rooms[copy.room]) copy.room = 'main';
        if (copy.item === 'f_plant' && Number.isFinite(copy.fx) && Number.isFinite(copy.fy) &&
          copy.fx >= 0.12 && copy.fx <= 0.24 && copy.fy >= 0.66 && copy.fy <= 0.76) {
          copy.fx = 0.71;
          copy.fy = 0.69;
        }
        return copy;
      });
    }

    s.stats.dayKey = s.stats.dayKey || '';
    s.stats.roundsToday = Number(s.stats.roundsToday) || 0;
    s.stats.mistakeSessions = Number(s.stats.mistakeSessions) || 0;
    s.stats.mistakeBricks = Number(s.stats.mistakeBricks) || 0;
    if (!Array.isArray(s.stats.reviewedWordsToday)) s.stats.reviewedWordsToday = [];
    s.stats.roomMissionsDone = Math.max(0, Math.floor(Number(s.stats.roomMissionsDone)) || 0);
    Object.keys(s.progress).forEach(function (id) {
      var p = s.progress[id];
      if (!p || typeof p !== 'object') return;
      p.relearnStep = Number(p.relearnStep) || 0;
      p.relearnDue = Number(p.relearnDue) || 0;
    });
    return s;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return defaultState();
      var previous = JSON.parse(raw);
      if (!previous || typeof previous !== 'object' || Array.isArray(previous) ||
          !previous.progress || typeof previous.progress !== 'object') return null;
      var upgraded = normalizeState(previous);
      if (!fullCoins && (Number(previous.v) || 0) < 5) {
        var backupKey = KEY + '.before-v29';
        if (localStorage.getItem(backupKey) !== raw) localStorage.setItem(backupKey, raw);
      }
      return upgraded;
    } catch (e) {
      // A storage error must never turn an existing save into a new game.
      return null;
    }
  }

  function save() {
    if (fullCoins) state.bricks = PLAY_BALANCE;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function ensureDay() {
    var k = todayKey();
    if (state.stats.dayKey !== k) {
      state.stats.dayKey = k;
      state.stats.roundsToday = 0;
      state.stats.mistakeSessions = 0;
      state.stats.mistakeBricks = 0;
      state.stats.reviewedWordsToday = [];
      save();
    }
  }

  function roundsToday() {
    ensureDay();
    return Number(state.stats.roundsToday) || 0;
  }

  function introducedTodayCount() {
    var k = todayKey();
    var words = allWords();
    var n = 0;
    for (var i = 0; i < words.length; i++) {
      var p = state.progress[words[i].id];
      if (p && p.firstSeen === k && p.seen > 0) n++;
    }
    return n;
  }

  function allWords() { return WORDS.concat(state.customWords || []); }

  function defaultBook() {
    return BOOKS[0] || { id: WORLD.firstBook, name: '第一册', words: [], lastLesson: 0 };
  }

  function matchesCourse(word) {
    return word.custom || (WORLD.bookId(word) === state.settings.book && word.lesson >= state.settings.startLesson);
  }

  function isFreshWord(word) {
    return !state.progress[word.id] && matchesCourse(word);
  }

  function bookOptions(bookId) {
    return BOOKS.map(function (book) {
      return '<option value="' + book.id + '"' + (book.id === bookId ? ' selected' : '') + '>' + book.name + '</option>';
    }).join('');
  }

  function lessonLabel(word) {
    if (!word.lesson) return '';
    var book = WORLD.findById(BOOKS, WORLD.bookId(word));
    return (BOOKS.length > 1 && book ? book.name + ' · ' : '') + '第 ' + word.lesson + ' 课';
  }

  function mistakeSessionsToday() {
    ensureDay();
    return Number(state.stats.mistakeSessions) || 0;
  }

  function dueMistakeWords() {
    var now = Date.now();
    return allWords().filter(function (w) {
      var p = state.progress[w.id];
      return p && (p.relearnStep || 0) > 0 && (p.relearnDue || 0) <= now;
    }).sort(function (a, b) {
      return (state.progress[a.id].relearnDue || 0) - (state.progress[b.id].relearnDue || 0);
    });
  }

  function activeMistakeCount() {
    var n = 0;
    allWords().forEach(function (w) {
      var p = state.progress[w.id];
      if (p && (p.relearnStep || 0) > 0) n++;
    });
    return n;
  }

  function refreshWordMap() {
    wordMap = {};
    allWords().forEach(function (w) { wordMap[w.id] = w; });
  }

  function buildFurnMap() {
    furnMap = {};
    FURNITURE.forEach(function (f) { furnMap[f.id] = f; });
  }

  /* ---------------- 声音 ---------------- */
  function ensureAudio() {
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function tone(freq, start, dur, type, vol) {
    try {
      var a = ensureAudio();
      if (!a) return;
      var o = a.createOscillator();
      var g = a.createGain();
      o.type = type || 'sine';
      o.frequency.value = freq;
      o.connect(g); g.connect(a.destination);
      var t = a.currentTime + (start || 0);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol || 0.06, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) { /* 忽略音频错误 */ }
  }

  function sfxCorrect() { tone(660, 0, 0.12, 'sine', 0.06); tone(880, 0.09, 0.2, 'sine', 0.055); }
  function sfxWrong() { tone(250, 0, 0.16, 'triangle', 0.045); tone(190, 0.11, 0.2, 'triangle', 0.035); }
  function sfxPop() { tone(520, 0, 0.08, 'sine', 0.045); tone(780, 0.05, 0.1, 'sine', 0.035); }
  function playMelody(notes) {
    notes.forEach(function (f, i) { tone(f, i * 0.15, 0.19, 'sine', 0.04); });
  }
  function sfxMeow() {
    try {
      var a = ensureAudio();
      if (!a) return;
      var o = a.createOscillator(), g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(620, a.currentTime);
      o.frequency.exponentialRampToValueAtTime(920, a.currentTime + 0.12);
      o.frequency.exponentialRampToValueAtTime(470, a.currentTime + 0.34);
      g.gain.setValueAtTime(0.0001, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.05, a.currentTime + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.38);
      o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.42);
    } catch (e) { /* 忽略 */ }
  }

  function pickVoice() {
    try {
      if (!('speechSynthesis' in window)) return;
      var list = window.speechSynthesis.getVoices().filter(function (v) { return /^en(-|_)?/i.test(v.lang); });
      enVoice = list.find(function (v) { return /Samantha|Google US English|Aria|Zira|Karen|Daniel/i.test(v.name); })
        || list.find(function (v) { return /en[-_]US/i.test(v.lang); })
        || list[0] || null;
    } catch (e) { /* 忽略 */ }
  }

  function speak(text, rate) {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'en-US';
      u.rate = rate || 0.82;
      u.pitch = 1.02;
      if (enVoice) u.voice = enVoice;
      window.speechSynthesis.speak(u);
    } catch (e) { /* 忽略 */ }
  }

  /* ---------------- 屏幕与提示 ---------------- */
  function showScreen(name) {
    if (name !== 'home') {
      cancelPlacement();
      if (roomMission) closeRoomMission();
      clearSelection();
    }
    $$('.screen').forEach(function (s) {
      s.classList.toggle('active', s.id === 'screen-' + name);
    });
    var active = byId('screen-' + name);
    if (active) active.scrollTop = 0;
    schedulePetActivity(1600);
  }

  function toast(msg) {
    var t = byId('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2400);
  }

  function dismissHint() {
    var h = byId('roomHint');
    if (h && !h.classList.contains('fade')) h.classList.add('fade');
  }

  /* ---------------- 主题 / 房间 / 天空 / 灯 ---------------- */
  function currentRoomTheme() {
    var r = state.rooms && state.rooms[state.currentRoom];
    return (r && r.theme) || 'cream';
  }

  function roomById(id) {
    for (var i = 0; i < ROOMS.length; i++) if (ROOMS[i].id === id) return ROOMS[i];
    return null;
  }

  function applyTheme() {
    var room = byId('room');
    room.dataset.room = state.currentRoom;
    room.dataset.theme = currentRoomTheme();
    refreshThemeSwatches();
  }

  function refreshThemeSwatches() {
    var theme = currentRoomTheme();
    $$('.theme-swatch').forEach(function (b) {
      b.classList.toggle('active', b.dataset.themeId === theme);
    });
  }

  function themeSwatchHtml() {
    var theme = currentRoomTheme();
    return THEMES.map(function (t) {
      return '<button class="theme-swatch' + (theme === t.id ? ' active' : '') + '" data-theme-id="' + t.id + '">' +
        '<i style="background:' + t.swatch + '"></i><span>' + escapeHtml(t.name) + '</span></button>';
    }).join('');
  }

  function renderThemeRows() {
    ['themeRow', 'onboardThemes'].forEach(function (id) {
      var c = byId(id);
      if (c) c.innerHTML = themeSwatchHtml();
    });
  }

  function syncDoorSign() {
    var sign = byId('doorSign');
    if (!sign) return;
    var name = (state.houseName || '').trim();
    var isDefault = !name || name === 'MY ROOM' || name === '我的小屋' || name === '单词小屋';
    sign.classList.toggle('hidden', isDefault);
    sign.textContent = name || 'MY ROOM';
  }

  function renderHouseName() {
    syncDoorSign();
    var settingsInput = byId('houseName');
    if (settingsInput) settingsInput.value = state.houseName;
    var onboardInput = byId('houseNameInput');
    if (onboardInput && !onboardInput.value) onboardInput.value = state.houseName;
  }

  function renderRoomTabs() {
    var wrap = byId('roomTabs');
    if (!wrap) return;
    wrap.innerHTML = ROOMS.map(function (r) {
      var rs = state.rooms[r.id] || {};
      var unlocked = r.id === 'main' || !!rs.unlocked;
      var active = state.currentRoom === r.id;
      return '<button class="room-tab' + (active ? ' active' : '') + (unlocked ? '' : ' locked') + '" data-room="' + r.id + '">' +
        '<span class="room-emoji">' + (unlocked ? r.emoji : '🔒') + '</span>' +
        '<span>' + escapeHtml(r.name) + '</span>' +
        (unlocked ? '' : '<span class="cost">' + COIN_ICON + ' ' + r.cost + '</span>') +
        '</button>';
    }).join('');
  }

  function switchRoom(id) {
    var conf = roomById(id);
    if (!conf) return;
    var rs = state.rooms[id];
    if (!rs || !rs.unlocked) { openExpand(id); return; }
    if (state.currentRoom === id) return;
    state.currentRoom = id;
    cancelPlacement();
    clearSelection();
    closeSheet();
    save();
    renderHome();
    sfxPop();
    toast('来到「' + conf.name + '」');
  }

  var expandTarget = null;

  function openExpand(id) {
    var conf = roomById(id);
    if (!conf) return;
    var rs = state.rooms[id];
    if (rs && rs.unlocked) { switchRoom(id); return; }
    expandTarget = id;
    var enough = state.bricks >= conf.cost;
    byId('expandEmoji').textContent = conf.emoji;
    byId('expandTitle').textContent = '扩建「' + conf.name + '」';
    var detail = { living:'壁炉旁有双人沙发。', study:'靠墙的书架和写字台等你来读书。', attic:'斜屋顶下藏着旅行箱和小熊。' };
    byId('expandDesc').textContent = detail[id] + (enough
      ? '花 ' + conf.cost + ' 枚金币，多一间' + conf.name + '，可以摆下更多家具。'
      : '需要 ' + conf.cost + ' 枚金币，还差 ' + (conf.cost - state.bricks) + ' 枚。再背几个词吧。');
    var btn = byId('btnExpand');
    btn.textContent = enough ? '花 ' + conf.cost + ' 枚金币扩建' : '还差 ' + (conf.cost - state.bricks) + ' 枚金币';
    btn.disabled = !enough;
    byId('expandBackdrop').classList.remove('hidden');
  }

  function closeExpand() {
    expandTarget = null;
    byId('expandBackdrop').classList.add('hidden');
  }

  function confirmExpand() {
    if (!expandTarget) return;
    var id = expandTarget;
    var conf = roomById(id);
    var rs = state.rooms[id];
    if (!conf || !rs) return;
    if (!rs.unlocked) {
      if (state.bricks < conf.cost) { toast('还差 ' + (conf.cost - state.bricks) + ' 枚金币'); return; }
      state.bricks -= conf.cost;
      rs.unlocked = true;
      save();
    }
    closeExpand();
    switchRoom(id);
    sfxPop();
    confetti(60);
    toast('新房间「' + conf.name + '」打开啦！');
  }

  function setSky(mode) {
    state.sky = mode;
    byId('sky').className = 'sky ' + mode;
    byId('room').dataset.sky = mode;
    save();
  }

  function applyLights() {
    var l = byId('stringLights');
    l.classList.toggle('on', state.lights);
    l.classList.toggle('off', !state.lights);
    byId('lightSwitch').classList.toggle('on', state.lights);
  }

  /* ---------------- 数据刷新 ---------------- */
  function updateBricks() {
    byId('brickCount').textContent = state.bricks;
    if (byId('shopBricks')) byId('shopBricks').textContent = state.bricks;
    if (session) byId('sessionBricks').textContent = session.bricks;
  }

  function completionStats() {
    var owned = state.owned.length;
    var total = FURNITURE.length;
    return { owned: owned, total: total, pct: total ? Math.round(owned / total * 100) : 0 };
  }

  function sessionPreview() {
    var words = allWords();
    var now = Date.now();
    var due = 0;
    words.forEach(function (w) {
      var p = state.progress[w.id];
      if (p && p.box < 5 && (p.relearnStep || 0) === 0 && p.due <= now) due++;
    });
    var introduced = introducedTodayCount();
    var energyLeft = Math.max(0, state.settings.newPerDay - introduced);
    var remainingNew = words.filter(isFreshWord).length;
    var fresh = Math.min(NEW_PER_ROUND, energyLeft, remainingNew);
    var dueShown = Math.min(due, REVIEWS_PER_ROUND);
    var roundsUsed = roundsToday();
    return {
      due: due,
      dueShown: dueShown,
      fresh: fresh,
      energyLeft: energyLeft,
      roundsUsed: roundsUsed,
      roundsLeft: Math.max(0, MAX_ROUNDS - roundsUsed)
    };
  }

  function hasWorkLeft() {
    var prev = sessionPreview();
    return prev.roundsLeft > 0 && (prev.due > 0 || prev.fresh > 0);
  }

  function canFreePractice() {
    var k = todayKey();
    if (state.stats.extraDate !== k) return true;
    return (state.stats.extraCount || 0) < 2;
  }

  function renderHome() {
    updateBricks();
    applyTheme();
    byId('room').dataset.sky = state.sky;
    applyLights();
    renderRoomTabs();
    renderRoom();
    renderBottomShop();
    renderPetActivity();

    var cs = completionStats();
    byId('completionText').textContent = cs.owned + ' / ' + cs.total;
    byId('completionBar').style.width = cs.pct + '%';

    var prev = sessionPreview();
    byId('energyLeft').textContent = prev.energyLeft;
    byId('energyLimit').textContent = state.settings.newPerDay;
    byId('roundsUsed').textContent = prev.roundsUsed;
    byId('roundsLimit').textContent = MAX_ROUNDS;
    renderMissionButton();

    renderGoal();
    renderStartButton(prev);
  }

  function renderGoal() {
    var roomCount = state.placed.filter(function (p) {
      return (p.room || 'main') === state.currentRoom;
    }).length;
    var lockedRoom = null;
    for (var i = 0; i < ROOMS.length; i++) {
      if (ROOMS[i].cost > 0 && !state.rooms[ROOMS[i].id].unlocked) { lockedRoom = ROOMS[i]; break; }
    }

    var unowned = FURNITURE.filter(function (f) { return state.owned.indexOf(f.id) < 0; })
      .sort(function (a, b) { return a.price - b.price; });
    var next = unowned[0];
    var goal = byId('goalLine');
    if (roomCount >= 12 && lockedRoom) {
      goal.textContent = state.bricks >= lockedRoom.cost
        ? ('可以扩建「' + lockedRoom.name + '」啦，点下方「📐 扩建」')
        : ('这间屋有点挤了，再攒 ' + (lockedRoom.cost - state.bricks) + ' 枚金币扩建' + lockedRoom.name);
    } else if (!next) {
      goal.textContent = '家具都收集齐了，小屋被你装得满满当当！';
    } else if (state.bricks >= next.price) {
      goal.textContent = '现在就能买下 ' + furnitureLabel(next) + ' 啦';
    } else {
      goal.textContent = '再答对 ' + (next.price - state.bricks) + ' 个词，就能买下 ' + furnitureLabel(next);
    }

  }

  function renderStartButton(prev) {
    var label = byId('startLabel');
    var sub = byId('startSub');
    var startBtn = byId('btnStart');
    if (prev.roundsUsed >= MAX_ROUNDS) {
      startBtn.disabled = true;
      label.textContent = '已学完';
      sub.textContent = MAX_ROUNDS + ' 轮完成';
    } else {
      startBtn.disabled = false;
      if (prev.due + prev.fresh > 0) {
        label.textContent = '背单词';
        sub.textContent = prev.fresh > 0
          ? ('新' + prev.fresh + ' · 复' + prev.dueShown)
          : ('复习 ' + prev.dueShown + '词');
      } else {
        label.textContent = '自由练';
        sub.textContent = '温习词汇';
      }
    }

    var dueMistakes = dueMistakeWords();
    var mBtn = byId('btnMistakes');
    if (dueMistakes.length > 0 && mistakeSessionsToday() < 1) {
      mBtn.classList.remove('hidden');
      byId('mistakeCount').textContent = dueMistakes.length;
    } else {
      mBtn.classList.add('hidden');
    }
  }

  /* ---------------- 英文小屋任务 ---------------- */
  function renderMissionButton() {
    var btn = byId('btnMission');
    var sub = byId('missionRailSub');
    var done = state.stats.roomMissionDay === todayKey();
    btn.disabled = done || !!roomMission;
    if (sub) sub.textContent = done ? '已完成' : (MISSION_REWARD + ' 枚金币');
  }

  function beginRoomMission() {
    if (roomMission || state.stats.roomMissionDay === todayKey()) return;
    cancelPlacement();
    clearSelection();
    roomMission = ROOM_MISSIONS[state.stats.roomMissionsDone % ROOM_MISSIONS.length];
    byId('missionPrompt').textContent = roomMission.prompt;
    byId('missionStatus').textContent = '读读英文，再点屋里的物品。';
    byId('room').classList.add('finding');
    byId('roomMission').classList.remove('hidden');
    renderMissionButton();
    byId('btnMissionSpeak').focus();
  }

  function closeRoomMission() {
    roomMission = null;
    byId('room').classList.remove('finding');
    byId('roomMission').classList.add('hidden');
    renderMissionButton();
  }

  function answerRoomMission(e) {
    if (!roomMission) return;
    var target = e.target.closest('#window, #door, #wallClock, #lightSwitch, #stringLights');
    if (!target) return;
    e.stopPropagation();
    if (target.id !== roomMission.target) {
      sfxWrong();
      byId('missionStatus').textContent = '再找找。你可以听一遍，或点提示。';
      return;
    }
    var day = todayKey();
    if (state.stats.roomMissionDay !== day) {
      state.stats.roomMissionDay = day;
      state.stats.roomMissionsDone++;
      state.stats.bricksEarned = (state.stats.bricksEarned || 0) + MISSION_REWARD;
      state.bricks += MISSION_REWARD;
      save();
      updateBricks();
      renderGoal();
      flyBrick(target);
      sfxCorrect();
      toast('找到啦！获得 ' + MISSION_REWARD + ' 枚金币');
    }
    closeRoomMission();
  }

  /* ---------------- 宠物、花园和学习地图 ---------------- */
  function kairoPetSprite(kindId, activity) {
    if (kindId === 'dog') {
      if (activity === 'walk') return 'assets/sprites/dog_walk.png';
      if (activity === 'rest') return 'assets/sprites/dog_sleep.png';
      return 'assets/sprites/dog_sit.png';
    }
    if (kindId === 'rabbit') {
      if (activity === 'walk') return 'assets/sprites/rabbit_hop.png';
      if (activity === 'rest') return 'assets/sprites/rabbit_sleep.png';
      return 'assets/sprites/rabbit_sit.png';
    }
    if (activity === 'walk') return 'assets/sprites/cat_walk.png';
    if (activity === 'rest') return 'assets/sprites/cat_sleep.png';
    if (activity === 'play') return 'assets/sprites/cat_yarn.png';
    return 'assets/sprites/cat_sit.png';
  }

  function kairoGardenSprite(id) {
    if (id === 'flower') return 'assets/sprites/garden_flower.png';
    if (id === 'strawberry') return 'assets/sprites/garden_strawberry.png';
    if (id === 'carrot') return 'assets/sprites/garden_carrot.png';
    return 'assets/sprites/garden_seedling.png';
  }

  function gardenArt(id, className) {
    return '<img class="kairo-garden-sprite' + (className ? ' ' + className : '') +
      '" src="' + kairoGardenSprite(id) + '" alt="" draggable="false">';
  }

  function currentPetTask(pet) {
    return WORLD.care[pet.challenges % WORLD.care.length];
  }

  function renderPetActivity() {
    var pet = state.world.pet;
    var roomPet = byId('roomPet');
    roomPet.classList.toggle('hidden', !pet);
    if (actorsCtrl) actorsCtrl.refresh();
    if (!pet) return;

    var kind = WORLD.findById(WORLD.pets, pet.kind);
    var name = pet.name || kind.name;
    var spot = PET_SPOTS[petSpot];
    roomPet.setAttribute('aria-label', name);
    var avatar = byId('petPortrait');
    if (avatar) {
      var spriteSrc = kairoPetSprite(pet.kind, petActivity);
      if (avatar.dataset.kind !== pet.kind) {
        avatar.dataset.kind = pet.kind;
        avatar.innerHTML = '<span class="pet-avatar">' +
          '<img class="pet-art kairo-pet-sprite" src="' + spriteSrc + '" alt="" draggable="false">' +
          '<span class="pet-scarf" aria-hidden="true">' + (KAIRO ? KAIRO.scarfSvg : '') + '</span></span>';
      } else {
        var img = avatar.querySelector('img.kairo-pet-sprite');
        if (img && img.getAttribute('src') !== spriteSrc) img.setAttribute('src', spriteSrc);
      }
      avatar.dataset.activity = petActivity;
      avatar.style.setProperty('--pet-x', spot.x + '%');
      avatar.classList.toggle('has-scarf', pet.scarf);
    }

    var descriptions = {
      walk: '正在屋里到处走走。',
      look: '停下来四处看看。',
      play: kind.play,
      rest: kind.rest,
      care: '正和你待在一起。',
      greet: '抬起头向你打招呼。'
    };
    var nameGap = /[A-Za-z0-9]$/.test(name) ? ' ' : '';
    byId('petActivity').textContent = name + nameGap + descriptions[petActivity];
  }

  function petIsOnScreen() {
    return !document.hidden && state.world.pet && (
      byId('screen-home').classList.contains('active') || byId('screen-pet').classList.contains('active')
    );
  }

  function schedulePetActivity(delay) {
    clearTimeout(petTimer);
    if (!petIsOnScreen()) return;

    petTimer = setTimeout(function () {
      if (!petIsOnScreen()) return;
      var choices = PET_ACTIVITIES.filter(function (activity) {
        return activity.id !== petActivity;
      });
      var next = choices[Math.floor(Math.random() * choices.length)];
      petActivity = next.id;
      if (next.id === 'walk') {
        var spots = PET_SPOTS.map(function (_, index) { return index; }).filter(function (index) {
          return index !== petSpot;
        });
        petSpot = spots[Math.floor(Math.random() * spots.length)];
      }
      renderPetActivity();
      schedulePetActivity(next.duration + Math.random() * 1600);
    }, delay);
  }

  function renderPetChallenge() {
    var pet = state.world.pet;
    var done = pet.challengeDay === todayKey();
    byId('petPrompt').textContent = done ? '' : currentPetTask(pet).prompt;
    byId('petChallengeStatus').textContent = done ? '今天的英文任务完成了！' : '选一个照顾动作，完成可得 ' + PET_REWARD + ' 枚金币。';
    byId('petHintControls').classList.toggle('hidden', done);
  }

  function renderPet() {
    var pet = state.world.pet;
    byId('petAdoption').classList.toggle('hidden', !!pet);
    byId('petCare').classList.toggle('hidden', !pet);
    if (!pet) {
      byId('petChoices').innerHTML = WORLD.pets.map(function (kind) {
        return '<button class="pet-choice" data-adopt="' + kind.id + '">' +
          '<img class="pet-art kairo-pet-sprite" src="' + kairoPetSprite(kind.id, 'look') + '" alt="" draggable="false">' +
          '<strong>领养' + kind.name + '</strong>' +
          '<span lang="en">' + kind.en + '</span></button>';
      }).join('');
      return;
    }

    var kind = WORLD.findById(WORLD.pets, pet.kind);
    byId('petName').value = pet.name;
    byId('petName').placeholder = kind.name;
    byId('petMood').textContent = '';
    byId('petBond').textContent = pet.bond + ' / ' + WORLD.maxPetBond;
    byId('petCareChoices').innerHTML = WORLD.care.map(function (action) {
      return '<button class="btn soft" data-care="' + action.id + '">' + action.label + '</button>';
    }).join('');
    byId('petTricks').innerHTML = PET_TRICKS.map(function (trick) {
      return '<button class="btn soft" data-pet-trick="' + trick.id + '">' + trick.label +
        '<small>亲密度 ' + trick.bond + '</small></button>';
    }).join('');
    updatePetTricks(pet.bond);
    updatePetBondPace();
    renderPetScarf();
    renderPetChallenge();
  }

  function renderPetScarf() {
    var scarf = state.world.pet.scarf;
    renderPetActivity();
    byId('btnPetScarf').setAttribute('aria-pressed', String(scarf));
    byId('btnPetScarf').textContent = scarf ? '取下围巾' : '戴围巾';
  }

  function updatePetTricks(bond) {
    PET_TRICKS.forEach(function (trick) {
      $('[data-pet-trick="' + trick.id + '"]', byId('petTricks')).disabled = bond < trick.bond;
    });
  }

  function updatePetBondPace() {
    var pet = state.world.pet;
    if (!pet || !byId('screen-pet').classList.contains('active')) return;
    var remaining = WORLD.petBondChances(pet, todayKey());
    var seconds = Math.ceil(WORLD.petBondCooldown(pet, Date.now()) / 1000);
    var message;
    if (pet.bond >= WORLD.maxPetBond) {
      message = '亲密度满啦，随时都可以一起玩。';
    } else if (!remaining) {
      message = '今天的亲密度已经拿满啦，明天还可以继续。';
    } else if (seconds > 0) {
      message = '再过 ' + seconds + ' 秒，可以用另一种照顾增加亲密度。';
    } else {
      message = '今天还能通过 ' + remaining + ' 种不同的照顾增加亲密度。';
    }
    var indicator = byId('petBondPace');
    if (indicator.textContent !== message) indicator.textContent = message;
  }

  function askPetToDoTrick(trick) {
    var pet = state.world.pet;
    if (!pet || !trick || pet.bond < trick.bond) return;
    if (trick.id === 'walk') petSpot = 1;
    petActivity = trick.id;
    renderPetActivity();
    byId('petMood').textContent = trick.id === 'walk' ? '它来到你身边啦！' : '';
    speak(trick.en);
    schedulePetActivity(3000);
  }

  function careForPet(action, button) {
    var pet = state.world.pet;
    if (!pet || !action) return;
    var day = todayKey();
    var earnedBond = WORLD.rewardPetCare(pet, action, day, Date.now());
    var taskPending = pet.challengeDay !== day;
    var rewarded = taskPending && action.id === currentPetTask(pet).id;
    if (rewarded) {
      pet.challengeDay = day;
      pet.challenges++;
      state.bricks += PET_REWARD;
      state.stats.bricksEarned = (state.stats.bricksEarned || 0) + PET_REWARD;
    }
    save();
    byId('petBond').textContent = pet.bond + ' / ' + WORLD.maxPetBond;
    updatePetTricks(pet.bond);
    updatePetBondPace();
    byId('petMood').textContent = action.response + (earnedBond ? ' 亲密度 +1' : '');
    petActivity = 'care';
    renderPetActivity();
    schedulePetActivity(3000);
    var portrait = byId('petPortrait');
    portrait.classList.remove('pet-bounce');
    void portrait.offsetWidth;
    portrait.classList.add('pet-bounce');
    if (rewarded) {
      renderPetChallenge();
      updateBricks();
      flyBrick(button);
      sfxCorrect();
      toast('完成英文照顾任务，获得 ' + PET_REWARD + ' 枚金币');
    } else {
      if (taskPending) byId('petChallengeStatus').textContent = '它很开心。再读读指令，看看英文任务需要哪一个动作。';
      sfxPop();
    }
  }

  function patPet() {
    var pet = state.world.pet;
    if (!pet) return;
    var kind = WORLD.findById(WORLD.pets, pet.kind);
    var name = pet.name || (kind ? kind.name : '小伙伴');
    var gap = /[A-Za-z0-9]$/.test(name) ? ' ' : '';
    var replies = [
      name + gap + '蹭了蹭你的手，开心极了！',
      name + gap + '眯起眼睛，很喜欢你摸摸它。',
      name + gap + '开心地摇了摇尾巴！'
    ];
    petActivity = 'care';
    renderPetActivity();
    byId('petMood').textContent = replies[Math.floor(Math.random() * replies.length)];
    var portrait = byId('petPortrait');
    portrait.classList.remove('pet-bounce');
    void portrait.offsetWidth;
    portrait.classList.add('pet-bounce');
    sfxPop();
    speak(kind && kind.en === 'dog' ? 'Good puppy!' : 'Good kitty!');
    schedulePetActivity(2600);
  }

  function practicedWordCount() {
    return allWords().filter(function (word) {
      var progress = state.progress[word.id];
      return progress && progress.correct > 0;
    }).length;
  }

  function seedAvailable(plant) {
    if (plant.requirement === 'mission') return state.stats.roomMissionsDone >= 1;
    if (plant.requirement === 'words') return practicedWordCount() >= 10;
    return true;
  }

  function gardenCountdown(plot, now) {
    var seconds = Math.max(0, Math.ceil((plot.readyAt - now) / 1000));
    return seconds >= 60 ? Math.floor(seconds / 60) + ' 分 ' + seconds % 60 + ' 秒' : seconds + ' 秒';
  }

  function renderGardenPlots(now) {
    byId('gardenPlots').innerHTML = state.world.plots.map(function (plot, index) {
      var stage = WORLD.plotStage(plot, now);
      var plant = WORLD.findById(WORLD.plants, plot ? plot.kind : selectedSeed);
      var art = stage === 'ready' ? gardenArt(plant.id, 'plant-art') :
        plot ? gardenArt('seedling', 'plant-art') : '';
      var note = { empty: '空地', seed: '种好了，浇些水吧', growing: '正在长大', ready: '可以收获了' }[stage];
      var action = { empty: '种' + plant.name, seed: '浇水', growing: '生长中', ready: '收获' + plant.name }[stage];
      return '<article class="garden-plot" data-stage="' + stage + '">' +
        '<div class="plot-bed">' + art + '</div>' +
        '<h4>' + (plot ? plant.name : '地块 ' + (index + 1)) + '</h4><span class="plot-note">' + note + '</span>' +
        (stage === 'growing' ? '<span class="plot-time">' + gardenCountdown(plot, now) + '</span>' :
          '<button class="btn soft" data-plot="' + index + '" aria-label="' + action + '，地块 ' + (index + 1) + '">' + action + '</button>') +
        '</article>';
    }).join('');
  }

  function updateGardenGrowth() {
    if (!byId('screen-garden').classList.contains('active')) return;
    var now = Date.now();
    var plots = $$('.garden-plot', byId('gardenPlots'));
    if (plots.some(function (element, index) {
      return element.dataset.stage !== WORLD.plotStage(state.world.plots[index], now);
    })) {
      renderGardenPlots(now);
      return;
    }
    plots.forEach(function (element, index) {
      var clock = $('.plot-time', element);
      if (clock) clock.textContent = gardenCountdown(state.world.plots[index], now);
    });
  }

  function renderGarden() {
    if (!seedAvailable(WORLD.findById(WORLD.plants, selectedSeed))) selectedSeed = 'flower';
    byId('gardenSeeds').innerHTML = WORLD.plants.map(function (plant) {
      var available = seedAvailable(plant);
      return '<button class="seed-choice" data-seed="' + plant.id + '" aria-pressed="' + (selectedSeed === plant.id) + '"' +
        (available ? '' : ' disabled') + '>' + gardenArt(plant.id, 'seed-art') +
        '<strong>' + plant.name + '</strong><span lang="en">' + plant.en + '</span>' +
        (available ? '' : '<small>' + plant.unlockText + '</small>') + '</button>';
    }).join('');
    renderGardenPlots(Date.now());
    byId('gardenHarvests').textContent = WORLD.plants.map(function (plant) {
      return plant.name + ' ' + state.world.harvests[plant.id];
    }).join(' · ');
    byId('gardenGrounds').classList.toggle('flower-fence', state.world.flowerFence);
    byId('btnGardenFence').setAttribute('aria-pressed', String(state.world.flowerFence));
    byId('btnGardenFence').textContent = state.world.flowerFence ? '换回木围栏' : '布置花边围栏';
  }

  function workGardenPlot(index) {
    if (!Number.isInteger(index) || index < 0 || index >= state.world.plots.length) return;
    var plot = state.world.plots[index];
    var now = Date.now();
    var stage = WORLD.plotStage(plot, now);
    var plant = WORLD.findById(WORLD.plants, plot ? plot.kind : selectedSeed);
    if (stage === 'empty' && seedAvailable(plant)) {
      state.world.plots[index] = { kind: plant.id, readyAt: 0 };
    } else if (stage === 'seed') {
      plot.readyAt = now + plant.duration;
    } else if (stage === 'ready') {
      state.world.harvests[plant.id]++;
      state.world.plots[index] = null;
      speak(plant.en);
      toast('收获了' + plant.name + '！');
    } else {
      return;
    }
    save();
    renderGarden();
    var next = $('[data-plot="' + index + '"]', byId('gardenPlots'));
    if (next) next.focus();
    sfxPop();
  }

  function renderChapterMap() {
    var book = WORLD.findById(BOOKS, mapBookId) || defaultBook();
    var badges = state.world.chapterBadges[book.id];
    var chapters = WORLD.chapterProgress(book, state.progress);
    byId('mapBookTitle').textContent = '新概念英语 · ' + book.name;
    byId('mapBookRow').classList.toggle('hidden', BOOKS.length < 2);
    byId('mapBook').innerHTML = bookOptions(book.id);
    byId('mapBadgeCount').textContent = '已获得 ' + badges.filter(Boolean).length + ' 枚纪念章';
    byId('chapterMap').innerHTML = chapters.map(function (chapter) {
      var title = '<span class="chapter-lessons">第 ' + chapter.from + '–' + chapter.to + ' 课</span>' +
        '<h3>' + escapeHtml(chapter.name) + '</h3>';
      var detail = chapter.missingLessons.length
        ? '<p>待补第 ' + chapter.missingLessons.join('、') + ' 课，补齐后开放纪念章。</p>' : '';
      var reward = badges[chapter.index] ? '<p class="chapter-badge">纪念章已获得</p>' :
        chapter.complete ? '<button class="btn soft" data-chapter="' + chapter.index + '">领取纪念章与 ' + CHAPTER_REWARD + ' 枚金币</button>' : '';
      return '<li class="chapter">' + title +
        '<p>答对 ' + chapter.practiced + ' / ' + chapter.words + ' 个已收录单词</p>' +
        '<progress aria-label="' + escapeHtml(chapter.name) + '答对的词数" value="' + chapter.practiced + '" max="' + chapter.words + '"></progress>' +
        detail + reward + '</li>';
    }).join('');
  }

  function claimChapterBadge(index) {
    var book = WORLD.findById(BOOKS, mapBookId);
    if (!book) return;
    var badges = state.world.chapterBadges[book.id];
    var chapter = WORLD.chapterProgress(book, state.progress).find(function (entry) { return entry.index === index; });
    if (!chapter || !chapter.complete || badges[index]) return;
    badges[index] = true;
    state.bricks += CHAPTER_REWARD;
    state.stats.bricksEarned = (state.stats.bricksEarned || 0) + CHAPTER_REWARD;
    save();
    updateBricks();
    renderChapterMap();
    sfxCorrect();
    toast('获得「' + chapter.name + '」纪念章和 ' + CHAPTER_REWARD + ' 枚金币');
  }

  /* ---------------- 房间里的家具 (2D) ---------------- */
  function furnitureThumbHtml(item, className) {
    if (item.sprite) {
      return '<div class="' + (className || 'shop-thumb') + '"><img src="' + escapeHtml(item.sprite) + '" alt="" draggable="false"></div>';
    }
    return '<div class="' + (className || 'shop-thumb') + '"><div class="kairo-fallback-badge"><span>' + escapeHtml(item.emoji || '🪑') + '</span></div></div>';
  }

  function furnitureArt(item) {
    return furnitureThumbHtml(item, 'shop-thumb');
  }

  function updateEaselArt() {
    if (KAIRO) KAIRO.syncEaselOverlay(state);
  }

  function furnitureLabel(item) {
    return item.emoji ? item.emoji + ' ' + item.name : item.name;
  }

  function currentPlacedInRoom() {
    var current = state.currentRoom || 'main';
    return (state.placed || []).filter(function (p) { return (p.room || 'main') === current; });
  }

  function placementZoneLabel(item) {
    if (item.placement === 'wall') return '墙面';
    if (item.placement === 'surface') return '桌面';
    return '地面';
  }

  function onDeskClick(deskEl, fixture) {
    if (actorsCtrl && actorsCtrl.visit) actorsCtrl.visit('desk');
    speak(fixture.en);
    showItemBubble(deskEl, fixture);
    sfxPop();
  }

  function onItemKeyDown(e, el, placed) {
    if (pendingPlace || e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopPropagation();
    selectPlaced(placed, el);
    playItemEffect(placed, el);
  }

  function renderRoom() {
    var stageEl = byId('roomStage');
    var itemsEl = byId('roomItems');
    if (!stageEl || !itemsEl || !KAIRO) return;
    KAIRO.renderRoom({
      stageEl: stageEl,
      itemsEl: itemsEl,
      state: state,
      furnMap: furnMap,
      selectedId: selectedPlaced ? selectedPlaced.item : null,
      onItemPointerDown: onItemPointerDown,
      onItemKeyDown: onItemKeyDown,
      onDeskClick: onDeskClick,
      speak: speak
    });
    if (actorsCtrl) actorsCtrl.refresh();
  }

  function onItemPointerDown(e, el, placed) {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    if (pendingPlace) return;
    var startX = e.clientX, startY = e.clientY;
    var stage = byId('roomStage');
    var rect = stage.getBoundingClientRect();
    var sw = rect.width || 640;
    var sh = rect.height || 320;
    var item = furnMap[placed.item];
    if (!item || !KAIRO) return;
    var initial = KAIRO.resolvePlacedFreePos(placed, item, currentPlacedInRoom());
    var moved = false;
    var lastPos = initial;

    try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }

    function move(ev) {
      if (ev.pointerId !== e.pointerId) return;
      var dx = ev.clientX - startX;
      var dy = ev.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) > 7) {
        moved = true;
        if (actorsCtrl) actorsCtrl.releaseFurniture(placed.item);
        el.classList.add('dragging');
        clearSelection();
      }
      if (!moved) return;
      var fx = initial.fx + dx / sw;
      var fy = initial.fy + dy / sh;
      lastPos = KAIRO.findLanding(item, fx, fy, state.placed, furnMap, sw, sh, state.currentRoom) || initial;
      el.style.left = (lastPos.fx * 100) + '%';
      el.style.top = (lastPos.fy * 100) + '%';
      el.style.zIndex = '999';
    }

    function up(ev) {
      if (ev.pointerId !== e.pointerId) return;
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      if (ev.type === 'pointercancel') {
        renderRoom();
        return;
      }
      if (moved) {
        setSupport(placed, lastPos);
        placed.fx = lastPos.fx;
        placed.fy = lastPos.fy;
        delete placed.gx;
        delete placed.gy;
        delete placed.side;
        delete placed.t;
        delete placed.heightRatio;
        delete placed.slotId;
        delete placed.placement;
        save();
        renderRoom();
        sfxPop();
        dismissHint();
      } else if (ev.type === 'pointerup') {
        selectPlaced(placed, el);
        playItemEffect(placed, el);
      }
    }

    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  function selectPlaced(placed, el) {
    selectedPlaced = placed;
    $$('.room-item').forEach(function (x) { x.classList.remove('selected'); });
    if (el) el.classList.add('selected');
    var item = furnMap[placed.item];
    byId('toolbarName').textContent = item ? item.name : '家具';
    byId('roomToolbar').classList.remove('hidden');
  }

  function clearSelection() {
    selectedPlaced = null;
    $$('.room-item').forEach(function (x) { x.classList.remove('selected'); });
    byId('roomToolbar').classList.add('hidden');
  }

  function removeSelected() {
    if (!selectedPlaced) return;
    var name = (furnMap[selectedPlaced.item] || {}).name || '家具';
    var target = selectedPlaced.item;
    if (actorsCtrl) actorsCtrl.releaseFurniture(target);
    state.placed = state.placed.filter(function (p) { return p.item !== target && p.support !== target; });
    clearSelection();
    save();
    renderRoom();
    renderBottomShop();
    sfxPop();
    toast(name + ' 收进仓库啦');
  }

  function setSupport(entry, pos) {
    if (pos.offset) entry.offset = pos.offset;
    else delete entry.offset;
    if (pos.support) entry.support = pos.support;
    else delete entry.support;
    if (furnMap[entry.item].providesSurface) {
      state.placed.forEach(function (p) {
        if (p.support === entry.item) p.room = entry.room;
      });
    }
  }

  function placeItem(itemId, px, py) {
    var item = furnMap[itemId];
    if (!item || !KAIRO) return false;
    var stage = byId('roomStage');
    var sw = stage.clientWidth || 640;
    var sh = stage.clientHeight || 320;
    var pos = KAIRO.findLanding(item, px / sw, py / sh, state.placed, furnMap, sw, sh, state.currentRoom);
    if (!pos) {
      toast('这里放不下啦，先收回一些家具吧');
      return false;
    }
    var existing = state.placed.find(function (p) { return p.item === itemId; });
    if (existing) {
      existing.room = state.currentRoom;
      existing.fx = pos.fx;
      existing.fy = pos.fy;
      delete existing.gx;
      delete existing.gy;
      delete existing.side;
      delete existing.t;
      delete existing.heightRatio;
      delete existing.slotId;
      delete existing.placement;
    } else {
      existing = { item: itemId, fx: pos.fx, fy: pos.fy, room: state.currentRoom };
      state.placed.push(existing);
    }
    if (actorsCtrl) actorsCtrl.releaseFurniture(itemId);
    setSupport(existing, pos);
    cancelPlacement();
    save();
    renderRoom();
    renderBottomShop();
    sfxPop();
    dismissHint();
    toast('摆好啦');
    return true;
  }

  function cancelPlacement() {
    pendingPlace = null;
    byId('room').classList.remove('placing', 'placing-wall');
    byId('placeGuide').hidden = true;
    byId('placeGhost').hidden = true; byId('placeGhost').innerHTML = '';
  }

  function previewPlacement(x, y) {
    var item = furnMap[pendingPlace];
    if (!item) return;
    var stage = byId('roomStage'), w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    var ghost = byId('placeGhost');
    var pos = KAIRO.findLanding(item, x / w, y / h, state.placed, furnMap, w, h, state.currentRoom);
    ghost.hidden = !pos;
    if (!pos) return;
    var box = KAIRO.itemRenderBox(item, w, h);
    ghost.style.width = box.width + 'px';
    ghost.style.height = box.height + 'px';
    ghost.style.left = pos.fx * 100 + '%';
    ghost.style.top = pos.fy * 100 + '%';
    ghost.style.transform = item.isRug || item.placement === 'wall' ?
      'translate(-50%, -50%)' : 'translate(-50%, -88%)';
  }

  function enterPlacement(itemId) {
    var item = furnMap[itemId];
    if (!item) return;
    if (roomMission) closeRoomMission();
    pendingPlace = itemId;
    clearSelection();
    closeSheet();
    showScreen('home');
    renderHome();
    byId('room').classList.add('placing');
    var wall = item.placement === 'wall';
    byId('room').classList.toggle('placing-wall', wall);
    byId('placeGuide').hidden = false;
    var source = itemRoom(itemId);
    var passengers = state.placed.filter(function (p) { return p.support === itemId; });
    byId('placeLabel').textContent = (source && source.id !== state.currentRoom ? '从' + source.name + '搬来' : '') + item.name + (passengers.length ? ' · 连同' + passengers.map(function (p) { return furnMap[p.item].name; }).join('、') : wall ? ' · 点墙面挂好' : item.fitsOn ? ' · 点电视柜或地板' : item.placement === 'surface' ? ' · 点桌面或地板' : ' · 点地板摆好');
    byId('placeGhost').innerHTML = KAIRO.renderSpriteHtml(item, state);
    var stage = byId('roomStage');
    previewPlacement(stage.clientWidth * .55, stage.clientHeight * (wall ? .34 : .78));
  }

  function playItemEffect(placed, el) {
    var itemId = placed.item;
    var item = furnMap[itemId];
    if (!item) return;
    speak(item.en);
    if (actorsCtrl && actorsCtrl.visit) actorsCtrl.visit(placed.item);
    if (item.kind === 'easel') {
      painter.open(state.easelPainting);
      return;
    }
    if (item.kind === 'bookshelf') {
      renderWordbook();
      showScreen('wordbook');
      return;
    }
    showItemBubble(el, item);
    el.classList.add('bounce');
    setTimeout(function () { el.classList.remove('bounce'); }, 520);

    if (item.kind === 'table' && el.classList.contains('occupied')) {
      toast('桌上有摆件，挪开后可以放茶杯');
    } else if (item.kind === 'table' || item.kind === 'fan' || itemId === 'f_home_tv') {
      placed.active = !placed.active;
      el.classList.toggle('item-active', placed.active);
      save();
      sfxPop();
    } else if (itemId === 'f_cat') {
      sfxMeow();
      hearts(el, '💗');
    } else if (itemId === 'f_rabbit' || itemId === 'f_plant' || itemId === 'f_bigplant' || itemId === 'f_cactus') {
      el.classList.add('wiggle');
      setTimeout(function () { el.classList.remove('wiggle'); }, 580);
      sfxPop();
    } else if (itemId === 'f_piano' || itemId === 'f_cozy_violin' || itemId === 'f_guitar') {
      playMelody([523, 659, 784, 1047]);
    } else if (itemId === 'f_musicbox' || itemId === 'f_record' || itemId === 'f_cozy_drums' || itemId === 'f_home_radio' || itemId === 'f_home_speaker') {
      playMelody([784, 659, 523, 587, 659]);
    } else if (itemId === 'f_home_floorlamp' || itemId === 'f_lamp' || itemId === 'f_cloud' || itemId === 'f_nightlight' || itemId === 'f_stars' || itemId === 'f_moon') {
      el.classList.toggle('lit');
      sfxPop();
    } else if (itemId === 'f_fish' || itemId === 'f_home_bathtub' || itemId === 'f_home_washer') {
      hearts(el, '🫧');
      sfxPop();
    } else {
      sfxPop();
    }
  }

  function showItemBubble(el, item) {
    var old = $('.item-bubble');
    if (old) old.remove();
    var r = el.getBoundingClientRect();
    var b = document.createElement('div');
    b.className = 'item-bubble';
    b.innerHTML = '<b>' + escapeHtml(item.en) + '</b><span>' + escapeHtml(item.zh) + '</span>';
    document.body.appendChild(b);
    b.style.left = clamp(r.left + r.width / 2, 50, window.innerWidth - 50) + 'px';
    var top = r.top - b.offsetHeight - 8;
    if (top < 8) top = r.bottom + 8;
    b.style.top = top + 'px';
    setTimeout(function () {
      b.style.transition = 'opacity .3s';
      b.style.opacity = '0';
      setTimeout(function () { b.remove(); }, 320);
    }, 1200);
  }

  function hearts(el, glyph) {
    var r = el.getBoundingClientRect();
    for (var i = 0; i < 3; i++) {
      (function (i) {
        var h = document.createElement('div');
        h.className = 'heart';
        h.textContent = glyph;
        h.style.left = (r.left + r.width / 2 + (Math.random() - 0.5) * 22) + 'px';
        h.style.top = (r.top + r.height * 0.2) + 'px';
        h.style.animationDelay = (i * 90) + 'ms';
        document.body.appendChild(h);
        setTimeout(function () { h.remove(); }, 1400);
      })(i);
    }
  }

  /* ---------------- 家具店 & 底部木架商店 ---------------- */
  function itemRoom(id) {
    var entry = state.placed.find(function (p) { return p.item === id; });
    return entry && roomById(entry.room || 'main');
  }

  function department(f) {
    if (f.department) return f.department;
    var key = f.id.slice(2);
    if (/^(bed|wardrobe|slippers|lamp|mirror|basket|nightlight)$/.test(key)) return 'bedroom';
    if (/^(books|chair|bookshelf|map|shelf|telescope)$/.test(key)) return 'study';
    if (/^(ball|bear|balloon|skate|musicbox|record|guitar|easel|rabbit|unicorn|piano|tent)$/.test(key)) return 'hobby';
    if (/^(fan|sofa|table|rug|cushion|cat|fish|donut|umbrella)$/.test(key)) return 'living';
    return 'decor';
  }

  function renderBottomShop() {
    var shelf = byId('bottomShopShelf');
    if (!shelf) return;

    var items = FURNITURE.filter(function (f) {
      return bottomShopFilter === 'all' || f.placement === bottomShopFilter;
    });
    items.sort(function (a,b) { return a.price - b.price; });
    shelf.innerHTML = items.map(function (f) {
      var owned = state.owned.indexOf(f.id) >= 0;
      var placed = itemRoom(f.id);
      var locked = f.unlockOwned && state.owned.length < f.unlockOwned;
      var priceHtml = locked
        ? '<span class="shelf-card-price">🔒 ' + f.unlockOwned + '件</span>'
        : owned
          ? '<span class="shelf-card-price owned-tag">' + (placed ? '在' + placed.name : '去摆放') + '</span>'
          : '<span class="shelf-card-price">' + COIN_ICON + ' ' + f.price + '</span>';
      return '<button type="button" class="shelf-card' + (owned ? ' owned' : '') + (locked ? ' locked' : '') + '" data-shelf-buy="' + f.id + '">' +
        '<div class="shelf-card-name">' + escapeHtml(f.name) + '</div>' +
        furnitureThumbHtml(f, 'shelf-card-thumb') +
        priceHtml +
        '</button>';
    }).join('');
  }

  function renderShop() {
    var grid = byId('shopGrid');
    var category = byId('shopDepartment').value;
    var mode = byId('shopMode').value;
    var query = byId('shopSearch').value.trim().toLowerCase();

    var items = FURNITURE.filter(function (f) {
      if (shopZone !== 'all' && f.placement !== shopZone) return false;
      if (category && department(f) !== category) return false;
      var owned = state.owned.indexOf(f.id) >= 0;
      if (mode === 'owned' && !owned) return false;
      if (mode === 'buy' && (owned || f.price > state.bricks || state.owned.length < (f.unlockOwned || 0))) return false;
      return !query || [f.name, f.en, f.zh].join(' ').toLowerCase().includes(query);
    });
    byId('shopCount').textContent = items.length + ' 件';
    grid.scrollTop = 0;
    grid.innerHTML = items.map(function (f) {
      var owned = state.owned.indexOf(f.id) >= 0;
      var placed = itemRoom(f.id);
      var locked = f.unlockOwned && state.owned.length < f.unlockOwned;
      var canBuy = !locked && !owned && state.bricks >= f.price;
      var btn;
      if (locked) {
        btn = '<button class="shop-btn" disabled>还差 ' + (f.unlockOwned - state.owned.length) + ' 件</button>';
      } else if (owned) {
        btn = '<button class="shop-btn go" data-buy="' + f.id + '">' + (placed ? (placed.id === state.currentRoom ? '调整位置' : '从' + placed.name + '搬来') : '去摆放') + '</button>';
      } else if (!canBuy) {
        btn = '<button class="shop-btn" disabled>金币不够</button>';
      } else {
        btn = '<button class="shop-btn" data-buy="' + f.id + '">买下</button>';
      }
      return '<div class="shop-card' + (owned ? ' owned' : '') + (locked ? ' locked' : '') + '">' +
        '<span class="zone-tag">' + placementZoneLabel(f) + '</span>' +
        '<div class="shop-emoji">' + furnitureArt(f) + '</div>' +
        '<div class="shop-name">' + escapeHtml(f.name) + '</div>' +
        '<div class="shop-english" lang="en">' + escapeHtml(f.en) + '</div>' +
        '<div class="shop-desc">' + escapeHtml(f.desc) + '</div>' +
        '<div class="shop-meta"><span class="shop-price">' + COIN_ICON + ' ' + f.price + '</span>' + btn + '</div>' +
        '</div>';
    }).join('');
    if (!items.length) grid.innerHTML = '<div class="shop-empty">没有符合条件的家具，试试清除筛选。</div>';
    if (byId('shopBricks')) byId('shopBricks').textContent = state.bricks;
  }

  function buyItem(item) {
    if (state.owned.indexOf(item.id) >= 0) { enterPlacement(item.id); return; }
    if (item.unlockOwned && state.owned.length < item.unlockOwned) {
      toast('再拥有 ' + (item.unlockOwned - state.owned.length) + ' 件家具，它才会出现');
      return;
    }
    if (state.bricks < item.price) {
      toast('还差 ' + (item.price - state.bricks) + ' 枚金币，再背几个词吧');
      sfxWrong();
      return;
    }
    state.bricks -= item.price;
    state.owned.push(item.id);
    save();
    updateBricks();
    sfxPop();
    confetti(46);
    toast('买到了 ' + furnitureLabel(item) + '！');
    renderShop();
    enterPlacement(item.id);
  }

  /* ---------------- 学习会话 ---------------- */
  function makeItem(word, isNew) {
    return { word: word, isNew: !!isNew, taught: false, retries: 0 };
  }

  function buildSession() {
    var words = allWords();
    var now = Date.now();
    var due = [];
    words.forEach(function (w) {
      var p = state.progress[w.id];
      if (p && p.box < 5 && (p.relearnStep || 0) === 0 && p.due <= now) due.push(w);
    });
    due.sort(function (a, b) { return state.progress[a.id].due - state.progress[b.id].due; });
    due = due.slice(0, REVIEWS_PER_ROUND);

    var introduced = introducedTodayCount();
    var energyLeft = Math.max(0, state.settings.newPerDay - introduced);
    var cap = Math.min(NEW_PER_ROUND, energyLeft);

    var freshPool = shuffle(words.filter(isFreshWord)).sort(function (a, b) {
      return (a.level - b.level) || ((a.lesson || 0) - (b.lesson || 0));
    });
    var fresh = freshPool.slice(0, cap);

    var items = [];
    var max = Math.max(due.length, fresh.length);
    for (var i = 0; i < max; i++) {
      if (due[i]) items.push(makeItem(due[i], false));
      if (fresh[i]) items.push(makeItem(fresh[i], true));
    }

    var free = false;
    if (items.length === 0) {
      free = true;
      var weak = words.filter(function (w) {
        var p = state.progress[w.id];
        return p && p.box < 5;
      });
      var pool = weak.length ? weak : words.filter(matchesCourse);
      shuffle(pool).slice(0, 8).forEach(function (w) { items.push(makeItem(w, false)); });
    }
    return { items: items, free: free };
  }

  function beginSession() {
    ensureDay();
    if (roundsToday() >= MAX_ROUNDS) {
      toast('今天的 ' + MAX_ROUNDS + ' 轮学完啦，明天再来吧');
      renderHome();
      return;
    }
    var built = buildSession();
    if (!built.items.length) { toast('词库还是空的，先去设置里加几个词吧'); return; }
    var newItems = built.items.filter(function (it) { return it.isNew; });
    var reviewItems = built.items.filter(function (it) { return !it.isNew; });
    session = {
      queue: [],
      newItems: newItems,
      reviewItems: reviewItems,
      phase: newItems.length ? 'learn' : 'quiz',
      learnIdx: 0,
      idx: 0,
      planned: 0,
      free: built.free,
      correctCount: 0,
      introduced: new Set(),
      bricks: 0,
      locked: false,
      token: Date.now()
    };
    document.body.classList.add('in-session');
    byId('feedbackBar').classList.add('hidden');
    byId('learnBar').style.width = '0%';
    byId('sessionBricks').textContent = '0';
    showScreen('learn');
    updateBricks();
    if (newItems.length) renderLearnCard();
    else startQuiz();
  }

  function startQuiz() {
    if (!session) return;
    session.phase = 'quiz';
    session.newItems.forEach(function (it) {
      it.taught = true;
      it.quizType = 'recognition';
    });
    if (session.newItems.length >= 3) {
      var listenPick = shuffle(session.newItems.slice()).slice(0, Math.min(2, Math.floor(session.newItems.length / 2)));
      listenPick.forEach(function (it) { it.quizType = 'listening'; });
    }
    session.queue = shuffle(session.reviewItems.concat(session.newItems));
    session.idx = 0;
    session.planned = session.queue.length;
    session.locked = false;
    byId('learnBar').style.width = '0%';
    renderCurrent();
  }

  function beginMistakeSession() {
    ensureDay();
    if (mistakeSessionsToday() >= 1) {
      toast('今天已经复习过错题啦，明天再来');
      return;
    }
    var words = dueMistakeWords();
    if (!words.length) {
      toast('现在没有到期的错题');
      return;
    }
    var items = words.slice(0, MISTAKE_PER_SESSION).map(function (w) {
      return { word: w, isNew: false, taught: true, retries: 0 };
    });
    state.stats.mistakeSessions = (state.stats.mistakeSessions || 0) + 1;
    save();
    session = {
      queue: [],
      newItems: [],
      reviewItems: items,
      phase: 'quiz',
      learnIdx: 0,
      idx: 0,
      planned: 0,
      free: false,
      mistake: true,
      correctCount: 0,
      introduced: new Set(),
      bricks: 0,
      locked: false,
      token: Date.now()
    };
    document.body.classList.add('in-session');
    byId('feedbackBar').classList.add('hidden');
    byId('learnBar').style.width = '0%';
    byId('sessionBricks').textContent = '0';
    showScreen('learn');
    updateBricks();
    startQuiz();
  }

  function beginWordbookMistakeSession() {
    ensureDay();
    var words = allWords().filter(function (w) { return wordStatus(w).key === 'mistake'; });
    if (!words.length) {
      toast('现在没有错题啦，太棒了！');
      return;
    }
    var items = shuffle(words).slice(0, 8).map(function (w) {
      return { word: w, isNew: false, taught: true, retries: 0 };
    });
    startMistakePractice(items);
  }

  function startMistakePractice(items) {
    session = {
      queue: [],
      newItems: [],
      reviewItems: items,
      phase: 'quiz',
      learnIdx: 0,
      idx: 0,
      planned: 0,
      free: false,
      mistake: true,
      correctCount: 0,
      introduced: new Set(),
      bricks: 0,
      locked: false,
      token: Date.now()
    };
    document.body.classList.add('in-session');
    byId('feedbackBar').classList.add('hidden');
    byId('learnBar').style.width = '0%';
    byId('sessionBricks').textContent = '0';
    showScreen('learn');
    updateBricks();
    startQuiz();
  }

  // 认识、测验和补答分别计数，进度只计算已完成的卡片。
  function showLearnProgress(label, done, total) {
    var fill = byId('learnBar');
    var caption = byId('learnPhase');
    if (!caption) {
      caption = document.createElement('span');
      caption.id = 'learnPhase';
      fill.parentElement.before(caption);
    }
    caption.textContent = label + ' ' + done + '/' + total;
    fill.style.width = Math.round(done / total * 100) + '%';
  }

  function showQuizProgress(done) {
    if (session.idx < session.planned) {
      showLearnProgress('测验', done, session.planned);
    } else {
      showLearnProgress('补答', done - session.planned, session.queue.length - session.planned);
    }
  }

  function speakOnCard(item, delay) {
    setTimeout(function () {
      if (!session || session.locked) return;
      var current = session.phase === 'learn' ? session.newItems[session.learnIdx] : session.queue[session.idx];
      if (current === item) speak(item.word.en);
    }, delay);
  }

  function renderLearnCard() {
    if (!session || session.phase !== 'learn') return;
    if (session.learnIdx >= session.newItems.length) { startQuiz(); return; }

    var item = session.newItems[session.learnIdx];
    var w = item.word;
    var total = session.newItems.length;
    var n = session.learnIdx + 1;
    var last = n === total;

    session.introduced.add(w.id);
    session.locked = false;
    byId('feedbackBar').classList.add('hidden');
    byId('feedbackBar').innerHTML = '';
    showLearnProgress('认识', n - 1, total);

    byId('learnBody').innerHTML =
      '<div class="teach-card">' +
      '<div class="teach-tag">' + (w.lesson ? lessonLabel(w) + ' · ' : '') + '新朋友</div>' +
      '<div class="teach-emoji">' + escapeHtml(w.emoji || '🧩') + '</div>' +
      '<div class="teach-word">' + escapeHtml(w.en) + '</div>' +
      '<div class="teach-zh">' + escapeHtml(w.zh) + '</div>' +
      (w.example ? '<button class="teach-example" id="btnTeachExample" type="button" lang="en">💬 ' + escapeHtml(w.example) + '</button>' : '') +
      '<button class="speak-btn" id="btnTeachSpeak" aria-label="听发音">🔊</button>' +
      '<div class="learn-counter">第 ' + n + ' / ' + total + ' 个新词 · 先认识，等会儿一起考</div>' +
      '<button class="btn primary big" id="btnKnowIt">' + (last ? '学完啦，开始答题' : '认识啦，下一个') + '</button>' +
      (last ? '<div class="spell-hint">接下来会打乱顺序考你，包含认词和听音哦</div>' : '') +
      '</div>';

    byId('btnTeachSpeak').addEventListener('click', function () { speak(w.en); });
    if (byId('btnTeachExample')) {
      byId('btnTeachExample').addEventListener('click', function () { speak(w.example); });
    }
    byId('btnKnowIt').addEventListener('click', function () {
      if (!session || session.phase !== 'learn') return;
      if (session.newItems[session.learnIdx] !== item) return;
      session.locked = true;
      item.taught = true;
      session.learnIdx++;
      if (session.learnIdx >= session.newItems.length) startQuiz();
      else renderLearnCard();
    });

    speakOnCard(item, 260);
    byId('learnBody').scrollTop = 0;
  }

  function renderCurrent() {
    if (!session) return;
    if (session.idx >= session.queue.length) { finishSession(); return; }
    var item = session.queue[session.idx];
    session.locked = false;
    byId('feedbackBar').classList.add('hidden');
    byId('feedbackBar').innerHTML = '';
    showQuizProgress(session.idx);
    renderQuestion(item);
    var body = byId('learnBody');
    body.scrollTop = 0;
  }

  function renderTeach(item) {
    var w = item.word;
    session.introduced.add(w.id);
    byId('learnBody').innerHTML =
      '<div class="teach-card">' +
      '<div class="teach-tag">' + (w.lesson ? lessonLabel(w) + ' · ' : '') + '新朋友</div>' +
      '<div class="teach-emoji">' + escapeHtml(w.emoji || '🧩') + '</div>' +
      '<div class="teach-word">' + escapeHtml(w.en) + '</div>' +
      '<div class="teach-zh">' + escapeHtml(w.zh) + '</div>' +
      '<button class="speak-btn" id="btnTeachSpeak" aria-label="听发音">🔊</button>' +
      '<button class="btn primary big" id="btnKnowIt">记住啦，考考我</button>' +
      '</div>';
    byId('btnTeachSpeak').addEventListener('click', function () { speak(w.en); });
    byId('btnKnowIt').addEventListener('click', function () {
      item.taught = true;
      renderQuestion(item);
    });
    speakOnCard(item, 260);
  }

  function chooseType(item) {
    var w = item.word;
    var p = state.progress[w.id];
    var box = p ? p.box : 0;
    if (item.quizType) return item.quizType;
    if (item.isNew) return 'recognition';
    var spellable = /^[A-Za-z]+$/.test(w.en) && w.en.length >= 3 && w.en.length <= 10;
    if (box >= 2 && spellable && Math.random() < 0.6) return 'spelling';
    if (box >= 1 && Math.random() < 0.55) return 'listening';
    return 'recognition';
  }

  function makeChoices(word, type) {
    var field = type === 'recognition' ? 'en' : 'zh';
    var correct = word[field];
    var isPhrase = word.en.indexOf(' ') >= 0;
    var pool = allWords().filter(function (w) { return w.id !== word.id; });
    var nearby = pool.filter(function (w) {
      return word.lesson && w.lesson && Math.abs(w.lesson - word.lesson) <= 3 && (w.en.indexOf(' ') >= 0) === isPhrase;
    });
    var same = pool.filter(function (w) { return w.cat === word.cat; });
    // 从刚学过的词里选干扰项，避免听音题只有正确答案眼熟。
    // 同形或同义的词无法区分，不能同时出现在一道题里。
    function key(value) { return value.trim().toLowerCase(); }
    var english = new Set([key(word.en)]);
    var meanings = new Set([key(word.zh)]);
    var chosen = [];
    function addFrom(arr) {
      var list = shuffle(arr);
      for (var i = 0; i < list.length && chosen.length < 3; i++) {
        var candidate = list[i];
        var en = key(candidate.en);
        var zh = key(candidate.zh);
        if (!en || !zh || english.has(en) || meanings.has(zh)) continue;
        english.add(en);
        meanings.add(zh);
        chosen.push(candidate[field]);
      }
    }
    addFrom(session.newItems.concat(session.reviewItems).map(function (item) { return item.word; }));
    if (chosen.length < 3) addFrom(pool.filter(function (w) { return state.progress[w.id]; }));
    if (chosen.length < 3) addFrom(nearby);
    if (chosen.length < 3) addFrom(same);
    if (chosen.length < 3) addFrom(pool);
    return shuffle([correct].concat(chosen));
  }

  function renderQuestion(item) {
    session.locked = false;
    var w = item.word;
    var type = chooseType(item);
    item.quizType = type;
    if (type === 'spelling') renderSpelling(item);
    else if (type === 'listening') renderListening(item);
    else renderRecognition(item);
  }

  function renderRecognition(item) {
    var w = item.word;
    var opts = makeChoices(w, 'recognition');
    byId('learnBody').innerHTML =
      '<div class="question-card">' +
      '<div class="q-top"><span class="q-type">看中文</span><span class="q-badge">选出英文</span></div>' +
      '<div class="q-prompt">' +
      '<div class="q-emoji">' + escapeHtml(w.emoji || '🧩') + '</div>' +
      '<div class="q-zh">' + escapeHtml(w.zh) + '</div>' +
      '<div class="q-sub">这个词的英文是？</div>' +
      '</div>' +
      '<div class="options">' + opts.map(function (v) {
        return '<button class="option" data-correct="' + (v === w.en ? '1' : '0') + '">' + escapeHtml(v) + '</button>';
      }).join('') + '</div>' +
      '</div>';
    bindChoice(item);
  }

  function renderListening(item) {
    var w = item.word;
    var opts = makeChoices(w, 'listening');
    byId('learnBody').innerHTML =
      '<div class="question-card">' +
      '<div class="q-top"><span class="q-type">听一听</span><span class="q-badge">选出中文意思</span></div>' +
      '<div class="q-prompt q-audio-only">' +
      '<button class="speak-btn big" id="btnReplay" aria-label="再听一次">🔊</button>' +
      '<div class="q-sub">点喇叭可以再听一次</div>' +
      '</div>' +
      '<div class="options">' + opts.map(function (v) {
        return '<button class="option" data-correct="' + (v === w.zh ? '1' : '0') + '">' + escapeHtml(v) + '</button>';
      }).join('') + '</div>' +
      '</div>';
    byId('btnReplay').addEventListener('click', function () { speak(w.en); });
    bindChoice(item);
    speakOnCard(item, 300);
  }

  function bindChoice(item) {
    $$('.option', byId('learnBody')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (!session || session.locked) return;
        var good = btn.dataset.correct === '1';
        $$('.option', byId('learnBody')).forEach(function (b) {
          b.disabled = true;
          if (b !== btn) b.classList.add('dim');
        });
        if (good) {
          btn.classList.remove('dim');
          btn.classList.add('correct');
        } else {
          btn.classList.add('wrong');
          var right = $$('.option', byId('learnBody')).find(function (b) { return b.dataset.correct === '1'; });
          if (right) { right.classList.remove('dim'); right.classList.add('correct'); }
        }
        commitAnswer(item, good, btn);
      });
    });
  }

  function renderSpelling(item) {
    var w = item.word;
    var letters = w.en.toLowerCase().split('');
    var tiles = shuffle(letters.map(function (ch, i) { return { ch: ch, id: i }; }));
    var answer = []; // tile indices, in order
    var used = new Set();

    byId('learnBody').innerHTML =
      '<div class="question-card">' +
      '<div class="q-top"><span class="q-type">拼一拼</span><span class="q-badge">' + letters.length + ' 个字母</span></div>' +
      '<div class="q-prompt">' +
      '<div class="q-emoji">' + escapeHtml(w.emoji || '🧩') + '</div>' +
      '<div class="q-zh">' + escapeHtml(w.zh) + '</div>' +
      '<button class="speak-btn small" id="btnSpellSpeak" aria-label="听发音">🔊</button>' +
      '</div>' +
      '<div class="spell-slots" id="spellSlots"></div>' +
      '<div class="spell-tiles" id="spellTiles"></div>' +
      '<div class="spell-actions">' +
      '<button class="btn soft" id="btnSpellBack">删一个</button>' +
      '<button class="btn primary" id="btnSpellCheck">检查</button>' +
      '</div>' +
      '<div class="spell-hint" id="spellHint">按顺序点字母，拼好后点检查</div>' +
      '</div>';

    var slotsEl = byId('spellSlots');
    var tilesEl = byId('spellTiles');
    var hintEl = byId('spellHint');

    function paintSlots() {
      var html = '';
      for (var i = 0; i < letters.length; i++) {
        var ch = answer[i] !== undefined ? tiles[answer[i]].ch : '';
        html += '<div class="spell-slot' + (ch ? ' filled' : '') + '">' + escapeHtml(ch) + '</div>';
      }
      slotsEl.innerHTML = html;
    }

    function paintTiles() {
      tilesEl.innerHTML = tiles.map(function (t, i) {
        return '<button class="spell-tile' + (used.has(i) ? ' used' : '') + '" data-i="' + i + '">' + escapeHtml(t.ch) + '</button>';
      }).join('');
      $$('.spell-tile', tilesEl).forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!session || session.locked) return;
          var i = Number(btn.dataset.i);
          if (used.has(i) || answer.length >= letters.length) return;
          used.add(i);
          answer.push(i);
          hintEl.textContent = '按顺序点字母，拼好后点检查';
          paintSlots();
          paintTiles();
        });
      });
    }

    function check() {
      if (!session || session.locked) return;
      if (answer.length < letters.length) {
        hintEl.textContent = '还差 ' + (letters.length - answer.length) + ' 个字母';
        slotsEl.classList.add('shake');
        setTimeout(function () { slotsEl.classList.remove('shake'); }, 420);
        return;
      }
      var built = answer.map(function (i) { return tiles[i].ch; }).join('');
      var good = built === letters.join('');
      if (!good) {
        slotsEl.classList.add('shake');
        setTimeout(function () { slotsEl.classList.remove('shake'); }, 420);
      }
      commitAnswer(item, good, slotsEl);
    }

    byId('btnSpellSpeak').addEventListener('click', function () { speak(w.en); });
    byId('btnSpellBack').addEventListener('click', function () {
      if (!session || session.locked) return;
      var last = answer.pop();
      if (last !== undefined) used.delete(last);
      paintSlots();
      paintTiles();
    });
    byId('btnSpellCheck').addEventListener('click', check);

    paintSlots();
    paintTiles();
    speakOnCard(item, 300);
  }

  function commitAnswer(item, good, sourceEl) {
    if (!session || session.locked) return;
    session.locked = true;
    showQuizProgress(session.idx + 1);
    if (!session.free) {
      ensureDay();
      if (!item.isNew && !item.retries && state.stats.reviewedWordsToday.indexOf(item.word.id) < 0) {
        state.stats.reviewedWordsToday.push(item.word.id);
      }
      gradeWord(item.word, good);
    }
    if (good) {
      session.correctCount++;
      item.earned = awardBrick(sourceEl);
      sfxCorrect();
      showFeedback(true, item, nextQuestion);
    } else {
      save();
      sfxWrong();
      item.retries = (item.retries || 0) + 1;
      if (item.retries <= 1) {
        session.queue.push({ word: item.word, quizType: item.quizType, isNew: false, taught: true, retries: item.retries });
      }
      showFeedback(false, item, nextQuestion);
    }
  }

  function awardBrick(sourceEl) {
    var getBrick = true;
    if (session && session.mistake) {
      if ((state.stats.mistakeBricks || 0) >= MISTAKE_BRICKS_PER_DAY) {
        getBrick = false;
      } else {
        state.stats.mistakeBricks = (state.stats.mistakeBricks || 0) + 1;
      }
    }
    state.stats.correct = (state.stats.correct || 0) + 1;
    if (getBrick) {
      state.bricks++;
      session.bricks++;
      state.stats.bricksEarned = (state.stats.bricksEarned || 0) + 1;
    }
    save();
    updateBricks();
    if (getBrick) flyBrick(sourceEl);
    return getBrick;
  }

  function flyBrick(fromEl) {
    if (!fromEl || !fromEl.getBoundingClientRect) return;
    var targetEl = document.body.classList.contains('in-session')
      ? byId('sessionBricks').parentElement
      : byId('brickChip');
    var target = targetEl.getBoundingClientRect();
    var from = fromEl.getBoundingClientRect();
    if (!target.width) return;
    var b = document.createElement('div');
    b.className = 'flying-brick coin-icon';
    b.setAttribute('aria-hidden', 'true');
    b.style.left = (from.left + from.width / 2) + 'px';
    b.style.top = (from.top + from.height / 2) + 'px';
    document.body.appendChild(b);
    var dx = target.left + target.width / 2 - (from.left + from.width / 2);
    var dy = target.top + target.height / 2 - (from.top + from.height / 2);
    b.animate([
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.6)', opacity: 0.2 }
    ], { duration: 620, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = function () {
      b.remove();
      var chip = byId('brickChip');
      chip.classList.add('just-gained');
      setTimeout(function () { chip.classList.remove('just-gained'); }, 500);
    };
  }

  function showFeedback(good, item, onNext) {
    var bar = byId('feedbackBar');
    var w = item.word;
    bar.className = 'feedback-bar ' + (good ? 'good' : 'bad');
    var exampleHtml = w.example ? '<div class="fb-example" lang="en">' + escapeHtml(w.example) + '</div>' : '';
    if (good) {
      bar.innerHTML = '<div class="fb-emoji">🎉</div>' +
        '<div class="fb-text"><div class="fb-title">太棒了！' + (item.earned ? '+1 ' + COIN_ICON : '今日错题金币已领完') + '</div>' +
        '<div class="fb-sub">' + escapeHtml(w.en) + ' · ' + escapeHtml(w.zh) + '</div>' + exampleHtml + '</div>' +
        '<button class="btn" id="fbNext">继续</button>';
    } else {
      bar.innerHTML = '<div class="fb-emoji">🌱</div>' +
        '<div class="fb-text"><div class="fb-title">没关系，再记一次</div>' +
        '<div class="fb-sub">正确答案：<b>' + escapeHtml(w.en) + '</b> · ' + escapeHtml(w.zh) + '</div>' + exampleHtml + '</div>' +
        '<button class="btn soft" id="fbNext">记住了</button>';
    }
    bar.classList.remove('hidden');
    var done = false;
    var tok = session ? session.token : null;
    function onKey(e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go();
      }
    }
    function go() {
      if (done) return;
      document.removeEventListener('keydown', onKey);
      if (!session || session.token !== tok) return;
      done = true;
      onNext();
    }
    byId('fbNext').addEventListener('click', go);
    document.addEventListener('keydown', onKey);
    setTimeout(function () {
      if (!done && session && session.token === tok) speak(w.en);
    }, 260);
  }

  function nextQuestion() {
    if (!session) return;
    session.locked = false;
    byId('feedbackBar').classList.add('hidden');
    byId('feedbackBar').innerHTML = '';
    session.idx++;
    renderCurrent();
  }

  function gradeWord(word, good) {
    var now = Date.now();
    var p = state.progress[word.id];
    if (!p) {
      p = state.progress[word.id] = {
        box: 0, due: now, firstSeen: todayKey(), lastSeen: '',
        seen: 0, correct: 0, wrong: 0, relearnStep: 0, relearnDue: 0
      };
    }
    p.seen = (p.seen || 0) + 1;
    p.lastSeen = todayKey();
    p.relearnStep = Number(p.relearnStep) || 0;
    p.relearnDue = Number(p.relearnDue) || 0;

    if (good) {
      p.correct = (p.correct || 0) + 1;
      if (p.relearnStep > 0) {
        if (p.relearnStep === 1) {
          p.relearnStep = 2;
          p.relearnDue = now + INTERVALS[1];
        } else if (p.relearnStep === 2) {
          p.relearnStep = 3;
          p.relearnDue = now + INTERVALS[2];
        } else {
          p.relearnStep = 0;
          p.relearnDue = 0;
          p.box = Math.min(2, Math.max(1, p.box || 0));
          p.due = now + INTERVALS[p.box];
        }
        if (p.relearnStep > 0) p.due = p.relearnDue;
      } else {
        p.box = Math.min(5, (p.box || 0) + 1);
        p.due = now + INTERVALS[p.box];
      }
    } else {
      p.wrong = (p.wrong || 0) + 1;
      p.relearnStep = 1;
      p.relearnDue = now + INTERVALS[0];
      p.box = Math.max(0, (p.box || 0) - 1);
      p.due = p.relearnDue;
    }
  }

  function showRoundReview(round) {
    // 每个首次答错的词只排入一次补答。保留原题型，专练时重新生成选项。
    var missed = round.queue.slice(round.planned);
    var first = round.planned - missed.length;
    var labels = { listening: '听音', recognition: '认词', spelling: '拼写' };
    var previous = byId('roundReview');
    if (previous) previous.remove();
    var review = document.createElement('div');
    review.id = 'roundReview';
    review.innerHTML = '<strong>首次答对 ' + first + '/' + round.planned + '（' +
      Math.round(first / round.planned * 100) + '%）</strong> · 共作答 ' + round.queue.length + ' 次';
    if (missed.length) {
      var corrected = round.correctCount - first;
      byId('summaryMsg').textContent = '补答时改对了 ' + corrected + ' 个词' +
        (corrected === missed.length ? '，继续保持！' : '，还有 ' + (missed.length - corrected) + ' 个可以再练练。');
      review.innerHTML += '<ul>' + missed.map(function (item) {
        return '<li><span>' + labels[item.quizType] + '</span> <b lang="en">' + escapeHtml(item.word.en) +
          '</b> · ' + escapeHtml(item.word.zh) + (item.retries > 1 ? ' · 再练练' : ' · 已改对') + '</li>';
      }).join('') + '</ul>';
      var practice = document.createElement('button');
      practice.className = 'btn soft';
      practice.textContent = '专练本轮错词（' + missed.length + '）';
      practice.addEventListener('click', function () {
        ensureDay();
        startMistakePractice(shuffle(missed).map(function (item) {
          return { word: item.word, quizType: item.quizType, isNew: false, taught: true, retries: 0 };
        }));
      });
      review.appendChild(practice);
    }
    byId('summaryMsg').before(review);
  }

  function finishSession() {
    if (!session) return;
    var s = session;
    var key = todayKey();
    ensureDay();
    if (!s.mistake && !s.free) {
      state.stats.roundsToday = roundsToday() + 1;
    }
    if (state.stats.days.indexOf(key) < 0) state.stats.days.push(key);
    state.stats.sessions = (state.stats.sessions || 0) + 1;
    save();
    byId('learnBar').style.width = '100%';
    document.body.classList.remove('in-session');

    byId('sumCorrect').textContent = s.correctCount;
    byId('sumBricks').textContent = s.bricks;
    byId('sumNew').textContent = s.introduced.size;

    if (s.mistake) {
      byId('summaryEmoji').textContent = '📕';
      byId('summaryTitle').textContent = '错题复习完成';
      byId('summaryMsg').textContent = '本轮全部一次答对，继续保持！';
      byId('btnSummaryAgain').classList.add('hidden');
    } else {
      byId('summaryEmoji').textContent = s.correctCount > 0 ? '🎉' : '🌙';
      byId('summaryTitle').textContent = s.correctCount > 0 ? '今天的小屋又亮了一点' : '慢慢来，小屋不会跑';

      var msg;
      if (s.free) msg = '这是自由练习，答对的词也会变成金币。';
      else if (s.correctCount === 0) msg = '没关系，明天它们还会来找你玩。';
      else if (s.introduced.size > 0) msg = '认识了 ' + s.introduced.size + ' 个新朋友，去小屋看看还缺什么吧。';
      else msg = '复习做得很稳，小屋又舒服了一点。';
      byId('summaryMsg').textContent = msg;

      var again = hasWorkLeft();
      byId('btnSummaryAgain').classList.toggle('hidden', !again);
    }

    showRoundReview(s);
    session = null;
    byId('feedbackBar').classList.add('hidden');
    showScreen('summary');
    renderHome();
    confetti(s.correctCount > 0 ? 76 : 30);
  }

  function quitSession() {
    if (!session) { showScreen('home'); renderHome(); return; }
    if (session.idx > 0 || (session.learnIdx || 0) > 0) {
      if (!window.confirm('先不学了吗？已经赚到的金币会保存下来。')) return;
    }
    session = null;
    document.body.classList.remove('in-session');
    byId('feedbackBar').classList.add('hidden');
    showScreen('home');
    renderHome();
  }

  /* ---------------- 家具仓库 ---------------- */
  function renderInventory() {
    var grid = byId('inventoryGrid');
    if (!state.owned.length) {
      grid.innerHTML = '<div class="inventory-empty">还没有家具，先去家具店看看吧。</div>';
      return;
    }

    grid.innerHTML = state.owned.map(function (id) {
      var f = furnMap[id];
      if (!f) return '';
      var placed = itemRoom(id);
      return '<div class="inventory-item' + (placed ? ' placed' : '') + '" data-inv="' + id + '">' +
        (placed ? '<span class="inv-check">' + placed.name + '</span>' : '') +
        furnitureThumbHtml(f, 'inv-thumb') +
        '<div class="inv-name">' + escapeHtml(f.name) + '</div>' +
        '</div>';
    }).join('');
    $$('.inventory-item', grid).forEach(function (el) {
      bindInventoryItem(el, el.dataset.inv);
    });
  }

  function bindInventoryItem(el, itemId) {
    var item = furnMap[itemId];
    if (!item) return;
    el.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.preventDefault();
      var startX = e.clientX, startY = e.clientY;
      var moved = false;
      var ghost = null;

      function move(ev) {
        if (!moved && Math.abs(ev.clientX - startX) + Math.abs(ev.clientY - startY) > 7) {
          moved = true;
          ghost = document.createElement('div');
          ghost.className = 'drag-ghost';
          ghost.innerHTML = furnitureArt(item);
          document.body.appendChild(ghost);
          el.style.opacity = '0.45';
        }
        if (ghost) {
          ghost.style.left = ev.clientX + 'px';
          ghost.style.top = ev.clientY + 'px';
        }
      }

      function up(ev) {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        el.style.opacity = '';
        if (ghost) ghost.remove();
        var rect = byId('roomStage').getBoundingClientRect();
        var inside = ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom;
        if (moved && inside) {
          closeSheet();
          showScreen('home');
          var ok = placeItem(itemId, ev.clientX - rect.left, ev.clientY - rect.top);
          if (!ok) enterPlacement(itemId);
        } else if (!moved) {
          enterPlacement(itemId);
        }
      }

      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  function openSheet() {
    cancelPlacement();
    renderInventory();
    byId('inventorySheet').classList.add('open');
    byId('sheetBackdrop').classList.remove('hidden');
  }

  function closeSheet() {
    byId('inventorySheet').classList.remove('open');
    byId('sheetBackdrop').classList.add('hidden');
  }

  /* ---------------- 单词本 ---------------- */
  function wordStatus(w) {
    var p = state.progress[w.id];
    if (p && (p.relearnStep || 0) > 0) return { key: 'mistake', label: '错题' };
    if (!p) return { key: 'new', label: '新词' };
    if (p.box >= 5) return { key: 'mastered', label: '已掌握' };
    if (p.due <= Date.now()) return { key: 'learning', label: '今天复习' };
    return { key: 'learning', label: '学习中' };
  }

  function renderWordbook() {
    var words = allWords();
    var newCount = 0, learning = 0, mastered = 0, mistakeCount = 0;
    words.forEach(function (w) {
      var st = wordStatus(w);
      if (st.key === 'new') newCount++;
      else if (st.key === 'mastered') mastered++;
      else if (st.key === 'mistake') mistakeCount++;
      else learning++;
    });
    byId('wordbookStats').innerHTML =
      '<div class="stat"><b>' + newCount + '</b><span>新词</span></div>' +
      '<div class="stat"><b>' + learning + '</b><span>学习中</span></div>' +
      '<div class="stat"><b>' + mistakeCount + '</b><span>错题</span></div>' +
      '<div class="stat"><b>' + mastered + '</b><span>已掌握</span></div>';

    var wbMistakeBtn = byId('btnWordbookMistakes');
    if (wbMistakeBtn) {
      byId('wbMistakeNum').textContent = mistakeCount;
      wbMistakeBtn.classList.toggle('hidden', mistakeCount === 0);
    }

    var q = wordQuery.trim().toLowerCase();
    var list = words.filter(function (w) {
      var st = wordStatus(w);
      if (wordFilter === 'new' && st.key !== 'new') return false;
      if (wordFilter === 'learning' && st.key !== 'learning') return false;
      if (wordFilter === 'mastered' && st.key !== 'mastered') return false;
      if (wordFilter === 'mistake' && st.key !== 'mistake') return false;
      if (q && w.en.toLowerCase().indexOf(q) < 0 && w.zh.indexOf(q) < 0) return false;
      return true;
    });

    if (!list.length) {
      byId('wordList').innerHTML = '<div class="empty-state">这里还没有单词。</div>';
      return;
    }

    byId('wordList').innerHTML = list.map(function (w) {
      var st = wordStatus(w);
      var p = state.progress[w.id];
      var dueText = '';
      if (p && (p.relearnStep || 0) > 0) {
        dueText = '重学第 ' + p.relearnStep + ' 步';
      } else if (p && p.box > 0 && p.box < 5) {
        var d = daysUntil(p.due);
        dueText = d === 0 ? '该复习啦' : (d + ' 天后复习');
      }
      var action = st.key === 'mastered'
        ? ''
        : '<button class="word-btn known" data-known="' + w.id + '">已掌握</button>';
      var lessonText = lessonLabel(w);
      return '<div class="word-row">' +
        '<div class="word-emoji">' + escapeHtml(w.emoji || '🧩') + '</div>' +
        '<div class="word-main">' +
        '<div class="word-en">' + escapeHtml(w.en) + '</div>' +
        '<div class="word-zh">' + escapeHtml(w.zh) + (lessonText ? ' · ' + lessonText : '') + (dueText ? ' · ' + dueText : '') + '</div>' +
        '</div>' +
        '<div class="word-side">' +
        '<button class="speak-btn small" data-speak="' + w.id + '" aria-label="听发音">🔊</button>' +
        '<span class="badge ' + st.key + '">' + st.label + '</span>' +
        action +
        '</div>' +
        '</div>';
    }).join('');
  }

  function markKnown(id) {
    var w = wordMap[id];
    if (!w) return;
    var p = state.progress[id];
    if (!p) {
      state.progress[id] = {
        box: 5, due: Date.now() + INTERVALS[5], firstSeen: todayKey(),
        lastSeen: todayKey(), seen: 0, correct: 0, wrong: 0, relearnStep: 0, relearnDue: 0
      };
    } else {
      p.box = 5;
      p.due = Date.now() + INTERVALS[5];
      p.lastSeen = todayKey();
      p.relearnStep = 0;
      p.relearnDue = 0;
    }
    save();
    renderWordbook();
    renderHome();
    sfxPop();
    toast(w.en + ' 标为已掌握');
  }

  /* ---------------- 设置 / 导入导出 ---------------- */
  function renderSettings() {
    var preview = sessionPreview();
    byId('dailyNewLimit').value = state.settings.newPerDay;
    byId('dailyNewLimitVal').textContent = state.settings.newPerDay;
    byId('reportNew').textContent = introducedTodayCount();
    byId('reportReview').textContent = state.stats.reviewedWordsToday.length;
    byId('reportDue').textContent = preview.due + dueMistakeWords().length;
    byId('reportMistakes').textContent = activeMistakeCount();
    var book = WORLD.findById(BOOKS, state.settings.book) || defaultBook();
    byId('learningBookRow').classList.toggle('hidden', BOOKS.length < 2);
    byId('learningBook').innerHTML = bookOptions(book.id);
    byId('startLesson').max = book.lastLesson || 1;
    byId('startLesson').value = state.settings.startLesson;
    byId('startLessonVal').textContent = state.settings.startLesson;
    byId('themeRow').innerHTML = themeSwatchHtml();
    byId('houseName').value = state.houseName;
    renderPetBondSettings();
  }

  function renderPetBondSettings() {
    var pet = state.world.pet;
    byId('petBondSettings').classList.toggle('hidden', !pet);
    if (!pet) return;
    byId('petBondSettingValue').textContent = '当前亲密度 ' + pet.bond + ' / ' + WORLD.maxPetBond;
    byId('btnResetPetBond').disabled = pet.bond === 0;
  }

  function resetPetBond() {
    var pet = state.world.pet;
    if (!pet || !pet.bond) return;
    if (!window.confirm('把宠物亲密度清零？亲密度互动需要重新解锁。')) return;
    pet.bond = 0;
    pet.bondDay = '';
    pet.bondReadyAt = 0;
    pet.bondActions = [];
    save();
    renderPetBondSettings();
    toast('宠物亲密度已清零');
  }

  function parseWords(text) {
    var existing = {};
    allWords().forEach(function (w) { existing[w.en.toLowerCase()] = true; });
    var out = [];
    text.split(/\n+/).forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) return;
      var parts = trimmed.split(/[,，\t|]/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (parts.length === 1) {
        var m = trimmed.match(/^([A-Za-z][A-Za-z' -]*?)\s+([^A-Za-z0-9].*)$/);
        if (m) parts = [m[1].trim(), m[2].trim()];
      }
      var en = (parts[0] || '').replace(/\s+/g, ' ');
      var zh = parts[1] || '';
      var emoji = parts[2] || '🧩';
      if (!/^[A-Za-z][A-Za-z' -]*$/.test(en)) return;
      if (!zh) return;
      if (existing[en.toLowerCase()]) return;
      existing[en.toLowerCase()] = true;
      out.push({
        id: 'custom_' + en.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '_' + Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 5),
        en: en, zh: zh, emoji: emoji, cat: '自定义', level: 2, custom: true
      });
    });
    return out;
  }

  function exportData() {
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = fullCoins ? 'word-house-play-backup.json' : 'word-house-backup.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1200);
    toast('备份文件已经导出');
  }

  function importDataFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(reader.result);
        if (!obj || typeof obj !== 'object' || !obj.progress) throw new Error('bad');
        if (!window.confirm('导入会覆盖现在的进度，确定吗？')) return;
        state = normalizeState(obj);
        save();
        refreshWordMap();
        renderHome();
        renderShop();
        renderWordbook();
        renderSettings();
        renderHouseName();
        applyTheme();
        applyLights();
        byId('sky').className = 'sky ' + state.sky;
        updateClock();
        toast('备份恢复好啦');
        if (isoMigrationNotice && byId('migrationBackdrop')) {
          byId('migrationBackdrop').classList.remove('hidden');
        }
      } catch (e) {
        toast('这个文件看起来不是小屋的备份');
      }
    };
    reader.readAsText(file);
  }

  /* ---------------- 彩纸 ---------------- */
  var confettiRaf = null;
  function confetti(count) {
    var canvas = byId('confetti');
    if (!canvas) return;
    if (confettiRaf) cancelAnimationFrame(confettiRaf);
    canvas.classList.remove('hidden');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var colors = ['#F6C85F', '#F5A97F', '#7FAE7A', '#E88CA5', '#8FB8E8', '#C97B54', '#B79BE0'];
    var cx = window.innerWidth / 2, cy = window.innerHeight * 0.33;
    var parts = [];
    for (var i = 0; i < (count || 70); i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 2 + Math.random() * 8;
      parts.push({
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 40,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 4,
        w: 5 + Math.random() * 6,
        h: 7 + Math.random() * 8,
        r: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        c: colors[i % colors.length]
      });
    }
    var start = performance.now();
    function frame(t) {
      var elapsed = t - start;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      var alive = false;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.vy += 0.32;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        p.vx *= 0.995;
        var alpha = Math.max(0, 1 - elapsed / 1800);
        if (alpha > 0 && p.y < window.innerHeight + 30) alive = true;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (elapsed < 1800 && alive) {
        confettiRaf = requestAnimationFrame(frame);
      } else {
        canvas.classList.add('hidden');
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        confettiRaf = null;
      }
    }
    confettiRaf = requestAnimationFrame(frame);
  }

  /* ---------------- 时钟 ---------------- */
  function updateClock() {
    var d = new Date();
    var m = d.getMinutes();
    var h = d.getHours() % 12;
    var mh = byId('minuteHand'), hh = byId('hourHand');
    if (mh) mh.style.transform = 'rotate(' + (m * 6) + 'deg)';
    if (hh) hh.style.transform = 'rotate(' + (h * 30 + m * 0.5) + 'deg)';
  }

  function clockToast() {
    var d = new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    toast('现在是 ' + h + ' 点' + (m ? ' ' + m + ' 分' : '整'));
    sfxPop();
  }

  function openAchievements() {
    var wrap = byId('achieveSummary');
    if (!wrap) return;
    var cs = completionStats();
    var mastered = 0;
    allWords().forEach(function (w) {
      var p = state.progress[w.id];
      if (p && p.box >= 5) mastered++;
    });
    var badgeCount = 0;
    Object.keys(state.world.chapterBadges || {}).forEach(function (k) {
      (state.world.chapterBadges[k] || []).forEach(function (earned) {
        if (earned) badgeCount++;
      });
    });
    var pet = state.world.pet;
    wrap.innerHTML =
      '<div class="achieve-stat"><b>' + cs.owned + ' / ' + cs.total + '</b><span>收集家具</span></div>' +
      '<div class="achieve-stat"><b>' + mastered + '</b><span>已掌握单词</span></div>' +
      '<div class="achieve-stat"><b>' + (state.stats.correct || 0) + '</b><span>累计答对</span></div>' +
      '<div class="achieve-stat"><b>' + badgeCount + '</b><span>章节纪念章</span></div>' +
      '<div class="achieve-stat"><b>' + (state.stats.days || []).length + ' 天</b><span>学习天数</span></div>' +
      '<div class="achieve-stat"><b>' + (pet ? (pet.bond + ' / ' + WORLD.maxPetBond) : '未领养') + '</b><span>宠物亲密度</span></div>';
    byId('achievementsBackdrop').classList.remove('hidden');
  }

  /* ---------------- 事件绑定 ---------------- */
  function bindStatic() {
    byId('btnSettings').addEventListener('click', function () {
      renderSettings();
      showScreen('settings');
    });

    $$('[data-back]').forEach(function (b) {
      b.addEventListener('click', function () {
        showScreen('home');
        renderHome();
      });
    });

    byId('btnStart').addEventListener('click', beginSession);
    byId('btnMistakes').addEventListener('click', beginMistakeSession);
    byId('btnMission').addEventListener('click', beginRoomMission);
    byId('btnMissionSpeak').addEventListener('click', function () {
      if (roomMission) speak(roomMission.prompt);
    });
    byId('btnMissionHint').addEventListener('click', function () {
      if (roomMission) byId('missionStatus').textContent = roomMission.hint;
    });
    byId('btnMissionExit').addEventListener('click', function () {
      closeRoomMission();
      byId('btnMission').focus();
    });
    function openPet() {
      renderPet();
      showScreen('pet');
      updatePetBondPace();
    }
    byId('btnPet').addEventListener('click', openPet);
    byId('btnGarden').addEventListener('click', function () {
      renderGarden();
      showScreen('garden');
    });
    byId('btnMap').addEventListener('click', function () {
      mapBookId = state.settings.book;
      renderChapterMap();
      showScreen('map');
    });
    if (byId('btnAchievements')) {
      byId('btnAchievements').addEventListener('click', openAchievements);
    }
    if (byId('btnAchievementsClose')) {
      byId('btnAchievementsClose').addEventListener('click', function () {
        byId('achievementsBackdrop').classList.add('hidden');
      });
    }
    if (byId('achievementsBackdrop')) {
      byId('achievementsBackdrop').addEventListener('click', function (e) {
        if (e.target === byId('achievementsBackdrop')) byId('achievementsBackdrop').classList.add('hidden');
      });
    }
    if (byId('btnMigrationOk')) {
      byId('btnMigrationOk').addEventListener('click', function () {
        byId('migrationBackdrop').classList.add('hidden');
        isoMigrationNotice = false;
        openSheet();
      });
    }
    byId('petChoices').addEventListener('click', function (e) {
      var button = e.target.closest('[data-adopt]');
      if (!button || state.world.pet) return;
      var kind = WORLD.findById(WORLD.pets, button.dataset.adopt);
      if (!kind) return;
      state.world.pet = {
        kind: kind.id, name: '', bond: 0, bondDay: '', bondReadyAt: 0, bondActions: [],
        scarf: false, challengeDay: '', challenges: 0
      };
      petActivity = 'look';
      petSpot = 1;
      save();
      renderPet();
      schedulePetActivity(1600);
      byId('petName').focus();
      sfxPop();
    });
    byId('petName').addEventListener('input', function (e) {
      if (!state.world.pet) return;
      state.world.pet.name = e.target.value.trim().slice(0, 12);
      save();
      renderPetActivity();
    });
    byId('petCareChoices').addEventListener('click', function (e) {
      var button = e.target.closest('[data-care]');
      if (button) careForPet(WORLD.findById(WORLD.care, button.dataset.care), button);
    });
    byId('petTricks').addEventListener('click', function (e) {
      var button = e.target.closest('[data-pet-trick]');
      if (button) askPetToDoTrick(WORLD.findById(PET_TRICKS, button.dataset.petTrick));
    });
    byId('btnPetScarf').addEventListener('click', function () {
      var pet = state.world.pet;
      pet.scarf = !pet.scarf;
      save();
      renderPetScarf();
    });
    byId('btnPetSpeak').addEventListener('click', function () {
      speak(currentPetTask(state.world.pet).prompt);
    });
    byId('btnPetHint').addEventListener('click', function () {
      byId('petChallengeStatus').textContent = currentPetTask(state.world.pet).hint;
    });
    byId('gardenSeeds').addEventListener('click', function (e) {
      var button = e.target.closest('[data-seed]');
      if (!button || button.disabled) return;
      var plant = WORLD.findById(WORLD.plants, button.dataset.seed);
      selectedSeed = plant.id;
      speak(plant.en);
      $$('.seed-choice', byId('gardenSeeds')).forEach(function (seed) {
        seed.setAttribute('aria-pressed', String(seed === button));
      });
      renderGardenPlots(Date.now());
    });
    byId('gardenPlots').addEventListener('click', function (e) {
      var button = e.target.closest('[data-plot]');
      if (button) workGardenPlot(Number(button.dataset.plot));
    });
    byId('btnGardenFence').addEventListener('click', function () {
      state.world.flowerFence = !state.world.flowerFence;
      save();
      renderGarden();
    });
    byId('chapterMap').addEventListener('click', function (e) {
      var button = e.target.closest('[data-chapter]');
      if (button) claimChapterBadge(Number(button.dataset.chapter));
    });
    byId('mapBook').addEventListener('change', function (e) {
      if (!WORLD.findById(BOOKS, e.target.value)) return;
      mapBookId = e.target.value;
      renderChapterMap();
    });
    byId('roomTabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-room]');
      if (!b) return;
      var id = b.dataset.room;
      var rs = state.rooms[id];
      if (rs && rs.unlocked) switchRoom(id);
      else openExpand(id);
    });
    byId('btnExpand').addEventListener('click', confirmExpand);
    byId('btnExpandCancel').addEventListener('click', closeExpand);
    byId('expandBackdrop').addEventListener('click', function (e) {
      if (e.target === byId('expandBackdrop')) closeExpand();
    });
    byId('btnShop').addEventListener('click', function () {
      renderShop();
      showScreen('shop');
    });
    byId('btnDecorate').addEventListener('click', openSheet);
    if (byId('btnExpandDock')) {
      byId('btnExpandDock').addEventListener('click', function () {
        var locked = null;
        for (var i = 0; i < ROOMS.length; i++) {
          if (ROOMS[i].cost > 0 && !state.rooms[ROOMS[i].id].unlocked) { locked = ROOMS[i]; break; }
        }
        if (locked) openExpand(locked.id);
        else toast('全部 4 间小屋都扩建完成啦！');
      });
    }
    if (byId('bottomShopFilters')) {
      byId('bottomShopFilters').addEventListener('click', function (e) {
        var b = e.target.closest('[data-filter]');
        if (!b) return;
        bottomShopFilter = b.dataset.filter;
        byId('bottomShopShelf').scrollLeft = 0;
        $$('.shelf-tab', byId('bottomShopFilters')).forEach(function (t) { t.classList.toggle('active', t === b); });
        renderBottomShop();
      });
    }
    if (byId('bottomShopShelf')) {
      byId('bottomShopShelf').addEventListener('click', function (e) {
        var card = e.target.closest('[data-shelf-buy]');
        if (!card) return;
        var item = furnMap[card.dataset.shelfBuy];
        if (!item) return;
        if (state.owned.indexOf(item.id) >= 0) enterPlacement(item.id);
        else buyItem(item);
      });
    }
    byId('btnWordbook').addEventListener('click', function () {
      wordQuery = '';
      byId('wordSearch').value = '';
      renderWordbook();
      showScreen('wordbook');
    });
    if (byId('btnWordbookMistakes')) {
      byId('btnWordbookMistakes').addEventListener('click', beginWordbookMistakeSession);
    }
    if (byId('btnPetPat')) {
      byId('btnPetPat').addEventListener('click', patPet);
    }
    if (byId('petPortrait')) {
      byId('petPortrait').addEventListener('click', patPet);
    }

    byId('btnQuitLearn').addEventListener('click', quitSession);
    byId('btnSummaryHome').addEventListener('click', function () {
      showScreen('home');
      renderHome();
      if (state.world.pet && actorsCtrl) {
        actorsCtrl.showChat(byId('roomPet'), 'Welcome back!', '欢迎回来！');
        hearts(byId('roomPet'), '❤️');
      }
    });
    byId('btnSummaryAgain').addEventListener('click', beginSession);

    byId('btnCloseSheet').addEventListener('click', closeSheet);
    byId('sheetBackdrop').addEventListener('click', closeSheet);

    byId('btnOnboardStart').addEventListener('click', function () {
      var nameInput = byId('houseNameInput');
      state.houseName = (nameInput.value.trim() || 'MY ROOM').slice(0, 12);
      state.onboarded = true;
      save();
      renderHouseName();
      byId('onboardBackdrop').classList.add('hidden');
      renderHome();
      toast('先点窗户和串灯玩玩，再去家具店看看');
    });

    byId('shopDepartment').addEventListener('change', renderShop);
    byId('shopMode').addEventListener('change', renderShop);
    byId('shopSearch').addEventListener('input', renderShop);
    byId('shopClear').addEventListener('click', function () {
      byId('shopSearch').value = byId('shopDepartment').value = byId('shopMode').value = '';
      byId('shopFilters').querySelector('[data-zone="all"]').click();
    });
    byId('shopFilters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-zone]');
      if (!b) return;
      shopZone = b.dataset.zone;
      $$('.chip', byId('shopFilters')).forEach(function (c) { c.classList.toggle('active', c === b); });
      renderShop();
    });

    byId('shopGrid').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-buy]');
      if (!btn) return;
      var item = furnMap[btn.dataset.buy];
      if (!item) return;
      if (state.owned.indexOf(item.id) >= 0) enterPlacement(item.id);
      else buyItem(item);
    });

    byId('wordFilters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-filter]');
      if (!b) return;
      wordFilter = b.dataset.filter;
      $$('.chip', byId('wordFilters')).forEach(function (c) { c.classList.toggle('active', c === b); });
      renderWordbook();
    });

    byId('wordSearch').addEventListener('input', function (e) {
      wordQuery = e.target.value;
      renderWordbook();
    });

    byId('wordList').addEventListener('click', function (e) {
      var sp = e.target.closest('[data-speak]');
      if (sp) {
        var w = wordMap[sp.dataset.speak];
        if (w) speak(w.en);
        return;
      }
      var known = e.target.closest('[data-known]');
      if (known) markKnown(known.dataset.known);
    });

    byId('houseName').addEventListener('input', function (e) {
      var v = e.target.value.slice(0, 12);
      state.houseName = v.trim() || 'MY ROOM';
      syncDoorSign();
      save();
    });

    byId('dailyNewLimit').addEventListener('input', function (e) {
      state.settings.newPerDay = clamp(Number(e.target.value), 4, MAX_NEW_PER_DAY);
      byId('dailyNewLimitVal').textContent = state.settings.newPerDay;
      save();
    });

    byId('learningBook').addEventListener('change', function (e) {
      var book = WORLD.findById(BOOKS, e.target.value);
      if (!book || book.id === state.settings.book) return;
      state.settings.book = book.id;
      state.settings.startLesson = 1;
      save();
      renderSettings();
    });

    byId('startLesson').addEventListener('input', function (e) {
      var v = clamp(Number(e.target.value) || 1, 1, Number(e.target.max));
      state.settings.startLesson = v;
      byId('startLessonVal').textContent = v;
      save();
      renderHome();
    });

    ['themeRow', 'onboardThemes'].forEach(function (id) {
      var c = byId(id);
      if (!c) return;
      c.addEventListener('click', function (e) {
        var b = e.target.closest('[data-theme-id]');
        if (!b) return;
        if (!state.rooms[state.currentRoom]) return;
        state.rooms[state.currentRoom].theme = b.dataset.themeId;
        state.theme = b.dataset.themeId;
        applyTheme();
        save();
        sfxPop();
      });
    });

    byId('btnImport').addEventListener('click', function () {
      var added = parseWords(byId('importText').value);
      if (!added.length) {
        toast('没找到新单词，检查一下格式：apple,苹果,🍎');
        return;
      }
      state.customWords = state.customWords.concat(added);
      save();
      refreshWordMap();
      byId('importText').value = '';
      renderWordbook();
      renderHome();
      sfxPop();
      toast('加了 ' + added.length + ' 个新单词');
    });

    byId('btnExport').addEventListener('click', exportData);
    byId('btnImportFile').addEventListener('click', function () { byId('fileInput').click(); });
    byId('fileInput').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (f) importDataFile(f);
      e.target.value = '';
    });
    byId('btnResetPetBond').addEventListener('click', resetPetBond);
    byId('btnReset').addEventListener('click', function () {
      if (!window.confirm('确定要重新开始吗？所有进度都会清空。')) return;
      if (!window.confirm('再确认一次：真的要清空小屋吗？')) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
      window.location.reload();
    });

    byId('btnRemoveItem').addEventListener('click', removeSelected);

    byId('window').addEventListener('click', function () {
      var order = ['day', 'sunset', 'night'];
      var next = order[(order.indexOf(state.sky) + 1) % 3];
      setSky(next);
      sfxPop();
      dismissHint();
      toast(next === 'day' ? '天亮了 ☀️' : next === 'sunset' ? '太阳要落山了 🌇' : '天黑了，星星出来了 🌙');
    });

    byId('stringLights').addEventListener('click', function () {
      state.lights = !state.lights;
      applyLights();
      save();
      sfxPop();
      dismissHint();
      toast(state.lights ? '灯亮啦 ✨' : '灯关掉了 🌙');
    });

    byId('lightSwitch').addEventListener('click', function (e) {
      e.stopPropagation();
      state.lights = !state.lights;
      applyLights();
      save();
      sfxPop();
      dismissHint();
      toast(state.lights ? '灯亮啦 ✨' : '灯关掉了 🌙');
    });

    byId('wallClock').addEventListener('click', function (e) {
      e.stopPropagation();
      clockToast();
    });

    byId('door').addEventListener('click', function (e) {
      e.stopPropagation();
      speak('door');
      toast('门：door 🚪');
      sfxPop();
    });

    var room = byId('room');
    var stage = byId('roomStage');
    byId('cancelPlace').addEventListener('click', cancelPlacement);
    document.addEventListener('keydown', function (e) {
      if (pendingPlace && e.key === 'Escape') cancelPlacement();
    });
    stage.addEventListener('pointermove', function (e) {
      if (!pendingPlace || !e.isPrimary) return;
      var rect = stage.getBoundingClientRect();
      previewPlacement(e.clientX - rect.left, e.clientY - rect.top);
    });
    stage.addEventListener('pointerdown', function (e) {
      if (!pendingPlace || !e.isPrimary || e.button !== 0) return;
      stage.setPointerCapture(e.pointerId);
      var rect = stage.getBoundingClientRect();
      previewPlacement(e.clientX - rect.left, e.clientY - rect.top);
    });
    stage.addEventListener('pointerup', function (e) {
      if (!pendingPlace || !stage.hasPointerCapture(e.pointerId)) return;
      var rect = stage.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right &&
          e.clientY >= rect.top && e.clientY <= rect.bottom) {
        placeItem(pendingPlace, e.clientX - rect.left, e.clientY - rect.top);
      }
    });
    room.addEventListener('click', answerRoomMission, true);
    room.addEventListener('keydown', function (e) {
      if (e.repeat || (e.key !== 'Enter' && e.key !== ' ') || !e.target.matches('[role="button"]')) return;
      e.preventDefault();
      e.target.click();
    });
    room.addEventListener('pointerdown', function (e) {
      if (e.target.closest('.room-item, #roomPet, .room-prop-desk')) return;
      if (e.target.closest('#window') || e.target.closest('#stringLights') ||
        e.target.closest('#wallClock') || e.target.closest('#door') ||
        e.target.closest('#lightSwitch') || e.target.closest('#roomToolbar')) return;
      if (pendingPlace) return;
      clearSelection();
    });

    document.addEventListener('visibilitychange', function () {
      schedulePetActivity(1600);
      if (!document.hidden) {
        updateClock();
        renderMissionButton();
        updateGardenGrowth();
        updatePetBondPace();
        if (byId('screen-pet').classList.contains('active') && state.world.pet) renderPetChallenge();
      }
    });
  }

  function setupResize() {
    var timer = null;
    function redraw() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (state) renderRoom();
      }, 160);
    }
    if (window.ResizeObserver) {
      try { new ResizeObserver(redraw).observe(byId('room')); } catch (e) { /* 忽略 */ }
    }
    window.addEventListener('resize', redraw);
    window.addEventListener('orientationchange', redraw);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var ok = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!ok) return;
    navigator.serviceWorker.register('sw.js').catch(function () { /* 忽略 */ });
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    // A cached v2 document can load v3 scripts during a service worker update.
    // Never normalize a save against a partially loaded furniture catalogue.
    if (!byId('shopDepartment') || !FURNITURE.some(function (f) { return f.department === 'bath'; }) ||
        !FURNITURE.some(function (f) { return f.department === 'study'; })) {
      registerSW();
      var url = new URL(location.href);
      if (!url.searchParams.has('refreshShop')) {
        url.searchParams.set('refreshShop', '3');
        location.replace(url.href);
      } else {
        document.body.textContent = '家具清单未加载完整，存档已保留。请检查连接后刷新。';
      }
      return;
    }
    state = loadState();
    if (!state) {
      document.body.textContent = '无法读取或备份原存档，游戏已暂停。请检查设备剩余空间和浏览器存储权限，再刷新页面。请勿清除网站数据。';
      return;
    }
    if (fullCoins) {
      state.bricks = PLAY_BALANCE;
      state.onboarded = true;
      document.title = '单词小屋 · 满金币试玩';
      $('.version-tag').textContent = '满金币试玩';
      byId('brickChip').title = '试玩金币自动补满，存档独立';
    }
    painter = PAINTING.create(byId('paintDialog'), function (image) {
      state.easelPainting = image;
      var ok = save();
      updateEaselArt();
      return ok;
    }, speak);
    byId('btnTryPainting').addEventListener('click', function () {
      painter.open(state.easelPainting);
    });
    buildFurnMap();
    refreshWordMap();
    bindStatic();
    if (KAIRO && byId('roomStage')) {
      actorsCtrl = KAIRO.createActors({
        stageEl: byId('roomStage'),
        petEl: byId('roomPet'),
        chatEl: byId('actorChat'),
        getState: function () { return state; },
        getFurnMap: function () { return furnMap; },
        speak: speak
      });
    }
    renderThemeRows();
    applyTheme();
    applyLights();
    byId('sky').className = 'sky ' + state.sky;
    byId('room').dataset.sky = state.sky;
    renderHome();
    renderShop();
    renderWordbook();
    renderSettings();
    renderHouseName();
    updateClock();
    updateBricks();
    setInterval(updateClock, 20000);
    setInterval(function () {
      updateGardenGrowth();
      updatePetBondPace();
    }, 1000);
    schedulePetActivity(1600);
    setupResize();
    registerSW();
    pickVoice();
    if (window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = pickVoice;
      setTimeout(pickVoice, 500);
    }
    setTimeout(function () { dismissHint(); }, 12000);
    if (!state.onboarded) {
      renderThemeRows();
      byId('onboardBackdrop').classList.remove('hidden');
    } else if (isoMigrationNotice && byId('migrationBackdrop')) {
      save();
      byId('migrationBackdrop').classList.remove('hidden');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
