# src/quick-view/

Notes for this folder. The root file's rules still apply.

- Quick view (2026-12-03, the owner's idea): the start place's weather on
  one calm screen, for a quick look. A main feature: the calm look (the
  panel's colours, thin boxes, small grey titles, one accent).
- When it opens (`src/opens-to.ts`, start-up code: keep it tiny):
  `#homescreen` (the same in every language; "home screen", not the
  user's home: the start place can be anywhere), or opening with no
  address when Settings → Opens to says so: Automatic (the default) =
  from the home screen icon (`runsInstalled()`: Safari's
  `navigator.standalone`, `display-mode: standalone`), Quick view =
  always, Map = never. A link to a place (`#at=…`) and other addresses
  always win. No start place: the map as before (Settings hides the
  choice). Saved as `nordic-weather:opens-to` `{ version: 1, value }`
  (in About's privacy text and the backup).
- A full-screen `<dialog>` over the normal app, which loads the start
  place underneath as usual: no requests of its own. `main.ts` hands it
  the forecast and warnings (also on refreshes) and the panel's own
  pieces (`hourStrip`, `renderWarnings`, `nowcast`): importing them here
  would split them out of the start-up chunk into a shared one, +1.5 KB
  start-up (measured). "Open the map" or Escape closes it to the map,
  the address then the place's `#at=…`. ⚙ opens Settings over it, which
  has "Open Quick view" too.
- Shows: the place, "Start place · Updated 14:05", the weather now (big
  temperature, feels like, today's high and low), the warnings line
  (always: boxes or why there's none, as in the panel), the nowcast line
  when there is one, air quality (the panel's glance badge and scale) and today's UV peak with the sun protection hours in two small boxes, the next 24 hours (scrolled sideways, as in the panel), the next 3 days, "Open the map".
- One screen, like an app (owner, 2026-12-04: the whole view must not
  scroll): the place and "Open the map" stay put, the middle
  (`.quick-view__middle`, `position: relative` so the hidden texts stay
  inside it) scrolls only where it doesn't fit (iPhone SE, a phone on its
  side). Compact to fit an iPhone 13 from the home screen (390×760,
  tested): the 3 days as columns, the nowcast as a plain line. Nothing
  scrolls sideways but the hour strip (`position: relative`: else its 24
  hidden texts make the view ~1400 px wide; the owner saw it on iPhone).
- Pages (owner, 2026-12-04): the start place first (it always opens
  there), then the favourites in their order (the start place left out),
  side by side in a strip that snaps (`scroll-snap`): a swipe, ‹ ›
  (44 px, labelled "Next place: Oslo"; drawn chevrons, not typed
  characters, so they sit in the middle of their circles on iPhone too:
  owner, 2026-12-09) or ← → change the page; dots
  (`aria-hidden`), "3 / 15" past 10 places. Only the page shown is
  readable (`inert` on the others); the dialog is named after it. A
  favourite's forecast, air quality and warnings load only when its page
  is shown, and once the user has swiped, the next page's too (opening
  costs no more than before); kept 15 min while the app is open. The hour
  strip keeps its own sideways scroll. "Open the map" on a favourite's
  page loads that place in the app (`onOpenMap`).
- 📍 page, first on the left (the owner's order: location > start place >
  favourites; it still opens at the start place): until pressed it shows
  only "📍 Show the weather where I am" and that the location is asked
  for only then and not saved (the app's rule: never on load). The top row's
  button (the map's My location crosshair, not an emoji: owner,
  2026-12-04; it and the ⚙ gear are copied from `index.html`'s own
  buttons by `mapIcon()`, in their colours, so both screens match: owner,
  2026-12-05) does the same and slides there; it pulses while
  looking. The position comes from
  `geolocation.ts` (handed over by main.ts, its friendly errors shown on
  the page), rounded to ~1 km; its name from Nominatim (`places/reverse`,
  one request); kept 15 min in memory so reopening doesn't ask again.
  Its dot is a ring.
- Follows light/dark and every colour skin through the colour variables;
  the 1990s skin also gets the typewriter temperature and, in light, a
  navy title bar (`quick-view.css`, tested).
- Texts in `texts.ts` (loaded with the view); Settings' in the language
  files. Tested in `tests/quick-view.spec.ts`.
