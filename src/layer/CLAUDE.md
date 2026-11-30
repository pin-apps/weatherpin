# src/layer/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/layer/` — the weather symbols layer: "Weather symbols" in the map
  layers menu (`#layer-button`, start-up; the rest loads when first
  turned on, or just after start-up if it was left on) shows the weather
  at the bigger cities in view as badges (symbol, temperature, name;
  Leaflet divIcons built with `el()`): **Now · Tonight (03:00) ·
  Tomorrow (15:00)** local time, picked in `.weather-bar` (bottom left,
  above the radar's bar when both are on: `--radar-bar-space`). Cities
  from `cities.ts` (made by `scripts/make-cities.py` from GeoNames'
  cities15000, CC BY 4.0: all ≥ 250,000 people, capitals, Nordic and
  Baltic places ≥ 15,000; biggest first), taken as many as fit ~88×56 px
  apart (4–12); their weather in one Open-Meteo request for the places
  not known (`hourly=temperature_2m,weather_code` only, `timezone=auto`, 2 days;
  "Now" is this hour; day or night from the sun's height, `weather/solar.ts`;
  15 s timeout), asked 1 s after the map stops, kept 2 h on the device
  (`nordic-weather:weather-layer-cache`, 200 cities at most, in About's
  privacy text), so panning back or reopening asks nothing. A badge opens that city's weather. Saved as
  `nordic-weather:weather-layer` (on, time). Hidden while the quiz is open
  (it would give the answers away). Its CSS (`weather-layer.css`) and
  texts load with it (start-up budgets)
