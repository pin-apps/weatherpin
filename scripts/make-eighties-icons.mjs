// The 1980s skin's pixel icons: every emoji the app shows, drawn as
// 16 × 16 pixels in the old 16-colour palette, written to
// public/skins/1980s/icons.css (imported by 1980s.css, so loaded only while
// the skin is on). The weather symbols and level badges are here, the rest
// in eighties-icons-more.mjs. Each picture replaces an emoji, matched by
// `data-icon`: set by `iconEl()` (src/dom.ts) and the level chip, and on
// every other emoji in the page by src/eighties-emoji.ts.
// Run `node scripts/make-eighties-icons.mjs` after changing a drawing.

import { writeFileSync } from 'node:fs';
import { MORE_ICONS } from './eighties-icons-more.mjs';
import { SIZE, blank, put, recolour } from './eighties-pixels.mjs';

// The palette (as src/retro-map/paint.ts), one letter each.
const COLOURS = {
  k: '#000000',
  w: '#ffffff',
  R: '#9a6759', // light red
  c: '#70a4b2', // cyan
  p: '#6f3d86', // purple
  G: '#588d43', // green
  y: '#b8c76f', // yellow
  o: '#6f4f25', // orange
  g: '#6c6c6c', // grey
  L: '#9ad284', // light green
  b: '#6c5eb5', // light blue
  l: '#959595', // light grey
  r: '#68372b', // red
  B: '#352879', // blue
  n: '#433900', // brown
  d: '#444444', // dark grey
};

const SUN = [
  '.......yy.......',
  '.......yy.......',
  '..y..........y..',
  '...y........y...',
  '......yyyy......',
  '.....ywwyyy.....',
  '....yywyyyyy....',
  'yy..yyyyyyyy..yy',
  'yy..yyyyyyyy..yy',
  '....yyyyyyyy....',
  '.....yyyyyy.....',
  '......yyyy......',
  '...y........y...',
  '..y..........y..',
  '.......yy.......',
  '.......yy.......',
];

const SMALL_SUN = [
  '..........y.....',
  '.......y..y..y..',
  '........yyyy....',
  '......yyyyyyyy..',
  '........yyyy....',
  '.......y.yy..y..',
];

const CLOUD = [
  '......www.......',
  '....wwwwwww.....',
  '..wwwwwwwwwww...',
  '.wwwwwwwwwwwww..',
  'wwwwwwwwwwwwwww.',
  'wwwwwwwwwwwwwww.',
  '.lllllllllllll..',
];
const GREY_CLOUD = recolour(CLOUD, { w: 'l', l: 'g' });

const SMALL_CLOUD = ['...www...', '.wwwwwww.', 'wwwwwwwww', '.lllllll.'];

const RAIN = [
  '................',
  '..c...c...c.....',
  '.c...c...c......',
  '................',
  '....c...c...c...',
  '...c...c...c....',
];

const SHOWER = [
  '.c...c...c......',
  'c...c...c.......',
  '................',
  '...c...c...c....',
  '..c...c...c.....',
];

const SNOW = [
  '................',
  '..w.....w.......',
  '.www...www..w...',
  '..w.....w..www..',
  '............w...',
  '....w.....w.....',
  '...www...www....',
  '....w.....w.....',
];

const BOLT = [
  '................',
  '......yyy.......',
  '..c..yyy...c....',
  '.c..yyyyy.c.....',
  '.......yy.......',
  '....c.yy...c....',
  '...c..y...c.....',
];

/** The rainbow: five bands round a point under the picture. */
function rainbow() {
  const bands = ['p', 'c', 'G', 'y', 'R'];
  return blank().map((row, y) =>
    [...row]
      .map((_, x) => {
        if (y > 12) return '.';
        const band = Math.floor(Math.hypot(x - 7.5, y - 12.5)) - 3;
        return bands[band] ?? '.';
      })
      .join(''),
  );
}

