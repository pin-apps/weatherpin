# src/snail/

"🐌 Ask the snail" in the ⋯ menu's main level, after the frog (a user's
request, 2026-12-03; the owner chose its own menu item): the Finnish
children's rhyme "Etana, etana, näytä sarves, huomenna on pouta" (snail,
snail, show your horns, tomorrow will be fair).

- `snail.ts` (pure): tomorrow's highest hourly chance of rain or snow
  (tomorrow = `daily.time[1]`, the place's own date), from the forecast
  already shown, no requests. ≤ 20 % both horns, ≥ 60 % none (it stays
  in its shell), else one; the same limits as the frog's forecast side.
- `snail-card.ts`: a card in the quip frame (class `quip snail`: it, the
  frog and the excuse/small talk/haiku replace each other), the snail
  drawn in CSS (`snail.css`) and the rhyme; "Say the rhyme" (focused on
  open) shows the answer in the fun look (`funResult`, focus moves to
  it), the horns grow out, the forecast's chance under it, and a note
  that it's a rhyme (real snails come out when it's damp).
- `texts.ts`: all four languages side by side (`s()`), checked by
  `check:i18n`. The menu label "Ask the snail" is in the start-up files.
- `src/snail-button.ts` loads the card on the first press.
- Tested in `tests/snail.spec.ts` (+ accessibility, menu order).
