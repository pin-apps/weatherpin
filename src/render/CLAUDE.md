# src/render/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/render/` — builds the panel content, in order of how often people
  need it: `current.ts` (big temperature, "Rain starting around 14:45",
  "Updated 14:05" + at a glance: wind, rain, snow on the ground from 1 cm
  ("about 23 cm", the model's `snow_depth`), UV, AQI badge), `hourly.ts`
  (graph + hour strip with wind arrows), `daily.ts` (each day opens
  its own graph and hours), `air-quality.ts` (full section), then "Sky"
  (`sky.ts`, below), then "More details" (humidity, pressure, the
  atmospheric correction for surveying instruments, local time, warnings
  status, coordinates; also in `current.ts`)
- `src/render/fold.ts` — foldable sections: a section's heading is a
  button (▾/▸, `aria-expanded`) that hides the rest of the section with
  CSS (`.is-folded`), so later fills still work; kept on the device for
  every place (`nordic-weather:folded-sections`, only the user's changes).
  First visit: Next 24 hours, 7 days and Sea open; Air quality, Sky and
  More details folded, with a summary in the heading ("[19 Good]",
  "Sunset 15:42"). The weather now and warnings never fold
- `src/render/sky.ts` — the Sky section, loaded on demand (`panel.ts`
  inserts the heading, keeps the module once loaded): sunrise/sunset and
  day length, "Until/Since midwinter", golden hour (sun 6° to −4°) and
  blue hour (−4° to −6°) still ahead today, stargazing (≥ 2 h dark below
  −12° with ≤ 25 % cloud in the next 18 h), northern/southern lights now,
  the moon, fishing times (solunar periods, `src/weather/solunar.ts`:
  ~2 h around the moon's highest and lowest point ★, ~1 h at moonrise and
  moonset, the next four; near a full/new moon or falling pressure "said to
  be" good; worded as tradition; texts in `src/render/fishing-texts.ts`,
  out of the start-up language files), your shadow (1/tan of the sun's height). Rows only when they
  say something
- `src/render/graph.ts` — hour graph (temperature line, precipitation
  bars) as plain SVG with classes, no chart library; one sentence for
  screen readers
- `src/render/marine.ts` — the Sea section, after the 7 days
