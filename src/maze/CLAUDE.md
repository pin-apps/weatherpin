# src/maze/

Notes for this folder (loaded when working here). The root file's rules
still apply.

- The weather maze (Beta, a user's request, planned 2026-12-01): an
  original first-person maze game, family-friendly (a sun blaster turns
  clouds into sunshine; no violence, nothing copied from other games).
  The weather now at the place shown sets the maze's look and rules (fog:
  short sight; night: a torch; rain: puddles that slide; snow: drifts;
  wind: shots drift; thunder: lightning flashes), from the forecast
  already loaded: no requests.
- Built in lean PRs: 1. the engine (this): `maze.ts` (the day's maze from
  the UTC date, 7×7 rooms = 15×15 tiles, some loops, the exit at the
  farthest room, cloud places ≥ 6 tiles' walk from the start) and
  `world.ts` (walking at a fixed 60 steps a second, sliding along walls,
  60 s to get out, a slower turn option against motion sickness, the
  raycaster: a ray per screen column, distances straight ahead so walls
  look flat). Pure, tested in `tests/maze-engine.spec.ts`. 2. the game
  (drawing, clouds, sun blaster, score, the weather, touch and keys, the
  ⋯ → Games entry, texts). 3. share links, best scores, sound.
- `src/game-steps.ts` (shared with drift): the seeded random numbers and
  `stepsDue`.
