// Drawing helpers for the 1980s skin's 16 × 16 pixel icons
// (make-eighties-icons.mjs, eighties-icons-more.mjs). A drawing is 16 rows
// of 16 palette letters; '.' is see-through.

export const SIZE = 16;

export const blank = () => Array.from({ length: SIZE }, () => '.'.repeat(SIZE));

/** Lays `layer` (rows of letters, '.' see-through) on `grid` at x, y. */
export function put(grid, layer, x = 0, y = 0) {
  return grid.map((row, r) => {
    const line = layer[r - y];
    if (line === undefined) return row;
    return [...row]
      .map((cell, col) => ((line[col - x] ?? '.') !== '.' ? line[col - x] : cell))
      .join('');
  });
}

/** Swaps letters: a white cloud made grey. */
export const recolour = (layer, swaps) =>
  layer.map((row) => [...row].map((cell) => swaps[cell] ?? cell).join(''));

/** A smaller drawing, centred on the 16 × 16 grid. */
export function art(rows) {
  const width = Math.max(...rows.map((row) => row.length));
  if (width > SIZE || rows.length > SIZE) throw new Error(`too big: ${rows[0]}`);
  const even = rows.map((row) => row.padEnd(width, '.'));
  return put(blank(), even, Math.floor((SIZE - width) / 2), Math.floor((SIZE - rows.length) / 2));
}

/** A drawing worked out per pixel: `paint(x, y)` gives a letter or nothing. */
export const shape = (paint) =>
  blank().map((row, y) => [...row].map((_, x) => paint(x, y) || '.').join(''));

/** Distance from the grid's centre (or cx, cy). */
export const distance = (x, y, cx = 7.5, cy = 7.5) => Math.hypot(x - cx, y - cy);

/** Mirrored left to right. */
export const mirror = (grid) => grid.map((row) => [...row].reverse().join(''));
