# src/weather/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/weather/archive.ts` — the archive request (one day, metric),
  in-memory cache, calendar date maths (`yearsBefore`, 29 Feb → 28 Feb)
- `src/weather/saved.ts` — the last 3 forecasts shown, kept on the device;
  `api.ts` falls back to them when the network fails, and the panel says
  "No connection · weather from 14:05" (refreshes as soon as it's back)
- `src/records.ts` — weather records: a point near a record place (Vostok,
  Death Valley, Mawsynram, the Nordic national records…) gets a 🏆 line
  above the real weather; facts built in (WMO's extremes archive and the
  national services), values in the units shown
- `src/weather/beer.ts` — "Beer outside" in More details (after
  Pressure), just for fun: how long a 0.5 l lager poured at 4 °C takes to
  reach 12 °C (or start to freeze at −2 °C) in the weather now (Newton's
  cooling, faster in wind, sun counts as warmer air); "Stays cold out
  here" in between. Filled by `render/sky.ts` (same on-demand module)
- `src/weather/edm.ts` — the atmospheric correction for surveying
  instruments' distance meters (EDM) in ppm, Leica's published formula
  (visible red laser; 0 ppm at 1013.25 hPa, 12 °C, 60 %) from the
  forecast's temperature, **ground-level** pressure (`surface_pressure`,
  not `pressure_msl`) and humidity. In More details after Pressure, with
  those inputs and a clear "⚠️ Estimate only, not a measurement" note
  (`estimateNote()` in `src/dom.ts`; every estimate gets one); the
  source and a disclaimer in About. Asked for by a surveyor
- `src/weather/ev.ts` — "Electric car range" in More details (before Beer
  outside, filled by `render/sky.ts`, only from +5 °C down): typical range
  loss by temperature bands from published tests (NAF El Prix, AAA,
  Geotab), "🔋 20–40 % less", with an estimate note; no setting
- `src/weather/solar.ts` — the sun's height for a place and moment (NOAA's
  simplified formulas), day length on a date, spans of sun heights
- `src/weather/aurora.ts` — NOAA SWPC's OVATION aurora nowcast (30–90 min
  ahead, 1° grid, ~150 KB): asked for only when |lat| ≥ 45°, the sun is
  below −6° and cloud cover now ≤ 50 %; looks up to 5° poleward ("low in
  the north"); shown from 10 %; 10-min cache
- `src/weather/api.ts` — Open-Meteo request, response types, 10-min cache,
  the saved copy when offline
- `src/weather/now.ts` — the weather now at several places in one
  Open-Meteo request (comma-separated coordinates), 10-min cache; for the
  favourites list
- `src/weather/air-quality.ts` — air quality request, cache, AQI scales and
  bands, which scale applies where
- `src/weather/national-aqi.ts` — loaded only for places in the UK or Canada
  (`fetchAirQuality` works the series out once, `AirQuality.national`): the UK's DAQI (DEFRA's bands, each
  pollutant over its own period) and Canada's AQHI (3-hour averages,
  Stieb et al. 2008) per hour, from the pollutant forecast (`past_days=1`
  for the running averages)
- `src/weather/air-quality-days.ts` — air quality forecast as each day's
  worst hour (local dates; skips days the model barely covers)
- `src/weather/wear.ts` — "What to wear" under "Feels like" ("Jacket,
  umbrella (rain from about 15:00)"): clothes by the feels-like
  temperature, plus boots for snow, windproof, sunscreen (now and the next
  3 hours) and the umbrella answer: rain now ("until about 14:45") or soon
  (15-minute steps), "umbrella for later" (likely or heavy rain within 12
  hours), a hood when windy, "no umbrella needed today" after rain or with
  a 30 %+ chance; nothing on a dry day
- `src/weather/frost.ts` — frost hints under What to wear: "Scrape the
  windscreen tomorrow morning" (a clear, calm night at 1 °C or below, or
  −3 °C whatever the sky; from 15:00) and "Frost tonight (−2 °C): bring the
  balcony plants in" (spring and autumn by hemisphere; from noon)
- `src/weather/nowcast.ts` — rain/snow starting or stopping in the next
  3 hours, from the forecast's 15-minute steps (`minutely_15`)
- `src/weather/marine.ts` — sea weather request (nearest sea cell), cache,
  highest waves in the next 24 h; null where there's no sea
- `src/weather/pollen.ts` — pollen levels (low/moderate/high; trees vs
  grasses and herbs) and the pollen forecast per day (Europe, in season)
- `src/weather/uv.ts` — UV levels (WHO bands), today's UV peak and the
  sun protection window (hours with UV 3 or more)
- `src/weather/pressure.ts` — 3-hour pressure trend
- `src/weather/wmo.ts` — WMO weather code → description and emoji
- `src/weather/sun.ts` — sunrise/sunset text incl. polar night/midnight sun,
  day length and its change by tomorrow ("4 min shorter tomorrow")
- `src/weather/moon.ts` — the moon's phase from the date (no request;
  average lunar month, so up to a day off), emoji mirrored in the south
