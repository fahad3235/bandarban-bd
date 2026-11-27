// Bandarban BD \u2014 DOM-free logic (unit-tested with Node).
// Pure functions only: filtering, search, cost estimation, season lookup,
// quiz building, favorites/packing validation, export/import, Bengali digits.
'use strict';
(function (root) {
  var L = {};
  var APP = 'bandarban-bd';
  var BN_DIGITS = ['\u09e6', '\u09e7', '\u09e8', '\u09e9', '\u09ea', '\u09eb', '\u09ec', '\u09ed', '\u09ee', '\u09ef'];

  L.APP = APP;

  L.bnDigits = function (v) {
    return String(v).replace(/[0-9]/g, function (d) { return BN_DIGITS[+d]; });
  };

  L.formatCount = function (n, lang) {
    return lang === 'bn' ? L.bnDigits(n) : String(n);
  };

  // Taka formatting with thousands separators; Bengali digits in bn mode.
  L.formatTaka = function (n, lang) {
    var s = String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return '\u09f3' + (lang === 'bn' ? L.bnDigits(s) : s);
  };

  // Case-insensitive substring match across EN name, BN name, area town,
  // and both descriptions.
  L.matchesQuery = function (p, q) {
    if (!q) return true;
    var needle = q.trim().toLowerCase();
    if (!needle) return true;
    return p.en.toLowerCase().indexOf(needle) !== -1 ||
      p.bn.indexOf(q.trim()) !== -1 ||
      (p.area || '').toLowerCase().indexOf(needle) !== -1 ||
      (p.enDesc || '').toLowerCase().indexOf(needle) !== -1 ||
      (p.bnDesc || '').indexOf(q.trim()) !== -1;
  };

  // Filter places by category ('all' = any), favorites-only, and search query.
  L.filterPlaces = function (places, opts) {
    var cat = (opts && opts.category) || 'all';
    var query = (opts && opts.query) || '';
    var favOnly = !!(opts && opts.favOnly);
    var favIds = (opts && opts.favIds) || [];
    return places.filter(function (p) {
      if (cat !== 'all' && p.cat !== cat) return false;
      if (favOnly && favIds.indexOf(p.id) === -1) return false;
      return L.matchesQuery(p, query);
    });
  };

  // Filter peaks by trek difficulty ('all' = any).
  L.filterPeaks = function (peaks, diff) {
    if (!diff || diff === 'all') return peaks.slice();
    return peaks.filter(function (p) { return p.diff === diff; });
  };

  // Toggle one id in an array (pure: returns a new array).
  L.toggleFav = function (ids, id) {
    var i = ids.indexOf(id);
    if (i === -1) return ids.concat([id]);
    return ids.slice(0, i).concat(ids.slice(i + 1));
  };

  // Validate an id array against known ids. Deduped array, or null if invalid.
  L.validateIds = function (value, validIds) {
    if (!Array.isArray(value)) return null;
    var out = [];
    for (var i = 0; i < value.length; i++) {
      var id = value[i];
      if (typeof id !== 'string' || validIds.indexOf(id) === -1) return null;
      if (out.indexOf(id) === -1) out.push(id);
    }
    return out;
  };

  // Fisher-Yates shuffle with an injectable rng () => [0,1). Returns new array.
  L.shuffle = function (arr, rng) {
    var a = arr.slice();
    var r = rng || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  };

  // Build a quiz from QUIZ data: 10 questions, options shuffled per question.
  // lang 'en' | 'bn' picks the question/option strings.
  // Question: { q, options: [x4], answerIndex }.
  L.buildQuiz = function (quizData, lang, rng) {
    var r = rng || Math.random;
    return L.shuffle(quizData, r).map(function (item) {
      var opts = lang === 'bn' ? item.optionsBn : item.optionsEn;
      var order = L.shuffle([0, 1, 2, 3], r);
      return {
        q: lang === 'bn' ? item.qBn : item.qEn,
        options: order.map(function (i) { return opts[i]; }),
        answerIndex: order.indexOf(item.answer)
      };
    });
  };

  // Score one quiz answer: returns { correct, score, streak, best }.
  L.answerQuiz = function (state, question, chosenIndex) {
    var correct = chosenIndex === question.answerIndex;
    var score = state.score + (correct ? 1 : 0);
    var streak = correct ? state.streak + 1 : 0;
    return { correct: correct, score: score, streak: streak, best: Math.max(state.best || 0, score) };
  };

  // ---- Cost estimator ----
  // Inputs are sanitized: travellers 1-20, days 1-7, money >= 0 (max 10,000,000).
  // Transport is per person (Dhaka/Chattogram <-> Bandarban, return).
  // Jeep is per day for the whole group; stay/food are per person per day.
  // Returns { travellers, days, transport, jeep, stay, food, jeepPerPerson, perPerson, total, ok }.
  // ok=false until at least one of transport/jeep/stay is entered (food alone
  // is only a daily allowance, not a price quote).
  L.sanitizeCost = function (input) {
    function num(v, min, max, dflt) {
      var n = Number(v);
      if (!isFinite(n)) return dflt;
      n = Math.floor(n);
      if (n < min) return min;
      if (n > max) return max;
      return n;
    }
    return {
      travellers: num(input && input.travellers, 1, 20, 2),
      days: num(input && input.days, 1, 7, 3),
      transport: num(input && input.transport, 0, 10000000, 0),
      jeep: num(input && input.jeep, 0, 10000000, 0),
      stay: num(input && input.stay, 0, 10000000, 0),
      food: num(input && input.food, 0, 10000000, 500)
    };
  };

  L.estimateCost = function (input) {
    var s = L.sanitizeCost(input);
    var jeepPerPerson = Math.round(s.jeep * s.days / s.travellers);
    var perPerson = s.transport + jeepPerPerson + s.stay * s.days + s.food * s.days;
    return {
      travellers: s.travellers, days: s.days,
      transport: s.transport, jeep: s.jeep, stay: s.stay, food: s.food,
      jeepPerPerson: jeepPerPerson,
      perPerson: perPerson, total: perPerson * s.travellers,
      ok: (s.transport + s.jeep + s.stay) > 0
    };
  };

  // ---- Season lookup ----
  // seasons: SEASONS array; month 1\u201312. Returns the season entry or null.
  L.seasonForMonth = function (seasons, month) {
    if (typeof month !== 'number' || month < 1 || month > 12) return null;
    for (var i = 0; i < seasons.length; i++) {
      if (seasons[i].m === month) return seasons[i];
    }
    return null;
  };

  // ---- Export / import (strict) ----
  L.exportData = function (state) {
    return JSON.stringify({
      app: APP, version: 1,
      favorites: state.favorites || [],
      packed: state.packed || [],
      bestScore: state.bestScore || 0
    });
  };

  // Returns { ok, state } or { ok: false, error }.
  L.importData = function (text, validPlaceIds, validPackIds) {
    var obj;
    try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'not-json' }; }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: 'not-object' };
    if (obj.app !== APP) return { ok: false, error: 'wrong-app' };
    if (obj.version !== 1) return { ok: false, error: 'wrong-version' };
    var favs = L.validateIds(obj.favorites, validPlaceIds);
    if (favs === null) return { ok: false, error: 'bad-favorites' };
    var packed = L.validateIds(obj.packed, validPackIds);
    if (packed === null) return { ok: false, error: 'bad-packed' };
    if (typeof obj.bestScore !== 'number' || obj.bestScore < 0 ||
        obj.bestScore > 10 || Math.floor(obj.bestScore) !== obj.bestScore) {
      return { ok: false, error: 'bad-best' };
    }
    return { ok: true, state: { favorites: favs, packed: packed, bestScore: obj.bestScore } };
  };

  // Erase-all gate: only the exact word DELETE (case-sensitive) clears data.
  L.eraseConfirmed = function (word) { return word === 'DELETE'; };

  if (typeof module !== 'undefined' && module.exports) module.exports = L;
  else root.BandarbanLogic = L;
})(typeof self !== 'undefined' ? self : this);
