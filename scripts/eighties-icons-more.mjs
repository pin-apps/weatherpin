// The 1980s skin's pixel icons for every emoji that isn't a weather symbol
// or a level badge: menus, games, notes, the moon, the advent doors…
// Drawn in the palette letters of make-eighties-icons.mjs (k black, w white,
// R light red, r red, c cyan, p purple, G green, L light green, y yellow,
// o orange, n brown, g grey, d dark grey, l light grey, b light blue,
// B blue; '.' see-through). The skin's background is blue, so a dark
// picture gets a lighter edge.

import { art, blank, distance, mirror, put, shape } from './eighties-pixels.mjs';

// ── Shapes worked out per pixel ─────────────────────────────────────────

/** The moon on the given day of its month (0 new, 0.5 full), as seen from the north. */
function moonPhase(phase) {
  const r = 6.6;
  const turn = Math.cos(2 * Math.PI * phase);
  return shape((x, y) => {
    const dx = x - 7.5;
    const dy = y - 7.5;
    if (dx * dx + dy * dy > r * r) return '';
    const half = Math.sqrt(r * r - dy * dy);
    const lit = phase <= 0.5 ? dx > half * turn : dx < -half * turn;
    return lit ? 'y' : 'g';
  });
}

/** A round face in `skin`, with features laid on top. */
const face = (skin, features) =>
  put(
    shape((x, y) => (distance(x, y) <= 7.3 ? skin : '')),
    features,
  );

/** A medal on a ribbon, in `metal` with a glint of `shine`. */
const place = (metal, shine) =>
  art(
    [
      '.bbb...RRR.',
      '..bbb.RRR..',
      '...bbbRR...',
      '....bRR....',
      '...mmmmm...',
      '..mmmmmmm..',
      '.mmmsmmmmm.',
      '.mmsmmmmmm.',
      '.mmmmmmmmm.',
      '.mmmmmmmmm.',
      '..mmmmmmm..',
      '...mmmmm...',
    ].map((row) => row.replace(/m/g, metal).replace(/s/g, shine)),
  );

const square = (fill, light) =>
  shape((x, y) => {
    if (x < 1 || x > 14 || y < 1 || y > 14) return '';
    return x < 3 || y < 3 ? light : fill;
  });

const triangle = (pointsRight) => {
  const right = shape((x, y) => {
    if (y < 2 || y > 13) return '';
    const reach = Math.min(y - 2, 13 - y) * 2;
    return x >= 4 && x <= 4 + reach ? 'w' : '';
  });
  return pointsRight ? right : mirror(right);
};

/** Concentric rings: the target. */
const target = shape((x, y) => {
  const d = distance(x, y);
  if (d > 7.4) return '';
  return ['R', 'R', 'w', 'w', 'R', 'R', 'w', 'w'][Math.floor(d)] ?? 'w';
});

/** A spiral, two and a half turns. */
const spiral = shape((x, y) => {
  const d = distance(x, y);
  if (d > 7.4) return '';
  const angle = Math.atan2(y - 7.5, x - 7.5) + Math.PI;
  for (let turn = 0; turn < 3; turn++) {
    if (Math.abs(d - 0.45 * (angle + 2 * Math.PI * turn)) < 0.75) return 'c';
  }
  return '';
});

/** The yin and yang. */
const yinYang = shape((x, y) => {
  const dx = x - 7.5;
  const dy = y - 7.5;
  if (Math.hypot(dx, dy) > 7.3) return '';
  const top = Math.hypot(dx, dy + 3.6);
  const bottom = Math.hypot(dx, dy - 3.6);
  if (top < 1.2) return 'k';
  if (bottom < 1.2) return 'w';
  if (top < 3.6) return 'w';
  if (bottom < 3.6) return 'k';
  return dx < 0 ? 'k' : 'w';
});

/** A cog with eight teeth. */
const gear = shape((x, y) => {
  const d = distance(x, y);
  const angle = Math.atan2(y - 7.5, x - 7.5);
  const tooth = Math.cos(8 * angle) > 0.2;
  if (d < 2.2) return '';
  if (d < 5.2 || (tooth && d < 7.4)) return 'l';
  return '';
});

/** The warning triangle with its "!". */
const warning = shape((x, y) => {
  if (y < 1 || y > 14) return '';
  const half = (y - 1) * 0.56;
  if (Math.abs(x - 7.5) > half + 0.3) return '';
  if ((x === 7 || x === 8) && ((y >= 5 && y <= 10) || (y >= 12 && y <= 13))) return 'k';
  return 'y';
});

