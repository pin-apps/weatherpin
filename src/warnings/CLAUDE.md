# src/warnings/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/warnings/` — `types.ts` (shared shape, levels, credits),
  `eccc.ts`, `nws.ts`, `metno.ts`, `smhi.ts`, `fmi.ts` (one per service;
  FMI through the broker, the point matched in the app; each loaded on
  demand for a place in its country), `warnings.ts` (service by time
  zone, 5-min cache)
- `src/render/warnings.ts` — warning boxes at the top of the panel (title,
  until when, and the area it's for: up to three names, "Sea area: …" for
  US marine zones) and the status line in More details
