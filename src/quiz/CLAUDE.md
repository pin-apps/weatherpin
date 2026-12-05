# src/quiz/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/quiz/` — the temperature quiz (⋯ → 🎮 Games, first, or a
  link to `#quiz`; loaded on demand): `game.ts` (the daily's 5 places from
  a random sequence seeded with the UTC date, so the same for everyone with
  no server; scoring: 100 − 10 per °C off (5.5 per °F), 🟩 ≤ 2 °C / 4 °F,
  🟨 ≤ 5 °C / 9 °F; `nordic-weather:quiz` keeps only today's result, the
  streak and the best), `quiz.ts` (the non-modal `#quiz` card: the daily
  asks for today's high, free play for the temperature now; the local
  time and the elevation as clues; the answer
  stays hidden: no panel, title, address or saved forecast until the
  guess, map taps ignored; share text "Weatherpin quiz #N · S/500" + boxes
  - a link to `#quiz`), `texts.ts` (its texts in all four languages, out
    of the start-up language files). main.ts passes the map and the place
    name lookup in (importing them would split start-up code)
- `card.ts` — what both quiz cards share: one screen at a time (`QuizCard`,
  with the "slow answer for an old screen" check), buttons, the score box,
  streak tiles, Share, and the map controls kept clear of the card
- "🌍 Where is this weather?" (⋯ → 🎮 Games, second, or `#where`; asked for
  by the owner 2026-12-05): `where-game.ts` (no storage import, so tests
  run it without a page: the day's 5 random land points from its own seed,
  great-circle distance, points `100·e^(−km/2000)`, 🟩 ≤ 500 km, 🟨 ≤
  1,500 km, km or miles with °F), `where.ts` (the non-modal `#where`
  card; clues: the sky, temperature, feels-like and wind, the local time
  (longitude), sunrise/sunset/day length (latitude, hemisphere), height; the
  map shows the whole world each round and main.ts hands it the map taps
  (and Enter on the map) as the guess pin; the answer as 🎯 with a dashed
  line, fitted clear of the search box, credits and card; on phones the map gets
  room to pan below the world's edge as tall as the card (`setBottomRoom`,
  kept apart from the sheet's in main.ts), so the south comes up above it
  (a user's report, 2026-12-05); the name only
  after the guess; `nordic-weather:where` like the quiz's record (in
  Export/sync); a daily counts for the level as the quiz does (once a
  day for either)), `where-texts.ts`, `where.css`. One forecast and one
  place name per round, like the quiz. Places: random land points for now;
  a town list if users find it too empty (owner agreed)
