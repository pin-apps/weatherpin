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
- Step 2 (2026-12-02): "📷 Camera" in the viewer (phones and tablets:
  `pointer: coarse`) opens `camera.ts` (loaded on the press, with the star
  data): the back camera's picture full screen with the sky drawn over it
  where it really is: the horizon and N/E/S/W, today's sun path with its
  hours, the sun and the moon (named), and when it's dark (sun below −6°)
  the brightest stars (~290, mag ≤ 3.5), 26 constellations' figures and
  names, 19 star names (`stars.ts` + `stars-data.ts`, made by
  `scripts/make-stars.py` from d3-celestial, BSD, credited in About), and
  the aurora's glow when the Sky section found a chance. "Facing
  southwest, 12° up" in a status line (screen readers too).
- `orientation.ts` (pure): the browser's alpha/beta/gamma (from north:
  Android's deviceorientationabsolute, iPhone's webkitCompassHeading) to a
  rotation; sky ↔ screen (long side ~60°; the page's own rotation
  counted). Readings are eased (a quarter each) against jitter.
- Both compasses read from **magnetic** north (found on the owner's
  iPhone, 2026-12-03: the app matched the Compass app with "True North"
  off). `declination.ts` turns them to true north: NOAA's World Magnetic
  Model 2025 (public domain, degree 12, no requests), worked out once per
  opening for the place shown (~11° in southern Finland, ~5° in Oslo).
  Valid to late 2029: swap in WMM2030's coefficients then. The tests'
  fake readings are magnetic too (`point()` subtracts Oslo's).
- iPhone asks for the motion sensors only in the tap: `askForMotion()` in
  `sky-view.ts` runs before the camera module loads. Compasses can be
  5–20° off: "☀️ Line up" + a tap on the real sun (or moon) turns the
  drawing by the difference (kept while the page is open). No camera: the
  drawing still follows the phone on a dark background. No compass
  reading in 3 s: says so (the dome is ‹ Back).
- The picture stays on the device (never saved or sent; About says so).
  `camera=(self)` in `public/_headers`' Permissions-Policy. Labels are
  kept and moved (not rebuilt each frame). Numbers (field of view,
  easing) are starting points: the owner tunes on the iPhone.
- Tested in `tests/sky-view.spec.ts` (the dome) and
  `tests/sky-camera.spec.ts` (the maths on its own; the view with a fake
  camera stream and fake compass readings).
