# src/ski-wax/

Notes for this folder. The root file's rules still apply.

- "⛷️ Ski wax today" (a user's request through the owner, 2026-12-10:
  "a ski wax recommendation and a forecast, both classic and skate"). A
  main feature, so calm: thin rows, grey labels, one accent.
- **No open data exists:** wax makers' daily advice is their own and
  commercial, and weather services give none. It's the app's own rule of
  thumb from the forecast, and the note says so (it can't see the track or
  the humidity). Owner, 2026-12-11: "too generic", so it gives the
  **temperature range to look for on the tin** (the daytime hours' coldest
  to warmest) and the **kind of snow**. Colours only as "often blue": the
  order is shared by the Nordic brands, the exact ranges are not, so the
  range comes first. No brand names until the research step (makers'
  current charts, with dates and sources).
- **Rules** (`wax.ts`, pure), by the daytime hours (10–16 local time;
  today the hours left, after 16 the rest of the evening):
  - kind of snow, first match wins:
    - zero conditions: snow falling and the mean within ±1 °C;
    - wet: rain or sleet, or the mean above 0;
    - icy track: above 0 before (the day before's max; today the hours
      already gone);
    - very cold: below −12;
    - new snow: falling, or ≥ 1 cm that day or the day before (today: snow
      falling now);
    - old snow: no new snow for the 2 days before, both below 0 (only from
      the day after tomorrow: the forecast has no yesterday);
    - else "No new snow";
  - grip (classic): zero → skin skis or a zero wax in thin layers; icy →
    blue klister; wet → red hard wax while snow falls up to +3, else wet
    klister; otherwise hard wax by the mean (old snow as if 2° warmer):
    below −10 green, −10…−2 blue, −2…0 violet, above red;
  - glide (classic and skate): the same range as on the tin; skate adds
    the base structure: coarse for wet/zero, fine for new, very cold or
    below −8, else medium;
  - a tip per kind of snow (none for "No new snow"), and one when the day
    crosses zero.
- **Where:** "⛷️ Ski wax" in the ⋯ menu (after the snail) and in More to
  explore, shown only with ≥ 5 cm of snow on the ground
  (`ski-wax-button.ts`). Not in the weather itself: the owner moved it
  there (2026-12-10) after a first version under the glance list took
  room from everyone. Pressed, it opens a card (`ski-wax-card.ts`, the
  `.quip` card like the frog's, one at a time):
  - "Today · daytime −7…−3 °C · New snow", then Classic (grip and glide,
    a line each) and Skate (glide and structure) on rows of their own
    (owner), then the tip;
  - the next 3 days in a `<details>`;
  - the note.
- **Loading:** the card's code and CSS load when pressed; no requests.
  December with snow is the longest menu: tested to fit (panel-menu.spec).
- Texts in `texts.ts` (all four languages side by side). Tested in
  `tests/ski-wax.spec.ts`.
