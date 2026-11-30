# src/places/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/places/geocoding.ts` — Open-Meteo geocoding request, place helpers
- `src/places/reverse.ts` — (loaded on the first tap, start-up size) the name of a tapped point from Nominatim
  ("Espoo, Finland"), spaced 1 s apart, cached; a name in another script
  (北京市) gives way to its name in the app's language, English or
  `int_name` (`namedetails=1`), else just the country; `main.ts` sets it on the
  point and the panel, page title and address follow
- `src/places/random-place.ts` + `land-mask.ts` — "Random place" under the
  search box: a random point on land (equal area, 75° N to 60° S) from a
  rough 0.5° land map (`scripts/make-land-mask.py`, Natural Earth, public
  domain); loaded only when pressed
- `src/places/same-place.ts` — when two points count as the same place
