# src/roads/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/roads/digitraffic.ts` + `state.ts` — Finland: Fintraffic's road
  weather (Digitraffic, CC BY 4.0, no key, CORS open; loaded only for places in Finland): the sections of the
  main roads and their forecasts (0–12 h), downloaded whole (no location
  sent), cached; the nearest section within 30 km gives "Poor road
  conditions: partly icy · Road weather: Fintraffic (Vt 1: …)" (the link
  opens Fintraffic's traffic map there, road conditions layer on) full
  width under the weather now (below "Updated", before at a glance); nothing when normal, no road near, or on a failure
- The line is drawn by `line.ts`, loaded with the data through
  `src/local-lines.ts` (Finland only, with the lake ice, `src/ice/`), so
  none of it is start-up code; `panel.showLocal` puts the lines right after
  `.current__headline`, full width (class `current__local`) and draws them again on a redraw.
