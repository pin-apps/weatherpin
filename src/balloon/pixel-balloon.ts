// The balloon as an 80s computer's sprite for the 1980s skin: 12 × 21 wide
// pixels (each twice as wide as tall, as the old multicolour sprites),
// hard edges, the skin's palette set by balloon.css. Our own drawing.

/** o outline, c colour, h highlight, r rope, b basket, . nothing. */
export const SPRITE = [
  '....oooo....',
  '..oohhccoo..',
  '.ohhcccccco.',
  '.ohccccccco.',
  'ohhcccccccco',
  'ohccccccccco',
  'ohccccccccco',
  'occcccccccco',
  '.occcccccco.',
  '.occcccccco.',
  '..occcccco..',
  '...occcco...',
  '....occo....',
  '....r..r....',
  '....r..r....',
  '....r..r....',
  '....r..r....',
  '...obbbbo...',
  '...obbbbo...',
  '...obbbbo...',
  '...oooooo...',
];

const PART: Record<string, string> = {
  o: 'line',
  c: 'fill',
  h: 'light',
  r: 'rope',
  b: 'basket',
};

/** Each pixel is 4 × 2 screen pixels. */
export const SPRITE_WIDTH = SPRITE[0].length * 4;
export const SPRITE_HEIGHT = SPRITE.length * 2;

/** The sprite as SVG: one rect per run of the same part in a row. */
export function pixelBalloonSvg(): string {
  const rects: string[] = [];
  SPRITE.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const part = PART[row[x]];
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end++;
      if (part) {
        rects.push(
          `<rect class="pixel-balloon__${part}" x="${x * 2}" y="${y}" width="${(end - x) * 2}" height="1"/>`,
        );
      }
      x = end;
    }
  });
  return (
    `<svg class="pixel-balloon" viewBox="0 0 ${SPRITE[0].length * 2} ${SPRITE.length}" ` +
    `width="${SPRITE_WIDTH}" height="${SPRITE_HEIGHT}" shape-rendering="crispEdges" ` +
    `aria-hidden="true" focusable="false">${rects.join('')}</svg>`
  );
}