/** A mountain, with snow on top when `snowy`. */
const mountain = (snowy) =>
  shape((x, y) => {
    if (y < 2 || y > 14) return '';
    const half = (y - 2) * 0.62;
    const dx = x - 7.5;
    if (Math.abs(dx) > half + 0.3) return '';
    if (snowy && y < 6) return 'w';
    return dx < 0 ? 'l' : 'g';
  });

/** Half a sun on the sea's edge. */
const sunrise = shape((x, y) => {
  if (y >= 10) return (y + Math.floor(x / 3)) % 3 === 0 ? 'b' : 'c';
  const d = distance(x, y, 7.5, 10);
  if (d < 5) return 'y';
  if (d < 7.4 && y < 8 && (x + y) % 3 === 0 && d > 6) return 'y';
  return '';
});

// ── Drawings ────────────────────────────────────────────────────────────

const SPEAKER = [
  '....k...',
  '...kl...',
  'kkklll..',
  'klllll..',
  'klllll..',
  'klllll..',
  'kkklll..',
  '...kl...',
  '....k...',
];

const CALENDAR = art([
  '..k.....k...',
  'rrkrrrrrkrrr',
  'RRRRRRRRRRRR',
  'RRRRRRRRRRRR',
  'wwwwwwwwwwww',
  'wkwkwkwkwkww',
  'wwwwwwwwwwww',
  'wkwkwkwkwkww',
  'wwwwwwwwwwww',
  'wkwkwkwkwkww',
  'wwwwwwwwwwww',
  'llllllllllll',
]);

const CAMERA = art([
  '....kkkk.......',
  '.kkkllllkkkkkk.',
  'kllllllllllllk.',
  'kllkkkkklllRlk.',
  'klkkcccckkllll.',
  'klkcbbwwckllll.',
  'klkcbbbwckllll.',
  'klkcbbbbckllll.',
  'klkkcccckkllll.',
  'kllkkkkkllllll.',
  'kllllllllllllk.',
  '.kkkkkkkkkkkk..',
]);

const TRAY = ['l............l', 'l............l', 'llllllllllllll', 'dddddddddddddd'];

const UP_ARROW = [
  '...yy...',
  '..yyyy..',
  '.yyyyyy.',
  'yyyyyyyy',
  '...yy...',
  '...yy...',
  '...yy...',
];

