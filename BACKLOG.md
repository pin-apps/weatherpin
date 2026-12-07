# Backlog

What's next for [Weatherpin](https://weatherpin.app), what's been thought
through, and what has shipped. Ideas are written as short user stories
(**who** wants **what**, and **why**), with notes for whoever builds them.
Add freely; when something ships, move it to **Done**.

## Status (2026-12-07)

Live at https://weatherpin.app and in active development. The repo is
`pin-apps/weatherpin` (public, all rights reserved; `main` protected by a
ruleset, CodeQL, secret scanning and gitleaks). Every change goes through a
PR with browser tests on phones, tablets and computers (Chromium and
WebKit), then CI deploys to Cloudflare's free plan.

Lately: "⋯ More" and "More to explore" after a tester missed the menu,
Quick view for the home screen icon, opt-in encrypted sync between one's
own devices, the sky viewer with its camera view, the frog and the snail,
the weather maze, the advent calendar and "Where is this weather?".

Ground rules for new work: keep Open-Meteo calls low (every feature states
its calls per use), new code loads on demand (start-up budget 77 KB, nearly
full), free plans only, **main features calm, fun features bold**.

## Next

### ⛰️ Terrain and 🛰️ satellite views

> _As a hiker or traveller, I want to see the terrain and a satellite
> picture under the weather, so that I understand the place I'm looking at._

Users asked for both (2026-12-06). Plan written, waiting for the owner's
go-ahead: a "map look" row in the layers menu (Map · Terrain · Satellite).

- Terrain: AWS Terrain Tiles (terrarium, open data, no key), coloured by
  the app with hillshading; the place's elevation in the panel from the
  forecast (no new request).
- Satellite: EOX Sentinel-2 cloudless (free for non-commercial use: drop it
  if the app ever has ads or payments).
- Live clouds: EUMETSAT (Europe, Africa) and NASA GIBS (Americas, Asia).
  Check EUMETSAT's data policy and credit wording first.

### ⚠️ Warnings for the rest of Europe

> _As a traveller in Europe, I want the official weather warnings where I
> am, so that I don't have to find each country's own service._

