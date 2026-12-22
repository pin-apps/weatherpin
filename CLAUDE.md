# Weatherpin

A world weather map, built with Vite and vanilla TypeScript. The user sees a
full-screen world map and clicks/taps any point, searches for a place by
name, or uses "My location" to get the weather there (current conditions,
next 24 hours, 7 days). Live at https://weatherpin.app (and the old
workers.dev address). It was first called "Nordic Weather": the Worker,
`package.json` and the `nordic-weather:` storage keys keep that name on
purpose (see README). The repo is `pin-apps/weatherpin` (public, no
licence: all rights reserved).

- Map: [Leaflet](https://leafletjs.com/) (npm, bundled; no CDN) with
  OpenStreetMap standard tiles. Follow the
  [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/):
  standard tile URL, visible "© OpenStreetMap contributors" attribution,
  max zoom 19, no prefetching or bulk downloading.
- Weather: [Open-Meteo](https://open-meteo.com/) Forecast API with
  `timezone=auto`, called directly from the browser. Attribute it
  (CC BY 4.0). There is no backend apart from a tiny warnings broker on
  the same Cloudflare Worker (`worker/`, `/api/*` only; see below).
- Place search: [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api)
  (place names and postcodes, not street addresses; data from GeoNames,
  credited in the map attribution). Debounced search-as-you-type; the free
  tier is limited to 600 requests/min and 10,000/day.
- Names of tapped points: OpenStreetMap's
  [Nominatim](https://nominatim.org/release-docs/latest/api/Reverse/)
  reverse geocoding (town level, `zoom=10`, in the app's language). Follow
  the [usage policy](https://operations.osmfoundation.org/policies/nominatim/):
  at most 1 request/s (spaced out in code), one per tap, cached, no bulk
  use. The weather never waits for it; no name keeps the coordinates. If
  traffic grows a lot, move to a paid geocoder.
- Air quality: [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api)
  (CAMS data, global; pollen Europe only): current values plus an hourly
  index forecast, ~4 days in Europe, 5 elsewhere, and a pollen forecast per
  day (Europe, in season). The index follows the place (decided by time
  zone): the UK's DAQI in the UK and Canada's AQHI in Canada (both worked
  out by the app from the hourly pollutants, `src/weather/national-aqi.ts`,
  with a note that official readings can differ), the European AQI
  elsewhere in Europe, the US AQI everywhere else. Show the
  Copernicus notice next to the data. Also shown (current values only, same
  request): SO₂, CO, desert dust (only when ≥ 0.5 µg/m³) and, under
  "Greenhouse gases" (last, after the index forecast: not air quality), CO₂
  (ppm) and methane (µg/m³ converted to ppm). One "⚠️ Everything in this
  section comes from the CAMS forecast model, not from measuring stations"
  note right under the index covers the whole section (`estimateNote()` in
  `src/dom.ts`); the gases add only a plain "Not part of the air quality
  index".
- Sea weather: [Open-Meteo Marine API](https://open-meteo.com/en/docs/marine-weather-api)
  (waves, swell, sea temperature; CC BY 4.0) for the nearest sea cell
  (`cell_selection=sea`); inland every value is null and no Sea section
  shows.
- Weather on a past day: [Open-Meteo Historical Weather API](https://open-meteo.com/en/docs/historical-weather-api)
  (`archive-api.open-meteo.com`, ERA5 from Copernicus, CC BY 4.0): one
  day at the place shown, 1 Jan 1940 to ~a week ago; nothing saved.
- Northern lights: NOAA Space Weather Prediction Center's
  [aurora nowcast](https://www.swpc.noaa.gov/products/aurora-30-minute-forecast)
  (OVATION, public domain, CORS open): the chance now, in the Sky section
  only when dark and clear enough far north or south. Worded as a chance
  "now", credited "NOAA"; About says it's a model estimate.
- Rain radar: [RainViewer](https://www.rainviewer.com/api.html) free API
  (personal/educational/small community use, no key; credit RainViewer with
  a link). Since 2026: past ~2 h only, no forecast frames, colour scheme 2,
  zoom ≤ 7 (stretch above), 100 requests/IP/min: the newest frame at
  once, the past 2 h only on ▶ (loaded slowly, `src/radar/player.ts`). Off
  by default; in the map layers menu next to "My location" (the button
  `#layers-button` opens `#layers-menu`: Rain radar or Weather symbols,
  one at a time, or My squares; `main.ts`).
- Radar over North America: Environment and Climate Change Canada's
  [MSC GeoMet](https://eccc-msc.github.io/open-data/msc-geomet/readme_en/)
  WMS, layer `RADAR_1KM_RRAI` (rain rates), or `RADAR_1KM_RSNO` (snow
  rates) from November to March when the map's centre is north of 40° N,
  credited "Snow radar" (Canadian + US radars, 1 km, every 6 min;
  Open Government Licence – Canada, credit ECCC). Used when the map's
  centre is over North America at zoom ≥ 4; RainViewer elsewhere and as
  the fallback. Always request a time the capabilities list (a wrong time
  returns an error, not an image). No radar refreshes while the page is
  hidden.
- Lake ice in Finland: [Syke](https://www.vesi.fi/jaatilanne/)'s measured
  ice thickness (CC BY 4.0) at the nearest site within 50 km, October to
  May, with a note never to judge safety from it: see `src/ice/CLAUDE.md`.
- Weather warnings, by the place's time zone (from the forecast):
  Environment Canada (`api.weather.gc.ca` weather-alerts, a tiny bbox
  around the point; drop `ended`/`cancelled`, dedupe areas), US National
  Weather Service (`api.weather.gov/alerts/active?point=`, US zones only:
  it rejects other points with HTTP 400), MET Norway MetAlerts (`api.met.no`,
  land only, `lang=en`), SMHI for Sweden (`opendata-download-warnings.smhi.se`,
  CC BY 4.0: the whole country's list with GeoJSON areas, kept 5 min; the
  app checks which areas hold the point; land only, English). Finland
  (and Åland): FMI's CAP feed (`alerts.fmi.fi`, CC BY 4.0) sends no CORS
  header, so it comes through the site's own broker (`worker/`,
  `/api/fmi/…`) and `src/warnings/fmi.ts` matches the point itself (no
  location sent): texts in the app's language, "from … until …" for
  warnings issued ahead, FMI's name and page in the app's language. Elsewhere "Not available for this area". Only official
  warnings are shown: the app makes no warnings of its own from the
  forecast (decided 2026-11-21: "show official ones or say plainly that we
  can't"). When no warning is shown, a line at the top says why, with
  where to look: "No official warnings in effect · MET Norway", "This app
  doesn't show warnings for this region. Official warnings: MeteoAlarm
  (Europe) / WMO severe weather" (no "yet": it promises nothing), or
  "couldn't be checked". So no box never reads as
  "all clear". Plan for more of Europe: BACKLOG (warnings broker). MeteoAlarm sends no
  CORS headers either.

## Commands

- `npm run dev` — start the dev server
- `npm run build` — typecheck and build to `dist/`
- `npm run lint` — run ESLint
- `npm run typecheck` — run `tsc --noEmit` (app, then `tests/`)
- `npm run test:e2e` — build, serve via `wrangler dev`, run Playwright tests
  (needs `npx playwright install chromium webkit` once)
- `npm run test:e2e:report` — open the last test report (screenshots)
- `npm run check:size` — gzipped JS/CSS that loads at start against their
  budgets: code 77 KB (incl. `src/i18n.ts`'s own chunk), texts 12 KB (the largest language file, as a
  visitor gets one), CSS 14 KB; files loaded on demand are listed, not
  counted; after a build; CI runs it
- `npm run check:i18n` — every text has a Finnish, a Swedish and a
  Norwegian translation, and the Finnish haiku lines are 5-7-5 (CI runs it)
- `npm run test:worker` — the warnings broker's unit tests (`worker/`,
  Node's own test runner, no network; CI runs it)
- `npm run format` — format with Prettier
- `npm run preview:worker` — build and serve via `wrangler dev` (local only)

Never run `wrangler deploy` by hand; CI deploys `main` (see README).

## Layout

- `BACKLOG.md` — light list of ideas and loose ends; check it when planning
  work, update it when something ships
- `index.html` — entry page: map container and weather panel markup; links
  the icons and manifest; the title, description, link-preview tags
  (`og:`/`twitter:`, picture `public/og-image.png`), canonical address and
  a schema.org description for search engines (data only, not run)
- `public/` — `_headers` (below), `robots.txt` and `sitemap.xml` (real
  files; the sitemap is made by `scripts/make-guides.mjs`), `.well-known/security.txt` (RFC 9116: report security problems
  to security@weatherpin.app, the owner's forwarding address; **renew
  `Expires` before 2027-11-22**), `404.html` + `404.css` (status 404 for any other address: the
  app routes only by `#hash`; no scripts, no inline styles),
  `theme.js` (light/dark before the first
  paint, see `src/theme.ts`), the app icon (`favicon.svg`; the PNGs are
  drawn from the same shapes by `scripts/make-icons.py public`, as is the
  1200×630 link-preview picture `og-image.png`) and
  `manifest.webmanifest` (home-screen name/icon)
- `src/main.ts` — app entry point; wires the map, panel and API together;
  refreshes weather left open once it's 15 min old (page shown again, or
  a 1-min check), quietly: no loading state, failures keep the old weather
- `src/map.ts` — Leaflet map, click/tap/Enter handling, CSS marker, the
  blue "you are here" dot after My location (in memory only),
  longitude normalisation, attribution (OSM + Open-Meteo). Panning stops
  at the world's top edge, but below its bottom edge there's room as tall
  as the phone sheet (`setBottomRoom`, from `sheet.ts`), so the south of
  the world can sit above the sheet zoomed out; this needs a CRS whose
  latitudes aren't cut at ±85.05° (tiles unchanged)
- `src/about.ts` — the About dialog (in `index.html`): sources, licences,
  privacy, "Use at your own risk"; opened from "About" in the map
  credits, the bottom of Settings or `#about`. Keep it free of personal details (no account names, emails or
  repo links); the one address is a role address for privacy questions
  (owner, 2026-12-04; forwarded like security@), put together by
  `about.ts` when About opens. Never write it plainly anywhere in this
  public repo (code, tests, docs, commits, PRs): it's kept reversed, so
  it's in neither the HTML nor the bundle; update it when a data source or what's stored changes
- `src/place-link.ts` — the address follows the place shown
  (`#at=60.17,24.94&name=Helsinki`, rounded to ~1 km); reading a place
  from a link
- `scripts/make-guides.mjs` + `scripts/guides/` — the guide pages: plain
  pages about a feature for search engines and links (`/ski-wax/`,
  `/fi/voitelu/`…, English and Finnish, each naming the other), the
  feature, how it works, its data and limits, questions, a picture
  (`public/guide/*.jpg`, made by `tests/guide-pictures.spec.ts` on
  request) and a button into the app (`feature-link.ts`). No app code
  (`public/guide.css`). Writes `public/<path>/index.html` and
  `sitemap.xml`: edit `scripts/guides/`, run the script; a test fails if
  they're out of date (`tests/guides.spec.ts`). Keep a page's facts in
  step with its feature; no personal details
- `src/feature-link.ts` — addresses that open a feature, for the guide
  pages' buttons: `#ski-wax` and `#past-weather` open that card for the
  start place, else the link's own example place
  (`#ski-wax&at=67.80,24.81&name=Levi`: the guide pages give one, so a
  visitor from a search sees the feature at once), else after the first
  tap (a hint over the map says so), `#radar` turns the radar on. `main.ts` keeps the start place
  from replacing them; read right after start-up with `panel-actions.ts`
- `src/postcard.ts` + `src/postcard-button.ts` — "Share as a picture" in
  the ⋯ menu: a 1080×1080 postcard drawn on a canvas ("Greetings from
  HELSINKI", the weather in a stamp with a postmark (town, date),
  today's high/low and chance of rain, the next 3 days, the date there,
  weatherpin.app; sky colours by the weather). Share sheet with the file
  where there is one, else downloaded (`src/share-picture.ts`, shared
  with the past day's card). The drawing code loads on demand
- `src/past-weather-button.ts` + `src/past-weather.ts` — "🎂 Weather on
  a day…" in the ⋯ menu: a dialog (`#past-weather` in `index.html`, apart
  from the forecast so an old day can't pass for today) with 1/10/50
  years ago or any date; that day's weather, a "Today: …, 14° warmer"
  line and an ERA5 note; on snowy days how the snow felt and the snow on
  the ground (`snow_depth_mean`, same one request; the rule in
  `src/weather/snow.ts`, shared with the panel's Snow on the ground); "📸 Share as a picture" under a day makes its
  postcard ("Greetings from 2016", that date in the postmark, the day and
  "Today: …", no forecast). The dialog code loads when first opened
- `src/search.ts` — search box with suggestions (ARIA combobox); an empty
  box lists the favourites with the weather there now ("☁️ 3 °C"), and
  under the list "Edit favourites" and "🎲 Random place" (buttons, also
  with no favourites)
- `src/storage.ts` — the only code that touches `localStorage` (with
  `storage-more.ts` for rarer jobs); safe when
  the browser blocks it
- `src/units.ts` — °C/°F setting and wind/rain/pressure units of one's
  own (saved; the rest Automatic), and the clock/date style from the
  browser language
- `src/install-prompt.ts` — keeps the browser's "can be installed" event
  (Chromium's `beforeinstallprompt`) from start-up for Settings; knows
  whether the app runs from the home screen
- `src/settings.ts` — the Settings dialog, opened from ⚙ next to the
  search box, grouped by how often each is used (2026-12-04 tidy-up):
  appearance and colours (a dot of each set's colours), units, language,
  the start place and Quick view, moving to another device, App, then
  Delete (its own heading, error colour) and About; the title and × stay
  at the top while it scrolls; each message shows under its own buttons.
  "📲 Add to home screen" (hidden in the app opened from the home
  screen; the browser's install dialog where
  there is one, else how to do it: iPhone/iPad Share → Add to Home
  Screen, Firefox ⋮ → Install, others the menu; "Added to the home
  screen." once installed; "Show the tips again" under it, also in the
  app opened from the home screen), appearance (Automatic/Light/Dark) and colours
  (Classic, Nordic night, Sauna, Retro, High contrast, 1990s, 1980s), °C/°F with wind,
  rain and pressure under "More units" (a `<details>`, open when one is
  the user's own), language, the
  start place (shown, can be removed), "Clear saved data", a link to
  About. Rows of toggle buttons (`aria-pressed`); a choice applies at once.
  Its code loads on the first press of ⚙ (`main.ts`; presses while it
  loads open it once); units, theme and language stay in start-up code
- `src/theme.ts` + `public/theme.js` — light or dark on
  `<html data-theme>`: the user's choice, else the device's; the colour
  set on `<html data-skin>` (none for Classic; saved as `skin`), each
  skin's light and dark variables in `style.css` (all text 4.5:1 or more,
  except 1980s); `theme.js`
  (a plain blocking script in `<head>`) sets it before the first paint
  so there's no white flash, `theme.ts` follows changes. Keep the two in
  step
- The 1980s skin (`eighties`) copies an 80s home computer's screen
  exactly (owner, 2026-12-11: its look over readability, so no contrast
  rule and not in the accessibility skin loop): the real 16-colour
  palette, light blue on blue in a light-blue frame, the same in light
  and dark. Its colours are in `style.css`; its pixel font (Press Start
  2P, OFL, licence beside it; 12 px, 8 px where space is tight: the
  panel header, the 7 days, credits, chart labels; whole words wrap,
  never sideways scrolling: `tests/retro-map.spec.ts`), capitals, square corners and
  blinking-block marker are in `public/skins/1980s/1980s.css`, added by
  `theme.js` and `settings.ts` only while it's on (start-up budgets).
  Every emoji turns into a 16 × 16 pixel picture (`icons.css` beside it,
  made by `scripts/make-eighties-icons.mjs` from the drawings in it and
  `eighties-icons-more.mjs`: run it after changing one; matched by
  `data-icon`, which `iconEl()` and the level chip set, and
  `src/eighties-emoji.ts` on every other emoji in the page while the skin
  is on, text unchanged; **a new emoji anywhere in `src/` needs a drawing**:
  a test fails without one); the balloon too (`src/balloon/CLAUDE.md`).
  The map turns into a game map with it: `src/retro-map/` (loaded right
  after start-up by `main.ts`) swaps the OSM layer for the same tiles
  shrunk to 32 × 64 wide pixels and repainted by what each colour means
  (sea, land, wood, roads, towns); same tiles and positions, so taps hit
  the same place and there are no extra requests. Never ship the old
  computer's own character font (copyright) or its trademarked names
- `src/i18n.ts` — the language (saved choice, else the browser's), `t()`,
  `msg()`, `plural()`, translating `index.html`'s texts;
  `loadTranslations()` fetches the language's texts (a separate file per
  language; `main.ts` awaits it before anything else)
- `src/i18n-fi.ts`, `src/i18n-sv.ts`, `src/i18n-nb.ts` — the Finnish,
  Swedish and Norwegian (bokmål) texts; About's texts apart in `src/i18n-about-fi.ts`
  (`-sv`, `-nb`), loaded when About is first opened (`loadAboutTexts()`,
  about.ts; the dialog has `data-i18n-later`, so `translatePage()` leaves
  it until then): most visitors never open it (start-up texts budget)
- `scripts/check-i18n.mjs` — finds every text in `src/` and `index.html`
  and fails if one has no Finnish or no Swedish
- `src/backup.ts` + `src/storage-more.ts` — "Move to another device" in
  Settings (loaded on the first press): "📤 Export my data" puts the app's
  own items (favourites, start place, units, language, theme, skin, layer
  choices, folded sections, levels, squares, quiz, balloon, drift, slalom, advent, daily drift; no
  caches) in `weatherpin-backup-<date>.json` (`{ app, version: 1, saved }`;
  the share sheet, else a download); "📥 Import data" reads one (≤ 2 MB,
  only known keys, each checked again when read), asks, replaces those
  items but combines the level (higher numbers, both badge lists) and the
  squares (both, the harsher weather), then reopens the app. No server.
  `storage-more.ts`: the rarer storage jobs (all items, removing one) apart
  from start-up code; a removal fires `weatherpin:stored`
- `src/start-place.ts` — the start place the app opens at (only if the user
  chose one; saved rounded to ~1 km)
- `src/panel-actions.ts` — the ⋯ menu's actions (Start here and the ⌂
  mark, Share this place, Share as a picture, excuse/small talk/haiku,
  Weather on a day) set up together; loaded right after start-up, not
  with it (`main.ts` keeps the place and weather shown and hands them
  over: `showActions()`), start-up size budget
- `src/panel-menu.ts` — the ⋯ button in the panel header (☆ ⋯ ×) and its
  menu of the place's actions (Share this place, Start here): a
  disclosure of plain buttons; closes on Escape (not the panel), outside
  clicks, after an action and on another place; opens a collapsed sheet;
  opens above ⋯ where there's no room below (a phone on its side), and
  raises the sheet to tall where neither fits (a small phone).
  "🎮 Games…" swaps its contents to the games (temperature quiz, balloon, drift, weather maze, slalom; "‹ Back"
  first), so the menu stays short enough for a phone's sheet; the excuse,
  small talk and haiku stay on the main level (decided 2026-11-28); tests
  reach the games through `placeAction`. The button reads "⋯ More" (a
  tester never found plain ⋯, 2026-12-06)
- `src/panel-explore.ts` — the end of the weather (loaded with
  `panel-actions.ts`): `.panel__end` (index.html) is put last in
  `.panel__body` by `panel.ts`, so the Open-Meteo credit scrolls with the
  weather instead of being pinned under it (the map credits always name
  Open-Meteo), then "More to explore" (Games, Ask the frog, Weather on a
  day, Share as a picture: each presses its ⋯ menu item and shows only
  while that item does); and a soft fade at the panel's bottom while
  there's more below (`.panel__content--more`)
- `src/first-tips/` — first tips for a new visitor (owner, 2026-12-16:
  not a wizard in front of the map): on the plain map only (never a link
  visit) and only someone new (`seen.ts`: no start place, favourites or
  second day of use), a line under the search box ("Tap anywhere…", after
  the level's own welcome toast), then, by the first place's weather, a
  card at the top of the panel with five tips (☆, ⋯ More, Start here in
  it, the level, ⚙️ Settings) and
  "Show me", which outlines each control in turn with a line beside it
  (opening the ⋯ menu for Start here).
  Put away once (saved as `tips`), never again; Settings → App → "Show the
  tips again". Loaded by `panel-actions.ts` only for those visitors.
  Tests start with the tips put away (`firstTips` option in
  `tests/helpers.ts`); `tests/first-tips.spec.ts` turns them on
- `src/ski-wax-button.ts` + `src/ski-wax/` — "⛷️ Ski wax" in the ⋯ menu
  (after the snail) and More to explore, only with ≥ 5 cm of snow: a card
  with today's temperature range and kind of snow (new, old, icy, wet,
  zero, very cold), the wax for classic (grip + glide) and skate (glide +
  structure) apart and a tip, the next 3 days folded; the app's own rule
  of thumb from the forecast (no open data exists). Not in the weather itself (owner,
  2026-12-10): see `src/ski-wax/CLAUDE.md`
- `src/slalom-button.ts` + `src/slalom/` — "⛷️ Slalom" (Beta) in ⋯ →
  Games: the day's slalom course from above, in the snow and weather at
  the place shown (no requests); pick a glide wax first (the right one
  for the temperature glides best). Best time per kind of snow saved;
  today's best run skis along as a ghost; "Share this run" sends a
  `#slalom=` link with the run as a ghost to beat; sound when turned on: see
  `src/slalom/CLAUDE.md`
- `src/daily-drift/` — the daily drift challenge (Beta), opened only by
  `#daily-drift` or `weatherpin.app/drift` (`public/drift/index.html`, a
  no-script redirect, noindex, not in the sitemap), or "🏁 Daily drift"
  beside the garage in the drift game (its only way in from the app;
  owner, 2026-12-15: nothing on the main screen): the day's place and frozen road from the Worker
  (`worker/daily-drift.ts`), a nickname, runs in the drift game's own
  dialog (`openDailyDrift`, each finished run's steering sent and
  replayed by the server), the results after 14:00 Helsinki time and the
  winner's run as a ghost. Saved as `daily-drift` (a random player id,
  the nickname, today's best; in Export and sync, so a user's devices
  are one driver). Tests: `tests/daily-drift.spec.ts`
- `src/advent-button.ts` + `src/advent/` — "🎄 Advent calendar" in the ⋯
  menu's main level through December (this device's date; the owner chose
  the menu: nothing over the map): see `src/advent/CLAUDE.md`
- `src/quiz/where.ts` — "🌍 Where is this weather?" in ⋯ → Games (or
  `#where`): the temperature quiz turned round (the weather now at a place,
  you tap the map; points by distance). Map taps go to it while it's open
  (main.ts): see `src/quiz/CLAUDE.md`
- `src/frog-button.ts` + `src/frog/` — "🐸 Ask the frog" in the ⋯ menu: old
  weather lore (a frog in a jar, up its ladder for fair weather) from the
  pressure trend and the damp, held up against the forecast; a card like
  the haiku's, no requests: see `src/frog/CLAUDE.md`
- `src/snail-button.ts` + `src/snail/` — "🐌 Ask the snail" in the ⋯ menu
  (after the frog; a user's request): the Finnish rhyme "Etana, etana,
  näytä sarves, huomenna on pouta"; "Say the rhyme" and the snail shows
  its horns (or not) by tomorrow's chance of rain, no requests: see
  `src/snail/CLAUDE.md`
- `src/sync/` — opt-in sync between a user's own devices (Settings →
  Your other devices → Sync; off by default, nothing sent until then):
  no login; a 256-bit secret on each synced device (in the `#sync=` link
  the user moves themselves; no QR, owner 2026-12-04) gives the id, write
  proof and AES-GCM key; the data is encrypted on the device and kept by
  the Worker (`worker/sync.ts`). `main.ts` loads it only while it's on or
  for a `#sync=` link (taken out of the address at once); syncs at
  start, back on screen, every 15 min and 5 s after a change; newest
  change wins per item (an item a device never had is no removal),
  levels and squares combined (as Import), the daily drift player with a
  nickname wins over a new one made before the first sync. Saved
  as `sync` (not in Export). Tested in `tests/sync.spec.ts` with a fake
  server running `worker/sync.ts`
- `src/opens-to.ts` + `src/quick-view/` — Quick view (`#homescreen`): the
  start place's weather on one calm screen, then the favourites' as pages
  to swipe to; opens from the home screen
  icon (Settings → Opens to: Automatic, Quick view or Map); links always
  win: see `src/quick-view/CLAUDE.md`
- `src/sky-view/` — "🔭 See the sun and moon in the sky" (a link row first in the Sky section; "📷 Camera" in it on phones: the sky over the camera picture, with stars and constellations):
  the sky over the place as a dome (sun path, sunrise/sunset directions,
  the sun and moon at a chosen time, today/midsummer/midwinter), loaded on
  demand, no requests: see `src/sky-view/CLAUDE.md`
- `src/fun.css` + `src/fun.ts` — the fun screens' shared look (owner's
  rule, 2026-12-02: **main features calm, fun features bold**). Calm: the
  weather panel, Settings, About, search, Weather on a day (thin rows,
  small grey titles, one accent). Bold: levels, I was here, the quiz,
  balloon, drift, maze, advent (a big accent number in a soft box
  `.fun-result`, numbers as `.fun-tiles`, one `.fun-heading` style, a solid
  main button `.fun-primary`/`quiz__primary`, badges as a `.fun-badges`
  grid, a `.fun-pill` "New best!"; the games show the score in their
  "again" box over the view, `funOverlay`). **One way for every game**
  (owner, 2026-12-11: "all games … should better match"): the title
  "<menu emoji> <Game>: <place>" with Beta; 🔇/🔊 in the title bar beside ×
  (`funSound`: "Sound", pressed when on); a result's Share is a solid
  "Share result": in the "again" box over the view for the canvas games
  (on a phone the view fills the screen and swiping steers, so a button
  under it is out of reach), on the result screen for the quizzes and the
  balloon; one sending path (`shareResult`: share sheet, else copied).
  Check every new or changed screen against the rule and reuse these. Loaded with those screens
  (each feature's CSS `@import`s fun.css), never at start-up
- `src/game-steps.ts` — what the games' pure worlds share: seeded random
  numbers (the day's course or maze) and `stepsDue` (60 steps a second)
- `src/game-audio.ts` — what the drift, balloon and slalom sounds share (noise,
  the iPhone unlock and playing despite the silent switch); loaded with a
  game
- `src/style.css` — all styles; side panel on desktop, bottom sheet below
  768px (`src/sheet.ts`: collapsed, half by default, or swiped up tall to
  just under the search box; dragging or pinching the map collapses it, as
  the big map apps do; a new place comes back to half); light colours on `:root`, dark ones on `[data-theme='dark']`
- `public/_headers` — security headers incl. CSP and HSTS, a one-year cache
  for `/assets/*` (hashed file names). `img-src` allows only the
  OSM tile host, `tilecache.rainviewer.com` and `geo.weather.gc.ca`,
  `connect-src` only `api.open-meteo.com`, `archive-api.open-meteo.com`,
  `services.swpc.noaa.gov` (aurora),
  `geocoding-api.open-meteo.com`,
  `nominatim.openstreetmap.org`, `air-quality-api.open-meteo.com`,
  `marine-api.open-meteo.com`, `api.rainviewer.com`, `geo.weather.gc.ca`,
  and the warning services `api.weather.gc.ca`, `api.weather.gov`,
  `api.met.no` and `opendata-download-warnings.smhi.se`, Fintraffic's road
  weather `tie.digitraffic.fi`, Syke's lake ice `rajapinnat.ymparisto.fi`; `script-src` and
  `connect-src` also allow Cloudflare Web Analytics
  (`static.cloudflareinsights.com`, `cloudflareinsights.com`); nothing
  else external
- `playwright.config.ts` — browser tests: devices (phones, tablet, desktop,
  dark mode) in Chromium, plus an iPhone and an iPad in WebKit (Safari's
  engine); serves the build with `wrangler dev` over https (the CSP's
  upgrade-insecure-requests breaks http in WebKit). Five devices (iPhone
  SE, Pixel 7, iPad in WebKit, both dark ones) run only tests tagged
  `@layout`; in a quick run (most PRs) the iPhone and iPad in Chromium
  too. A full run (`FULL_TESTS=1`): PRs touching shared layout files,
  dependencies or the test setup, Mondays on `main`, the "Run workflow"
  button. In CI they run in 2 shards (3 when full), 2 workers each,
  inside Playwright's Docker image (keep its tag in `ci.yml` in step with
  `@playwright/test`); a report job merges them
- `tests/helpers.ts` — fake network (fixtures, no real API/tile calls;
  `goOffline()` cuts it), every panel section open at the start (option
  `sectionsOpen`; `false` keeps the app's folded defaults),
  clock started at a fixed test time, console-error check, overlap/off-screen helpers
- `tests/fixtures/fmi.ts` — the broker's answers for Finland (list and
  compact warnings: Helsinki now and tomorrow, Lapland, expired, cancelled);
  `tests/helpers.ts` answers `/api/fmi/…` with them
- `tests/fixtures/` — sample forecast, air quality (Europe, Toronto),
  geocoding results, radar frames, test tile
- `scripts/check-size.mjs` — size budget for the built JS and CSS
- `vite.config.ts` — only one change from Vite's defaults: no modulepreload
  polyfill (all supported browsers preload modules; saves start-up size)
- `wrangler.jsonc` — Cloudflare Workers config: static assets from `dist/`
  (served by Cloudflare directly, free), and the Worker script
  `worker/index.ts` for `/api/*` only (`run_worker_first`). Free plan only:
  100,000 script calls a day, 10 ms CPU each; never a paid plan (no
  spending cap)
- `worker/` — the warnings broker (TypeScript run by Cloudflare; its unit
  tests by Node): `fmi.ts` answers `GET /api/fmi/warnings` (the ids of
  FMI's warnings in effect, from FMI's 10 KB RSS list, cached 2 min per
  Cloudflare location, last good list served marked `stale` when FMI
  fails; plus boxes of warnings already read) and `GET
/api/fmi/warning/<id>` (one CAP file made compact by `cap.ts`: en/fi/sv
  texts, level, times, outlines snapped to 0.005°, box; kept a week, files
  never change). One file per call keeps each under the free plan's 10 ms
  (FMI's biggest, 0.8 MB, takes ~7 ms). Only FMI's own CAP paths are
  accepted (`isCapId`); GET/HEAD only; no location is ever sent (the app
  matches points itself). Only the app's own pages may ask
  (`Sec-Fetch-Site: same-origin`, else a Referer from the site; others
  get 403). `types.ts` is shared with the app. `sync.ts`: opt-in sync
  between a user's own devices, `GET/PUT/DELETE /api/sync/<id>`, one
  SQLite-backed Durable Object per sync key (`SyncStore` in `index.ts`,
  free plan, EU jurisdiction: runs and stores only in the EU): an encrypted blob the Worker can't read (the app encrypts;
  the id and the write proof are derived from the key, only the proof's
  SHA-256 is kept), version check (412), ≤ 96 KB,
  deleted 180 days after its last use (owner, 2026-12-04).
  `eu-warnings.ts`: the rest of Europe's warnings (MeteoAlarm through
  MeteoGate, CC BY 4.0), `GET /api/eu/warnings/<CC>` (the warnings in
  effect or within 2 days, yellow to red, each area's box),
  `/api/eu/warning/<CC>/<id>` (one, compact, English, with the CAP
  `references` an update replaces) and `/api/eu/shape/<CC>/<area>` (an
  outline, 0.005°); one SQLite-backed Durable Object per country
  (`EuWarnings`, EU jurisdiction) so MeteoGate is read once for all: a
  full read (4 "sent" windows, every page, 2 pages per call, the rest by
  its alarm) on first ask and every 6 h, else every 10 min only what was
  sent since; only while asked for, deleted after a week unasked; slower
  when MeteoGate's hourly count is low, nothing until reset on 429, the
  last list marked `stale` on failure. Texts and outlines read on demand
  (their links are signed for ~1 h: renewed by one small query) and kept
  a week; Cloudflare's cache in front (list 60 s). The key is an optional
  Worker secret, `METEOGATE_KEY` (500 requests/h; 50 without), set in the
  dashboard: never in the repo, never logged. Not used by the app yet
  (BACKLOG).
  `daily-drift.ts` (+ `daily-drift-places.ts`): the daily drift challenge,
  `GET /api/daily-drift/today`, `POST …/run`, `GET …/board`; one
  SQLite-backed Durable Object per round (`DailyDrift`, EU jurisdiction),
  named by the Helsinki date it closes: open 14:15 the day before to
  14:00 Helsinki time (owner: play any time, from any time zone), the
  standings always (final at 14:00, the winner's run for a ghost only
  then; the lobby shows the time zone it uses). The
  day's place by an HMAC of the date (secret `DAILY_DRIFT_SECRET`, set in
  the dashboard), its weather read once (one Open-Meteo call a day) and
  frozen; each run is the steering per step, replayed on the server with
  `src/drift` (bit-identical: `exact-math.ts`), so the server's score is
  the score: queued with the game's score for a quick answer, then
  replayed 300 steps per call by the day's alarm (a 90 s run in one call
  was past the free plan's CPU), on the board once checked; runs up to 5
  minutes (bonus seconds stop there, points kept). A random player id and a nickname (unique per day, rude
  words refused, the owner hides others with `DAILY_DRIFT_HIDDEN`), ≤ 30
  runs a day; no IPs; deleted 2 days after the board opens
- `.github/workflows/cleanup.yml` — deletes old CI test reports (keeps the
  newest 3) and finished raw shard results: once on landing, Mondays, and
  from Run workflow; the free plan has 0.5 GB of Actions storage, reports
  are kept 2 days anyway
- `.github/workflows/ci.yml` — checks on PRs; checks + deploy on `main`;
  changes to top-level `.md` files alone run only gitleaks. On `main` the
  browser tests are skipped when the merge is identical to a PR commit
  that already passed CI, so update a PR from `main` before merging if
  `main` has moved (saves Actions minutes; see README)
- Feature folders keep their own notes in a `CLAUDE.md` there (loaded when
  working in that folder): `src/advent/`, `src/balloon/`, `src/drift/`, `src/favourites/`, `src/frog/`, `src/ice/`, `src/journey/`, `src/layer/`, `src/maze/`, `src/places/`, `src/quick-view/`, `src/quips/`, `src/quiz/`, `src/radar/`, `src/render/`, `src/roads/`, `src/ski-wax/`, `src/sky-view/`, `src/slalom/`, `src/snail/`, `src/warnings/`, `src/weather/`.
- `tests/visual.spec.ts` — screenshot comparisons (CI only, Chromium,
  iPhone + computer) of the calm weather panel and Settings and the bold
  levels card and advent calendar, against `tests/visual.spec.ts-snapshots/`.
  An intended change: label the PR `update-visuals` (workflow
  `visual-baselines.yml`), download its `visual-baselines` artifact, commit
  the pictures. Never make them locally (rendering differs)
- `tests/*.spec.ts` — one file per feature; the file and test names say
  what each covers.

## Conventions

- Readable code over clever code. Prefer clear names and small functions.
- A feature's CSS loaded on demand stays in the page once loaded, so its
  classes need a name of their own (`daily-drift__…`, not `daily__…`, which
  is the 7 days'): a shared name restyles the weather from then on.
- Short comments that explain _why_, not _what_.
- Units: always request metric from Open-Meteo (explicitly) and convert for
  display in `src/format.ts`, never in the request. The user's °C/°F choice
  sets the rest unless chosen in Settings (wind: m/s, km/h, mph, knots,
  Beaufort; rain and snow: mm, in; pressure: hPa, inHg, mmHg): Automatic
  is °C → mm, hPa, and wind in m/s (Nordics), mph (UK) or km/h
  (elsewhere); °F → mph, inches, inHg. Switching °C/°F moves only the
  Automatic ones. The default comes from the browser language (°F for US
  English). Stored as `units` version 2 (version 1, °C/°F only, still
  read). Thresholds in the code stay in metric.
- Clock and date style follow the browser language (`14:00` / `2 PM`,
  `Sun 15 Nov` / `Sun, Nov 15`). Tests run as en-GB.
- Languages: English, Finnish, Swedish and Norwegian bokmål (`nb`; a
  browser in `nb`, `no` or nynorsk `nn` gets it) — for a browser in that
  language, or chosen in Settings; a change reloads the page. Every text
  the app shows goes through `t()` (or `msg()` in tables) from
  `src/i18n.ts`, keyed by the English text, with its translations in
  `src/i18n-fi.ts`, `src/i18n-sv.ts` and `src/i18n-nb.ts`; page texts get `data-i18n` /
  `data-i18n-attrs` / `data-i18n-html` in `index.html`. A `context|`
  prefix separates words a language says differently (`pollen|Low` vs UV
  `Low`). `npm run check:i18n` fails on a text missing in any. Nothing
  may call `t()` while modules load (texts arrive after that; use `msg()`
  in tables). In Finnish, Swedish and Norwegian: decimal comma, 24-hour
  clock, their own dates (`fi-FI`, `sv-SE`, `nb-NO`); place names in the
  language (Norwegian asks GeoNames for `no`, Nominatim for `nb,no`).
  Swedish compass points use Ö and V ("från SV"), Norwegian Ø and V
  ("fra SV"). In Norwegian, MET Norway's warnings come in Norwegian
  (`lang=no`); FMI's (no Norwegian) in English. Weather words follow
  Yr (klarvær, lettskyet…); "Meteorologisk institutt" is MET Norway, so
  FMI is "Finlands meteorologiske institutt".
  Texts from services (warnings, API errors) and the Copernicus notice
  stay as given.
- Every request gives up after 15 s: pass `timeLimit(signal)` from
  `src/weather/api.ts` as fetch's `signal` (the caller keeps checking its
  own signal; a time-out counts as a failed request). Tested in
  `tests/offline.spec.ts`.
- No backend beyond the Worker in `worker/` (the warnings broker and
  opt-in sync's encrypted copies; free plan only), no API keys in the
  app. Open-Meteo is free and keyless; don't add other servers.
- Times from Open-Meteo are in the location's timezone (`timezone=auto`), not
  the browser's. Don't run them through `new Date()` unadjusted.
- Longitudes sent to the API are normalised to -180..180.
- Map must work with mouse and touch; a double-click/tap zooms and must not
  also place a marker.
- Build DOM with `el()`/`textContent`, not `innerHTML` with API data.
- Use a `divIcon` (CSS) marker; Leaflet's default image marker breaks with
  Vite. No inline `style=""` in HTML strings (CSP `style-src 'self'`).
- Favourites, settings and the last forecasts stay on the device in
  `localStorage` (no cookies, no server). Anything new that's saved goes
  into About's privacy text. Every storage access can throw (private modes, blocked
  storage): go through `src/storage.ts`, which handles that.
- Visits are counted with Cloudflare Web Analytics in its automatic setup:
  Cloudflare adds its counter script to the live page (no cookies, no
  token in the code; settings in the Cloudflare dashboard under the
  domain). Not in `wrangler dev` or the tests. If it's ever turned off or
  replaced, update About's privacy text and the CSP.
- Ask for the user's location only when they press "My location", never on
  page load. On load the app opens at a place in the address (`#at=…`, a
  shared link or bookmark), else at the start place if the user chose one
  (an explicit choice, not the last place viewed), otherwise the world map.
  Places in the address are rounded to ~1 km and kept in the hash (never
  sent to the server). Geolocation needs https or localhost.
- In tests, "opening the app again" is `page.goto('/')`: a reload keeps
  the place's link in the address.
- Text sizes in `rem`, so they follow the base size (16 px; on iPhone/iPad
  the iOS text size setting). Readable data is at least 15 px, nothing in
  the panel under 13 px (checked in `tests/layout.spec.ts`).
- Accessible UI: labels, visible focus states, light/dark (the device's
  `prefers-color-scheme`, or the user's choice in Settings; use the
  colour variables, never a dark-only media query). New screens and states go into
  `tests/accessibility.spec.ts`; fix violations rather than excluding them.
- Browser tests never call real APIs or OSM tiles; add fixtures in
  `tests/helpers.ts` for any new external host. A console error (incl. a CSP
  violation) fails a test. New UI controls belong in the overlap checks in
  `tests/layout.spec.ts`.
- Tag a test `@layout` (`{ tag: '@layout' }`) when it checks sizes,
  positions, overlaps or colours, so it runs on every device; the rest
  run on three (five in a full run; see `playwright.config.ts`).
- In tests, wait for a condition (`expect(…)`, `waitForMapStill`,
  `waitUntilStill`), not a fixed time; fixed waits only to prove that
  something does _not_ happen.
- Keep ESLint and `tsc` clean. Code is formatted with Prettier.
