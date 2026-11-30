# src/quips/

Notes for this folder, moved from the root CLAUDE.md so they load
only when working here. The root file's rules still apply.

- `src/quip-buttons.ts` + `src/quips/` — "🎲 Weather excuse", "💬 Small
  talk" and "🍃 Weather haiku" in the ⋯ menu, for fun (the card takes its
  icon and title from the button's own text): a card at the top of the panel
  (`card.ts`, one at a time) with a line made from the real weather there
  ("My cat is now a kite. Gusts of 25 mph from SW…"; small talk, in
  Finnish "Jutun juurta", sv/nb "Småprat": one opener about the real
  weather, never a scripted conversation: "Only 7 h 05 min of daylight
  today. Did you manage to see any of it?", temperature, rain and snow,
  light and darkness, tomorrow, the weekend, a beer outside). `facts.ts` works
  out once what's true (gusts, rain soon, thunder, cold, short day,
  tomorrow colder, the weekend…), already formatted; each line in
  `excuses.ts` + `excuses-more.ts` / `small-talk.ts` + `small-talk-more.ts`
  (~120 excuses, ~110 openers) fits when its facts are there, and a few
  always fit. "Another one" goes through all that fit before repeating;
  "Share" sends it with the place's link. The lines hold all four
  languages side by side (`Record<Language, string>`, so a missing one
  won't compile; `check:i18n` checks the placeholders match): they load
  on demand, not in the start-up language files. Nothing asked for or
  saved. The haiku (`haiku.ts`, lines in `haiku-lines.ts`, data only): an
  opening for the light (dawn, day, dusk, night, polar night, midnight
  sun) or the season (by hemisphere; none within 23.5° of the equator),
  then a middle and a closing line from the one weather group that fits
  best (thunder, snow, rain, fog, wind, −10° frost, 28° heat, clear
  night/day, grey), so a poem keeps to one subject; no numbers. English
  and Finnish 5-7-5 (`check:i18n` counts the Finnish syllables), Swedish
  and Norwegian short-long-short. A round shows each middle line once; the
  card keeps a poem's line breaks (a text with `\n`)
- `src/sauna.ts` — easter egg: searching "sauna" offers Saunalahti, Espoo
  ("Sauna Bay"); choosing it adds a sauna report (80 °C, the real sea
  temperature for the dip) above the real weather. Only from that search
  (a link or favourite shows plain weather); kept out of About
- `src/santa.ts` — easter egg like the sauna: searching "Santa",
  "joulupukki", "tomten"… offers Santa's workshop (Rovaniemi, the Arctic
  Circle); choosing it adds a report from the real weather there (sleigh
  conditions from gusts, reindeer visibility from fog/snow, days to
  Christmas Eve). Only from that search; kept out of About. Both reports
  (`sauna-report.ts`, `santa-report.ts`) load on demand (`panel.ts`)
