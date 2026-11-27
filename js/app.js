// Bandarban BD \u2014 DOM wiring. Loads BandarbanData / BandarbanLogic /
// BandarbanI18n globals. No network requests; state in localStorage.
'use strict';
(function () {
  var D = window.BandarbanData;
  var L = window.BandarbanLogic;
  var I18N = window.BandarbanI18n;
  var KEY = 'bandarban-bd-v1';
  var TABS = ['explore', 'peaks', 'plan', 'cost', 'quiz', 'data'];

  var state = {
    lang: 'en', category: 'all', query: '', favOnly: false,
    favorites: [], packed: [], bestScore: 0,
    peakDiff: 'all', quiz: null
  };

  function $(id) { return document.getElementById(id); }
  function t(key) { return I18N[state.lang][key] || I18N.en[key] || key; }
  function fmt(n) { return L.formatCount(n, state.lang); }
  function money(n) { return L.formatTaka(n, state.lang); }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        var favs = L.validateIds(obj.favorites, D.PLACES.map(function (p) { return p.id; }));
        if (favs) state.favorites = favs;
        var packed = L.validateIds(obj.packed, D.PACKING.map(function (p) { return p.id; }));
        if (packed) state.packed = packed;
        if (typeof obj.bestScore === 'number' && obj.bestScore >= 0 && obj.bestScore <= 10) {
          state.bestScore = Math.floor(obj.bestScore);
        }
        if (obj.lang === 'bn' || obj.lang === 'en') state.lang = obj.lang;
      }
    } catch (e) { /* corrupted storage: start fresh */ }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        favorites: state.favorites, packed: state.packed,
        bestScore: state.bestScore, lang: state.lang
      }));
    } catch (e) { /* storage full/blocked: app still works in-memory */ }
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function catName(catId) {
    var c = D.PLACE_CATEGORIES.find(function (x) { return x.id === catId; });
    if (!c) return catId;
    return state.lang === 'bn' ? c.bn : c.en;
  }

  function pick(p, field) {
    return state.lang === 'bn' ? (p[field + 'Bn'] || p[field + 'En']) : (p[field + 'En'] || p[field + 'Bn']);
  }

  // ---------- Facts ----------
  function renderFacts() {
    var box = $('facts');
    box.innerHTML = '';
    D.FACTS.forEach(function (f) {
      var card = document.createElement('article');
      card.className = 'fact-card';
      var v = document.createElement('div');
      v.className = 'fact-value';
      v.textContent = f.value;
      var h = document.createElement('div');
      h.className = 'fact-label';
      h.textContent = state.lang === 'bn' ? f.bn : f.en;
      var n = document.createElement('div');
      n.className = 'fact-note';
      n.textContent = state.lang === 'bn' ? f.noteBn : f.noteEn;
      card.appendChild(v);
      card.appendChild(h);
      card.appendChild(n);
      box.appendChild(card);
    });
  }

  // ---------- Explore ----------
  function renderChips() {
    var box = $('chips');
    box.innerHTML = '';
    var chips = [{ id: 'all', label: t('all') }].concat(
      D.PLACE_CATEGORIES.map(function (c) {
        return { id: c.id, label: state.lang === 'bn' ? c.bn : c.en };
      })
    );
    chips.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (state.category === c.id && !state.favOnly ? ' active' : '');
      b.textContent = c.label;
      b.addEventListener('click', function () {
        state.category = c.id; state.favOnly = false; renderChips(); renderCards();
      });
      box.appendChild(b);
    });
    var fav = document.createElement('button');
    fav.type = 'button';
    fav.id = 'fav-chip';
    fav.className = 'chip fav' + (state.favOnly ? ' active' : '');
    fav.textContent = '\u2605 ' + t('favorites') + ' (' + fmt(state.favorites.length) + ')';
    fav.addEventListener('click', function () {
      state.favOnly = !state.favOnly; renderChips(); renderCards();
    });
    box.appendChild(fav);
  }

  function placeCard(p) {
    var card = document.createElement('article');
    card.className = 'card';
    var en = document.createElement('div');
    en.className = 'card-en';
    en.textContent = state.lang === 'bn' ? p.bn : p.en;
    var bn = document.createElement('div');
    bn.className = 'card-bn';
    bn.textContent = state.lang === 'bn' ? p.en : p.bn;
    var desc = document.createElement('div');
    desc.className = 'card-desc';
    desc.textContent = state.lang === 'bn' ? p.bnDesc : p.enDesc;
    var meta = document.createElement('div');
    meta.className = 'card-meta';
    meta.textContent = catName(p.cat) + ' \u00b7 ' + t('area') + ': ' + p.area + ' \u00b7 ' + t('diff' + p.diff.charAt(0).toUpperCase() + p.diff.slice(1)) + ' \u00b7 ' + t('bestFor') + ' ' + p.trip;
    var actions = document.createElement('div');
    actions.className = 'card-actions';
    var star = document.createElement('button');
    star.type = 'button';
    star.className = 'icon-btn star' + (state.favorites.indexOf(p.id) !== -1 ? ' on' : '');
    star.textContent = state.favorites.indexOf(p.id) !== -1 ? '\u2605' : '\u2606';
    star.setAttribute('aria-label', t('favorites'));
    star.addEventListener('click', function () {
      var had = state.favorites.indexOf(p.id) !== -1;
      state.favorites = L.toggleFav(state.favorites, p.id);
      save();
      toast(had ? t('favRemove') : t('favAdd'));
      renderChips(); renderCards(); renderData();
    });
    actions.appendChild(star);
    card.appendChild(en);
    card.appendChild(bn);
    card.appendChild(desc);
    card.appendChild(meta);
    card.appendChild(actions);
    return card;
  }

  function renderCards() {
    var list = L.filterPlaces(D.PLACES, {
      category: state.category, query: state.query,
      favOnly: state.favOnly, favIds: state.favorites
    });
    var box = $('cards');
    box.innerHTML = '';
    list.forEach(function (p) { box.appendChild(placeCard(p)); });
    $('results-count').textContent =
      t('showing') + ' ' + fmt(list.length) + ' / ' + fmt(D.PLACES.length) + ' ' + t('places');
    $('empty-state').style.display = list.length ? 'none' : 'block';
    $('empty-state').textContent = state.favOnly && !state.favorites.length ? t('noFavs') : t('noResults');
  }

  // ---------- Peaks ----------
  function renderPeakChips() {
    var box = $('peak-chips');
    box.innerHTML = '';
    ['all', 'easy', 'moderate', 'hard'].forEach(function (d) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (state.peakDiff === d ? ' active' : '');
      b.textContent = d === 'all' ? t('diffAll') : t('diff' + d.charAt(0).toUpperCase() + d.slice(1));
      b.addEventListener('click', function () {
        state.peakDiff = d; renderPeakChips(); renderPeaks();
      });
      box.appendChild(b);
    });
  }

  function renderPeaks() {
    var box = $('peak-cards');
    box.innerHTML = '';
    L.filterPeaks(D.PEAKS, state.peakDiff).forEach(function (a) {
      var card = document.createElement('article');
      card.className = 'card';
      var en = document.createElement('div');
      en.className = 'card-en';
      en.textContent = state.lang === 'bn' ? a.bn : a.en;
      var h = document.createElement('div');
      h.className = 'card-rom';
      h.textContent = a.heightLabel;
      var fact = document.createElement('div');
      fact.className = 'card-desc';
      fact.textContent = state.lang === 'bn' ? a.factBn : a.factEn;
      var meta = document.createElement('div');
      meta.className = 'card-meta';
      meta.textContent = t('diff' + a.diff.charAt(0).toUpperCase() + a.diff.slice(1)) +
        ' \u00b7 ' + t('where') + ': ' + a.area;
      card.appendChild(en);
      card.appendChild(h);
      card.appendChild(fact);
      card.appendChild(meta);
      box.appendChild(card);
    });
    $('peak-count').textContent =
      t('showing') + ' ' + fmt(L.filterPeaks(D.PEAKS, state.peakDiff).length) +
      ' / ' + fmt(D.PEAKS.length);
  }

  function renderHeights() {
    var box = $('heights');
    box.innerHTML = '';
    var sorted = D.PEAKS.slice().sort(function (a, b) { return b.height - a.height; });
    var max = sorted.length ? sorted[0].height : 1;
    sorted.forEach(function (row) {
      var d = document.createElement('div');
      d.className = 'census-row';
      var y = document.createElement('span');
      y.className = 'census-year';
      y.textContent = state.lang === 'bn' ? row.bn : row.en;
      var bar = document.createElement('span');
      bar.className = 'census-bar';
      bar.style.width = Math.round(row.height / max * 100) + '%';
      var c = document.createElement('span');
      c.className = 'census-count';
      c.textContent = row.heightLabel;
      d.appendChild(y);
      d.appendChild(bar);
      d.appendChild(c);
      box.appendChild(d);
    });
  }

  // ---------- Plan ----------
  function renderTrips() {
    var box = $('trips');
    box.innerHTML = '';
    D.TRIPS.forEach(function (trip) {
      var card = document.createElement('article');
      card.className = 'card trip-card';
      var h = document.createElement('div');
      h.className = 'card-en';
      h.textContent = (state.lang === 'bn' ? trip.bn : trip.en) + ' \u00b7 ' +
        fmt(trip.days) + ' ' + (trip.days === 1 ? t('day') : t('days'));
      var from = document.createElement('div');
      from.className = 'card-meta';
      from.textContent = t('from') + ' ' + (state.lang === 'bn' ? trip.fromBn : trip.fromEn);
      var ol = document.createElement('ol');
      ol.className = 'trip-plan';
      (state.lang === 'bn' ? trip.planBn : trip.planEn).forEach(function (step) {
        var li = document.createElement('li');
        li.textContent = step;
        ol.appendChild(li);
      });
      card.appendChild(h);
      card.appendChild(from);
      card.appendChild(ol);
      box.appendChild(card);
    });
  }

  function renderSeasons() {
    var box = $('seasons');
    box.innerHTML = '';
    D.SEASONS.forEach(function (s) {
      var cell = document.createElement('div');
      cell.className = 'season-cell status-' + s.status;
      var m = document.createElement('div');
      m.className = 'season-month';
      m.textContent = state.lang === 'bn' ? s.bn : s.en;
      var st = document.createElement('div');
      st.className = 'season-status';
      st.textContent = t('status' + s.status.charAt(0).toUpperCase() + s.status.slice(1));
      var tp = document.createElement('div');
      tp.className = 'season-temp';
      tp.textContent = state.lang === 'bn' ? s.tempBn : s.tempEn;
      cell.appendChild(m);
      cell.appendChild(st);
      cell.appendChild(tp);
      box.appendChild(cell);
    });
  }

  function renderPacking() {
    var box = $('packing');
    box.innerHTML = '';
    D.PACKING.forEach(function (item) {
      var label = document.createElement('label');
      label.className = 'pack-item';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = state.packed.indexOf(item.id) !== -1;
      cb.addEventListener('change', function () {
        state.packed = L.toggleFav(state.packed, item.id);
        save();
        renderPacking();
        renderData();
      });
      var span = document.createElement('span');
      span.textContent = state.lang === 'bn' ? item.bn : item.en;
      label.appendChild(cb);
      label.appendChild(span);
      box.appendChild(label);
    });
    $('pack-count').textContent = fmt(state.packed.length) + ' / ' + fmt(D.PACKING.length) + ' ' + t('packedCount');
  }

  // ---------- Cost ----------
  function readCostInputs() {
    return {
      travellers: $('cost-travellers').value,
      days: $('cost-days').value,
      transport: $('cost-transport').value,
      jeep: $('cost-jeep').value,
      stay: $('cost-stay').value,
      food: $('cost-food').value
    };
  }

  function renderCost() {
    var res = L.estimateCost(readCostInputs());
    if (!res.ok) {
      $('cost-result').style.display = 'none';
      $('cost-hint').textContent = t('costNeedPrice');
      return;
    }
    $('cost-hint').textContent = '';
    $('cost-per').textContent = t('costPerPerson') + ': ' + money(res.perPerson);
    $('cost-total').textContent = t('costTotal') + ' (' + fmt(res.travellers) + '): ' + money(res.total);
    $('cost-result').style.display = 'block';
  }

  // ---------- Quiz ----------
  function showQuizView(name) {
    ['quiz-start', 'quiz-play', 'quiz-result'].forEach(function (id) {
      $(id).style.display = id === name ? 'block' : 'none';
    });
  }

  function renderQuizStart() {
    $('quiz-best').textContent = t('quizBest') + ': ' + fmt(state.bestScore) + ' / 10';
    showQuizView('quiz-start');
  }

  function startQuiz() {
    state.quiz = {
      questions: L.buildQuiz(D.QUIZ, state.lang),
      index: 0, score: 0, streak: 0, answered: false
    };
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    var q = state.quiz;
    var item = q.questions[q.index];
    $('quiz-qnum').textContent = t('quizQ') + ' ' + fmt(q.index + 1) + ' ' + t('quizOf') + ' ' + fmt(q.questions.length);
    $('quiz-en').textContent = item.q;
    $('quiz-score').textContent = t('quizScore') + ': ' + fmt(q.score) + '  \u00b7  ' + t('quizStreak') + ': ' + fmt(q.streak);
    var box = $('quiz-options');
    box.innerHTML = '';
    item.options.forEach(function (opt, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt';
      b.textContent = opt;
      b.addEventListener('click', function () { answerQuiz(i); });
      box.appendChild(b);
    });
    $('quiz-feedback').textContent = '';
    $('quiz-next').style.display = 'none';
    showQuizView('quiz-play');
  }

  function answerQuiz(i) {
    var q = state.quiz;
    if (q.answered) return;
    q.answered = true;
    var item = q.questions[q.index];
    var res = L.answerQuiz({ score: q.score, streak: q.streak, best: state.bestScore }, item, i);
    q.score = res.score; q.streak = res.streak;
    var btns = $('quiz-options').querySelectorAll('.opt');
    btns.forEach(function (b, j) {
      b.disabled = true;
      if (j === item.answerIndex) b.classList.add('correct');
      else if (j === i) b.classList.add('wrong');
    });
    $('quiz-feedback').textContent = res.correct ? t('quizCorrect') : t('quizWrong');
    $('quiz-score').textContent = t('quizScore') + ': ' + fmt(q.score) + '  \u00b7  ' + t('quizStreak') + ': ' + fmt(q.streak);
    var next = $('quiz-next');
    next.textContent = q.index + 1 >= q.questions.length ? t('quizFinish') : t('quizNext');
    next.style.display = 'inline-block';
    next.onclick = function () {
      if (q.index + 1 >= q.questions.length) finishQuiz();
      else { q.index++; q.answered = false; renderQuizQuestion(); }
    };
  }

  function finishQuiz() {
    var q = state.quiz;
    var isBest = q.score > state.bestScore;
    if (isBest) { state.bestScore = q.score; save(); }
    $('quiz-result-text').textContent =
      t('quizYouScored') + ' ' + fmt(q.score) + ' / ' + fmt(q.questions.length) + '.';
    $('quiz-newbest').style.display = isBest ? 'block' : 'none';
    $('quiz-result-best').textContent = t('quizBest') + ': ' + fmt(state.bestScore) + ' / 10';
    state.quiz = null;
    showQuizView('quiz-result');
    renderData();
  }

  // ---------- Data tab ----------
  function renderData() {
    $('data-fav-count').textContent = fmt(state.favorites.length);
    $('data-packed-count').textContent = fmt(state.packed.length) + ' / ' + fmt(D.PACKING.length);
    $('data-best').textContent = fmt(state.bestScore) + ' / 10';
  }

  // ---------- Tabs / language ----------
  function switchTab(name) {
    TABS.forEach(function (n) {
      $('tab-' + n).classList.toggle('active', n === name);
      $('panel-' + n).style.display = n === name ? 'block' : 'none';
    });
    if (name === 'quiz' && !state.quiz) renderQuizStart();
    if (name === 'data') renderData();
    if (name === 'cost') renderCost();
  }

  function applyLang() {
    document.documentElement.lang = state.lang === 'bn' ? 'bn' : 'en';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    $('search-input').placeholder = t('searchPh');
    $('import-text').placeholder = t('importPh');
    $('lang-btn').textContent = t('langBtn');
    renderFacts(); renderChips(); renderCards();
    renderPeakChips(); renderPeaks(); renderHeights();
    renderTrips(); renderSeasons(); renderPacking();
    renderCost();
    if (state.quiz) renderQuizQuestion(); else renderQuizStart();
    renderData();
  }

  function init() {
    load();
    $('lang-btn').addEventListener('click', function () {
      state.lang = state.lang === 'en' ? 'bn' : 'en';
      save(); applyLang();
    });
    $('search-input').addEventListener('input', function (e) {
      state.query = e.target.value; renderCards();
    });
    TABS.forEach(function (n) {
      $('tab-' + n).addEventListener('click', function () { switchTab(n); });
    });
    ['cost-travellers', 'cost-days', 'cost-transport', 'cost-jeep', 'cost-stay', 'cost-food'].forEach(function (id) {
      $(id).addEventListener('input', renderCost);
    });
    $('cost-calc-btn').addEventListener('click', renderCost);
    $('quiz-start-btn').addEventListener('click', startQuiz);
    $('quiz-again-btn').addEventListener('click', startQuiz);
    $('export-btn').addEventListener('click', function () {
      var box = $('export-box');
      box.value = L.exportData({ favorites: state.favorites, packed: state.packed, bestScore: state.bestScore });
      box.style.display = 'block';
      box.select();
      $('export-msg').textContent = t('exportDone');
    });
    $('import-btn').addEventListener('click', function () {
      var res = L.importData($('import-text').value,
        D.PLACES.map(function (p) { return p.id; }),
        D.PACKING.map(function (p) { return p.id; }));
      var msg = $('import-msg');
      if (!res.ok) { msg.textContent = t('importBad'); return; }
      state.favorites = res.state.favorites;
      state.packed = res.state.packed;
      state.bestScore = res.state.bestScore;
      save();
      msg.textContent = t('importOk');
      $('import-text').value = '';
      renderChips(); renderCards(); renderPacking(); renderData();
    });
    $('erase-btn').addEventListener('click', function () {
      var msg = $('erase-msg');
      if (!L.eraseConfirmed($('erase-input').value)) { msg.textContent = t('eraseWrong'); return; }
      state.favorites = []; state.packed = []; state.bestScore = 0; state.favOnly = false;
      $('erase-input').value = '';
      save();
      msg.textContent = t('eraseDone');
      renderChips(); renderCards(); renderPacking(); renderData(); renderQuizStart();
    });
    applyLang();
    switchTab('explore');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
