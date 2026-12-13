// Links that open a feature (src/feature-link.ts), used by the guide pages:
// #ski-wax and #past-weather open that card for the start place, else the
// link's own place (#ski-wax&at=…&name=…), else after the first place picked; #radar turns the radar on.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { expect, openApp, pickPoint, test } from './helpers';

const hint = (page: Page) => page.locator('#locate-message');
const skiWax = (page: Page) => page.getByRole('region', { name: 'Ski wax' });
const pastWeather = (page: Page) => page.getByRole('dialog', { name: 'Weather on a day' });

async function withStartPlace(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      'nordic-weather:start-place',
      JSON.stringify({ version: 1, place: { lat: 60.17, lng: 24.94, name: 'Helsinki' } }),
    ),
  );
}

/** 20 cm of snow on the ground: something to ski on. */
async function withSnow(page: Page) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
    const forecast = forecastFixture();
    forecast.current.snow_depth = 0.2;
    return route.fulfill({ json: forecast });
  });
}

test.describe('links that open a feature', () => {
  test('#ski-wax opens the start place’s ski wax', async ({ page }) => {
    await withStartPlace(page);
    await withSnow(page);
    await page.goto('/#ski-wax');
    await expect(skiWax(page)).toBeVisible();
    await expect(page).toHaveURL(/#at=60\.17,24\.94/);
    await expect(hint(page)).toBeHidden();
  });

  test('#ski-wax with no start place: a hint, then the ski wax of the place tapped', async ({
    page,
  }) => {
    await withSnow(page);
    await page.goto('/#ski-wax');
    await expect(hint(page)).toHaveText('Tap a place with snow on the map for its ski wax.');
    // The address is the plain map's again.
    await expect.poll(() => new URL(page.url()).hash).toBe('');
    await pickPoint(page);
    await expect(skiWax(page)).toBeVisible();
    await expect(hint(page)).toBeHidden();
  });

  test('#ski-wax with a place in the link and no start place: that place’s ski wax', async ({
    page,
  }) => {
    await withSnow(page);
    await page.goto('/#ski-wax&at=67.80,24.81&name=Levi');
    await expect(skiWax(page)).toBeVisible();
    await expect(page).toHaveURL(/#at=67\.8,24\.81&name=Levi$/);
    await expect(hint(page)).toBeHidden();
  });

  test('the start place wins over the link’s place', async ({ page }) => {
    await withStartPlace(page);
    await page.goto('/#past-weather&at=59.91,10.75&name=Oslo');
    await expect(pastWeather(page)).toBeVisible();
    await expect(page).toHaveURL(/#at=60\.17,24\.94/);
  });

  test('#past-weather with a place in the link opens for it', async ({ page }) => {
    await page.goto('/#past-weather&at=59.91,10.75&name=Oslo');
    await expect(pastWeather(page)).toBeVisible();
    await expect(page).toHaveURL(/#at=59\.91,10\.75&name=Oslo$/);
  });

  test('#ski-wax at a place with no snow says so', async ({ page }) => {
    await page.goto('/#ski-wax');
    await expect(hint(page)).toBeVisible();
    await pickPoint(page);
    await expect(hint(page)).toHaveText('No snow to ski on here now. Try a place with snow.');
    await expect(skiWax(page)).toHaveCount(0);
  });

  test('#past-weather opens Weather on a day for the start place', async ({ page }) => {
    await withStartPlace(page);
    await page.goto('/#past-weather');
    await expect(pastWeather(page)).toBeVisible();
    await expect(page).toHaveURL(/#at=60\.17,24\.94/);
  });

  test('#past-weather with no start place opens after a tap', async ({ page }) => {
    await page.goto('/#past-weather');
    await expect(hint(page)).toHaveText('Tap a place on the map for its weather on any day.');
    await pickPoint(page);
    await expect(pastWeather(page)).toBeVisible();
  });

  test('#radar turns the rain radar on', async ({ page }) => {
    await page.goto('/#radar');
    await expect(page.locator('#radar-button')).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => new URL(page.url()).hash).toBe('');
  });

  test('the plain map: no hint, nothing opens', async ({ page }) => {
    await withStartPlace(page);
    await withSnow(page);
    await openApp(page);
    await expect(page.locator('.current__temp')).toBeVisible();
    await expect(hint(page)).toBeHidden();
    await expect(skiWax(page)).toHaveCount(0);
    await expect(page.locator('#radar-button')).toHaveAttribute('aria-pressed', 'false');
  });
});
