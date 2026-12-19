# src/ice/

Notes for this folder. The root CLAUDE.md's rules still apply.

- Lake ice in Finland (owner, 2026-12-18): Syke's (Finnish Environment
  Institute) hydrology API, `rajapinnat.ymparisto.fi` (OData 3, CC BY 4.0
  "Syke", no key, CORS open; JSON only with `Accept: application/json`,
  `$format` is refused; filters over ~100 nodes are refused). `syke.ts`
  downloads every ice site (`Paikka`, quantity 9; coordinates as "DDMMSS")
  and the last 21 days of readings (`Jaanpaksuus`, flag 41 total thickness
  in cm, 43 "too weak to measure"), kept 3 h, no location sent; the nearest
  site within 50 km with a reading wins. Asked only October to May and only
  for places in Finland (`local-lines.ts`, with the road conditions, loaded
  on demand: nothing at start-up).
- `line.ts`: "🧊 Lake ice 12 cm · Tuusulanjärvi, Tuusula, 30 km away,
  measured 12 Nov · Ice: Syke" (link: vesi.fi's ice situation page) and
  always under it a short warning (owner, 2026-12-19: the full one took
  too much room): "⚠️ Not a safety check. One spot on one day: ice is
  often much thinner elsewhere." (on ice too weak to measure, "stay off ice
  like this" instead), with the full advice (shores, currents, check it
  yourself, ice claws) folded in a `<details>` under it. Full width under
  the weather now, not in the icon's column. Measured values only: the
  app never estimates ice (people decide whether to walk on it). Texts in
  `texts.ts`. Tests: `tests/lake-ice.spec.ts` (fixtures `tests/fixtures/ice.ts`;
  the default fake answer has no readings, so other tests show no line).
