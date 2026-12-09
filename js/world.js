/* 单词小屋 · 小院和章节数据 */
(function () {
  'use strict';

  var pets = [
    { id: 'cat', name: '猫咪', en: 'cat', play: '正在扑自己的尾巴。', rest: '蜷起来打了个盹。' },
    { id: 'dog', name: '小狗', en: 'dog', play: '开心地摇着尾巴。', rest: '趴下来休息了一会儿。' },
    { id: 'rabbit', name: '兔子', en: 'rabbit', play: '竖起耳朵，蹦了几下。', rest: '找了个舒服的地方打盹。' }
  ];
  var care = [
    { id: 'feed', label: '喂食', prompt: 'Feed your pet.', hint: '给宠物喂食。', response: '吃饱啦！' },
    { id: 'wash', label: '洗澡', prompt: 'Wash your pet.', hint: '给宠物洗澡。', response: '洗得干干净净！' },
    { id: 'pet', label: '摸摸', prompt: 'Pet your little friend.', hint: '摸摸你的小伙伴。', response: '它开心地靠了过来。' },
    { id: 'play', label: '玩耍', prompt: 'Play with your pet.', hint: '陪宠物玩耍。', response: '玩得真开心！' }
  ];
  var maxPetBond = 15;
  var dailyPetBondLimit = 2;
  var petBondInterval = 90 * 1000;
  var plants = [
    { id: 'flower', name: '小雏菊', en: 'daisy', duration: 30000, requirement: 'starter' },
    { id: 'strawberry', name: '草莓', en: 'strawberry', duration: 120000, requirement: 'mission', unlockText: '完成一次英文小屋任务后解锁' },
    { id: 'carrot', name: '胡萝卜', en: 'carrot', duration: 300000, requirement: 'words', unlockText: '答对 10 个不同的单词后解锁' }
  ];
  var chapterNames = [
    '初来乍到', '缤纷衣帽间', '梦想家园', '创意工坊',
    '四季小镇', '周末旅行', '购物达人', '友好邻居',
    '智慧学院', '悠闲时光', '世界探险', '梦想王国'
  ];
  // 后续册次可以先配章节名和总课数。地图只显示已有正式词条的范围。
  var textbooks = [
    { id: 'nce-1', name: '第一册', totalLessons: 144, chapterNames: chapterNames },
    { id: 'nce-2', name: '第二册' },
    { id: 'nce-3', name: '第三册' },
    { id: 'nce-4', name: '第四册' }
  ];
  var firstBook = textbooks[0].id;

  function findById(items, id) {
    return items.find(function (item) { return item.id === id; });
  }

  function wholeNumber(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function normalizeBadges(raw) {
    var saved = Array.isArray(raw) ? { 'nce-1': raw } : (raw || {});
    var badges = {};
    textbooks.forEach(function (book) {
      var chapters = Array.isArray(saved[book.id]) ? saved[book.id] : [];
      badges[book.id] = chapters.map(function (earned) { return earned === true; });
    });
    return badges;
  }

  function normalizeWorld(raw) {
    raw = raw || {};
    var pet = raw.pet && findById(pets, raw.pet.kind) ? raw.pet : null;
    var plots = Array.isArray(raw.plots) ? raw.plots : [];
    var harvests = {};
    plants.forEach(function (plant) {
      harvests[plant.id] = wholeNumber(raw.harvests && raw.harvests[plant.id]);
    });
    return {
      pet: pet ? {
        kind: pet.kind,
        name: typeof pet.name === 'string' ? pet.name.trim().slice(0, 12) : '',
        bond: Math.min(wholeNumber(pet.bond), maxPetBond),
        bondDay: typeof pet.bondDay === 'string' ? pet.bondDay : '',
        bondReadyAt: wholeNumber(pet.bondReadyAt),
        bondActions: care.filter(function (action) {
          return Array.isArray(pet.bondActions) && pet.bondActions.indexOf(action.id) >= 0;
        }).map(function (action) { return action.id; }),
        scarf: !!pet.scarf,
        challengeDay: typeof pet.challengeDay === 'string' ? pet.challengeDay : '',
        challenges: wholeNumber(pet.challenges)
      } : null,
      plots: [0, 1, 2].map(function (index) {
        var plot = plots[index];
        return plot && findById(plants, plot.kind) ? {
          kind: plot.kind,
          readyAt: wholeNumber(plot.readyAt)
        } : null;
      }),
      harvests: harvests,
      flowerFence: !!raw.flowerFence,
      chapterBadges: normalizeBadges(raw.chapterBadges)
    };
  }

  function petBondChances(pet, day) {
    var scored = pet.bondDay === day ? pet.bondActions.length : 0;
    return Math.max(0, dailyPetBondLimit - scored);
  }

  function petBondCooldown(pet, now) {
    return Math.max(0, pet.bondReadyAt - now);
  }

  function rewardPetCare(pet, action, day, now) {
    if (pet.bond >= maxPetBond || !petBondChances(pet, day) || petBondCooldown(pet, now) > 0) return false;
    if (pet.bondDay !== day) {
      pet.bondDay = day;
      pet.bondActions = [];
    }
    if (pet.bondActions.indexOf(action.id) >= 0) return false;
    pet.bondActions.push(action.id);
    pet.bondReadyAt = now + petBondInterval;
    pet.bond++;
    return true;
  }

  function plotStage(plot, now) {
    if (!plot) return 'empty';
    if (!plot.readyAt) return 'seed';
    return plot.readyAt <= now ? 'ready' : 'growing';
  }

  function bookId(word) {
    return word.book || firstBook;
  }

  function availableBooks(words) {
    return textbooks.map(function (book) {
      var vocabulary = words.filter(function (word) {
        return bookId(word) === book.id && !word.custom && Number.isInteger(word.lesson) &&
          word.lesson > 0 && (!book.totalLessons || word.lesson <= book.totalLessons);
      });
      var lastLesson = vocabulary.reduce(function (latest, word) {
        return Math.max(latest, word.lesson);
      }, 0);
      return Object.assign({}, book, { words: vocabulary, lastLesson: lastLesson });
    }).filter(function (book) { return book.lastLesson > 0; });
  }

  function chapterProgress(book, progress) {
    var count = Math.ceil(book.lastLesson / 12);
    var names = book.chapterNames || [];
    return Array.from({ length: count }, function (_, index) {
      var from = index * 12 + 1;
      var to = Math.min(from + 11, book.totalLessons || Infinity);
      var chapterWords = book.words.filter(function (word) {
        return word.lesson >= from && word.lesson <= to;
      });
      var lessons = new Set(chapterWords.map(function (word) { return word.lesson; }));
      var missingLessons = [];
      for (var lesson = from; lesson <= to; lesson++) {
        if (!lessons.has(lesson)) missingLessons.push(lesson);
      }
      var practiced = chapterWords.filter(function (word) {
        return progress[word.id] && progress[word.id].correct > 0;
      }).length;
      return {
        index: index, name: names[index] || ('第 ' + (index + 1) + ' 章'), from: from, to: to,
        missingLessons: missingLessons, words: chapterWords.length, practiced: practiced,
        complete: missingLessons.length === 0 && practiced === chapterWords.length
      };
    }).filter(function (chapter) { return chapter.words > 0; });
  }

  function getPets(world) {
    if (!world) return [];
    if (Array.isArray(world.pets) && world.pets.length) return world.pets;
    return world.pet ? [world.pet] : [];
  }

  window.WORD_HOUSE_WORLD = {
    pets: pets, care: care, maxPetBond: maxPetBond, petBondChances: petBondChances,
    petBondCooldown: petBondCooldown, rewardPetCare: rewardPetCare, getPets: getPets,
    plants: plants, findById: findById, normalizeWorld: normalizeWorld,
    plotStage: plotStage, firstBook: firstBook, bookId: bookId, availableBooks: availableBooks, chapterProgress: chapterProgress
  };
})();
