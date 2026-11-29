// "📍 I was here" (src/journey/checkin.ts, squares.ts): only after My
// location, the points for a new 1 km square in the test weather (rain ×2),
// once per square, a top-up in harsher weather, a rough or far position
// refused, the "My squares" layer, the levels card and its picture, the
// grid maths, Finnish.

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { hereBadges, squareAt, squareBounds, weatherKind } from '../src/journey/squares';
import { chooseLayer, expect, openApp, placeAction, test } from './helpers';

const HOME = { latitude: 59.91, longitude: 10.75 };
const card = (page: Page) => page.locator('.checkin');
const status = (page: Page) => page.locator('.panel__action-status');

async function locate(page: Page) {
  await openApp(page);
  await page.locator('#locate-button').click();
  await expect(page.locator('.current__temp')).toBeVisible();
}

const savedSquares = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('nordic-weather:squares') ?? '{}'));

test.describe('I was here', () => {
  test.use({ permissions: ['geolocation'], geolocation: { ...HOME, accuracy: 30 } });

  test('only for the place you are at, after My location', async ({ page }) => {
    await openApp(page);
    await page.locator('#search-input').fill('Oslo');
    await page.getByRole('listbox', { name: 'Places' }).getByRole('option').first().click();
    await expect(page.locator('.current__temp')).toBeVisible();
    await page.getByRole('button', { name: 'More actions' }).click();
    await expect(page.locator('.panel__checkin')).toBeHidden();
    await page.keyboard.press('Escape');

    await page.locator('#locate-button').click();
    await expect(page.locator('#panel-title')).toHaveText('59.91° N, 10.75° E');
    await page.getByRole('button', { name: 'More actions' }).click();
    await expect(page.locator('.panel__checkin')).toBeVisible();
  });

  test('a new square: points for the rain, then once only', async ({ page }) => {
    await locate(page);
    await placeAction(page, 'I was here');
    await expect(card(page)).toContainText("You're out in it: 5 °C, slight rain");
    await expect(card(page)).toContainText('+6 points: your square no. 1, weather ×2');
    await expect(card(page)).toContainText('Honour system');
    await expect(card(page).locator('.quip__text')).toBeFocused();
    expect(await savedSquares(page)).toEqual({
      version: 1,
      squares: { [squareAt(HOME.latitude, HOME.longitude)]: 'r' },
    });
    const points = () =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('nordic-weather:journey') ?? '{}').points as number,
      );
    await expect.poll(points).toBeGreaterThanOrEqual(6);
    const after = await points();

    // The same square in the same weather: nothing more, and no honour line again.
    await placeAction(page, 'I was here');
    await expect(card(page)).toContainText("You've been here already");
    await expect(card(page)).not.toContainText('Honour system');
    expect(await points()).toBe(after);

    expect(await new AxeBuilder({ page }).include('.checkin').analyze()).toHaveProperty(
      'violations',
      [],
    );
  });

  test('back in harsher weather tops the square up', async ({ page }) => {
    const id = squareAt(HOME.latitude, HOME.longitude);
    await page.addInitScript(
      (square) =>
        localStorage.setItem(
          'nordic-weather:squares',
          JSON.stringify({ version: 1, squares: { [square]: 'c' } }),
        ),
      id,
    );
    await locate(page);
    await placeAction(page, 'I was here');
    await expect(card(page)).toContainText('+3 points: back in harsher weather (×1 → ×2)');
    expect((await savedSquares(page)).squares[id]).toBe('r');
  });

  test('a rough position is refused', async ({ page, context }) => {
    await locate(page);
    await context.setGeolocation({ ...HOME, accuracy: 900 });
    await placeAction(page, 'I was here');
    await expect(status(page)).toHaveText(
      'Your location is too rough (±900 m). Try again outdoors.',
    );
    await expect(card(page)).toHaveCount(0);
    expect(await savedSquares(page)).toEqual({});
  });

  test('moved away from the place shown', async ({ page, context }) => {
    await locate(page);
    await context.setGeolocation({ latitude: 60.17, longitude: 24.94, accuracy: 20 });
    await placeAction(page, 'I was here');
    await expect(status(page)).toHaveText(
      "You're no longer at the place shown. Press My location again.",
    );
    expect(await savedSquares(page)).toEqual({});
  });

  test('My squares on the map, in the levels card and as a picture', async ({ page }) => {
    await locate(page);
    await placeAction(page, 'I was here');
    await expect(card(page)).toBeVisible();

    await chooseLayer(page, 'My squares');
    await expect(page.locator('#squares-button')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.leaflet-overlay-pane canvas')).toBeVisible();
    await chooseLayer(page, 'My squares');
    await expect(page.locator('#squares-button')).toHaveAttribute('aria-pressed', 'false');

    await page.locator('#level-button').click();
    const journey = page.getByRole('dialog', { name: 'Your weather journey' });
    await expect(journey).toContainText('📍 1 square visited');
    const download = page.waitForEvent('download');
    await journey.getByRole('button', { name: '📸 Share my squares' }).click();
    expect((await download).suggestedFilename()).toBe('weatherpin-my-squares.png');
  });
});

test.describe('I was here in Finnish', () => {
  test.use({
    locale: 'fi-FI',
    permissions: ['geolocation'],
    geolocation: { ...HOME, accuracy: 30 },
  });

  test('the card in Finnish', async ({ page }) => {
    await locate(page);
    await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
    await page.locator('#panel-menu').getByRole('button', { name: 'Olin täällä' }).click();
    await expect(card(page)).toContainText('+6 pistettä: ruutusi nro 1, sää ×2');
    await expect(card(page)).toContainText('Kunniasana');
  });
});

test.describe('squares', () => {
  test('about 1 km everywhere, ids back to their corners', () => {
    for (const [lat, lng] of [
      [0.001, 0.001],
      [60.17, 24.94],
      [-33.9, 151.2],
      [70.5, 179.99],
      [12, -180],
    ]) {
      const b = squareBounds(squareAt(lat, lng))!;
      expect(lat).toBeGreaterThanOrEqual(b.south);
      expect(lat).toBeLessThan(b.north);
      const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
      expect(wrapped).toBeGreaterThanOrEqual(b.west - 1e-9);
      expect(wrapped).toBeLessThan(b.east + 1e-9);
      const widthKm = (b.east - b.west) * 111.32 * Math.cos((lat * Math.PI) / 180);
      expect(widthKm).toBeGreaterThan(0.95);
      expect(widthKm).toBeLessThan(1.05);
    }
    expect(squareBounds('nonsense')).toBeUndefined();
  });

  test('the weather kinds and badges', () => {
    expect(weatherKind({ code: 95, temperature: 20 })).toBe('thunder');
    expect(weatherKind({ code: 73, temperature: -5, gusts: 16 })).toBe('snowstorm');
    expect(weatherKind({ code: 3, temperature: 5, gusts: 21 })).toBe('gale');
    expect(weatherKind({ code: 0, temperature: -16 })).toBe('cold');
    expect(weatherKind({ code: 61, temperature: 9, gusts: 5 })).toBe('rain');
    expect(weatherKind({ code: 2, temperature: 12 })).toBe('clear');
    expect(hereBadges({ code: 45, temperature: -21, daylightSeconds: 0 }, 10)).toEqual([
      'hereFrost',
      'hereFog',
      'herePolarNight',
      'squares10',
    ]);
  });
});
