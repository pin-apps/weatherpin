# src/ski-wax/

Notes for this folder. The root file's rules still apply.

- "⛷️ Ski wax today" (a user's request through the owner, 2026-12-10:
  "a ski wax recommendation and a forecast, both classic and skate"). A
  main feature, so calm: thin rows, grey labels, one accent.
- **No open data exists:** wax makers' daily advice is their own and
  commercial, and weather services give none. It's the app's own rule of
  thumb from the forecast's air temperature, as on wax tins, and the note
  says so. Colours only as "often blue": they vary by brand, so the
  temperature range comes first.
- **Rules** (`wax.ts`, pure):
  - by the daytime temperature: the mean of the hours 10–16 local time;
    today the hours left (after 16, the rest of the evening);
  - grip (classic):
    - below −10: cold (green);
    - −10…−2: blue;
    - −2…0: violet;
    - 0…+3: wet-snow (red);
    - above: klister;
    - a day ≤ 0 after a day whose max was above 0: "icy track: blue klister" (not for today: the forecast has no yesterday);
  - glide (classic and skate):
    - below −8: cold;
    - −8…−1: medium;
    - above: warm.
- **Shown** only with ≥ 5 cm of snow on the ground (`SKIING_SNOW_M`), as a
  section after the glance list (`.current > .details`):
  - today: Classic and Skate on rows of their own (owner);
  - the next 3 days in a `<details>`;
  - a note.
- **Loading:** with `panel-actions.ts`, after start-up, so start-up size is
  unchanged; no requests. The panel redraws its weather (refreshes, unit
  changes), so a MutationObserver puts the section back after the new
  glance list.
- Texts in `texts.ts` (all four languages side by side). Tested in
  `tests/ski-wax.spec.ts`.
