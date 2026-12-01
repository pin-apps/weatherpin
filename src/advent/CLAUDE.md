# src/advent/

Notes for this folder (loaded when working here). The root file's rules
still apply.

- The advent calendar (2026-12-01, a user's request): "🎄 Advent calendar"
  in the ⋯ menu's main level, shown only in December by this device's date
  (`advent-button.ts`; the owner: not over the map, the weather comes
  first). A modal card (`#advent` in `index.html`; code, CSS and texts load
  on the first tap): 24 doors in a mixed-up order; doors up to today open
  (missed ones too), later ones disabled ("Door 9 opens on …"); from the
  24th all open, until the month ends.
- Behind each door (`doors.ts`): a winter weather fact from somewhere on
  Earth, side by side in en/fi/sv/nb, worded as plain checked facts
  (records with place and year), with "📍 Show me: <place>" (closes the
  card, sets the place's `#at=` hash: the map goes there and its weather
  shows); and a dad joke, the answer on "Show the answer". Jokes are each
  language's own lists (puns don't translate), door n = joke n; the owner:
  no proofreading needed, and no joke item in the ⋯ menu (calendar only).
- Saved: `nordic-weather:advent` `{ version: 1, year, opened: [n…] }`;
  another year's doors are forgotten. In About's privacy text and the
  backup (`backup.ts` KEYS).
- The date text uses `formatLongDay` (format.ts): importing `units.ts`
  here split a start-up chunk and cost 0.2 KB of the start-up budget.
- Tests: `tests/advent.spec.ts` (the clock set to a December day).
- Ideas not built (owner may ask): festive unlocks (postcard frame,
  colour set, drift sleigh, snow-globe maze), small tasks with badges.
