# src/drift/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/drift-button.ts` + `src/drift/` — "🚗 Drift here" (Beta) under ⋯ →
  Games (`panel-actions.ts`; the game, its CSS `drift.css`, texts and
  sounds load on the first tap): a modal card (`#drift` in `index.html`)
  with a 30 s drift game on a 380×420 track, tuned with the user in a
  private drift lab (2026-11-28). The day's course (`course.ts`, from the
  UTC date, the same for everyone): a loop or a figure 8 around pylons,
  4–6 gates in order (each 72 px wide, even by a wall: cones may go
  nearer the wall than the line, 2026-12-01; +150, drifting through ×2, a clean lap +300 and
  +2 s). Drift points collect while sliding and are banked when the drift
  ends cleanly ("Nice/Big/Huge drift"; a hit wipes them; a 2 s drift +1 s);
  cones and walls cost 2 s. At the end the score shows big in the "again" box
  over the track (with "New best!"), with a solid Share result in that box (`funOverlay`). The road comes from the weather now at the place
  shown (`surface.ts`, the forecast already loaded, no request): freezing
  rain → glare ice; snowfall → snowy; ≤ 0 °C after rain or snow in the last
  6 h (or freezing fog) → black ice; snow on the ground ≥ 1 cm → snowy;
  rain → wet (puddles on the line); else dry; grip 0.20/0.10/0.05/0.02/0.008,
  shown as a % of dry. Breakaway (2026-12-15, owner: "slide a bit more"):
  past ~10° of slide at speed the grip drops to 45 % (never below 0.06,
  so snow and ice are unchanged): a dry road drifts after a flick.
  Bonus seconds stop at 5 minutes in all (`MAX_RUN_STEPS`; owner,
  2026-12-18): drift gates and laps give time back, so without a cap a good
  driver could go on for ever; the run ends there as any run does, its
  points kept. History: 60 s, then 90 s (2026-12-16), because the daily
  challenge's server replayed a run in one call and a cold start took
  30–90 ms of CPU for 90 s (a 50,000 run lost, 2026-12-17). Now the app
  sends its score too, the server answers at once and replays the run 300
  steps per call by its alarm (`STEPS_PER_WAKE`, `dailyAlarm`; 60 calls for
  the longest run); the server's score still counts. Older apps send no
  score and are replayed at once: only up to 90 s. The wind pushes the car downwind. `physics.ts` is pure
  (no page): fixed 60 steps a second (`stepsDue`), steering that builds up,
  top speed 3.5; it reports events, which `drift.ts` turns into pops and
  sounds. `draw.ts` draws it with the app's colour variables. `sound.ts`:
  Web Audio made in the browser (engine, tyres, thud, chimes), off until
  the 🔇 button turns it on. Saved as `nordic-weather:drift` (best score per
  road type, sound on/off; in About's privacy text). Drifting through a
  gate: 150 × (1 + combo) and +2 s. "Share result" sends a text and a
  `#drift=` link (`link.ts`: the day, the place in centidegrees, the road,
  temperature, wind, night and fog of the run, the score, the path as
  base64url zigzag varints, the name; odd links ignored; version 3 keeps
  links short for chat apps: a point every ½ s, 2 px, 0.05 rad, the first
  minute; versions 1 and 2 still open). Opening one
  (`drift-button.ts`, loaded right after start-up, → `openDriftLink`) gives that day's course in the run's own
  weather with the friend's run as a ghost ("Beat 3,420"); closing clears
  the address. Night (`is_day` 0: dark but for the headlights) and fog
  (codes 45/48: only a circle around the car) come from the weather there
  and are drawn over the track; a windsock shows the wind (not in a
  friend's link: day and clear).
  Texts side by side in `texts.ts`
- `exact-math.ts` (2026-12-15): the game's own `sin`, `cos`, `acos`,
  `atan2`, `exp` and `hypot`, from + − × ÷ and `Math.sqrt` only, so a run
  gives the very same bits in Safari, Chrome and on the server (Math's own
  may differ in the last digit, and a 30 s run can grow that into another
  score). The daily challenge replays runs on the server: never use
  `Math.sin` & co. in `physics.ts`, `course.ts`, `car.ts` or `surface.ts`
  (`tests/drift-exact.spec.ts` fails)
- The garage (`car.ts`, 2026-11-30, the user's design): optional ("Drive"
  uses the standard car, exactly the pre-garage car: a test replays
  recorded runs), all parts open, each a trade-off, no score bonuses (a
  build changes the score only through driving). Parts: tyres (all-season,
  summer, studded, slicks), engine (medium, small, big, electric), drive,
  body, steering, spoiler, lights; colour and a name on the door (looks).
  The weather: tyres by temperature (summer below ~+7 °C, studs soft in
  heat), wind vs body weight, engine power from the air's density
  (`airPower`: temperature, `surface_pressure` or elevation; −12…+8 %),
  a cold battery for electric (`batteryPower`), lights' reach at night/in
  fog. `carStats()` gives `physics.ts` its numbers (`world.stats`). Facts
  worded as rules of thumb, "A game, not driving advice" note (and in
  About); no "suggest a car" button (user: everyone builds). Saved in
  `nordic-weather:drift` (`car` code, `door`, `bestCar` per road); links
  version 4 carry the car and the air (older: standard car, power 1).
  Numbers are starting points: the user tunes them on the iPhone.
