# src/frog/

"🐸 Ask the frog" in the ⋯ menu's main level (after the haiku; owner's
idea, 2026-12-03): old weather lore, a frog in a jar with a ladder: up
the ladder for fair weather, at the bottom croaking for rain.

- `frog.ts` (pure): the frog's reading from the forecast already shown,
  no requests. Falling pressure (3 h trend, `weather/pressure.ts`) counts
  +2, rising −2; damp air (≥ 85 %) +1, dry (≤ 60 %) −1; ≥ 2 rain,
  ≤ −1 fair, else changeable. The forecast's side: the highest chance
  of rain or snow in the next 12 hours (≥ 60 % rain, ≤ 20 % fair).
- `frog-card.ts`: a card at the top of the panel in the quip card's
  frame (class `quip frog`, so it and the excuse/small talk/haiku replace
  each other), the jar drawn in CSS (`frog.css`, the frog hops to its
  rung; still with reduced motion), the answer in the fun look
  (`funResult`), what the frog felt, the forecast's chance and whether
  they agree ("Trust the forecast" when not), and a note that it's lore,
  not a forecast. Below −10 °C: the frog stays indoors.
- `texts.ts`: all four languages side by side (`f()`), checked by
  `check:i18n`. The menu label "Ask the frog" is in the start-up files.
- `src/frog-button.ts` loads the card on the first press.
- Tested in `tests/frog.spec.ts` (+ accessibility, menu order).