const ICONS = {
  sun: { emoji: ['☀️'], grid: SUN },
  moon: {
    emoji: ['🌙'],
    grid: [
      '................',
      '.....yyyyy......',
      '...yyyyy........',
      '..yyyy..........',
      '..yyy...........',
      '.yyy............',
      '.yyy............',
      '.yyy............',
      '.yyy............',
      '.yyy............',
      '.yyyy...........',
      '..yyyy.......y..',
      '..yyyyyy...yyy..',
      '....yyyyyyyyy...',
      '......yyyyy.....',
      '................',
    ],
  },
  mainlyClear: { emoji: ['🌤️'], grid: put(put(blank(), SUN), SMALL_CLOUD, 7, 11) },
  partlyCloudy: { emoji: ['⛅'], grid: put(put(blank(), SMALL_SUN, 0, 1), CLOUD, 0, 6) },
  cloud: { emoji: ['☁️'], grid: put(blank(), CLOUD, 0, 5) },
  fog: {
    emoji: ['🌫️'],
    grid: [
      '................',
      '................',
      '................',
      '...lllllllllll..',
      '................',
      '.lllllllll.llll.',
      '................',
      '..llll.lllllllll',
      '................',
      '.lllllllllllll..',
      '................',
      '...llllll.llll..',
      '................',
      '.....lllllll....',
      '................',
      '................',
    ],
  },
  shower: { emoji: ['🌦️'], grid: put(put(put(blank(), SMALL_SUN), CLOUD, 0, 4), SHOWER, 1, 11) },
  rain: { emoji: ['🌧️'], grid: put(put(blank(), GREY_CLOUD, 0, 1), RAIN, 0, 9) },
  snow: { emoji: ['🌨️'], grid: put(put(blank(), GREY_CLOUD, 0, 1), SNOW, 0, 8) },
  snowflake: {
    emoji: ['❄️'],
    grid: [
      '................',
      '.......w........',
      '.....w.w.w......',
      '......www.......',
      '..w....w....w...',
      '...w...w...w....',
      '....w..w..w.....',
      '.wwwwwwwwwwwww..',
      '....w..w..w.....',
      '...w...w...w....',
      '..w....w....w...',
      '......www.......',
      '.....w.w.w......',
      '.......w........',
      '................',
      '................',
    ],
  },
  thunder: { emoji: ['⛈️'], grid: put(put(blank(), GREY_CLOUD, 0, 1), BOLT, 0, 8) },
  unknown: {
    emoji: ['❔'],
    grid: put(
      blank(),
      [
        '.....wwwww......',
        '....ww...ww.....',
        '.........ww.....',
        '........ww......',
        '.......ww.......',
        '.......ww.......',
        '................',
        '.......ww.......',
        '.......ww.......',
      ],
      0,
      3,
    ),
  },
  // The level badges (src/journey/levels.ts) that aren't weather icons already.
  drop: {
    emoji: ['💧'],
    grid: [
      '................',
      '.......c........',
      '.......c........',
      '......ccc.......',
      '......ccc.......',
      '.....ccccc......',
      '....ccccccc.....',
      '...cwccccccc....',
      '...cwccccccc....',
      '...ccccccccc....',
      '...ccccccccc....',
      '....ccccccc.....',
      '.....ccccc......',
      '................',
      '................',
      '................',
    ],
  },
  wind: {
    emoji: ['🌬️'],
    grid: [
      '................',
      '................',
      '................',
      '..........ww....',
      '.wwwwwwwww..w...',
      '...........w....',
      '................',
      '.wwwwwwwwwwwww..',
      '................',
      '.wwwwwwwwwww....',
      '............w...',
      '.........www....',
      '................',
      '................',
      '................',
      '................',
    ],
  },
  rainbow: { emoji: ['🌈'], grid: rainbow() },
  tornado: {
    emoji: ['🌪️'],
    grid: [
      '................',
      '................',
      '.llllllllllllll.',
      '..llllllllllll..',
      '...lllllllllll..',
      '....llllllll....',
      '....lllllll.....',
      '.....llllll.....',
      '......lllll.....',
      '......llll......',
      '.......lll......',
      '.......ll.......',
      '........ll......',
      '.........l......',
      '................',
      '................',
    ],
  },
  aurora: {
    emoji: ['🌌'],
    grid: [
      '................',
      '..w.......w.....',
      '................',
      '.......w.......w',
      '................',
      'L..............L',
      'LL...........LLL',
      'GLLL.......LLLGG',
      'GGLLLL...LLLLGG.',
      '.GGGLLLLLLLGGG..',
      '...GGGGGGGGG....',
      '.....GGGGG......',
      '..G..G..G..G..G.',
      '.G..G..G..G..G..',
      '................',
      '................',
    ],
  },
  diamond: {
    emoji: ['💎'],
    grid: [
      '................',
      '................',
      '................',
      '....cwwwwwwc....',
      '...cwccwwccwc...',
      '..cccccccccccc..',
      '...cccccccccc...',
      '....cccccccc....',
      '.....cccccc.....',
      '......cccc......',
      '.......cc.......',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
  },
};

/** The drawing as SVG: one rect per run of a colour in a row. */
function svg(name, grid) {
  if (grid.length !== SIZE || grid.some((row) => row.length !== SIZE)) {
    throw new Error(`${name}: not ${SIZE} × ${SIZE}`);
  }
  const rects = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < SIZE) {
      let end = x + 1;
      while (end < SIZE && row[end] === row[x]) end++;
      if (row[x] !== '.') {
        const fill = COLOURS[row[x]];
        if (!fill) throw new Error(`${name}: no colour "${row[x]}"`);
        rects.push(`<rect x='${x}' y='${y}' width='${end - x}' height='1' fill='${fill}'/>`);
      }
      x = end;
    }
  });
  return (
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${SIZE} ${SIZE}' ` +
    `shape-rendering='crispEdges'>${rects.join('')}</svg>`
  );
}

const dataUrl = (text) =>
  `data:image/svg+xml,${text.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}`;

const EVERY_ICON = { ...ICONS, ...MORE_ICONS };

/** An emoji written with and without its "show as emoji" selector (FE0F). */
const spellings = (emoji) => {
  const bare = emoji.replace(/\uFE0F/g, '');
  return [...new Set([emoji, bare, [...bare].length === 1 ? bare + '\uFE0F' : bare])];
};
const selector = (emoji) => `:root[data-skin='eighties'] [data-icon='${emoji}']`;
const selectors = (icon) => icon.emoji.flatMap(spellings).map(selector);
const all = Object.values(EVERY_ICON).flatMap(selectors);
const duplicate = all.find((one, i) => all.indexOf(one) !== i);
if (duplicate) throw new Error(`drawn twice: ${duplicate}`);

const css = [
  '/* Made by scripts/make-eighties-icons.mjs: edit the drawings there. */',
  '',
  `${all.join(',\n')} {`,
  '  /* The emoji stays for its size, unseen; the pixel picture shows instead. */',
  '  color: transparent !important;',
  '  background: center / contain no-repeat;',
  '  image-rendering: pixelated;',
  '}',
  ...Object.entries(EVERY_ICON).map(
    ([name, icon]) =>
      `\n/* ${name} */\n${selectors(icon).join(',\n')} {\n  background-image: url("${dataUrl(svg(name, icon.grid))}");\n}`,
  ),
  '',
].join('\n');

writeFileSync(new URL('../public/skins/1980s/icons.css', import.meta.url), css);
console.log(`${Object.keys(EVERY_ICON).length} icons → public/skins/1980s/icons.css`);
