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
