# src/sky-view/

Notes for this folder. The root file's rules still apply.

- The sky viewer, step 1 (2026-12-02): "🔭 See the sun and moon in the sky", first in the Sky
  section as a calm link row (`render/sky.ts` + `sky.css`, `addSkyViewButton`) opens
  `sky-view.ts` (loaded on the first press, with `sky-view.css` and
  `texts.ts`; the dialog is built in JS, not in `index.html`). A fun
  screen in the bold look: the full screen on phones, a card elsewhere,
  the dome beside the controls on a phone held sideways.
- The dome is seen from above, like the map: north up, east right, the
  rim the horizon, the centre straight up, rings at 30° and 60°. Drawn on
  a canvas: the sky's colour by the sun's height then (day, twilight,
  night), the day's sun path (orange below 6°: golden light) with full
  hours (every second one named), sunrise/sunset marks on the rim, the
  moon's path (dashed), the sun and moon at the slider's time (below the
  horizon: a dashed ring on the rim, which way they are), and a green glow
  on the poleward horizon for the northern lights.
- Under it: Today / Midsummer / Midwinter (21 Jun and 21 Dec, swapped
  south of the equator), a time slider (5-minute steps), the sun's height
  big in the result box with where it is, sunrise and sunset with their
  directions (or polar night / midnight sun), the moon, the aurora.
- `dome.ts` is pure: the place's clock from its time zone (`Intl`, so
  midsummer gets summer time; the forecast's offset if the zone is
  unknown), the sun's and moon's paths (`sunPlace` in
  `weather/solar.ts`, `moonPlace` in `weather/solunar.ts`, both with an
  azimuth now), sunrise/sunset crossings (−0.833°), the projection.
- No requests: the aurora line comes only from a chance the Sky section
  already found (`aurora` in `render/sky.ts`), only near now and in the
  dark. Nothing saved.
- Step 2, planned: the camera view (AR) over the same drawing, by the
  compass and tilt, with the brightest stars and the constellations'
  stick figures (owner, 2026-12-02; not in the dome, where they'd be
  mirrored); needs `camera=(self)` in the Permissions-Policy and a
  line in About. Tested in `tests/sky-view.spec.ts`.
