# Bandarban BD

An offline, bilingual (English / Bangla) travel guide and trip planner for
Bandarban - Bangladesh's largest, least populous and most mountainous
district, home to the country's highest ground. Explore 12 places, compare
9 peaks, check the best season, pick a 2/3/4-day trip, tick a packing
checklist, estimate the trip cost from prices you enter, and test yourself
with a quiz. No account, no network requests: everything runs in the
browser and your favorites stay on your device.

> Factory run #465 - Built 2026-11-27 - Status: published to a private repo
> (see Deployment). Pure static site - open `index.html` and it works.

## Features

- **At a glance** - 6 verified facts: 4,479 km2 (largest district, least
  populous - 481,106 people at the 2022 census), country's highest point
  1,063 m (Saka Haphong, GPS-measured), separate district since 1981
  (7 upazilas), 11 indigenous communities, Boga Lake ~15 acres, Nafakhum
  the largest waterfall by volume.
- **Places explorer** - 12 places (Nilgiri, Chimbuk, Nilachal, Boga Lake,
  Nafakhum, Amiakhum, Shoilo Propat, Damtu, Keokradong, Sangu River,
  Golden Temple, Prantik Lake) with bilingual descriptions, area, trek
  difficulty, best trip length, search (English, Bangla and area), 6
  category filters, and favorites (persisted).
- **Peaks guide** - 9 peaks with heights, area and difficulty (easy /
  moderate / hard), plus a tallest-peaks bar chart. Heights marked `*`
  are disputed across sources - the app says so (Tazing Dong commonly
  cited at 1,280 m, but GPS surveys put Saka Haphong, 1,063 m, as the
  highest point; Keokradong's GPS height is 986 m vs 1,230 m in older
  books).
- **Trip planner** - 3 trip shapes: 2-day town & viewpoints, 3-day Boga
  Lake & Keokradong, 4-day Thanchi-Remakri-Nafakhum, each with a
  day-by-day outline.
- **Season guide** - month-by-month status: best Nov-Feb, good Mar &
  Sep-Oct, fair Apr-Aug (monsoon Jun-Aug: slippery trails, leeches,
  remote routes may close).
- **Packing checklist** - 12 trekking items, ticked state saved on the
  device.
- **Cost estimator** - enter travellers, days, transport per person,
  jeep hire per day (split across the group), stay per night and food per
  day; the app totals per-person and group cost. **No prices are quoted
  in the app** - every price is one you type in.
- **Quiz** - 10 questions, shuffled every run, instant feedback, persisted
  best score.
- **My Data** - JSON export / strict import / typed-DELETE erase of
  favorites, packing and best score.
- **Bilingual** - EN/Bangla toggle (persisted) with Bengali digits.

## Stack

Pure static HTML + CSS + vanilla JavaScript. No build step, no dependencies,
no network requests. State in `localStorage` under key `bandarban-bd-v1`.

## Prerequisites

Any modern browser. For tests: Node.js 18+ (unit tests) and the
Playwright-cached `headless_shell` used by the smoke test
(`~/.cache/ms-playwright/chromium_headless_shell-1187/`).

## Install & run

```bash
# No install step - just open the file:
open index.html
# or serve it:
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Development commands

```bash
node tests/test.js            # unit tests (logic + data)
node tests/smoke.mjs 1280     # headless-Chrome smoke test, desktop
node tests/smoke.mjs 390      # headless-Chrome smoke test, mobile
python3 escape.py             # escape non-ASCII to \uXXXX / entities (one-time, already run)
python3 prepare-push.py       # build ASCII-safe push payloads under /tmp/bb-push/
```

## Environment

No environment variables, no API keys, no secrets. The app makes zero
network requests.

## Testing

See `TEST_RESULTS.md` for the recorded results. Unit tests cover data
integrity, search/filtering (including Bengali script and area search),
the cost estimator (including jeep split, rounding, clamping and
non-numeric input), season lookup, quiz building/scoring, export/import
validation and the erase gate. The smoke test drives the real page in
headless Chrome at 1280px and 390px: search, filters, favorites, peaks,
heights chart, trips, seasons, packing, cost math, a full 10-question
quiz, export/erase, language toggle, overflow and console errors.

## Deployment

GitHub Pages (static site): push the repo contents to `main` and enable
Pages (main / root). The repo is private per the factory slot template, so
Pages stays off until the repo is flipped public.

## Data sources & verification

Facts verified 2026-11-27 by web search against published sources:

- Area 4,479.01 km2, 2022 census population 481,106, district since 1981,
  7 upazilas - Bangladesh district profile / Wikipedia / wikibangla.org.
- Saka Haphong 1,063 m (GPS, Nature Adventure Club), Tazing Dong commonly
  cited 1,280 m, Keokradong 986 m GPS (1,230 m in older books), Mowdok
  Mual 1,052 m, Rang Tlang 958 m, Ramiu Taung 921 m, Tindu 898 m,
  Chimbuk ~2,500 ft, Nilgiri ~2,200 ft - Wikivoyage / Wikipedia.
- Boga Lake ~15 acres, ~18 km from Ruma; Sangu the only river born inside
  Bangladesh; Nafakhum the largest waterfall by volume - Wikivoyage /
  published travel guides.
- Remote upazilas (Ruma, Thanchi, Rowangchhari) have faced periodic
  tourist restrictions and were reopening cautiously as of November 2026
  - check the current permission status with the district administration
  before planning a trek.

## Limitations

- Reference guide only - not an official tourism service. Transport,
  jeep hire, permits, fees and route permissions change; confirm with the
  district administration before travelling, especially for Ruma/Thanchi.
- No live fares or prices are shown anywhere; the cost estimator only
  computes from prices the user enters.
- Peak heights vary by source; disputed figures are marked `*` in the app
  and explained in the Peaks tab.
- Content is a fixed starter set; it does not track live weather, road
  closures or operator availability.

## Status

Complete MVP, tested (see `TEST_RESULTS.md`). Published to a private repo;
flip public + enable Pages to go live.
