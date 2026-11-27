// Bandarban BD \u2014 Node unit tests for js/logic.js + js/data.js.
// Run from the project root:  node tests/test.js
// Exits non-zero if any check fails.
'use strict';
const L = require('../js/logic.js');
const D = require('../js/data.js');

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
function eq(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
const PLACE_IDS = D.PLACES.map(function (p) { return p.id; });
const PEAK_IDS = D.PEAKS.map(function (p) { return p.id; });
const PACK_IDS = D.PACKING.map(function (p) { return p.id; });
const constRng = function () { return 0.5; };

// ---- Data integrity ----
check('6 facts', D.FACTS.length === 6);
check('facts have en + bn + value + notes', D.FACTS.every(function (f) {
  return f.en && f.bn && f.value && f.noteEn && f.noteBn;
}));
check('fact: area value 4,479 km2', D.FACTS.find(function (f) { return f.id === 'area'; }).value === '4,479 km\u00b2');
check('fact: peak value 1,063 m', D.FACTS.find(function (f) { return f.id === 'peak'; }).value === '1,063 m');
check('fact: district since 1981', D.FACTS.find(function (f) { return f.id === 'district'; }).value === '1981');
check('fact: 11 communities', D.FACTS.find(function (f) { return f.id === 'peoples'; }).value === '11');
check('fact: Boga Lake ~15 acres', D.FACTS.find(function (f) { return f.id === 'lake'; }).value === '\u224815 acres');
check('fact: Nafakhum', D.FACTS.find(function (f) { return f.id === 'falls'; }).value === 'Nafakhum');
check('12 places', D.PLACES.length === 12, 'got ' + D.PLACES.length);
check('6 place categories', D.PLACE_CATEGORIES.length === 6);
check('place ids unique', new Set(PLACE_IDS).size === 12);
check('every place has en + bn + descs + area + diff + trip', D.PLACES.every(function (p) {
  return p.en && p.bn && p.enDesc && p.bnDesc && p.area && p.diff && p.trip;
}));
check('place diffs only easy/moderate/hard', D.PLACES.every(function (p) {
  return ['easy', 'moderate', 'hard'].indexOf(p.diff) !== -1;
}));
check('every category is used by >= 1 place', D.PLACE_CATEGORIES.every(function (c) {
  return D.PLACES.some(function (p) { return p.cat === c.id; });
}));
check('9 peaks', D.PEAKS.length === 9, 'got ' + D.PEAKS.length);
check('peak ids unique', new Set(PEAK_IDS).size === 9);
check('every peak has height + label + area + diff + fact', D.PEAKS.every(function (p) {
  return typeof p.height === 'number' && p.height > 0 && p.heightLabel && p.area && p.diff && p.factEn && p.factBn;
}));
check('peak: Saka Haphong 1063 m', D.PEAKS.find(function (p) { return p.id === 'k1'; }).height === 1063);
check('peak: Keokradong 986 m', D.PEAKS.find(function (p) { return p.id === 'k3'; }).height === 986);
check('peak: max height is Tazing Dong 1280', Math.max.apply(null, D.PEAKS.map(function (p) { return p.height; })) === 1280);
check('12 seasons, months 1-12 unique', D.SEASONS.length === 12 &&
  new Set(D.SEASONS.map(function (s) { return s.m; })).size === 12);
check('seasons: 4 best, 3 good, 5 fair', D.SEASONS.filter(function (s) { return s.status === 'best'; }).length === 4 &&
  D.SEASONS.filter(function (s) { return s.status === 'good'; }).length === 3 &&
  D.SEASONS.filter(function (s) { return s.status === 'fair'; }).length === 5);
check('seasons: Nov-Feb best', [11, 12, 1, 2].every(function (m) {
  return L.seasonForMonth(D.SEASONS, m).status === 'best';
}));
check('3 trips', D.TRIPS.length === 3);
check('trips days 2/3/4 with >= 2 steps each', eq(D.TRIPS.map(function (t) { return t.days; }), [2, 3, 4]) &&
  D.TRIPS.every(function (t) { return t.planEn.length >= 2 && t.planBn.length === t.planEn.length; }));
check('12 packing items', D.PACKING.length === 12);
check('packing ids unique', new Set(PACK_IDS).size === 12);
check('10 quiz questions', D.QUIZ.length === 10);
check('quiz: 4 options EN+BN each, answer 0-3', D.QUIZ.every(function (q) {
  return q.optionsEn.length === 4 && q.optionsBn.length === 4 &&
    q.answer >= 0 && q.answer <= 3 && q.qEn && q.qBn;
}));

// ---- Search / filter ----
check('filter: all = 12', L.filterPlaces(D.PLACES, { category: 'all' }).length === 12);
check('filter: waterfalls = 4', L.filterPlaces(D.PLACES, { category: 'waterfall' }).length === 4);
check('filter: viewpoints = 3', L.filterPlaces(D.PLACES, { category: 'viewpoint' }).length === 3);
check('filter: lakes = 2', L.filterPlaces(D.PLACES, { category: 'lake' }).length === 2);
check('filter: treks = 1', L.filterPlaces(D.PLACES, { category: 'trek' }).length === 1);
check('search boga = 2 (Boga Lake + Keokradong mentions it)', L.filterPlaces(D.PLACES, { query: 'boga' }).length === 2);
check('search thanchi = 3 (2 areas + Chimbuk desc)', L.filterPlaces(D.PLACES, { query: 'thanchi' }).length === 3);
check('search lake = 3 (2 lakes + Keokradong desc)', L.filterPlaces(D.PLACES, { query: 'lake' }).length === 3);
check('search ruma = 2', L.filterPlaces(D.PLACES, { query: 'ruma' }).length === 2);
check('search no-match = 0', L.filterPlaces(D.PLACES, { query: 'zzz-no-match' }).length === 0);
check('search empty = 12', L.filterPlaces(D.PLACES, { query: '' }).length === 12);
check('search Bengali \u09ac\u0997\u09be = 2', L.filterPlaces(D.PLACES, { query: '\u09ac\u0997\u09be' }).length === 2);
check('favOnly empty favs = 0', L.filterPlaces(D.PLACES, { favOnly: true, favIds: [] }).length === 0);
check('favOnly with p1,p5 = 2', L.filterPlaces(D.PLACES, { favOnly: true, favIds: ['p1', 'p5'] }).length === 2);
check('filterPeaks: all = 9', L.filterPeaks(D.PEAKS, 'all').length === 9);
check('filterPeaks: hard = 6', L.filterPeaks(D.PEAKS, 'hard').length === 6);
check('filterPeaks: moderate = 1', L.filterPeaks(D.PEAKS, 'moderate').length === 1);
check('filterPeaks: easy = 2', L.filterPeaks(D.PEAKS, 'easy').length === 2);
check('toggleFav adds then removes', eq(L.toggleFav([], 'p1'), ['p1']) && eq(L.toggleFav(['p1'], 'p1'), []));
check('validateIds dedupes + rejects unknown', eq(L.validateIds(['p1', 'p1', 'p2'], PLACE_IDS), ['p1', 'p2']) &&
  L.validateIds(['p1', 'nope'], PLACE_IDS) === null &&
  L.validateIds('p1', PLACE_IDS) === null);

// ---- Cost estimator ----
var fixture = { travellers: 2, days: 3, transport: 1500, jeep: 3000, stay: 1000, food: 500 };
var est = L.estimateCost(fixture);
check('cost: jeep per person 4500 (3000x3/2)', est.jeepPerPerson === 4500, 'got ' + est.jeepPerPerson);
check('cost: per person 10,500', est.perPerson === 10500, 'got ' + est.perPerson);
check('cost: total 21,000', est.total === 21000, 'got ' + est.total);
check('cost: ok true', est.ok === true);
check('cost: empty prices -> ok false (food default alone does not count)', L.estimateCost({}).ok === false);
check('cost: transport only -> ok true, per person 3500 (2000 + default food 500x3)',
  L.estimateCost({ transport: 2000 }).perPerson === 3500 && L.estimateCost({ transport: 2000 }).ok === true);
check('cost: jeep split rounds (1000/3 = 333)', L.estimateCost({ travellers: 3, days: 1, jeep: 1000 }).jeepPerPerson === 333);
check('cost: 4 travellers, transport 2000 -> per person 8750, total 35000',
  L.estimateCost({ travellers: 4, days: 3, transport: 2000, jeep: 3000, stay: 1000, food: 500 }).perPerson === 8750 &&
  L.estimateCost({ travellers: 4, days: 3, transport: 2000, jeep: 3000, stay: 1000, food: 500 }).total === 35000);
check('cost: clamps travellers 0 -> 1, days 99 -> 7, negative money -> 0',
  L.sanitizeCost({ travellers: 0, days: 99, transport: -5 }).travellers === 1 &&
  L.sanitizeCost({ travellers: 0, days: 99, transport: -5 }).days === 7 &&
  L.sanitizeCost({ travellers: 0, days: 99, transport: -5 }).transport === 0);
check('cost: non-numeric -> defaults (2 travellers, 3 days, food 500)',
  L.sanitizeCost({ travellers: 'abc', days: 'x', food: 'y' }).travellers === 2 &&
  L.sanitizeCost({ travellers: 'abc', days: 'x', food: 'y' }).days === 3 &&
  L.sanitizeCost({ travellers: 'abc', days: 'x', food: 'y' }).food === 500);

// ---- Seasons ----
check('seasonForMonth(1) = January best', L.seasonForMonth(D.SEASONS, 1).en === 'January');
check('seasonForMonth(7) = July fair', L.seasonForMonth(D.SEASONS, 7).status === 'fair');
check('seasonForMonth(13) = null', L.seasonForMonth(D.SEASONS, 13) === null);
check('seasonForMonth(0) = null', L.seasonForMonth(D.SEASONS, 0) === null);

// ---- Quiz ----
var quiz = L.buildQuiz(D.QUIZ, 'en', constRng);
check('buildQuiz = 10 questions', quiz.length === 10);
check('buildQuiz: every question has 4 options + valid answerIndex', quiz.every(function (q) {
  return q.options.length === 4 && q.answerIndex >= 0 && q.answerIndex <= 3 && q.q;
}));
check('buildQuiz preserves the right answer after shuffle', (function () {
  for (var i = 0; i < D.QUIZ.length; i++) {
    var orig = D.QUIZ[i];
    var built = quiz.find(function (q) { return q.q === orig.qEn; });
    if (!built || built.options[built.answerIndex] !== orig.optionsEn[orig.answer]) return false;
  }
  return true;
})());
var a1 = L.answerQuiz({ score: 2, streak: 1, best: 3 }, quiz[0], quiz[0].answerIndex);
check('answerQuiz correct: score 3, streak 2, best 3', a1.correct && a1.score === 3 && a1.streak === 2 && a1.best === 3);
var wrongIdx = (quiz[0].answerIndex + 1) % 4;
var a2 = L.answerQuiz({ score: 2, streak: 1, best: 3 }, quiz[0], wrongIdx);
check('answerQuiz wrong: score stays, streak 0', !a2.correct && a2.score === 2 && a2.streak === 0);

// ---- Export / import / erase ----
var exported = L.exportData({ favorites: ['p1', 'p5'], packed: ['k1', 'k2'], bestScore: 7 });
check('export has app tag bandarban-bd', exported.indexOf('"app":"bandarban-bd"') !== -1);
var imp = L.importData(exported, PLACE_IDS, PACK_IDS);
check('import round-trips exactly', imp.ok && eq(imp.state, { favorites: ['p1', 'p5'], packed: ['k1', 'k2'], bestScore: 7 }));
check('import rejects wrong app', L.importData('{"app":"sundarbans-bd","version":1,"favorites":[],"packed":[],"bestScore":0}', PLACE_IDS, PACK_IDS).ok === false);
check('import rejects bad JSON', L.importData('not json', PLACE_IDS, PACK_IDS).ok === false);
check('import rejects unknown favorite id', L.importData('{"app":"bandarban-bd","version":1,"favorites":["p99"],"packed":[],"bestScore":0}', PLACE_IDS, PACK_IDS).ok === false);
check('import rejects bestScore 11', L.importData('{"app":"bandarban-bd","version":1,"favorites":[],"packed":[],"bestScore":11}', PLACE_IDS, PACK_IDS).ok === false);
check('import rejects bestScore -1', L.importData('{"app":"bandarban-bd","version":1,"favorites":[],"packed":[],"bestScore":-1}', PLACE_IDS, PACK_IDS).ok === false);
check('eraseConfirmed only exact DELETE', L.eraseConfirmed('DELETE') && !L.eraseConfirmed('delete') && !L.eraseConfirmed('DELETE '));

// ---- Formatting ----
check('bnDigits converts 12345', L.bnDigits('12345') === '\u09e7\u09e8\u09e9\u09ea\u09eb');
check('formatTaka EN 10500', L.formatTaka(10500, 'en') === '\u09f310,500');
check('formatTaka BN 10500', L.formatTaka(10500, 'bn') === '\u09f3\u09e7\u09e6,\u09eb\u09e6\u09e6');
check('formatCount BN 12', L.formatCount(12, 'bn') === '\u09e7\u09e8');

console.log('\nunit: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
