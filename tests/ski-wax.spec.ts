// "⛷️ Ski wax" in the ⋯ menu and More to explore (src/ski-wax/), only with
// ≥ 5 cm of snow on the ground: a card with today's temperature range and
// kind of snow, classic (grip and glide) and skate (glide and structure) on
// rows of their own and a tip, the next 3 days folded. A rule of thumb from
// the daytime hours (10–16). Today in the tests is Sun 15 Nov 2026, 14:00.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { chooseUnit, expect, overlappingPairs, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo,+Norway';

const SNOW = 71;
const CLEAR = 0;

interface Day {
  /** °C by the hour (0–23). */
  temperature: (hour: number) => number;
  code: number;
  max: number;
  snowfallCm?: number;
}

/**
 * The forecast with snow on the ground and each day's weather. By default:
 * today snow falling, −7…−3 °C in the afternoon (new snow, blue); Mon −14
 * (very cold, green); Tue +2 with snow (wet, red); Wed −1 after Tue's +4
 * (frozen again: an icy track).
 */
async function snowyForecast(page: Page, snowMetres = 0.2, days: Day[] = DEFAULT_DAYS) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
    const forecast = forecastFixture();
    forecast.current.snow_depth = snowMetres;
    forecast.current.snowfall = 0;
    const day = (i: number) => days[Math.min(Math.floor(i / 24), days.length - 1)];
    forecast.hourly.temperature_2m = forecast.hourly.time.map((_, i) => day(i).temperature(i % 24));
    forecast.hourly.weather_code = forecast.hourly.time.map((_, i) => day(i).code);
    forecast.daily.temperature_2m_max = forecast.daily.time.map((_, i) => day(i * 24).max);
    forecast.daily.snowfall_sum = forecast.daily.time.map((_, i) => day(i * 24).snowfallCm ?? 0);
    return route.fulfill({ json: forecast });
  });
}

const constant = (celsius: number) => () => celsius;

const DEFAULT_DAYS: Day[] = [
  { temperature: (hour) => ({ 14: -7, 15: -5, 16: -3 })[hour] ?? -5, code: SNOW, max: -3 },
  { temperature: constant(-14), code: CLEAR, max: -12 },
  { temperature: constant(2), code: SNOW, max: 4, snowfallCm: 3 },
  { temperature: constant(-1), code: CLEAR, max: -1 },
  { temperature: constant(-6), code: CLEAR, max: -4 },
];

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
      'Today · daytime -7…-3 °C · New snow',
    );
    expect(await rows(section.locator('.ski-wax__styles').first())).toEqual([
      'Classic grip wax for -7…-3 °C (often blue) glide wax for -7…-3 °C',
      'Skate glide wax for -7…-3 °C fine base structure',
    ]);
    await expect(section.locator(':scope > .ski-wax__tip')).toHaveText([
      /^New snow: pick the colder end of the range/,
    ]);

    const more = section.locator('.ski-wax__more');
    await expect(more.locator('.ski-wax__day').first()).toBeHidden();
    await more.getByText('Next 3 days').click();
    await expect(more.locator('.ski-wax__day')).toHaveText([
      'Mon · daytime -14 °C · Very cold',
      'Tue · daytime +2 °C · Wet snow',
      'Wed · daytime -1 °C · Icy track',
    ]);
    const lists = more.locator('.ski-wax__styles');
    expect(await rows(lists.nth(0))).toEqual([
      'Classic grip wax for -14 °C (often green) glide wax for -14 °C',
      'Skate glide wax for -14 °C fine base structure',
    ]);
    expect(await rows(lists.nth(1))).toEqual([
      'Classic wet-snow grip wax for +2 °C (often red) glide wax for +2 °C',
      'Skate glide wax for +2 °C coarse base structure',
    ]);
    // After a day above zero, frozen again: an icy track.
    expect(await rows(lists.nth(2))).toEqual([
      'Classic klister for icy tracks (often blue) glide wax for -1 °C',
      'Skate glide wax for -1 °C medium base structure',
    ]);
    await expect(more.locator('.ski-wax__tip')).toHaveText([
      /^Very cold: hard wax in thin layers/,
      /^Wet snow: a coarse structure/,
      /^It thawed and froze again: klister/,
    ]);
    await expect(section.locator('.ski-wax__note')).toContainText('not a measurement');

    // × closes it, back to ⋯.
    await section.getByRole('button', { name: 'Close' }).click();
    await expect(section).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
  });

  test('zero conditions, old snow and a day that goes above zero', async ({ page }) => {
    await snowyForecast(page, 0.3, [
      // Snow falling at 0 °C: the hardest day.
      { temperature: constant(0), code: SNOW, max: 0 },
      // No snow today or tomorrow, below zero: we can't tell how old it is yet.
      { temperature: constant(-4), code: CLEAR, max: -3 },
      // Two dry, frozen days before: old snow, a softer wax (−9 as if −7: blue).
      { temperature: constant(-9), code: CLEAR, max: -8 },
      // From −3 in the morning to +1 in the afternoon, mean below zero.
      { temperature: (hour) => [-3, -2, -1, 0, 1, 1, 1][hour - 10] ?? -3, code: CLEAR, max: 1 },
      { temperature: constant(-6), code: CLEAR, max: -4 },
    ]);
    await openOslo(page);
    await placeAction(page, 'Ski wax');
    const section = card(page);
    await expect(section.locator('.ski-wax__day').first()).toHaveText(
      'Today · daytime 0 °C · Zero conditions',
    );
    expect(await rows(section.locator('.ski-wax__styles').first())).toEqual([
      'Classic skin skis, or a zero wax in thin layers glide wax for 0 °C',
      'Skate glide wax for 0 °C coarse base structure',
    ]);
    await section.getByText('Next 3 days').click();
    await expect(section.locator('.ski-wax__more .ski-wax__day')).toHaveText([
      'Mon · daytime -4 °C · No new snow',
      'Tue · daytime -9 °C · Old snow',
      'Wed · daytime -3…+1 °C · Old snow',
    ]);
    const lists = section.locator('.ski-wax__more .ski-wax__styles');
    expect(await rows(lists.nth(1))).toEqual([
      'Classic grip wax for -9 °C (often blue) glide wax for -9 °C',
      'Skate glide wax for -9 °C fine base structure',
    ]);
    // Old snow near zero: as if above zero, the wet-snow wax.
    expect(await rows(lists.nth(2))).toEqual([
      'Classic wet-snow grip wax for -3…+1 °C (often red) glide wax for -3…+1 °C',
      'Skate glide wax for -3…+1 °C medium base structure',
    ]);
    await expect(section.locator('.ski-wax__more .ski-wax__tip')).toHaveText([
      /^Old, settled snow grips less/,
      /^Old, settled snow grips less/,
      /^It goes above zero during the day/,
    ]);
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
      'Classic grip wax for 19…27 °F (often blue) glide wax for 19…27 °F',
      'Skate glide wax for 19…27 °F fine base structure',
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
        'Tänään · päivällä -7…-3 °C · Uusi lumi',
      );
      expect(await rows(section.locator('.ski-wax__styles').first())).toEqual([
        'Perinteinen pitovoide alueelle -7…-3 °C (usein sininen) luistovoide alueelle -7…-3 °C',
        'Luistelu luistovoide alueelle -7…-3 °C hieno pohjan rakenne',
      ]);
    });
  });
});