export const MORE_ICONS = {
  // Buttons and arrows
  pause: { emoji: ['⏸'], grid: art(Array(12).fill('wwww..wwww')) },
  play: { emoji: ['▶'], grid: triangle(true) },
  back: { emoji: ['◀'], grid: triangle(false) },
  plus: {
    emoji: ['➕'],
    grid: shape((x, y) =>
      (x >= 6 && x <= 9 && y >= 2 && y <= 13) || (y >= 6 && y <= 9 && x >= 2 && x <= 13) ? 'w' : '',
    ),
  },
  gear: { emoji: ['⚙'], grid: gear },
  warning: { emoji: ['⚠️'], grid: warning },
  pencil: {
    emoji: ['✏️'],
    grid: art([
      '...........RR',
      '..........RRR',
      '.........lRR.',
      '........yyl..',
      '.......yyy...',
      '......yyy....',
      '.....yyy.....',
      '....yyy......',
      '...yyy.......',
      '..oyy........',
      '.ooo.........',
      '.oo..........',
      'k............',
    ]),
  },
  speakerOff: {
    emoji: ['🔇'],
    grid: put(art(SPEAKER), ['.R...R', '..R.R.', '...R..', '..R.R.', '.R...R'], 9, 5),
  },
  speakerOn: {
    emoji: ['🔊'],
    grid: put(
      art(SPEAKER),
      ['...w..', 'w...w.', '.w..w.', '.w..w.', '.w..w.', 'w...w.', '...w..'],
      10,
      4,
    ),
  },
  lock: {
    emoji: ['🔒'],
    grid: art([
      '...llll...',
      '..l....l..',
      '..l....l..',
      '..l....l..',
      'yyyyyyyyyy',
      'yyyyyyyyyy',
      'yyyykkyyyy',
      'yyyykkyyyy',
      'yyyyykyyyy',
      'yyyyyyyyyy',
      'oooooooooo',
    ]),
  },
  inbox: { emoji: ['📥'], grid: put(put(blank(), TRAY, 1, 11), [...UP_ARROW].reverse(), 4, 2) },
  outbox: { emoji: ['📤'], grid: put(put(blank(), TRAY, 1, 11), UP_ARROW, 4, 1) },
  phoneArrow: {
    emoji: ['📲'],
    grid: art([
      '......kkkkkkk',
      '......kcccccd',
      '..y...kcccccd',
      '..yy..kcccccd',
      'yyyyy.kcccccd',
      'yyyyyykcccccd',
      'yyyyy.kcccccd',
      '..yy..kcccccd',
      '..y...kcccccd',
      '......kdddddd',
      '......kddwddd',
      '......kkkkkkk',
    ]),
  },
  speech: {
    emoji: ['💬'],
    grid: art([
      '..wwwwwwwwww..',
      '.wwwwwwwwwwww.',
      'wwwwwwwwwwwwww',
      'wwkkwwkkwwkkww',
      'wwkkwwkkwwkkww',
      'wwwwwwwwwwwwww',
      '.wwwwwwwwwwww.',
      '..wwwwwwwwww..',
      '...www........',
      '..ww..........',
      '.w............',
    ]),
  },
  calendar: { emoji: ['📅', '📆'], grid: CALENDAR },
  camera: { emoji: ['📷'], grid: CAMERA },
  cameraFlash: {
    emoji: ['📸'],
    grid: put(CAMERA, ['y.y.y', '.yyy.', 'yyyyy', '.yyy.', 'y.y.y'], 11, 0),
  },
  pin: {
    emoji: ['📍'],
    grid: art([
      '..RRRR..',
      '.RwRRRR.',
      'RwRRRRRR',
      'RRRRRRRR',
      'RRRRRRRR',
      '.RRRRRR.',
      '..RRRR..',
      '...ll...',
      '...ll...',
      '...ll...',
      '...ll...',
      '...ll...',
      '....l...',
    ]),
  },
  battery: {
    emoji: ['🔋'],
    grid: art([
      '..llll..',
      'llllllll',
      'l......l',
      'lLLLLLLl',
      'lLLLLLLl',
      'lLLLLLLl',
      'lLLLLLLl',
      'lLLLLLLl',
      'lLLLLLLl',
      'lLLLLLLl',
      'lLLLLLLl',
      'llllllll',
    ]),
  },
  wrench: {
    emoji: ['🔧'],
    grid: art([
      '.........l..l',
      '........ll..l',
      '........llll.',
      '.......llll..',
      '......lll....',
      '.....lll.....',
      '....lll......',
      '...lll.......',
      '..lll........',
      '.lll.........',
      'lll..........',
      'll...........',
    ]),
  },
  telescope: {
    emoji: ['🔭'],
    grid: art([
      '...........ww',
      '.........wwww',
      '.......wwwwww',
      '.....wwwwwww.',
      '...lwwwwww...',
      '.llllwww.....',
      'llll..l......',
      'll....l......',
      '.....l.l.....',
      '....l...l....',
      '...l.....l...',
      '..l.......l..',
    ]),
  },
  map: {
    emoji: ['🗺️'],
    grid: art([
      'wwwwlllwwwwlll',
      'wGGwlcclwGGlcl',
      'wGGRlcclwGGlcl',
      'wcRwlRRlRRclcl',
      'wcclRcclwcRlcl',
      'wcclcclRRcRlcl',
      'wGGwcclwwcRlGl',
      'wGGwlGGlwcRlGl',
      'wcclcclwwcclcl',
      'wwwwlllwwwwlll',
    ]),
  },
  compass: {
    emoji: ['🧭'],
    grid: shape((x, y) => {
      const d = distance(x, y);
      if (d > 7.4) return '';
      if (d > 6) return 'l';
      // The needle: red to the north-east, white to the south-west.
      const along = (x - 7.5 - (y - 7.5)) / 2;
      const across = Math.abs((x - 7.5 + (y - 7.5)) / 2);
      if (across < 1.4 - Math.abs(along) * 0.25 && Math.abs(along) < 4.6) {
        return along > 0 ? 'R' : 'k';
      }
      return 'w';
    }),
  },
  globe: {
    emoji: ['🌍'],
    grid: art([
      '.....cccc.....',
      '...ccGGGcccc..',
      '..cGGGGccccGc.',
      '.ccGGGcccGGGGc',
      '.cccGGcccGGGGc',
      'ccccGccccGGGcc',
      'cccccGGcccGGcc',
      'cccccGGGccGccc',
      'ccccGGGGcccccc',
      'cccccGGGGcccGc',
      '.ccccGGGcccGGc',
      '.cccccGGcccGc.',
      '..ccccGcccccc.',
      '...cccccccc...',
      '.....cccc.....',
    ]),
  },

  // Signs and shapes
  yinYang: { emoji: ['☯️'], grid: yinYang },
  target: { emoji: ['🎯'], grid: target },
  cyclone: { emoji: ['🌀'], grid: spiral },
  redSquare: { emoji: ['🟥'], grid: square('R', 'w') },
  yellowSquare: { emoji: ['🟨'], grid: square('y', 'w') },
  greenSquare: { emoji: ['🟩'], grid: square('G', 'L') },
  whiteHeart: {
    emoji: ['🤍'],
    grid: art([
      '.www...www.',
      'wwwww.wwwww',
      'wwwwwwwwwww',
      'wwwwwwwwwww',
      'wwwwwwwwwww',
      '.wwwwwwwww.',
      '..wwwwwww..',
      '...wwwww...',
      '....www....',
      '.....w.....',
    ]),
  },
  zzz: {
    emoji: ['💤'],
    grid: art([
      '.......wwwww',
      '..........w.',
      '.........w..',
      '........w...',
      '.......wwwww',
      '.wwww.......',
      '....w.......',
      '...w........',
      '..w.........',
      '.wwww.......',
      '............',
      'www.........',
      '.w..........',
      'www.........',
    ]),
  },
  dash: {
    emoji: ['💨'],
    grid: art([
      '.........www..',
      '..wwwwwwwwwww.',
      '........wwwww.',
      '..............',
      '.wwwwwwwwwwwww',
      '..........wwww',
      '..............',
      '...wwwwwwwww..',
      '.........www..',
    ]),
  },
  fire: {
    emoji: ['🔥'],
    grid: art([
      '.....R......',
      '.....RR.....',
      '....RRR..R..',
      '...RRRRR.RR.',
      '..RRRRyRRRR.',
      '..RRRyyRRRR.',
      '.RRRyyyyRRRR',
      '.RRRyyyyyRRR',
      'RRRyywwyyRRR',
      'RRRyywwwyyRR',
      'RRyyywwwyyRR',
      '.RRyywwwyyR.',
      '..RRyyyyyR..',
      '...RRRRRR...',
    ]),
  },
  bolt: {
    emoji: ['⚡'],
    grid: art([
      '.......yyyy',
      '......yyyy.',
      '.....yyyy..',
      '....yyyy...',
      '...yyyy....',
      '..yyyyyyyy.',
      '......yyy..',
      '.....yyy...',
      '....yyy....',
      '...yy......',
      '..yy.......',
      '.y.........',
    ]),
  },
  umbrella: {
    emoji: ['☔'],
    grid: art([
      '.c......c....c',
      'c......kc...c.',
      '.....ppppp....',
      '...ppppppppp..',
      '..ppppppppppp.',
      '.ppppppppppppp',
      '.p.ppp.ppp.pp.',
      '.......o......',
      '.c.....o...c..',
      'c......o..c...',
      '.......o......',
      '....o..o......',
      '....oooo......',
    ]),
  },
  thermometer: {
    emoji: ['🌡️'],
    grid: art([
      '..kkk..',
      '.kwwwk.',
      '.kwwwkl',
      '.kwRwk.',
      '.kwRwkl',
      '.kwRwk.',
      '.kwRwkl',
      '.kwRwk.',
      '.kwRwkl',
      '.kwRwk.',
      'kRRRRRk',
      'kRwRRRk',
      'kRRRRRk',
      '.kRRRk.',
      '..kkk..',
    ]),
  },
  iceCube: {
    emoji: ['🧊'],
    grid: art([
      '...wwwwwwwww',
      '..wcccccccbw',
      '.wcccccccbbw',
      'wwwwwwwwwbbw',
      'wcccccccwbbw',
      'wcwwccccwbbw',
      'wcwcccccwbbw',
      'wcccccccwbbw',
      'wcccccccwbw.',
      'wcccccccwbw.',
      'wcccccccww..',
      'wwwwwwwww...',
    ]),
  },

  // The moon month
  newMoon: { emoji: ['🌑'], grid: moonPhase(0) },
  waxingCrescent: { emoji: ['🌒'], grid: moonPhase(0.14) },
  firstQuarter: { emoji: ['🌓'], grid: moonPhase(0.25) },
  waxingGibbous: { emoji: ['🌔'], grid: moonPhase(0.36) },
  fullMoon: { emoji: ['🌕'], grid: moonPhase(0.5) },
  waningGibbous: { emoji: ['🌖'], grid: moonPhase(0.64) },
  lastQuarter: { emoji: ['🌗'], grid: moonPhase(0.75) },
  waningCrescent: { emoji: ['🌘'], grid: moonPhase(0.86) },
  sunFace: {
    emoji: ['🌞'],
    grid: put(
      shape((x, y) => {
        const d = distance(x, y);
        if (d < 5.3) return 'y';
        return d < 7.6 &&
          (x === 7 ||
            x === 8 ||
            y === 7 ||
            y === 8 ||
            Math.abs(x - y) < 1 ||
            Math.abs(x + y - 15) < 1) &&
          d > 6.3
          ? 'y'
          : '';
      }),
      ['', '', '', '', '', '', '......k..k', '', '.....k....k', '......kkkk'],
      0,
      0,
    ),
  },

  // Places and nature
  mountain: { emoji: ['⛰️'], grid: mountain(false) },
  snowyMountain: { emoji: ['🏔️'], grid: mountain(true) },
  sunrise: { emoji: ['🌅'], grid: sunrise },
  wave: {
    emoji: ['🌊'],
    grid: art([
      '......cccc......',
      '....ccccccc.....',
      '...cccwwwccc....',
      '..cccw...wcc....',
      '..ccw.....w.....',
      '.ccc............',
      '.cccc......c....',
      'cccccc....ccc...',
      'ccccccccccccccc.',
      'bbbbbbbbbbbbbbbb',
      'bcbbbbcbbbbbcbbb',
      'bbbbbbbbbbbbbbbb',
    ]),
  },
  volcano: {
    emoji: ['🌋'],
    grid: art([
      '....l.l.l.....',
      '.....lll......',
      '......R.......',
      '.....RRR......',
      '....oRRRo.....',
      '....oRRoo.....',
      '...oooRoooo...',
      '..oooooRoooo..',
      '..ooooooooooo.',
      '.ooooooooooooo',
      'oooooooooooooo',
      'nnnnnnnnnnnnnn',
    ]),
  },
  seedling: {
    emoji: ['🌱'],
    grid: art([
      '.LL.....LL.',
      'LLLL...LLLL',
      'LLLLL.LLLLL',
      '.LLLLGLLLL.',
      '...LLGLL...',
      '.....G.....',
      '.....G.....',
      '.....G.....',
      '..ooooooo..',
      '.ooooooooo.',
    ]),
  },
  leaves: {
    emoji: ['🍃'],
    grid: art([
      '.........GGG..',
      '.......GGLLG..',
      '......GLLLG...',
      '.....GLLGG....',
      '.....GLG......',
      '....G.........',
      '..............',
      '..GGG.........',
      '.GLLLG...w.w.w',
      'GLLLLG........',
      'GLLGG.........',
      'GLG...........',
      'G.............',
    ]),
  },
  beach: {
    emoji: ['🏖️'],
    grid: art([
      '....RRwwRR....',
      '..RRRwwwwRRR..',
      '.RRRRwwwwRRRR.',
      'RRRRRwwwwRRRRR',
      '.......l......',
      '.......l......',
      '......l.......',
      '......l.......',
      '.....l........',
      '.....l........',
      'yyyyyyyyyyyyyy',
      'yyyyyyyyyyyyyy',
    ]),
  },
  desert: {
    emoji: ['🏜️'],
    grid: art([
      '............yy',
      '...........yyy',
      '.....G......y.',
      '....GGG.......',
      '.G..GGG.......',
      '.G..GGG..G....',
      '.GG.GGG..G....',
      '..GGGGG.GG....',
      '....GGGGG.....',
      '....GGG.......',
      '....GGG.......',
      'yyyyyyyyyyyyyy',
      'oyyyyyoyyyyyyo',
    ]),
  },
  hotel: {
    emoji: ['🏨'],
    grid: art([
      '..lllllllll..',
      '..lRlllllRl..',
      '..lRRRRRRRl..',
      '..lRlllllRl..',
      '.lllllllllll.',
      '.lcclcclccll.',
      '.lcclcclccll.',
      '.lllllllllll.',
      '.lcclcclccll.',
      '.lcclcclccll.',
      '.lllllllllll.',
      '.llllkkklllll',
      '.llllkkklllll',
      'ggggggggggggg',
    ]),
  },
  road: {
    emoji: ['🛣️'],
    grid: shape((x, y) => {
      const half = 1.5 + y * 0.4;
      const dx = Math.abs(x - 7.5);
      if (y < 2) return '';
      if (dx > half) return 'G';
      if (dx < 0.6 && y % 4 < 2) return 'w';
      return 'g';
    }),
  },

  // Christmas and celebrations
  tree: {
    emoji: ['🎄'],
    grid: art([
      '.......y.......',
      '......yyy......',
      '.......G.......',
      '......GGG......',
      '.....GGRGG.....',
      '....GGGGGGG....',
      '.....GGGGG.....',
      '....GGGGyGG....',
      '...GGRGGGGGG...',
      '..GGGGGGGGGGG..',
      '....GGGGGGG....',
      '...GGGGGGRGG...',
      '..GGyGGGGGGGG..',
      '.GGGGGGGGGGGGG.',
      '......ooo......',
      '......ooo......',
    ]),
  },
  santa: {
    emoji: ['🎅'],
    grid: art([
      '.........ww...',
      '......rrrrww..',
      '....rrrrrr....',
      '...rrrrrrrr...',
      '..wwwwwwwwww..',
      '..RRRRRRRRRR..',
      '..RkRRRRRRkR..',
      '..RRRRRRRRRR..',
      '.wwwRRwwRRwww.',
      '.wwwwwRRwwwww.',
      '.wwwwwwwwwwww.',
      '..wwwwwwwwww..',
      '...wwwwwwww...',
      '.....wwww.....',
    ]),
  },
  cake: {
    emoji: ['🎂'],
    grid: art([
      '...y..y..y...',
      '...w..w..w...',
      '...w..w..w...',
      '.wwwwwwwwwww.',
      '.RRRRRRRRRRR.',
      '.wwwwwwwwwww.',
      '.RRRRRRRRRRR.',
      '.RRRRRRRRRRR.',
      '.wwwwwwwwwww.',
      'lllllllllllll',
    ]),
  },
  balloon: {
    emoji: ['🎈'],
    grid: art([
      '...RRRR...',
      '.RRRRRRRR.',
      'RRwRRRRRRR',
      'RwRRRRRRRR',
      'RRRRRRRRRR',
      'RRRRRRRRRR',
      '.RRRRRRRR.',
      '..RRRRRR..',
      '....RR....',
      '....l.....',
      '.....l....',
      '....l.....',
      '.....l....',
      '....l.....',
    ]),
  },
  beer: {
    emoji: ['🍺'],
    grid: art([
      '..wwwww.....',
      '.wwwwwwww...',
      'wwwwwwwwww..',
      'kyyyyyyyyk..',
      'kyywyyyyykll',
      'kyywyyyyyk.l',
      'kyywyyyyyk.l',
      'kyywyyyyyk.l',
      'kyyyyyyyykll',
      'kyyyyyyyyk..',
      'kyyyyyyyyk..',
      '.kkkkkkkk...',
    ]),
  },
  medal: {
    emoji: ['🏅'],
    grid: art([
      '.bbb...RRR.',
      '..bbb.RRR..',
      '...bbbRR...',
      '....bRR....',
      '...yyyyy...',
      '..yyyyyyy..',
      '.yyywyyyyy.',
      '.yywyyyyyy.',
      '.yyyyyyyyy.',
      '.yyyyyyyyy.',
      '..yyyyyyy..',
      '...yyyyy...',
    ]),
  },
  // The daily drift's results: gold, silver and bronze, the 🏅's shape.
  gold: { emoji: ['🥇'], grid: place('y', 'w') },
  silver: { emoji: ['🥈'], grid: place('l', 'w') },
  bronze: { emoji: ['🥉'], grid: place('o', 'y') },
  chequeredFlag: {
    emoji: ['🏁'],
    grid: art([
      'lkwkwkwkwkw',
      'lwkwkwkwkwk',
      'lkwkwkwkwkw',
      'lwkwkwkwkwk',
      'lkwkwkwkwkw',
      'lwkwkwkwkwk',
      'l..........',
      'l..........',
      'l..........',
      'l..........',
      'l..........',
      'l..........',
      'l..........',
    ]),
  },
  trophy: {
    emoji: ['🏆'],
    grid: art([
      '.yyyyyyyyyy.',
      'yyyywyyyyyyy',
      'y.yywyyyyy.y',
      'y.yywyyyyy.y',
      '.yyyyyyyyyy.',
      '...yyyyyy...',
      '....yyyy....',
      '.....yy.....',
      '.....yy.....',
      '....yyyy....',
      '...oooooo...',
      '...oooooo...',
    ]),
  },
  gradCap: {
    emoji: ['🎓'],
    grid: art([
      '.......gg.......',
      '.....gkkkkg.....',
      '...gkkkkkkkkg...',
      '.gkkkkkkkkkkkkg.',
      '...gkkkkkkkkg.y.',
      '.....kkggkk...y.',
      '....kkkkkkkk..y.',
      '....kkkkkkkk.yyy',
      '....kkkkkkkk.yyy',
      '.....kkkkkk.....',
    ]),
  },
  backpack: {
    emoji: ['🎒'],
    grid: art([
      '....kkkk....',
      '...k....k...',
      '..RRRRRRRR..',
      '.RRRRRRRRRR.',
      '.RRRRRRRRRR.',
      '.RRrrrrrrRR.',
      '.RRrRRRRrRR.',
      '.RRrRRyRrRR.',
      '.RRrRRRRrRR.',
      '.RRrrrrrrRR.',
      '.RRRRRRRRRR.',
      '.RRRRRRRRRR.',
      '..RRRRRRRR..',
    ]),
  },

  // Games and sports
  gamepad: {
    emoji: ['🎮'],
    grid: art([
      '..llllllllllll..',
      '.llllllllllllll.',
      'lllkllllllllRlll',
      'llkkklllllRllGll',
      'lllklllllllGllll',
      'llllllllllllllll',
      '.llll......llll.',
      '..ll........ll..',
    ]),
  },
  die: {
    emoji: ['🎲'],
    grid: art([
      '.wwwwwwwwwwww.',
      'wwwwwwwwwwwwww',
      'wwkkwwwwwwkkww',
      'wwkkwwwwwwkkww',
      'wwwwwwwwwwwwww',
      'wwwwwwkkwwwwww',
      'wwwwwwkkwwwwww',
      'wwwwwwwwwwwwww',
      'wwkkwwwwwwkkww',
      'wwkkwwwwwwkkww',
      'wwwwwwwwwwwwww',
      'lwwwwwwwwwwwwl',
      '.llllllllllll.',
    ]),
  },
  skis: {
    emoji: ['🎿'],
    grid: art([
      '.R..........R.',
      '.RR........RR.',
      '..R........R..',
      '...R......R...',
      '....w....w....',
      '.....R..R.....',
      '......RR......',
      '......RR......',
      '.....R..R.....',
      '....w....w....',
      '...R......R...',
      '..R........R..',
      '.R..........R.',
      'RR..........RR',
    ]),
  },
  skier: {
    emoji: ['⛷️'],
    grid: art([
      '........ww....',
      '........RR....',
      '.......RRR....',
      '......RRRR.l..',
      '.....R.RR..l..',
      '.......bb...l.',
      '......b..b..l.',
      '.....b....b.l.',
      '....b......bl.',
      'wwwwwwwwwwwwww',
    ]),
  },
  surfer: {
    emoji: ['🏄'],
    grid: art([
      '........RR.....',
      '.......RRRR....',
      '........RR.....',
      '......bbbbbb...',
      '.....b.bbb..b..',
      '.......bbb.....',
      '......b...b....',
      '.....b.....b...',
      '..yyyyyyyyyyyy.',
      '.ccccccccccccccc',
      'cccccccccccccccc',
      'bbbbbbbbbbbbbbbb',
    ]),
  },
  car: {
    emoji: ['🚗'],
    grid: art([
      '....RRRRRR......',
      '...RccRccRR.....',
      '..RcccRcccRR....',
      'RRRRRRRRRRRRRRR.',
      'RyRRRRRRRRRRRRRR',
      'RRRRRRRRRRRRRRRw',
      'RRkkkRRRRRRkkkRR',
      '.klllk....klllk.',
      '..kkk......kkk..',
    ]),
  },

  // Animals
  frog: {
    emoji: ['🐸'],
    grid: art([
      '..www....www..',
      '.wwkkw..wwkkw.',
      '.wwkkwLLwwkkw.',
      'LLwwwLLLLwwwLL',
      'LLLLLLLLLLLLLL',
      'LLLLLLLLLLLLLL',
      'LLkLLLLLLLLkLL',
      'LLLkkkkkkkkLLL',
      'LLLLRRRRRRLLLL',
      '.LLLLLLLLLLLL.',
      '..LLLLLLLLLL..',
    ]),
  },
  snail: {
    emoji: ['🐌'],
    grid: art([
      '.............k.k',
      '.............l.l',
      '...oooo......l.l',
      '.ooyyyyoo....lll',
      'oyyooooyyo...lll',
      'oyoyyyyoyo...lll',
      'oyoyooyoyo...lll',
      'oyoyoyyoyo..llll',
      'oyoyyoyyo..lllll',
      '.oyooyyo..llllll',
      '..oooooollllllll',
      'lllllllllllllll.',
    ]),
  },
  turtle: {
    emoji: ['🐢'],
    grid: art([
      '....GGGGGG......',
      '..GGLGGLGGGG....',
      '.GLGGLGGLGGLG.LL',
      'GGGLGGLGGLGGGLkL',
      'GLGGLGGLGGLGGLLL',
      'GGGGGGGGGGGGGLL.',
      '.LL..LL..LL.LL..',
      '.LL..LL..LL.....',
    ]),
  },
  camel: {
    emoji: ['🐪'],
    grid: art([
      '...........oo.',
      '...oo.....oook',
      '..oooo.oo.ooo.',
      '.oooooooooooo.',
      'oooooooooooo..',
      'ooooooooooo...',
      'o.oooooooo....',
      '..oo.oo.oo....',
      '..o..o..o.....',
      '..o..o..o.....',
      '..o..o..o.....',
      '.oo.oo.oo.....',
    ]).map((row) => row.replace(/o/g, 'R')),
  },

  // Faces and hands
  grin: {
    emoji: ['😄'],
    grid: face('y', [
      '',
      '',
      '',
      '',
      '....k......k....',
      '...k.k....k.k...',
      '',
      '',
      '...kkkkkkkkkk...',
      '...kwwwwwwwwk...',
      '....kRRRRRRk....',
      '.....kkkkkk.....',
    ]),
  },
  shush: {
    emoji: ['🤫'],
    grid: face('y', [
      '',
      '',
      '',
      '',
      '....kk....kk....',
      '....kk....kk....',
      '',
      '.......RR.......',
      '.......RR.......',
      '.....kkRRkk.....',
      '.......RR.......',
      '.......RR.......',
      '.......RR.......',
    ]),
  },
  hotFace: {
    emoji: ['🥵'],
    grid: face('R', [
      '..c.............',
      '.ccc...........c',
      '..c...........cc',
      '...............c',
      '....kk....kk....',
      '....kk....kk....',
      '',
      '',
      '....kkkkkkkk....',
      '.....krrrrk.....',
      '......krrk......',
    ]),
  },
  coldFace: {
    emoji: ['🥶'],
    grid: face('c', [
      '',
      '',
      '',
      '',
      '....kk....kk....',
      '....kk....kk....',
      '',
      '',
      '...kkkkkkkkkk...',
      '...kwkwkwkwkk...',
      '...kkkkkkkkkk...',
      '',
      '',
      '.....w..w..w....',
      '.....w.....w....',
    ]),
  },
  crossedFingers: {
    emoji: ['🤞'],
    grid: art([
      '.......kk.kk..',
      '......kRRkRRk.',
      '......kRkRRk..',
      '.....kRRkRk...',
      '.....kRkRRk...',
      '....kkRRkRk...',
      '...kRkRRRRkk..',
      '...kRRkRRRRRk.',
      '...kRRRRRRRRk.',
      '....kRRRRRRRk.',
      '....kRRRRRRk..',
      '.....kRRRRRk..',
      '.....kRRRRRk..',
    ]),
  },
  sauna: {
    emoji: ['🧖'],
    grid: art([
      '..l...l...l.....',
      '...l...l...l....',
      '..l...l...l.....',
      '................',
      '.....wwwwww.....',
      '....wwwwwwww....',
      '....wRRRRRRw....',
      '....wRkRRkRw....',
      '....wRRRRRRw....',
      '.....RRRRRR.....',
      '......RRRR......',
      '....wwwwwwww....',
      '...wwwwwwwwww...',
      '..wwwwwwwwwwww..',
    ]),
  },

  // What to wear
  tshirt: {
    emoji: ['👕'],
    grid: art([
      '..cccc..cccc..',
      '.ccccckkccccc.',
      'cccccccccccccc',
      'cccccccccccccc',
      '.cc.cccccc.cc.',
      '....cccccc....',
      '....cccccc....',
      '....cccccc....',
      '....cccccc....',
      '....cccccc....',
      '....cccccc....',
    ]),
  },
  coat: {
    emoji: ['🧥'],
    grid: art([
      '...oooRRooo...',
      '..ooooRRoooo..',
      '.oooooRRooooo.',
      'ooooooRRoooooo',
      'oo.ooonnooo.oo',
      'oo.ooonnooo.oo',
      'oo.oooyoooo.oo',
      'oo.ooonnooo.oo',
      'oo.oooyoooo.oo',
      'oo.ooonnooo.oo',
      '...ooonnooo...',
      '...ooonnooo...',
    ]),
  },
  scarf: {
    emoji: ['🧣'],
    grid: art([
      '..RRRRRRRRRR..',
      '.RRwwRRRRwwRR.',
      'RR..........RR',
      'RR..........RR',
      '.RRRRRRRRRRRR.',
      '..RRRRRRRRRR..',
      '.........RRR..',
      '.........wwR..',
      '.........RRR..',
      '.........wwR..',
      '.........RRR..',
      '.........w.w..',
    ]),
  },
  shorts: {
    emoji: ['🩳'],
    grid: art([
      'bbbbbbbbbbbb',
      'wwwwwwwwwwww',
      'bbbbbbbbbbbb',
      'bbbbbbbbbbbb',
      'bbbbbbbbbbbb',
      'bbbbb..bbbbb',
      'bbbbb..bbbbb',
      'bbbbb..bbbbb',
      'bbbb....bbbb',
    ]),
  },
  yarn: {
    emoji: ['🧶'],
    grid: shape((x, y) => {
      if (distance(x, y, 8.5, 7) < 6.3)
        return Math.floor(distance(x, y, 4, 2)) % 3 === 0 ? 'w' : 'R';
      // The loose end
      if (x < 5 && y === 13 - Math.round(Math.sin(x * 1.3))) return 'R';
      return '';
    }),
  },
};
