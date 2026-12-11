// The 1980s skin's map: an OpenStreetMap tile repainted as a home
// computer's game map. The tile is shrunk to 32 × 64 (each pixel twice as
// wide as tall, as in the old multicolour modes) and every pixel becomes one
// of the 16 colours of the era's palette, picked by what OSM's colour means
// (sea, land, forest, town, road…), not merely the nearest colour.

/** The palette (the widely used "Pepto" measurement of the real chip). */
export const PALETTE = {
  black: [0x00, 0x00, 0x00],
  white: [0xff, 0xff, 0xff],
  red: [0x68, 0x37, 0x2b],
  cyan: [0x70, 0xa4, 0xb2],
  purple: [0x6f, 0x3d, 0x86],
  green: [0x58, 0x8d, 0x43],
  blue: [0x35, 0x28, 0x79],
  yellow: [0xb8, 0xc7, 0x6f],
  orange: [0x6f, 0x4f, 0x25],
  brown: [0x43, 0x39, 0x00],
  lightRed: [0x9a, 0x67, 0x59],
  darkGrey: [0x44, 0x44, 0x44],
  grey: [0x6c, 0x6c, 0x6c],
  lightGreen: [0x9a, 0xd2, 0x84],
  lightBlue: [0x6c, 0x5e, 0xb5],
  lightGrey: [0x95, 0x95, 0x95],
} as const;

type Colour = keyof typeof PALETTE;

/** Columns and rows of the shrunk tile. */
export const COLUMNS = 32;
export const ROWS = 64;

/** Below this zoom grey is mostly label text: it stays land. */
const TOWN_ZOOM = 9;

/** The palette colour for one of OSM's (averaged) colours. */
export function retroColour(r: number, g: number, b: number, zoom: number): Colour {
  const light = (r + g + b) / 3;
  const spread = Math.max(r, g, b) - Math.min(r, g, b);
  const close = zoom >= TOWN_ZOOM;
  // Labels, borders and outlines (far out: smudged names, so land).
  if (light < 140 && spread < 40) return close ? (light < 90 ? 'black' : 'darkGrey') : 'lightGreen';
  // Water: OSM's pale blue (#aad3df), its rivers and lakes.
  if (b > r + 18 && b >= g - 6) return 'blue';
  // Woods and parks (#add19e, #c8facc): clearly greener than red and blue.
  if (g > r + 12 && g > b + 8) return light < 190 ? 'green' : 'lightGreen';
  // Main roads: orange, pink and red lines.
  if (r > g + 28 && r > b + 28) return 'lightRed';
  // Yellow roads, sand, farmland.
  if (r > b + 30 && g > b + 22) return 'yellow';
  // Towns: OSM's grey built-up areas.
  if (spread < 14 && light < 228) return close ? 'lightGrey' : 'lightGreen';
  // Glaciers and snow (#ddecec): white, with a cool tint.
  if (b > r + 6 && light > 215) return 'white';
  // Everything else is open land.
  return 'lightGreen';
}

/** Repaints shrunk RGBA pixels of a tile at this zoom in place. */
export function repaint(pixels: Uint8ClampedArray, zoom: number): void {
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = PALETTE[retroColour(pixels[i], pixels[i + 1], pixels[i + 2], zoom)];
    pixels[i] = r;
    pixels[i + 1] = g;
    pixels[i + 2] = b;
    pixels[i + 3] = 255;
  }
}
