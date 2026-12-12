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
- The grab handle (owner, 2026-11-28 and 2026-12-02): the weather sheet's
  grabber on top of the card (`setUpHandle`). A tap, or a swipe down on it
  or the title bar, lowers the card to its title bar with a summary (the
  flight's progress, or its distance) and fits the whole flight into the
  map it leaves; a tap or a swipe up raises it. Raised again on opening,
  closing and a new launch. Tested in `tests/balloon.spec.ts`
- The 1980s skin (owner, 2026-12-12: the smooth balloon looked modern in
  it): `pixel-balloon.ts` draws the balloon as an old sprite instead, 12 ×
  21 wide pixels (our own drawing, not the old manual's), black outline,
  the four colours in the skin's palette (blue as light blue: the screen's
  blue vanishes on the sea); it bobs a pixel and moves in jumps (~12 a
  second); the trail is square dots edged in black (seen on land and sea);
  the landing spot blinks like the map's cursor. Chosen at launch from the
  skin (`currentSkin()`); styles in `balloon.css`. Tested in
  `tests/balloon.spec.ts`
