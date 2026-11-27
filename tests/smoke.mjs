// Headless-Chrome smoke test for Bandarban BD.
// Drives the Playwright-cached headless_shell over CDP with Node's built-in
// WebSocket (no npm deps). Run from the project root:
//   node tests/smoke.mjs [1280|390]
// Exits 0 only if every check passes.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = path.join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1187/chrome-linux/headless_shell');
const PORT = 9234;
const WIDTH = parseInt(process.argv[2] || '1280', 10);
const HEIGHT = WIDTH <= 480 ? 844 : 800;
const URL = 'file://' + path.join(ROOT, 'index.html');

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, timeout = 15000, label = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    try { if (await fn()) return true; } catch { /* retry */ }
    await sleep(150);
  }
  throw new Error('timeout waiting for ' + label);
}

const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-port=' + PORT,
  '--window-size=' + WIDTH + ',' + HEIGHT,
  'about:blank',
], { stdio: 'ignore' });

let ws;
try {
  let targets = null;
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      targets = await res.json();
      break;
    } catch { await sleep(250); }
  }
  if (!targets) throw new Error('DevTools endpoint never came up');

  const pageTarget = targets.find((t) => t.type === 'page');
  ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  const consoleErrors = [];
  const failedReqs = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') {
      consoleErrors.push(msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params.args.map((a) => a.value || a.description || '').join(' '));
    }
    if (msg.method === 'Network.loadingFailed') {
      failedReqs.push(msg.params.errorText);
    }
  };
  const send = (method, params = {}) => new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  const evalJs = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) throw new Error('page JS error: ' + JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  const setVal = async (elId, value) => {
    await evalJs(`document.getElementById("${elId}").value = ${JSON.stringify(value)}`);
    await evalJs(`document.getElementById("${elId}").dispatchEvent(new Event("input", { bubbles: true }))`);
  };
  const getStore = () => evalJs('JSON.parse(localStorage.getItem("bandarban-bd-v1") || "{}")');

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: WIDTH <= 480 });
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'page load');
  await sleep(500);
  await evalJs('localStorage.clear()');
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'reload');
  await sleep(500);

  console.log(`smoke @ ${WIDTH}x${HEIGHT}: ${URL}`);
  check('page title', (await evalJs('document.title')).includes('Bandarban BD'));
  check('app heading rendered', (await evalJs('document.querySelector("h1").textContent')) === 'Bandarban BD');
  check('6 tabs rendered', (await evalJs('document.querySelectorAll(".tab-btn").length')) === 6);
  check('6 fact cards rendered', (await evalJs('document.querySelectorAll("#facts .fact-card").length')) === 6);
  check('fact value 4,479 km2 shown', (await evalJs('document.getElementById("facts").textContent')).includes('4,479 km'));
  check('fact value 1,063 m shown', (await evalJs('document.getElementById("facts").textContent')).includes('1,063 m'));
  check('12 place cards rendered', (await evalJs('document.querySelectorAll("#cards .card").length')) === 12);
  check('6 category chips + All + Favorites = 8', (await evalJs('document.querySelectorAll("#chips .chip").length')) === 8);
  check('results count shows 12 / 12', (await evalJs('document.getElementById("results-count").textContent')).includes('12 / 12'));
  check('no console errors on load', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no failed requests on load', failedReqs.length === 0, failedReqs.join(' | '));

  // ---- Search ----
  await setVal('search-input', 'boga');
  await sleep(300);
  check('search boga = 2 cards (Boga Lake + Keokradong mentions it)', (await evalJs('document.querySelectorAll("#cards .card").length')) === 2);
  await setVal('search-input', 'thanchi');
  await sleep(300);
  check('search thanchi = 3 cards', (await evalJs('document.querySelectorAll("#cards .card").length')) === 3);
  await setVal('search-input', 'zzz-no-match');
  await sleep(300);
  check('no-match shows 0 cards + empty state', (await evalJs('document.querySelectorAll("#cards .card").length')) === 0 &&
    (await evalJs('document.getElementById("empty-state").style.display')) === 'block');
  await setVal('search-input', '');
  await sleep(300);
  check('clear search restores 12', (await evalJs('document.querySelectorAll("#cards .card").length')) === 12);

  // ---- Category chip + favorite ----
  await evalJs('[...document.querySelectorAll("#chips .chip")].find(b => b.textContent === "Waterfalls").click()');
  await sleep(300);
  check('Waterfalls chip = 4 cards', (await evalJs('document.querySelectorAll("#cards .card").length')) === 4);
  await evalJs('[...document.querySelectorAll("#chips .chip")].find(b => b.textContent === "All").click()');
  await sleep(300);
  await evalJs('document.querySelector("#cards .card .star").click()');
  await sleep(300);
  check('star adds 1 favorite', (await getStore()).favorites.length === 1);
  check('fav chip shows (1)', (await evalJs('document.getElementById("fav-chip").textContent')).includes('(1)'));
  await evalJs('document.getElementById("fav-chip").click()');
  await sleep(300);
  check('favorites filter = 1 card', (await evalJs('document.querySelectorAll("#cards .card").length')) === 1);
  await evalJs('document.getElementById("fav-chip").click()');
  await sleep(300);
  await send('Page.navigate', { url: URL });
  await waitFor(async () => (await evalJs('document.readyState')) === 'complete', 15000, 'reload');
  await sleep(500);
  check('favorite persists across reload', (await getStore()).favorites.length === 1);

  // ---- Peaks tab ----
  await evalJs('document.getElementById("tab-peaks").click()');
  await sleep(300);
  check('9 peak cards rendered', (await evalJs('document.querySelectorAll("#peak-cards .card").length')) === 9);
  check('heights chart has 9 rows', (await evalJs('document.querySelectorAll("#heights .census-row").length')) === 9);
  check('heights chart shows 1,280', (await evalJs('document.getElementById("heights").textContent')).includes('1,280'));
  check('heights chart shows 1,063', (await evalJs('document.getElementById("heights").textContent')).includes('1,063'));
  await evalJs('[...document.querySelectorAll("#peak-chips .chip")].find(b => b.textContent === "Hard").click()');
  await sleep(300);
  check('Hard filter = 6 peaks', (await evalJs('document.querySelectorAll("#peak-cards .card").length')) === 6);
  await evalJs('[...document.querySelectorAll("#peak-chips .chip")].find(b => b.textContent === "Any difficulty").click()');
  await sleep(300);
  check('Any difficulty restores 9', (await evalJs('document.querySelectorAll("#peak-cards .card").length')) === 9);

  // ---- Plan tab ----
  await evalJs('document.getElementById("tab-plan").click()');
  await sleep(300);
  check('3 trip cards rendered', (await evalJs('document.querySelectorAll("#trips .card").length')) === 3);
  check('Boga Lake trip mentions Keokradong', (await evalJs('document.getElementById("trips").textContent')).includes('Keokradong'));
  check('12 season cells rendered', (await evalJs('document.querySelectorAll("#seasons .season-cell").length')) === 12);
  check('0 closed cells (Bandarban never closes)', (await evalJs('document.querySelectorAll("#seasons .status-closed").length')) === 0);
  check('4 best cells', (await evalJs('document.querySelectorAll("#seasons .status-best").length')) === 4);
  check('3 good cells', (await evalJs('document.querySelectorAll("#seasons .status-good").length')) === 3);
  check('5 fair cells', (await evalJs('document.querySelectorAll("#seasons .status-fair").length')) === 5);
  check('12 packing items rendered', (await evalJs('document.querySelectorAll("#packing .pack-item").length')) === 12);
  check('pack count starts 0 / 12', (await evalJs('document.getElementById("pack-count").textContent')).includes('0 / 12'));
  await evalJs('document.querySelector("#packing .pack-item input").click()');
  await sleep(300);
  check('packing 1 item checked', (await getStore()).packed.length === 1);
  check('pack count shows 1 / 12', (await evalJs('document.getElementById("pack-count").textContent')).includes('1 / 12'));

  // ---- Cost tab ----
  await evalJs('document.getElementById("tab-cost").click()');
  await sleep(300);
  check('cost hint shown before any price', (await evalJs('document.getElementById("cost-hint").textContent')).length > 0);
  await setVal('cost-transport', '1500');
  await setVal('cost-jeep', '3000');
  await setVal('cost-stay', '1000');
  await sleep(300);
  check('cost per person = \u09f310,500 (1500+4500+3000+1500)', (await evalJs('document.getElementById("cost-per").textContent')).includes('10,500'));
  check('cost total = \u09f321,000 for 2 travellers', (await evalJs('document.getElementById("cost-total").textContent')).includes('21,000'));
  await setVal('cost-transport', '2000');
  await sleep(300);
  check('cost per person updates to \u09f311,000', (await evalJs('document.getElementById("cost-per").textContent')).includes('11,000'));
  check('cost total updates to \u09f322,000', (await evalJs('document.getElementById("cost-total").textContent')).includes('22,000'));
  await setVal('cost-travellers', '4');
  await sleep(300);
  check('cost per person for 4 = \u09f38,750 (jeep split 4 ways)', (await evalJs('document.getElementById("cost-per").textContent')).includes('8,750'));
  check('cost total for 4 = \u09f335,000', (await evalJs('document.getElementById("cost-total").textContent')).includes('35,000'));

  // ---- Quiz: play all 10 questions ----
  await evalJs('document.getElementById("tab-quiz").click()');
  await sleep(300);
  check('quiz start shows best 0 / 10', (await evalJs('document.getElementById("quiz-best").textContent')).includes('0 / 10'));
  await evalJs('document.getElementById("quiz-start-btn").click()');
  await sleep(300);
  check('quiz Q1 shown', (await evalJs('document.getElementById("quiz-qnum").textContent')).includes('Question 1 of 10'));
  let answered = 0;
  for (let q = 0; q < 10; q++) {
    await evalJs('document.querySelector("#quiz-options .opt").click()');
    await sleep(250);
    const fb = await evalJs('document.getElementById("quiz-feedback").textContent');
    check(`Q${q + 1} feedback shown`, fb === 'Correct!' || fb.startsWith('Not quite'));
    answered++;
    const nextLabel = await evalJs('document.getElementById("quiz-next").textContent');
    check(`Q${q + 1} next button = ${q === 9 ? 'See result' : 'Next'}`, nextLabel === (q === 9 ? 'See result' : 'Next'));
    await evalJs('document.getElementById("quiz-next").click()');
    await sleep(250);
  }
  check('10 questions answered', answered === 10);
  check('result screen shows score', (await evalJs('document.getElementById("quiz-result-text").textContent')).includes('You scored'));
  check('best score persisted', (await getStore()).bestScore >= 0 && (await getStore()).bestScore <= 10);
  await evalJs('document.getElementById("quiz-again-btn").click()');
  await sleep(300);
  check('play again restarts at Q1', (await evalJs('document.getElementById("quiz-qnum").textContent')).includes('Question 1 of 10'));

  // ---- Data tab: export + erase ----
  await evalJs('document.getElementById("tab-data").click()');
  await sleep(300);
  check('data tab shows 1 favorite', (await evalJs('document.getElementById("data-fav-count").textContent')) === '1');
  check('data tab shows 1 packed', (await evalJs('document.getElementById("data-packed-count").textContent')).includes('1 / 12'));
  await evalJs('document.getElementById("export-btn").click()');
  await sleep(300);
  check('export box has app tag', (await evalJs('document.getElementById("export-box").value')).includes('"app":"bandarban-bd"'));
  check('export box has favorite id', (await evalJs('document.getElementById("export-box").value')).includes('"p1"'));
  await setVal('import-text', '{"app":"wrong","version":1,"favorites":[],"packed":[],"bestScore":0}');
  await evalJs('document.getElementById("import-btn").click()');
  await sleep(300);
  check('bad import rejected, favorite kept', (await getStore()).favorites.length === 1);
  await setVal('erase-input', 'nope');
  await evalJs('document.getElementById("erase-btn").click()');
  await sleep(300);
  check('wrong erase word keeps favorite', (await getStore()).favorites.length === 1);
  await setVal('erase-input', 'DELETE');
  await evalJs('document.getElementById("erase-btn").click()');
  await sleep(300);
  check('DELETE erases favorites', (await getStore()).favorites.length === 0);
  check('DELETE erases packed', (await getStore()).packed.length === 0);
  check('DELETE resets best score', (await getStore()).bestScore === 0);

  // ---- Language toggle ----
  await evalJs('document.getElementById("tab-explore").click()');
  await sleep(300);
  await evalJs('document.getElementById("lang-btn").click()');
  await sleep(300);
  check('BN tagline after toggle', (await evalJs('document.querySelector(".tagline").textContent')).includes('\u09aa\u09be\u09b9\u09be\u09a1\u09bc\u09bf'));
  check('BN results count uses Bengali digits', (await evalJs('document.getElementById("results-count").textContent')).includes('\u09e7\u09e8'));
  check('BN place name shown', (await evalJs('document.getElementById("cards").textContent')).includes('\u09ac\u0997\u09be \u09b2\u09c7\u0995'));
  check('BN tab label', (await evalJs('document.getElementById("tab-quiz").textContent')) === '\u0995\u09c1\u0987\u099c');
  await evalJs('document.getElementById("lang-btn").click()');
  await sleep(300);
  check('back to EN tagline', (await evalJs('document.querySelector(".tagline").textContent')).includes('hill district'));
  check('language persisted', (await getStore()).lang === 'en');

  // ---- Layout / errors ----
  const overflow = await evalJs('document.documentElement.scrollWidth - document.documentElement.clientWidth');
  check('no horizontal overflow', overflow === 0, 'overflow=' + overflow);
  check('no console errors during whole run', consoleErrors.length === 0, consoleErrors.join(' | '));
  check('no failed requests during whole run', failedReqs.length === 0, failedReqs.join(' | '));

  const shot = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(ROOT, 'tests', `smoke-${WIDTH}.png`), Buffer.from(shot.result.data, 'base64'));
  console.log(`screenshot saved: tests/smoke-${WIDTH}.png`);
} catch (e) {
  console.log('  FAIL smoke harness error :: ' + (e && e.message ? e.message : e));
  fail++;
} finally {
  try { if (ws) ws.close(); } catch { /* ignore */ }
  chrome.kill();
}

console.log(`\nsmoke @ ${WIDTH}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
