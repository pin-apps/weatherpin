# src/balloon/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/balloon/` — "🎈 Launch a balloon" in the ⋯ menu (loaded on demand, its
  CSS too, `balloon.css`;
  main.ts passes the map and the place name lookup in): a balloon from the
  place shown rides the forecast winds at a height (low 850 hPa ≈ 1.5 km,
  middle 700 ≈ 3 km, high 500 ≈ 5.5 km) for up to 5 days, worked out at
  once (`flight.ts`: hour by hour; brought down by thunder below, heavy
  snow or rain, or torn by 60 m/s), then drawn on the map in ~15 s (at
  once with reduced motion; Pause/tap the balloon, Skip to the end) with
  the weather up there and below. `winds.ts`: one Open-Meteo request per
  point (`hourly=wind_speed_500hPa,…`, UTC), a new one ~350 km on (30 at
  most a flight), cached 10 min; the launch place's asks all three heights
  (their winds now on the launch card). The card is a `<dialog id="balloon"
class="quiz balloon">` (the quiz card's look and place). Result: distance
  (km, or miles with °F or mph), time in the air, top speed, how it ended,
  where it landed (Nominatim), best flight; "Share result" = text + a link
  `#balloon=1.6017,2494.2026111513.500.red.120.landed.<path>.<name>`
  (`link.ts`: launch place in centidegrees, UTC hour, height, colour,
  hours, ending, a point every 3 h as base64url centidegree steps, the
  optional name, 20 characters; distances always from that path; odd or
  impossible links ignored). Opening one replays it (no winds asked) with
  "Launch from … too". Sound (`sound.ts`, off until 🔇/🔊 beside × turns
  it on): the burner at launch, wind growing with the speed, rain hiss and
  thunder from the weather below, a bump on landing, a rumble for a storm
  ending, a pop when torn; quiet while paused or closed. Saved:
  `nordic-weather:balloon` (name, colour, best km, sound on; in About's
  privacy text). Texts side by side in `texts.ts`
