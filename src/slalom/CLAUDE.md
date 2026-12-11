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
  the speed (once each); the fence turns you back down and slows you; out
  of time at 120 s. Score: the time, lower is better.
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
- Saved as `nordic-weather:slalom` (`{ version: 1, best: { snow: seconds },
wax }`: the best time per kind of snow and the wax last chosen; in
  About's privacy text, Export/Import and sync).
- Numbers are starting points: tune from the owner's iPhone feedback.
- Not yet (step 2): sound, and sharing a run as a `#slalom=` link with a
  ghost to beat (as drift's).
- Tests: `tests/slalom-engine.spec.ts` (the rules, a bot skier that aims
  at each gate finishes every course) and `tests/slalom.spec.ts` (the card).
