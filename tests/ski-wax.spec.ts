// "⛷️ Ski wax" in the ⋯ menu and More to explore (src/ski-wax/), only with
// ≥ 5 cm of snow on the ground: a card with today's wax, classic (grip and
// glide, a line each) and skate (glide) on rows of their own, the next 3
// days folded. A rule of thumb from the daytime temperature (10–16). Today
// in the tests is Sun 15 Nov 2026, 14:00.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { chooseUnit, expect, overlappingPairs, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo,+Norway';

/**
 * The forecast with snow on the ground and each day's hours at one
 * temperature: today −5, Mon −12, Tue +2, Wed −1 (a day after +4: frozen
 * again, an icy track).
 */
async function snowyForecast(page: Page, snowMetres = 0.2) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
    const forecast = forecastFixture();
    forecast.current.snow_depth = snowMetres;
    const byDay = [-5, -12, 2, -1, -6, -6, -6];
    forecast.hourly.temperature_2m = forecast.hourly.time.map((_, i) => byDay[Math.floor(i / 24)]);
    forecast.daily.temperature_2m_max = [-3, -10, 4, 0, -4, -4, -4];
    return route.fulfill({ json: forecast });
  });
}

async function openOslo(page: Page) {
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
}

const card = (page: Page, name = 'Ski wax') => page.getByRole('region', { name });

/** "Classic …", "Skate …" of one day's list. */
async function rows(list: ReturnType<Page['locator']>) {
  await expect(list.locator('.ski-wax__row').first()).toBeVisible();
  return (await list.locator('.ski-wax__row').allInnerTexts()).map((row) =>
    row.replace(/\s+/g, ' '),
  );
}

test.describe('ski wax', () => {
  test('a card from the ⋯ menu: today, classic and skate apart; the next 3 days folded', async ({
    page,
  }) => {
    await snowyForecast(page);
    await openOslo(page);
    // Not in the weather itself (owner, 2026-12-10).
    await expect(page.locator('.ski-wax')).toHaveCount(0);
    await placeAction(page, 'Ski wax');
    const section = card(page);
    await expect(section).toBeVisible();
    await expect(section.getByRole('button', { name: 'Close' })).toBeFocused();
    await expect(section.locator('.ski-wax__day').first()).toHaveText(
      'Today · daytime about -5 °C',
    );
    expect(await rows(section.locator('.ski-wax__styles').first())).toEqual([
      'Classic grip wax -2…-10 °C (often blue) glide wax for medium cold',
      'Skate glide wax for medium cold',
    ]);

    const more = section.locator('.ski-wax__more');
    await expect(more.locator('.ski-wax__day').first()).toBeHidden();
    await more.getByText('Next 3 days').click();
    await expect(more.locator('.ski-wax__day')).toHaveText([
      'Mon · daytime about -12 °C',
      'Tue · daytime about 2 °C',
      'Wed · daytime about -1 °C',
    ]);
    const lists = more.locator('.ski-wax__styles');
    expect(await rows(lists.nth(0))).toEqual([
      'Classic grip wax below -10 °C (often green) glide wax for cold snow',
      'Skate glide wax for cold snow',
    ]);
    expect(await rows(lists.nth(1))).toEqual([
      'Classic wet-snow grip wax 0…+3 °C (often red) glide wax for warm snow',
      'Skate glide wax for warm snow',
    ]);
    // After a day above zero, frozen again: an icy track.
    expect(await rows(lists.nth(2))).toEqual([
      'Classic icy track: blue klister glide wax for warm snow',
      'Skate glide wax for warm snow',
    ]);
    await expect(section.locator('.ski-wax__note')).toContainText('not a measurement');

    // × closes it, back to ⋯.
    await section.getByRole('button', { name: 'Close' }).click();
    await expect(section).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
  });

  test('also in More to explore', async ({ page }) => {
    await snowyForecast(page);
    await openOslo(page);
    await page.locator('.panel__explore').getByRole('button', { name: 'Ski wax' }).click();
    await expect(card(page)).toBeVisible();
  });

  test('not offered without snow to ski on (under 5 cm)', async ({ page }) => {
    await snowyForecast(page, 0.04);
    await openOslo(page);
    await page.getByRole('button', { name: 'More actions' }).click();
    await expect(
      page.locator('#panel-menu').getByRole('button', { name: 'Ask the snail' }),
    ).toBeVisible();
    await expect(page.locator('.panel__ski-wax')).toBeHidden();
    await expect(
      page.locator('.panel__explore').getByRole('button', { name: 'Ski wax' }),
    ).toBeHidden();
  });

  test('ranges in °F', async ({ page }) => {
    await snowyForecast(page);
    await openOslo(page);
    await chooseUnit(page, '°F');
    await expect(page.locator('.current__temp')).toContainText('°F');
    await placeAction(page, 'Ski wax');
    expect(await rows(card(page).locator('.ski-wax__styles').first())).toEqual([
      'Classic grip wax 28…14 °F (often blue) glide wax for medium cold',
      'Skate glide wax for medium cold',
    ]);
  });

  test('no extra requests', async ({ page }) => {
    await snowyForecast(page);
    const forecasts: string[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith('https://api.open-meteo.com/v1/forecast')) {
        forecasts.push(request.url());
      }
    });
    await openOslo(page);
    await placeAction(page, 'Ski wax');
    await expect(card(page)).toBeVisible();
    expect(forecasts).toHaveLength(1);
  });

  test('nothing overlaps', { tag: '@layout' }, async ({ page }) => {
    await snowyForecast(page);
    await openOslo(page);
    await placeAction(page, 'Ski wax');
    await card(page).getByText('Next 3 days').click();
    expect(
      overlappingPairs(
        await visibleBoxes(page, {
          title: '.ski-wax .quip__title',
          close: '.ski-wax .quip__close',
        }),
      ),
    ).toEqual([]);
    expect(
      overlappingPairs(
        await visibleBoxes(page, {
          day: '.ski-wax__day >> nth=0',
          today: '.ski-wax__styles >> nth=0',
          summary: '.ski-wax__summary',
        }),
      ),
    ).toEqual([]);
    const summary = (await card(page).locator('.ski-wax__summary').boundingBox())!;
    expect(summary.height).toBeGreaterThanOrEqual(44);
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('Suksivoide: perinteinen ja luistelu', async ({ page }) => {
      await snowyForecast(page);
      await openOslo(page);
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Suksivoide' }).click();
      const section = card(page, 'Suksivoide');
      await expect(section.locator('.ski-wax__day').first()).toHaveText(
        'Tänään · päivällä noin -5 °C',
      );
      expect(await rows(section.locator('.ski-wax__styles').first())).toEqual([
        'Perinteinen pitovoide -2…-10 °C (usein sininen) luistovoide välikelille',
        'Luistelu luistovoide välikelille',
      ]);
    });
  });
});