Today: Finland (FMI, through the site's own broker), Sweden, Norway, the US
and Canada; elsewhere a plain "not available" line with links.

- Agreed plan ("option A", 2026-11-21, not built): a broker on the Workers
  **free plan only**, reading MeteoAlarm's keyless country feeds
  (`feeds.meteoalarm.org/api/v1/warnings/feeds-<country>`, CC BY 4.0, no
  CORS), answering per point (country from the time zone), cached ~10 min.
- CPU limit: parsing costs ~20 ms per MB and the free plan allows 10 ms,
  so only feeds up to ~0.3 MB fit: ~25 countries incl. the UK, Ireland,
  the Netherlands, Denmark, Poland, Czechia and Portugal. Too big: Austria,
  Hungary, Estonia (~0.4), Belgium, Croatia, Serbia, Ukraine, France 1.1,
  Italy 1.5, Spain 1.8, Israel 4.9, Germany 9.9, Switzerland 22.9 MB: keep
  the link (Germany could come straight from DWD, which browsers can read).
  Sizes grow in storms; on failure, fall back to the link.
- Open question: matching areas needs MeteoAlarm's region shapes for the
  EMMA_ID codes (not yet found); the UK sends polygons.
- Build it so a country can move to MeteoGate later
  (`api.meteogate.eu/warnings`, needs a key kept outside the repo; on
  2026-11-21 it held only Germany).
- Only official warnings: the app never makes its own.

### 📍 Warnings nearby

> _As someone on the move, I want to know about warnings a few kilometres
> away, so that I'm not surprised just down the road._

List them apart ("Nearby: Wind Advisory · San Francisco"). Needs extra
requests or zone shapes; mind the services' load.

### 📴 Opening with no connection at all

> _As someone at a cabin with a poor signal, I want the app to open even
> offline, so that I can see the last weather I loaded._

A service worker was built once and removed before release: it felt risky.
Lessons: it follows the CSP of its own script (`connect-src` needs
`'self'`); its CI test failed on the test server's certificate; always
fetch the page from the network first. To remove one later, `/sw.js` must
answer 404 or be a worker that unregisters itself.

### 📅 Every autumn: weather records

Check `src/records.ts` against WMO's World Weather & Climate Extremes
Archive (FMI, SMHI and MET Norway for the Nordic ones). A new record:
update the value and year, or move it to the new place. Last checked
2026-11.

## Ideas

### Weather

- 💨 **Wind on the map:** _as a sailor or cyclist, I want wind arrows
  across the map, so that I see where it blows hardest._ A small grid from
  one Open-Meteo many-place request after panning stops (like the weather
  symbols).
- ⚡ **Thunder heads-up:** _as someone planning an afternoon outside, I
  want "⚡ Thunder possible around 16–19" at the top, so that I'm not
  caught out._ From weather codes 95–99 in the next 12 hours; no new
  requests.
- 🏜️ **Desert dust forecast:** _as someone in a dust region, I want a
  heads-up for dust storms._ The hourly `dust` is already there (~5 days).
- 🔥 **Forest and grass fire hint** (Finland, April–September): _as a
  cottage owner, I want to know when it's very dry, so that I'm careful
  with fire._ FMI's fire index has no open API: approximate from soil
  moisture (`soil_moisture_0_to_1cm`), humidity, wind and the past week's
  rain. Compare with FMI's real warnings for a few weeks first; never call
  it a warning.
- 🌧️ **Radar forecast** (rain in the next hour): needs a paid source
  (checked 2026-11-21), so not for now.
- 🇦🇺 **Australia** (a user asked, 2026-11-22): the Bureau of
  Meteorology's licence forbids re-use; the "not covered" line could link
  to the BoM.

### Fun (bold)

- 📺 **TV forecast with a voice** (the favourite, on hold since
  2026-11-27): _as someone curious about the region, I want a 30-second
  TV-style forecast on the map, so that I see the big picture._ ▶ hides the
  panel, zooms out, plays the next 24–48 h on 10–20 well-known cities in 4
  steps (symbols, temperatures, wind, a time bar). One request for all the
  cities, cached. Step 2: the browser reads one short sentence per step in
  all four languages (all queued at the tap for iPhone; each sentence's
  `start` event switches the step; captions always; no Finnish in an
  English voice; a mute button). Can reuse the weather symbols layer.
- 🎈 **Balloon, step 2:** _as a balloon player, I want to challenge a
  friend from the same place and hour._ A share picture, race links
  (`#race=1.lat,lng.hour`, open 24 h), a race table, all balloons on one
  map (last 30), a 🎈 badge for 3,000 km. Later: builds like the drift
  garage (envelope, fuel ≤ 5 days, basket).
- 🚗 **Drift, next steps:** the ghost of your own best run of the day;
  night and fog in shared links; haptics (Android only).
- 🧺 **Small indexes** (pick any): laundry drying ("Good drying weather
  11–15"), snowman (sticky snow near 0 °C), mosquitoes (warm, humid,
  calm), "today vs tomorrow" ("Tomorrow 6° colder and windy"), a weather
  twin (places with the same weather now), "take me somewhere sunny" (one
  many-place request, cached 15 min), gentle falling snow or rain in the
  current-weather box (off with reduced motion).
- 🌍 **Where is it perfect right now?** Surf, ski, sauna and ice swim,
  barbecue, stargazing, golden hour: a few hundred cities in one request,
  then fly there.
- 🎼 **Weather symphony:** the weather there as music made by the browser
  (rain as piano drops, wind as pads, thunder as drums), plus a calm
  rain-sounds mode. 📻 Radio only: the TV forecast's voice without the map.
- 🐧 **A weather pet** at the start place that dresses for the weather and
  goes on trips (on the device only, ties in with the levels).
- 🃏 **Weather duel cards:** cities as cards with live stats, a daily deck
  played over links.
- 🍾 **Message in a bottle** drifting on real currents, found by whoever
  taps near where it lands (shared storage on the free plan, set phrases
  only; the hardest).
- ✨ **AI excuses and small talk** (maybe): a "Something new" button asking
  Cloudflare Workers AI through the site's Worker (free plan: stops, never
  charges), cached per weather and language, the written lines as the
  fallback. Weaker in Finnish than the written lines; About would need a
  line.

### Quality

