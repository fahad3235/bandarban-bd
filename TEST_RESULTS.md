# TEST RESULTS - Bandarban BD (factory run #465, 2026-11-27)

Run from the project root on this machine (Node v24.22.1, Playwright-cached
headless_shell-1187 over raw CDP, `file://` URLs).

## Unit tests - 80/80 PASS

`node tests/test.js` - covers `js/logic.js` + `js/data.js`:

- Data integrity: 6 facts (area 4,479 km2, peak 1,063 m, district 1981,
  11 communities, Boga Lake ~15 acres, Nafakhum), 12 places / 6 categories
  (every category used), 9 peaks (Saka Haphong 1,063 m, Keokradong 986 m,
  max Tazing Dong 1,280 m), 12 seasons (4 best Nov-Feb, 3 good, 5 fair),
  3 trips (2/3/4 days, >=2 plan steps each), 12 packing items, 10 quiz
  questions with 4 options EN+BN and answers in range.
- Bengali digits + taka formatting (Tk 10,500 -> Tk 10,500 in bn mode).
- Search/filter: English, Bangla script (Boga -> 2), area town (thanchi ->
  3, ruma -> 2) and description matching (lake -> 3); category counts
  (waterfalls 4, viewpoints 3, lakes 2, treks 1); favorites-only;
  peaks difficulty filters (hard 6, moderate 1, easy 2).
- Favorites / id validation: toggle, dedupe, unknown-id rejection.
- Quiz: 10 questions, answerIndex correct after shuffle in both
  languages, scoring + streak + best.
- Cost estimator: fixture (2 travellers, 3 days, transport Tk 1,500, jeep
  Tk 3,000/day, stay Tk 1,000/night, food Tk 500/day) -> jeep per person
  Tk 4,500, per person Tk 10,500, total Tk 21,000; ok=false with no
  transport/jeep/stay price (food default alone does not count); jeep
  split rounds (1000/3 = 333); 4 travellers -> per person Tk 8,750, total
  Tk 35,000; travellers clamped 1-20, days 1-7, negative money clamped
  to 0, non-numeric input handled.
- Season lookup: Jan best, Jul fair, 0/13 -> null.
- Export/import: round-trip, app tag, wrong app, bad JSON, bad favorite
  id, best > 10 / negative.
- Erase gate: only exact `DELETE` confirms.

Repairs: 2 real app bugs found by the tests - (1) `matchesQuery` still
searched the old `gate` field instead of the new `area` field, so
area searches missed places (thanchi returned 2 not 3, ruma 1 not 2);
fixed to search `area` plus `bnDesc`, and the Bengali Boga test then
passed at 2. (2) The cost estimator's `ok` flag counted the default
food allowance (Tk 500), so an empty form showed a result; fixed so `ok`
requires a transport/jeep/stay price. 1 test-expectation fix
(transport-only per person is Tk 3,500, not Tk 2,000, because the default
food allowance Tk 500 x 3 days applies).

## Headless-Chrome smoke tests - 88/88 PASS at 1280px, 88/88 PASS at 390px

`node tests/smoke.mjs 1280` and `node tests/smoke.mjs 390` (raw CDP,
headless_shell-1187, `file://`), 0 console/page errors, 0 failed requests
at both widths. Hand-verified in the run:

- Fresh load: title, heading, 6 tabs, 6 fact cards (4,479 km2, 1,063 m,
  1981, 11, ~15 acres, Nafakhum), 12 place cards, 8 chips, count
  "12 / 12".
- Search: "boga" -> 2 cards, "thanchi" -> 3 cards, "zzz-no-match" -> 0
  cards + empty state, clear restores 12.
- Category chip Waterfalls -> 4 cards; star adds a favorite, fav chip
  shows (1), favorites filter -> 1 card, favorite persists across reload.
- Peaks tab: 9 cards, heights chart 9 rows incl. 1,280 and 1,063; Hard
  filter -> 6, Any difficulty restores 9.
- Plan tab: 3 trip cards (Boga Lake trip mentions Keokradong), 12 season
  cells (0 closed, 4 best, 3 good, 5 fair), 12 packing items, pack count
  0/12 -> 1/12 after ticking one, persisted.
- Cost tab: hint shown with no price entered; transport 1500 + jeep
  3000 + stay 1000 -> per person Tk 10,500, total Tk 21,000 for 2; transport
  2000 -> Tk 11,000 / Tk 22,000; 4 travellers -> per person Tk 8,750, total
  Tk 35,000.
- Quiz: full 10-question play-through (feedback + Next/See result
  labels), result screen, best score persisted, play again restarts Q1.
- Data tab: 1 favorite + 1 packed shown; export contains
  `"app":"bandarban-bd"` and `"p1"`; bad import rejected with favorite
  kept; wrong erase word keeps data; DELETE erases favorites, packed
  and best score.
- Language toggle: BN tagline + Bengali digits (12) + Bengali place name
  (Boga Lake) + BN tab label (Quiz); back to EN, language persisted.
- Layout: no horizontal overflow at either width; screenshots
  `tests/smoke-1280.png` and `tests/smoke-390.png` viewed and clean.

Repairs: 0 app bugs in the smoke run (the 2 logic bugs above were caught
by unit tests first). The heights-chart label column was widened from
52px to 170px (104px on mobile) before the smoke run so peak names fit.

## Purity

All shipped sources are pure ASCII (Bengali as `\uXXXX` escapes in JS,
numeric entities in HTML) - verified with `grep -P '[^\x00-\x7F]'` after
running `escape.py`. Screenshots (`tests/*.png`) are not shipped: the
push API cannot carry binaries.
