// The 1980s skin's game map (src/retro-map/): OSM's tiles repainted in the
// old palette while the skin is on; the same places under a tap.
import { expect, test, openApp, openSettings, pickPoint, waitForMapStill } from './helpers';
import { PALETTE, retroColour } from '../src/retro-map/paint';

const hex = (colour: string) => {
  const value = Number.parseInt(colour.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255] as const;
};
const colour = (osm: string, zoom: number) => retroColour(...hex(osm), zoom);

test.describe('the 1980s game map', () => {
  test("OSM's colours by what they mean: sea, land, wood, roads, towns", () => {
    expect(colour('#aad3df', 5)).toBe('blue');
    expect(colour('#f2efe9', 5)).toBe('lightGreen');
    expect(colour('#add19e', 10)).toBe('green');
    expect(colour('#e892a2', 12)).toBe('lightRed');
    expect(colour('#f7fabf', 12)).toBe('yellow');
    // Grey built-up areas close in; far out grey is smudged names: land.
    expect(colour('#d9d9d9', 12)).toBe('lightGrey');
    expect(colour('#d9d9d9', 5)).toBe('lightGreen');
    expect(colour('#222222', 12)).toBe('black');
    expect(Object.keys(PALETTE)).toHaveLength(16);
  });

  test('repainted while the skin is on, the real map again after', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('nordic-weather:skin', '"eighties"'));
    await openApp(page);
    const tiles = page.locator('.leaflet-tile-pane .leaflet-tile');
    await expect(tiles.first()).toBeVisible();
    await expect(page.locator('.leaflet-tile-pane img.leaflet-tile')).toHaveCount(0);
    // Painted in the palette: a pixel of the test tile, repainted.
    const painted = await page
      .locator('.leaflet-tile-pane canvas.leaflet-tile-loaded')
      .first()
      .evaluate((canvas: HTMLCanvasElement) => [
        ...canvas.getContext('2d')!.getImageData(128, 128, 1, 1).data.slice(0, 3),
      ]);
    expect(Object.values(PALETTE).map((rgb) => rgb.join())).toContain(painted.join());

    const settings = await openSettings(page);
    await settings.getByRole('button', { name: 'Classic' }).click();
    await expect(page.locator('.leaflet-tile-pane img.leaflet-tile').first()).toBeVisible();
    await expect(page.locator('.leaflet-tile-pane canvas.leaflet-tile')).toHaveCount(0);
  });

  test('the same tiles in the same places, so a tap picks the same place', async ({ page }) => {
    // Compared on one page: the skin's wider letters change the panel's size
    // and so the map's view, so the same spot on screen after a reload is
    // another place (a tap "landed elsewhere" in WebKit, 2026-12-12).
    await page.addInitScript(() => localStorage.setItem('nordic-weather:skin', '"eighties"'));
    await openApp(page);
    // Taps reach the map through the painted tiles.
    await waitForMapStill(page);
    await pickPoint(page, 0.4, 0.4);
    await expect(page).toHaveURL(/#at=/);
    await waitForMapStill(page);
    const boxes = (selector: string) =>
      page.locator(selector).evaluateAll((tiles) =>
        tiles
          .map((tile) => tile.getBoundingClientRect())
          // On screen only: Leaflet keeps a different few just off it.
          .filter((box) => box.right > 0 && box.bottom > 0)
          .filter((box) => box.left < innerWidth && box.top < innerHeight)
          .map(({ x, y, width, height }) => [x, y, width, height].map(Math.round).join())
          .sort(),
      );
    const painted = await boxes('.leaflet-tile-pane canvas.leaflet-tile-loaded');
    expect(painted.length).toBeGreaterThan(0);

    const settings = await openSettings(page);
    await settings.getByRole('button', { name: 'Classic' }).click();
    await expect(page.locator('.leaflet-tile-pane canvas.leaflet-tile')).toHaveCount(0);
    await expect
      .poll(async () => {
        const real = await boxes('.leaflet-tile-pane img.leaflet-tile-loaded');
        return painted.filter((box) => !real.includes(box));
      })
      .toEqual([]);
  });
});

test.describe('the 1980s skin fits', () => {
  test(
    'its wide letters: no sideways scrolling, the 7 days in their columns',
    { tag: '@layout' },
    async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('nordic-weather:skin', '"eighties"'));
      await openApp(page);
      await pickPoint(page);
      await expect(page.locator('.daily__row').first()).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.fonts.check('8px "Press Start 2P"')))
        .toBe(true);
      const fit = await page.evaluate(() => {
        const body = document.querySelector('.panel__body')!;
        const clashes = [...document.querySelectorAll('.daily__row')].flatMap((row) => {
          const cells = [...row.children]
            .filter((cell) => !cell.classList.contains('visually-hidden'))
            .map((cell) => cell.getBoundingClientRect());
          return cells.slice(1).flatMap((cell, i) => {
            const before = cells[i];
            return cell.width && before.width && before.right > cell.left + 1
              ? [`${row.textContent}: column ${i}`]
              : [];
          });
        });
        return { sideways: body.scrollWidth - body.clientWidth, clashes };
      });
      expect(fit).toEqual({ sideways: 0, clashes: [] });
    },
  );
});
