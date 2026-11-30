# src/radar/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/radar/frame.ts` — what a radar source returns (one picture) and
  the shared layer look
- `src/radar/rainviewer.ts` — RainViewer frame list → a layer per frame
  (checks the tile host against the CSP's)
- `src/radar/eccc.ts` — Environment Canada: the last 2 h of times (every
  other 6-min one) from the WMS capabilities → WMS layers; where it covers the view; rain or snow layer
  by month and latitude
- `src/radar/radar.ts` — on/off button (saved), picks the source for the
  view, refreshes per source (6 or 10 min) while visible; the credit names
  the source and the time of the picture shown; the history bar (▶, slider,
  "13:50 · 15 min ago"), shown while the radar is on. Its code loads just
  after start-up (`main.ts`; an early press is kept)
- `src/radar/player.ts` — the radar history (loaded on the first ▶ or
  slider touch): the last ~2 h (RainViewer 13 pictures every 10 min, ECCC
  every 12 min), one hidden layer per picture, loaded one at a time newest
  first, each after the previous one's tiles, max 80 tile requests a
  minute (RainViewer allows 100 per IP); plays 0.5 s per picture, 1.5 s on
  the newest; never plays by itself. Moving the map, turning the radar
  off, a new newest picture or a hidden page stop it (back to the newest,
  the other layers go)
