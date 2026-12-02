// "📍 I was here" (src/journey/checkin.ts, squares.ts): the card asks
// first, previews the square (map, weather, points) and saves only on
// Record; once per square, a top-up in harsher weather, a rough position,
// a place away from the one shown, the "My squares" layer, the levels card
// and its picture, the grid maths, Finnish.

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { hereBadges, squareAt, squareBounds, weatherKind } from '../src/journey/squares';
import { chooseLayer, expect, openApp, placeAction, test } from './helpers';

const HOME = { latitude: 59.91, longitude: 10.75 };
const card = (page: Page) => page.getByRole('dialog', { name: 'I was here' });

async function openCard(page: Page) {
  await openApp(page);
  await page.locator('#search-input').fill('Oslo');
  await page.getByRole('listbox', { name: 'Places' }).getByRole('option').first().click();
  await expect(page.locator('.current__temp')).toBeVisible();
  await placeAction(page, 'I was here');
  await expect(card(page)).toBeVisible();
}

const savedSquares = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('nordic-weather:squares') ?? '{}'));

/** Counts forecast requests from now on. */
function countForecasts(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.url().includes('api.open-meteo.com/v1/forecast')) count++;
  });
  return () => count;
}

test.describe('I was here', () => {
  test.use({ permissions: ['geolocation'], geolocation: { ...HOME, accuracy: 30 } });

  test('asks first, previews, records only on Record', async ({ page }) => {
    await openCard(page);
    // Step 1: says what happens; no position used yet.
    await expect(card(page)).toContainText('Your location is used once, now');
    await expect(card(page)).toContainText('📍 0 squares visited');
    await expect(card(page)).toContainText('layers button');
    expect(await new AxeBuilder({ page }).include('#checkin').analyze()).toHaveProperty(
      'violations',
      [],
    );

    // Step 2: the map, the weather and the points; nothing saved.
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page).locator('.checkin__weather')).toContainText('5 °C, slight rain');
    await expect(card(page).locator('.checkin__map .leaflet-tile-pane')).toBeAttached();
    await expect(card(page)).toContainText('New square: +6 points (weather ×2)');
    expect(await savedSquares(page)).toEqual({});
    expect(await new AxeBuilder({ page }).include('#checkin').analyze()).toHaveProperty(
      'violations',
      [],
    );

    // Step 3: saved, points, the honour line, the layers hint.
    await card(page).getByRole('button', { name: 'Record this square' }).click();
    await expect(card(page)).toContainText('+6 points: your square no. 1, weather ×2');
    // The points big, the fun screens' result box; the sentence once.
    await expect(card(page).locator('.fun-result__value')).toHaveText('+6');
    await expect(card(page).locator('.checkin__points')).toHaveText(
      '+6 points: your square no. 1, weather ×2',
    );
    await expect(card(page)).toContainText('Honour system');
    // The totals apart from this check-in's points: the squares' own and the level's.
    await expect(card(page).locator('.checkin__tally')).toHaveText(
      /^1 square: 6 points · .+: \d+ points in total$/,
    );
    expect(await savedSquares(page)).toEqual({
      version: 1,
      squares: { [squareAt(HOME.latitude, HOME.longitude)]: 'r' },
    });
    await expect
      .poll(() =>
        page.evaluate(
          () => JSON.parse(localStorage.getItem('nordic-weather:journey') ?? '{}').points as number,
        ),
      )
      .toBeGreaterThanOrEqual(6);

    // Share: a picture of this check-in (the map, the weather, the points).
    const download = page.waitForEvent('download');
    await card(page).getByRole('button', { name: '📸 Share' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('weatherpin-i-was-here.png');
    await test
      .info()
      .attach('this check-in', { path: await file.path(), contentType: 'image/png' });

    // "Show my squares" closes the card and turns the layer on.
    await card(page).getByRole('button', { name: '🗺️ Show my squares' }).click();
    await expect(card(page)).toBeHidden();
    await expect(page.locator('#squares-button')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.leaflet-overlay-pane canvas')).toBeVisible();

    // Again in the same weather: nothing more to get.
    await placeAction(page, 'I was here');
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page)).toContainText("You've been here already");
  });

  test('Cancel and Escape save nothing', async ({ page }) => {
    await openCard(page);
    await card(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(card(page)).toBeHidden();
    await placeAction(page, 'I was here');
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page)).toContainText('New square');
    await page.keyboard.press('Escape');
    await expect(card(page)).toBeHidden();
    expect(await savedSquares(page)).toEqual({});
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
    await openCard(page);
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page)).toContainText(
      'Visited before in milder weather: +3 points now (×1 → ×2)',
    );
    await card(page).getByRole('button', { name: 'Record this square' }).click();
    await expect(card(page)).toContainText('+3 points: back in harsher weather (×1 → ×2)');
    expect((await savedSquares(page)).squares[id]).toBe('r');
  });

  test('a rough position: Try again', async ({ page, context }) => {
    await context.setGeolocation({ ...HOME, accuracy: 900 });
    await openCard(page);
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page)).toContainText(
      'Your location is too rough (±900 m). Try again outdoors.',
    );
    await expect(card(page).locator('.checkin__map')).toBeVisible();
    await context.setGeolocation({ ...HOME, accuracy: 20 });
    await card(page).getByRole('button', { name: 'Try again' }).click();
    await expect(card(page)).toContainText('New square');
    expect(await savedSquares(page)).toEqual({});
  });

  test('away from the place shown: its own weather, one request', async ({ page, context }) => {
    await context.setGeolocation({ latitude: 60.17, longitude: 24.94, accuracy: 20 });
    await openCard(page);
    const forecasts = countForecasts(page);
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page)).toContainText('New square');
    expect(forecasts()).toBe(1);
  });

  test('fits the screen', { tag: '@layout' }, async ({ page }) => {
    await openCard(page);
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await expect(card(page)).toContainText('New square');
    const box = (await card(page).boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
    await expect(card(page).getByRole('button', { name: 'Record this square' })).toBeInViewport();
  });

  test('from the levels card, with a picture of the squares', async ({ page }) => {
    await openApp(page);
    await page.locator('#level-button').click();
    const journey = page.getByRole('dialog', { name: 'Your weather journey' });
    await expect(journey).toContainText('📍 0 squares visited');
    await journey.getByRole('button', { name: '📍 Check in now' }).click();
    await expect(card(page)).toBeVisible();
    await card(page).getByRole('button', { name: '📍 Find my square' }).click();
    await card(page).getByRole('button', { name: 'Record this square' }).click();
    await card(page).getByRole('button', { name: 'Close' }).last().click();

    await page.locator('#level-button').click();
    await expect(journey).toContainText('📍 1 square visited');
    // The picture has the map behind the squares: a few tiles, once.
    let tiles = 0;
    page.on('request', (request) => {
      if (request.url().startsWith('https://tile.openstreetmap.org/')) tiles++;
    });
    const download = page.waitForEvent('download');
    await journey.getByRole('button', { name: '📸 Share my squares' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('weatherpin-my-squares.png');
    expect(tiles).toBeGreaterThan(0);
    expect(tiles).toBeLessThanOrEqual(30);
    await test.info().attach('my squares', { path: await file.path(), contentType: 'image/png' });
  });

  test('My squares layer on and off', async ({ page }) => {
    await openApp(page);
    await chooseLayer(page, 'My squares');
    await expect(page.locator('#squares-button')).toHaveAttribute('aria-pressed', 'true');
    await chooseLayer(page, 'My squares');
    await expect(page.locator('#squares-button')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('deleting my squares', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(
        'nordic-weather:squares',
        JSON.stringify({ version: 1, squares: { '6656:598': 'r', '6656:599': 't' } }),
      );
      localStorage.setItem(
        'nordic-weather:journey',
        JSON.stringify({ points: 40, badges: ['hereThunder'], reachedId: 'cloud' }),
      );
    });
  });

  const journeyPoints = (page: Page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('nordic-weather:journey')!).points);

  test('from the levels card: squares go, points and badges stay', async ({ page }) => {
    await openApp(page);
    await page.locator('#level-button').click();
    const journey = page.getByRole('dialog', { name: 'Your weather journey' });
    await expect(journey).toContainText('📍 2 squares visited');
    // Cancelled first: nothing deleted.
    page.once('dialog', (dialog) => void dialog.dismiss());
    await journey.getByRole('button', { name: 'Delete my squares' }).click();
    await expect(journey).toContainText('📍 2 squares visited');
    page.once('dialog', (dialog) => void dialog.accept());
    await journey.getByRole('button', { name: 'Delete my squares' }).click();
    await expect(journey).toContainText('📍 0 squares visited');
    await expect(journey.getByRole('button', { name: 'Delete my squares' })).toHaveCount(0);
    expect(await savedSquares(page)).toEqual({});
    expect(await journeyPoints(page)).toBeGreaterThanOrEqual(40);
  });

  test('from Settings, only while there are squares', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Settings' });
    page.once('dialog', (dialog) => void dialog.accept());
    await settings.getByRole('button', { name: 'Delete my squares' }).click();
    await expect(settings).toContainText('Your squares were deleted.');
    await expect(settings.getByRole('button', { name: 'Delete my squares' })).toBeHidden();
    expect(await savedSquares(page)).toEqual({});
    expect(await journeyPoints(page)).toBeGreaterThanOrEqual(40);
    // Everything else kept: the app wasn't reset.
    await expect(settings.getByRole('button', { name: 'Clear saved data' })).toBeVisible();
  });
});

