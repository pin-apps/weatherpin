# src/maze/

Notes for this folder (loaded when working here). The root file's rules
still apply.

- The weather maze (Beta, a user's request, 2026-12-01): an
  original first-person maze game, family-friendly (a sun blaster turns
  clouds into sunshine; no violence, nothing copied from other games).
  The weather now at the place shown sets the maze's look and rules (fog:
  short sight; night: a torch; rain: puddles that slide; snow: drifts;
  wind: shots drift; thunder: lightning flashes), from the forecast
  already loaded: no requests.
- `src/maze-button.ts` + `src/maze/`: "🌦️ Weather maze" (Beta) under ⋯ →
  Games (`panel-actions.ts`; the game, its CSS and texts load on the first
  tap): a modal card (`#maze` in `index.html`). `maze.ts`: the day's maze
  from the UTC date (7×7 rooms = 15×15 tiles, 20 % loops, the exit at the
  farthest room, cloud places ≥ 6 tiles' walk from the start, puddle or
  snowdrift patches on ~20 % of the floor). `world.ts` (pure): walking at a
  fixed 60 steps a second, sliding along walls, 3 minutes to get out (+500
  and 10 a second left; 1 minute was too hard: user feedback 2026-12-01),
  6 slow clouds (a bonus, not the goal) that drift toward you when they
  see you within 3 tiles and rain on you on contact (3 s lost, back home), the sun
  blaster (a shot every 18 steps; a hit: the cloud turns to sunshine,
  +100), the ground (puddles and ice slide, snowdrifts slow), the wind
  blowing shots, a slower turn option against motion sickness (kept while
  the page is open), and the raycaster. `weather.ts`: the drift game's road
  rules (`drift/surface.ts`) give the ground; fog, night, thunder, falling
  rain or snow and the temperature from the forecast already loaded.
  `draw.ts`: 320 × 240, a wall strip per 2 px, shaded into fog or the dark;
  clouds (friendly faces), sunshine, shots, patches and the exit (a glowing
  sun) as pictures hidden behind nearer walls; rain or snow, soft
  lightning (none with reduced motion), the blaster, the ☀️ pointer (`exitBearing`: a straight line toward the
  exit, not the route). Touch (2026-12-01: the owner found the first
  drag pad hard): Game Boy style controls under the view (beside it on a
  phone held sideways), only with a touch screen (`any-pointer: coarse`):
  a cross that is one touch area (the thumb's way from its middle, 8 ways,
  slide round without lifting) and a round ☀️ button; they hold the same
  keys the keyboard does. A tap on the view starts, resumes or restarts.
  Keys: arrows or WASD, Space or Enter. Texts side by side in
  `texts.ts` (`m()`). Nothing saved yet.
- At the end the score shows big in the "again" box over the view ("You
  won!" when a friend's score is beaten; the fun screens' look,
  `../fun.css`), with a solid Share result in that box (`funOverlay`).
- "Share result" (after a run) sends a text and a `#maze=` link
  (`link.ts`: the day, the place in centidegrees, the ground, temperature,
  wind, the sky (night, fog, thunder, rain or snow) of the run, the score,
  the name; odd links ignored). Opening one (`maze-button.ts` → `openMazeLink`)
  gives that day's maze in the run's own weather, "Beat 1,820", and says
  at the end whether you beat it; closing clears the address.
- Sound (`sound.ts`, 2026-12-01, Web Audio, no files, like drift's):
  the weather around you (rain hiss, snow's hush, wind by its speed),
  footsteps by the ground (tap, puddle splash, snow crunch, ice click),
  the blaster, a chime for sunshine, a shower when rained on, a soft bump
  at walls (one at a time), thunder after a flash, ticks in the last 10 s,
  a fanfare out / three notes down at time up. 🔇/🔊 in the title bar
  (beside ×: the row under the view is full on a small phone); off until
  turned on, kept while the page is open (not saved: nothing is yet).
  A finished tap or a key wakes it if the iPhone put it to sleep.
- Still to come: best scores (and About's privacy text; then save the
  sound choice too). Tests: `tests/maze-engine.spec.ts` (rules),
  `tests/maze.spec.ts` (the card).
- `src/game-steps.ts` (shared with drift): the seeded random numbers and
  `stepsDue`.