- 🗣️ **Native speakers** to read `src/i18n-sv.ts` and `src/i18n-nb.ts`
  (including the excuses' jokes).
- 🚦 **Lighthouse in CI:** load metrics on a slow phone (size budgets and
  responsiveness tests are already in place).
- 🖼️ **Postcard on computers:** copy to the clipboard as well as download
  (the owner chose download only for now).

### 📱 A native iPhone app (discussed 2026-12-06)

_As an iPhone user, I want Weatherpin from the App Store with a widget and
notifications._ Findings, no decision:

- Apple Maps (MapKit) is free in a native app and covers every map feature,
  including satellite and 3D terrain; reverse geocoding replaces
  Nominatim. Map labels follow the phone's language, not the app's.
- A free app with no ads keeps Open-Meteo's free terms. Paid, ads or
  in-app purchases: Open-Meteo ~29 USD/month (or WeatherKit, 500,000
  calls/month in the developer fee), RainViewer only by agreement, the
  official warning sources stay free.
- Costs: the Apple Developer Program, 99 USD a year. Apple rejects plain
  website wrappers: the app needs real native parts (widget, warning and
  rain notifications). A native shell around the web app keeps updates
  instant; only native changes go through review.
- Testing without paying: a Mac with Xcode, own devices only, reinstall
  every 7 days.
- Google Play (25 USD once, the web app as a Trusted Web Activity) needs 12
  testers for 14 days on a new personal account.

## Maybe

Built or thought through, then put aside. Revisit only with a clear reason.

- 🌗 **Day/night shading** with the twilight band: built and tested, then
  closed. It adds little (the panel shows local time, sunrise and sunset)
  and another button over the map. The code is on the `grayline-layer`
  branch.
- Dropped: a living map with snow and rain over the whole map (too busy;
  maybe a few flakes around the marker when a place opens); 🎂 the weather
  of your life (one day a year says little, and "Weather on a day" already
  shows any birthday).

## Dates to keep

- `public/.well-known/security.txt` expires **2027-11-22**: set a new
  `Expires` (at most a year ahead) by October 2027. Its test fails once
  it's past.

## Waiting on others

- **Owner:** Google Search Console and Bing Webmaster Tools (verify the
  domain with a DNS record in Cloudflare, submit the sitemap), if not done.
- **TypeScript 7:** blocked until `typescript-eslint` supports it. Then
  remove the TypeScript `ignore` rule in `.github/dependabot.yml`.

## Done

Newest first, one line each; the details are in the PRs and git history.

### December 2026

- 🧭 Finding the rest (a tester missed ⋯ and never scrolled): "⋯ More" with a word, the Open-Meteo credit at the end of the weather instead of pinned, "More to explore" ends the weather, a fade while there's more below
- ⚡ Quick view: the map screen's own 📍 and ⚙ icons, centred
- 🌍 Where is this weather?: the south can come up above the card
- 🏅 10 harder badges in the levels card: −50°, +48°, hurricane gusts, freezing rain, 100 mm in a day, 8 m waves, polar night and midnight sun on one day, a perfect quiz, all green in Where, 7 daily games in a row
- 🌍 "Where is this weather?" (⋯ → Games, `#where`): the quiz turned round, the weather now at 5 places, tap the map, points by distance
- 🇨🇦 Warnings: Environment Canada's link goes to its front page
- 🔄 Sync between your own devices (opt-in, Settings → Your other devices): no login, encrypted on the device, kept only in the EU, deleted after 180 days unused; add a device with the link
- 🔒 About: a privacy contact, kept out of bots' reach
- 🏅 Level chip follows a level synced from another device
- ⚡ Quick view (`#homescreen`): the start place's weather on one calm screen from the home screen icon; the next 24 hours, air quality and UV; the weather where you are and the favourites as pages to swipe to
- 🧹 Settings tidy-up: grouped by use, × stays at the top, messages by their buttons, Delete apart
- 🐌 Ask the snail: the Finnish horns rhyme for tomorrow
- 🐸 Ask the frog: old weather lore against the real forecast
- 📷 Sky viewer, step 2: the camera view with the sun path, moon, stars, 26 constellations and aurora; true north, not magnetic
- 🔭 Sky viewer, step 1: the sky as a dome (sun path, sunrise and sunset directions, sun and moon at any time); no requests
- 🎈 Balloon card's grab handle: lower it to the title bar to see the whole flight
- 🌏 The south of the world above the phone sheet; using the map lowers the sheet
- 🖼️ Screenshot comparisons in CI: weather panel, Settings, levels, advent on iPhone and computer
- 🧪 Flaky tests fixed (60 CI runs checked)
- ⏱️ Every request gives up after 15 s: saved weather or Try again, never "Loading…" for good
- 🎨 Fun screens share one bold look; the weather stays calm
- 📱 Phones: swipe the weather sheet up almost full screen
- 🎄 Advent calendar (⋯ menu in December): a winter weather fact and a daily joke behind each door, snow, sounds and music, a link
- 🌀 Weather maze (Beta): a first-person maze in the day's weather, 3 minutes, Game Boy style touch controls, sound, share a run as a link
- 🚗 Drift: every gate its full width, even by a wall

### November 2026

- 🔧 Drift garage (optional): tyres, engine (incl. electric), drive, body, steering, spoiler, lights, colour, a name on the door; the weather decides what pays off
- 🎈 Balloon sounds (burner, wind, rain and thunder below), off until turned on
- 🌡️ Levels card: badge temperatures and height in the units chosen
- 📤 Move to another device: export and import a backup file in Settings (no server)
- 📍 I was here: check in at your 1 km square (points ×2/×3 in harsh weather, been-there badges), its own card, "My squares" map layer and picture, delete my squares
- 🚗 Drift here (Beta): a 20 s drift game on the weather's road; the daily gate course, night, fog, glare ice, a windsock, ghost races over links
- 🛡️ General hardening (input checks, headers, security tests)
- 🗺️ Map layers menu: rain radar, weather symbols or My squares, one at a time; fewer, leaner Open-Meteo calls
- ☀️ Weather symbols layer: the weather now, tonight or tomorrow at the bigger cities in view
- 💾 1990s colours: a light "Windows 95" look and a dark DOS terminal
- 🎈 Launch a balloon: forecast winds at a height, the flight on the map, a share link
- 🍃 Weather haiku in the ⋯ menu (90 lines in four languages, Finnish syllables checked)
- 🎨 Colour skins: Classic, Nordic night, Sauna, Retro, High contrast; light and dark
- 🏅 Weather levels: 10 levels, badges and secret badges, a picture to share
- 🎣 Fishing times (solunar) in the Sky section; snow on the ground at a glance
- 📦 Repo moved to `pin-apps/weatherpin` (public, all rights reserved)
- 🌡️ Temperature quiz (daily for everyone, free play, shareable), with elevation as a clue
- ⛰️ Elevation in More details (Copernicus DEM via Open-Meteo)
- 🔋 Electric car range in More details
- 📲 Add to home screen in Settings
- 💬 Weather excuses and small talk in the ⋯ menu (224 lines in four languages)
- ☂️ Umbrella answer in What to wear
- 📏 Units of one's own: wind, rain and pressure
- 🇳🇴 Norwegian (bokmål)
- 📂 Foldable panel sections, kept on the device
- 🌫️ More air values: SO₂, CO, desert dust, CO₂ and methane, with one estimate note for the section
- 📐 Atmospheric correction (EDM ppm) for surveying instruments
- 🛡️ security.txt, real 404s, HSTS
- 🍺 "Beer outside" in More details
- 🌌 Sky section: sun, golden and blue hour, stargazing, northern lights (NOAA), moon, shadow
- 🎂 Weather on a day (any day since 1940) and its postcard
- ⚠️ Only official warnings: the forecast-based hints removed
- 📡 Rain radar history: ▶ plays the last ~2 h (RainViewer, ECCC)
- 🇫🇮 Real FMI warnings in Finland through the site's own broker
- ❄️ Frost hints; weather records at record places
- 🖼️ Weather postcard: "Share as a picture"
- 🎲 Random place and the Santa easter egg
- 👕 What to wear under "Feels like"

### Earlier

- Search engines and link previews
- Snow radar in winter over Canada and the northern US (ECCC)
- Blue "you are here" dot after My location (memory only)
- Air quality on national scales: UK DAQI, Canada AQHI
- Swedish; each language a separate download
- Offline: the last 3 forecasts saved, "No connection · weather from 14:05"
- Day length's change and the moon's phase
- ⋯ menu in the panel header (Share, Start here)
- Settings (⚙): °C/°F, light/dark, language, start place, clear saved data
- Favourites list shows the weather now; warning areas, US marine zones
- Weather warnings for Sweden (SMHI)
- Place names for tapped points (Nominatim)
- Easter egg: search "sauna"
- Cloudflare Web Analytics, no cookies
- Renamed Weatherpin, own domain weatherpin.app; "Use at your own risk"
- Finnish, checked in CI
- Sea weather (Open-Meteo Marine)
- Pollen forecast (Europe, in season)
- "Rain starting around 14:45" from 15-minute steps
- Wind arrows in the hour strips
- "Updated 14:05"; old weather refreshed in place after 15 min
- Edit favourites: rename, reorder, remove with Undo
- Speed: long cache for hashed files, early connections, size budget
- Place links: the address follows the place; Share this place
- Hour graphs; a day in the 7 days opens its own graph and hours
- Accessibility checks (axe-core, WCAG 2.2 AA), light and dark
- Browser tests in CI, in WebKit too (iPhone, iPad), in Playwright's Docker image, sharded; cheaper runs on `main`
- About dialog: sources, licences, privacy
- Warnings for Canada, the US and Norway
- App icon and web app manifest
- Rain radar (RainViewer; Environment Canada over North America)
- Panel order by how often people need each part
- UV index and the sun protection window
- Snow amounts and wind gusts
- Start place and favourite places
- Air pressure trend and air quality, with a forecast
- °C/°F; clock and date style from the browser language
- "My location" and place search
- World map with tap weather, 24 hours and 7 days
