// Not a test: makes the guide pages' pictures (public/guide/*.jpg) from the
// app with the test fixtures. Run only on request:
//   MAKE_GUIDE_PICTURES=1 npx playwright test guide-pictures --project=desktop
// then `node scripts/make-guides.mjs` (it reads each picture's size).

import type { Locator, Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { expect, test } from './helpers';

test.skip(!process.env.MAKE_GUIDE_PICTURES, 'Makes pictures only on request');
test.use({
  viewport: { width: 420, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
  // km/h and day-month dates: readable for most of the world.
  locale: 'en-IE',
});

async function startAtOslo(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem(
      'nordic-weather:start-place',
      JSON.stringify({ version: 1, place: { lat: 59.91, lng: 10.75, name: 'Oslo, Norway' } }),
    ),
  );
}

async function save(element: Locator, name: string) {
  // No focus ring in the picture.
  await element.page().evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await element.screenshot({ path: `public/guide/${name}.jpg`, type: 'jpeg', quality: 80 });
}

test('ski wax', async ({ page }) => {
  await startAtOslo(page);
  // New snow falling, −7…−3 °C in the afternoon.
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
    const forecast = forecastFixture();
    forecast.current.snow_depth = 0.3;
    forecast.hourly.temperature_2m = forecast.hourly.time.map((_, i) =>
      i < 24 ? ({ 14: -7, 15: -5, 16: -3 }[i] ?? -5) : -4 - (i % 5),
    );
    forecast.hourly.weather_code = forecast.hourly.time.map((_, i) => (i < 24 ? 71 : 3));
    return route.fulfill({ json: forecast });
  });
  await page.goto('/#ski-wax');
  const card = page.getByRole('region', { name: 'Ski wax' });
  await expect(card).toBeVisible();
  await save(card, 'ski-wax');
});

test('weather on a date', async ({ page }) => {
  await startAtOslo(page);
  await page.goto('/#past-weather');
  const dialog = page.getByRole('dialog', { name: 'Weather on a day' });
  await dialog.getByRole('button', { name: '50 years ago' }).click();
  await expect(dialog.locator('.past-weather__result')).toContainText('Today');
  await save(dialog, 'weather-on-a-date');
});

test('weather games', async ({ page }) => {
  await page.goto('/#quiz');
  const quiz = page.getByRole('dialog', { name: 'Temperature quiz' });
  await quiz.getByRole('button', { name: "Play today's quiz" }).click();
  await expect(quiz.getByRole('slider', { name: 'Your guess' })).toBeVisible();
  await save(quiz, 'weather-games');
});
