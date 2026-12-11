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

  test('a tap picks the same place as on the real map', async ({ page }) => {
    await openApp(page);
    await waitForMapStill(page);
    await pickPoint(page, 0.4, 0.4);
    await expect(page).toHaveURL(/#at=/);
    const real = new URL(page.url()).hash;

    await page.addInitScript(() => localStorage.setItem('nordic-weather:skin', '"eighties"'));
    await page.goto('/');
    await expect(page.locator('.leaflet-tile-pane canvas.leaflet-tile').first()).toBeVisible();
    await waitForMapStill(page);
    await pickPoint(page, 0.4, 0.4);
    await expect(page).toHaveURL(/#at=/);
    expect(new URL(page.url()).hash).toBe(real);
  });
});
