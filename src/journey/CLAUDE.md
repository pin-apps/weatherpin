# src/journey/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/journey/` — weather levels, 10, small steps first (points + days
  of use, in total, not in a row): 💧 Dewdrop 0, 🌬️ Breeze 10 (day one),
  ☁️ Cloud 30 + 2 days, 🌦️ Shower 50 + 3, 🌈 Rainbow 80 + 5, ❄️ Snowflake
  120 + 7, ⛈️ Storm 180 + 10, 🌪️ Whirlwind 300 + 20 + 2 badges, 🌌 Aurora
  600 + 45 + 3, 💎 Diamond dust 2,000 + 100 + 5; days of use never fewer
  than the streak (repairs older saves) (`levels.ts`); the highest level reached is kept, saved by name
  (`reachedId`; older saves mapped by name in `award.ts`). First steps:
  10 features to try, 5 points each once (search, favourite, My location,
  radar, quiz, share, a past day, opening Sky, start place, Random place;
  `weatherpin:task` events; a favourite, start place or radar already
  there counts), all 10 → 🎓 Weather pro badge. `chip.ts` (start-up: the round chip next to ⚙ with the level's emoji and
  a progress ring, `--level-progress`; `noteJourney()`), `levels.ts`
  (levels, saved totals, events), `award.ts` (on demand: points for a day
  of use 1, the daily quiz 2, a share 3 once a day, a new ~50 km area 2 (5
  a day), a new country 10 (3 a day; search's `country_code` or Nominatim's), a new
  continent 25 (by time zone), a badge 15: −30°, +40°, thunder, polar
  night, midnight sun, northern lights, below sea level, above 3,000 m;
  10 harder badges (`HARD_BADGES`, owner 2026-12-05; limits in
  `HARD_LIMITS`, shown in the units chosen; each new one announced in the
  toast): −50°, +48°, gusts ≥ 33 m/s, freezing rain/drizzle (WMO 56, 57,
  66, 67), ≥ 100 mm forecast today, waves ≥ 8 m (a `{ kind: 'sea' }`
  event when the sea weather arrives), polar night and midnight sun on the
  same day (`polarNightDay`/`midnightSunDay`, the later date kept by
  `mergeJourney` in Export/import and sync), and three from the daily
  games' saved records (best 500 in the quiz, a 5 × 🟩 Where day, a streak
  of 7 in either), checked on every event so results from before count;
  the place event carries the whole forecast (`badgesFor(forecast)`),
  secret badges for the easter eggs (sauna, Santa, a weather record place;
  named only once found, `weatherpin:secret` from `panel.ts`); never goes
  down; back after 30+ days: "resting" toast, streak from 1),
  `card.ts` + `card.css` (both on demand: "Your weather journey" dialog
  and the level-up toast; a fun screen in the shared bold look,
  `../fun.css`: the level as a hero, its emblem in a ring that fills to
  the next level (animated unless reduced motion; the `<progress>` is
  kept for screen readers only), days and streak then areas/countries/
  continents as tiles (the number big over its words, `funTile` splits
  the existing sentence), badges in a compact grid (emoji over the name,
  greyed until earned, "not yet" for screen readers; each been-there badge
  its own emoji, `HERE_EMOJI` in `texts.ts`) under "Weather badges 1/8",
  then "Harder badges 0/10" (`HARD_EMOJI`),
  "Been there" with "📍 Check in now" first, First steps and All levels
  folded (`<details>`, the summary in the same heading style); "📸
  Share my level": a 1080×1080 picture, `drawLevelCard` in `postcard.ts`,
  headed "My Weatherpin level", with the level's emblem and ring, points, badges, what's explored and
  the weather of the place shown now and the next 3 days; share sheet or
  download via `share-picture.ts`, which counts as a share),
  `texts.ts` (its texts side by side, out of the start-up language files).
  Shares, the daily quiz and the aurora row announce themselves with
  window events (`weatherpin:shared`, `weatherpin:quiz`,
  `weatherpin:aurora`); `main.ts` passes them on. Saved as
  `nordic-weather:journey` (in About's privacy text)
- `src/checkin-button.ts` + `src/journey/checkin.ts` (+ `checkin.css`),
  `squares.ts` (rules, pure), `squares-store.ts` (saved list),
  `squares-layer.ts`, `squares-picture.ts` — "📍 I was here": first in the
  ⋯ menu whenever weather is shown, and "📍 Check in now" in the levels
  card. A modal card (`#checkin` in `index.html`, the drift card's look) in
  three steps: Ask (what happens; no location used before "📍 Find my
  square"), Preview (a fresh fix ≤ 250 m; a still mini map with the square
  outlined, earlier squares and the accuracy circle; the weather there:
  the forecast shown if within 2 km, else one forecast request; the points
  it would give; nothing saved), Done after "Record this square" (the points big in the result box, "+6"
  over "points: your square no. 1…", new badges as earned badge tiles; points,
  badges, honour line the first time, 📸 Share: a picture of this check-in
  in the same style, the square outlined on the map, the weather, the points, "🗺️ Show my squares", a hint
  that the layers button → My squares shows them). 1 km squares (rows of
  0.009°, columns about as wide; `"row:col"`): a new square 3 points × the
  weather (×2 rain, snow, gusts ≥ 15 m/s, ≤ −15 °C, ≥ 30 °C; ×3 thunder),
  each square once, back in harsher weather tops it up; no daily limit;
  been-there badges (`{ kind: 'checkin' }` in `award.ts`). Both pictures and the Done step show "12 squares: 36
  points · ⛈️ Storm: 413 points in total" (`squaresTally()`: each square 3 ×
  its weather), so the level's total isn't read as one check-in's. "📸 Share my squares" (levels card): a 1080×1080 picture, the squares on
  an OSM map (a few standard tiles per press, CORS allowed, credited on
  it; plain background offline). "My squares" in
  the map layers menu (canvas, no requests, not kept on). Saved as
  `nordic-weather:squares` (one letter per square, 50,000 at most; in
  About's privacy text). "Delete my squares" (levels card, and Settings
  while there are squares; asks first) removes only the squares: points,
  badges and the level stay. All on demand but the menu items and the dialog
  markup. Tested in `tests/checkin.spec.ts`
