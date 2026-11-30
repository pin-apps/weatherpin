# src/roads/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/roads/digitraffic.ts` + `state.ts` — Finland: Fintraffic's road
  weather (Digitraffic, CC BY 4.0, no key, CORS open; loaded only for places in Finland): the sections of the
  main roads and their forecasts (0–12 h), downloaded whole (no location
  sent), cached; the nearest section within 30 km gives "Poor road
  conditions: partly icy · Road weather: Fintraffic (Vt 1: …)" (the link
  opens Fintraffic's traffic map there, road conditions layer on) under
  What to wear; nothing when normal, no road near, or on a failure
