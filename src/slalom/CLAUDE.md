# src/slalom/

Notes for this folder. The root file's rules still apply.

- "⛷️ Slalom" (Beta; the owner's request, 2026-12-11: "a skiing game, like
  drifting"): an original top-down slalom, our own look (flags, trees,
  skier); bold like the other games (`../fun.css`). Under ⋯ → Games
  (`src/slalom-button.ts`, `panel-actions.ts`); the game, its CSS and
  texts load on the first tap; a modal card (`#slalom` in `index.html`).
- The day's course (`world.ts` `makeCourse`, the UTC date, the same for
  everyone): 18 gates, red and blue in turns, 64 px wide, 150–195 px
  apart on a 320 px slope with fences; trees by the fences between the
  gates (never in a gate's way). A missed gate +2 s; a tree takes 75 % of
  the speed (once each); the fence turns you and your skis a little away
  from it and slows you once per touch (it never holds you: fixed
  2026-12-11); out of time at 120 s. Score: the time, lower is better.
- **Skiing** (`world.ts`, pure, 60 steps a second): the skis point one way
  (`angle`, ±80°), the skier moves another (`heading`), which follows the
  skis as fast as the snow grips (icy 0.045 … new snow 0.13): on ice you
  slide wide. Speed: the slope's pull by the heading, minus the snow's
  friction × the wax's factor, air drag and skidding. Hold left/right to
  turn; letting go keeps the line (as on skis).
- **The weather** (`weather.ts`, the forecast already loaded, no request):
  the kind of snow from the ski wax card's rules (`ski-wax/wax.ts`: new,
  old, icy, wet, zero, very cold; "Packed snow" when there's no new snow);
  under 5 cm on the ground it's machine-made snow, so it plays anywhere.
  Wind pushes sideways; night leaves a headlamp's cone, fog a small circle;
  falling snow or rain drifts over the slope.
- **Glide wax** before the run (cold, medium, warm or all-round; the same
  limits as the ski wax card, −8 and −1 °C by the temperature now): the
  right one ×1 friction, all-round ×1.12, one off ×1.25, two off ×1.45.
  After the run: "Right wax for 5 °C: Warm. Yours: Medium." Locked while
  skiing.
- Controls: touch, hold the left or right half of the slope; keys: arrows
  or A/D; Space, Enter or ↓ starts. A tap or key starts, resumes or
  restarts (not within 0.7 s of the end).
- **Ghosts** (2026-12-11, owner): the world keeps the path (x, y every
  20 steps, ⅓ s); a see-through skier follows it (an arrow at the edge
  while out of sight). Your best finished run on today's course in this
  snow is your ghost ("Ghost: your best run today"); after a run, "You
  beat the ghost by …" or "… behind the ghost", compared before the new
  run may replace it.
- **Share result** (in the result box over the slope after a finished run,
  as in every game: `../fun.ts` `funOverlay`): a
  `#slalom=` link (`link.ts`: version, day, place, snow, temperature,
  wind, sky n/f/s/r, time in tenths, the path as zigzag varints in
  base64url (x 1 px, y 2 px), the name; path cut to 420 characters, ~50 s,
  so chat apps keep it a link; odd links ignored). Opening one
  (`slalom-button.ts`, loaded right after start-up; `main.ts` skips the
  start place for it) gives that day's course in the run's own weather,
  "Beat 31.2 s"; a friend's run never becomes your own ghost; closing
  clears the address. Positions, not inputs: links stay right when the
  physics are tuned.
- Saved as `nordic-weather:slalom` (`{ version: 1, best: { snow: seconds },
wax, ghost: { day, snow, time, path }, sound }`: the best time per kind of
  snow, the wax last chosen, today's best run and the sound choice; in About's privacy
  text, Export/Import and sync).
- Numbers are starting points: tune from the owner's iPhone feedback.
  Faster on 2026-12-11 (owner: "it could move a bit faster"): gravity
  0.03 → 0.04, drag 0.0033 → 0.0028, turning 0.04 → 0.05; the bot's runs
  went from ~37 s to ~30 s.
- **Sound** (`sound.ts`, Web Audio, no files; shares `../game-audio.ts`
  with drift and balloon): the swish rising with speed, a scrape while
  skidding (higher and louder on ice), a click per gate (higher each
  gate), a low two-note for a missed one, a thud for a tree (softer for
  the fence, at most one per 0.4 s), a fanfare at the finish for a new
  best or a beaten ghost (else two notes). Off until 🔇/🔊 in the title
  bar turns it on (saved as `sound: true`); then it plays despite the
  iPhone's silent switch (the player chose it); a tap or key wakes it.
- Tests: `tests/slalom-engine.spec.ts` (the rules, a bot skier that aims
  at each gate finishes every course) and `tests/slalom.spec.ts` (the card).