test.describe('Settings buttons in Finnish', () => {
  test.use({ locale: 'fi-FI' });

  test('room between the delete buttons', { tag: '@layout' }, async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'nordic-weather:squares',
        JSON.stringify({ version: 1, squares: { '1:1': 'r' } }),
      ),
    );
    await openApp(page);
    await page.getByRole('button', { name: 'Asetukset' }).click();
    const settings = page.getByRole('dialog', { name: 'Asetukset' });
    const boxes = [];
    for (const name of [
      'Poista ruutuni',
      'Poista tallennetut tiedot',
      '📤 Vie tietoni',
      '📥 Tuo tiedot',
    ]) {
      const button = settings.getByRole('button', { name });
      await button.scrollIntoViewIfNeeded();
      boxes.push((await button.boundingBox())!);
    }
    // Any two buttons: apart by at least 8 px one way or the other.
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, b] = [boxes[i], boxes[j]];
        const apart = Math.max(
          b.x - (a.x + a.width),
          a.x - (b.x + b.width),
          b.y - (a.y + a.height),
          a.y - (b.y + b.height),
        );
        expect(apart, `buttons ${i} and ${j}`).toBeGreaterThanOrEqual(7.5);
      }
  });
});

test.describe('I was here in Finnish', () => {
  test.use({
    locale: 'fi-FI',
    permissions: ['geolocation'],
    geolocation: { ...HOME, accuracy: 30 },
  });

  test('the card in Finnish', async ({ page }) => {
    await openApp(page);
    await page.locator('#search-input').fill('Oslo');
    await page.getByRole('listbox').getByRole('option').first().click();
    await expect(page.locator('.current__temp')).toBeVisible();
    await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
    await page.locator('#panel-menu').getByRole('button', { name: 'Olin täällä' }).click();
    const finnish = page.getByRole('dialog', { name: 'Olin täällä' });
    await expect(finnish).toContainText('Sijaintiasi käytetään kerran, nyt');
    await finnish.getByRole('button', { name: '📍 Etsi ruutuni' }).click();
    await expect(finnish).toContainText('Uusi ruutu: +6 pistettä (sää ×2)');
    await finnish.getByRole('button', { name: 'Tallenna tämä ruutu' }).click();
    await expect(finnish).toContainText('Kunniasana');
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
