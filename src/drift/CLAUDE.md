# src/drift/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/drift-button.ts` + `src/drift/` — "🚗 Drift here" (Beta) under ⋯ →
  Games (`panel-actions.ts`; the game, its CSS `drift.css`, texts and
  sounds load on the first tap): a modal card (`#drift` in `index.html`)
  with a 30 s drift game on a 380×420 track, tuned with the user in a
  private drift lab (2026-11-28). The day's course (`course.ts`, from the
  UTC date, the same for everyone): a loop or a figure 8 around pylons,
  4–6 gates in order (+150, drifting through ×2, a clean lap +300 and
  +2 s). Drift points collect while sliding and are banked when the drift
  ends cleanly ("Nice/Big/Huge drift"; a hit wipes them; a 2 s drift +1 s);
  cones and walls cost 2 s. The road comes from the weather now at the place
  shown (`surface.ts`, the forecast already loaded, no request): freezing
  rain → glare ice; snowfall → snowy; ≤ 0 °C after rain or snow in the last
  6 h (or freezing fog) → black ice; snow on the ground ≥ 1 cm → snowy;
  rain → wet (puddles on the line); else dry; grip 0.20/0.10/0.05/0.02/0.008,
  shown as a % of dry. The wind pushes the car downwind. `physics.ts` is pure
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
  (`main.ts` → `openDriftLink`) gives that day's course in the run's own
  weather with the friend's run as a ghost ("Beat 3,420"); closing clears
  the address. Night (`is_day` 0: dark but for the headlights) and fog
  (codes 45/48: only a circle around the car) come from the weather there
  and are drawn over the track; a windsock shows the wind (not in a
  friend's link: day and clear).
  Texts side by side in `texts.ts`
