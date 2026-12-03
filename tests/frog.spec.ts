// "🐸 Ask the frog" (src/frog/): old weather lore in the ⋯ menu. A card at
// the top of the panel shows a frog in a jar: up its ladder for fair
// weather, at the bottom croaking for rain, from the pressure's trend and
// the damp, then the real forecast's chance of rain beside it. In Oslo at
// the test time the pressure falls ~1.8 hPa in 3 h at 81 % humidity (the
// frog says rain) and the next 12 hours reach 40 % (changeable).

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { expect, overlappingPairs, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo,+Norway';

const card = (page: Page) => page.locator('.frog');

async function askTheFrog(page: Page, link = OSLO) {
  await page.goto(link);
  await expect(page.locator('.current__temp')).toBeVisible();
  await placeAction(page, 'Ask the frog');
  await expect(card(page)).toBeVisible();
}

/** A forecast changed for one test. */
async function forecastWith(
  page: Page,
  change: (forecast: ReturnType<typeof forecastFixture>) => void,
) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    const forecast = forecastFixture();
    change(forecast);
    return route.fulfill({ json: forecast });
  });
}

test.describe('ask the frog', () => {
  test('falling pressure: the frog croaks for rain, the forecast is less sure', async ({
    page,
  }) => {
    await askTheFrog(page);
    await expect(card(page).getByRole('heading', { name: 'Ask the frog' })).toBeVisible();
    const headline = card(page).locator('.frog__headline');
    await expect(headline).toHaveText('Rain on the way!');
    await expect(headline).toBeFocused();
    await expect(card(page)).toContainText('The frog sits at the bottom of its jar and croaks.');
    await expect(card(page)).toContainText('It feels the air pressure falling.');
    // 81 % is neither damp nor dry: not mentioned.
    await expect(card(page)).not.toContainText('humidity');
    await expect(card(page)).toContainText(
      'The forecast: up to 40 % chance of rain or snow in the next 12 hours.',
    );
    await expect(card(page)).toContainText(
      'The frog and the forecast disagree. Trust the forecast.',
    );
    await expect(card(page)).toContainText('the frog is not a forecast');
    await expect(card(page).locator('.frog__frog')).toHaveClass(/frog__frog--wet/);
  });

  test('rising pressure and dry air: fair weather, and the forecast agrees', async ({ page }) => {
    await forecastWith(page, (forecast) => {
      forecast.hourly.pressure_msl = forecast.hourly.pressure_msl.map(() => 1000);
      forecast.current.pressure_msl = 1005;
      forecast.current.relative_humidity_2m = 50;
      forecast.hourly.precipitation_probability = forecast.hourly.precipitation_probability.map(
        () => 0,
      );
    });
    await askTheFrog(page);
    await expect(card(page).locator('.frog__headline')).toHaveText('Fair weather ahead');
    await expect(card(page)).toContainText('The frog has climbed to the top of its ladder.');
    await expect(card(page)).toContainText('It feels the air pressure rising.');
    await expect(card(page)).toContainText('The air is dry (50 % humidity).');
    await expect(card(page)).toContainText('The frog and the forecast agree.');
    // Up the ladder: above where it started.
    const frog = card(page).locator('.frog__frog');
    await expect(frog).toHaveClass(/frog__frog--fair/);
    const jar = (await card(page).locator('.frog__jar').boundingBox())!;
    await expect
      .poll(async () => (await frog.boundingBox())!.y - jar.y)
      .toBeLessThan(jar.height / 3);
  });

  test('a hard frost: the frog stays indoors', async ({ page }) => {
    await forecastWith(page, (forecast) => {
      forecast.current.temperature_2m = -14;
    });
    await askTheFrog(page);
    await expect(card(page)).toContainText(
      "It's -14 °C outside, so the frog stays indoors in its jar.",
    );
  });

  test('one card at a time: the frog replaces the haiku, × closes it', async ({ page }) => {
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    await placeAction(page, 'Weather haiku');
    await expect(page.locator('.quip__text--poem')).toBeVisible();
    await placeAction(page, 'Ask the frog');
    await expect(card(page)).toBeVisible();
    await expect(page.locator('.quip')).toHaveCount(1);
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.quip')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
  });

  test(
    'fits the panel: the jar beside the answer, nothing overlaps',
    { tag: '@layout' },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await askTheFrog(page);
      const boxes = await visibleBoxes(page, {
        jar: '.frog__jar',
        answer: '.frog .fun-result',
        forecast: '.frog__forecast',
        lore: '.frog__lore',
        close: '.frog .quip__close',
      });
      expect(boxes.map((box) => box.name)).toEqual(['jar', 'answer', 'forecast', 'lore', 'close']);
      expect(overlappingPairs(boxes)).toEqual([]);
      const panel = (await page.locator('.frog').boundingBox())!;
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(panel.x);
        expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
      }
    },
  );

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('"Kysy sammakolta"', async ({ page }) => {
      await page.goto('/#at=59.91,10.75&name=Oslo,+Norja');
      await expect(page.locator('.current__temp')).toBeVisible();
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Kysy sammakolta' }).click();
      await expect(card(page).locator('.frog__headline')).toHaveText('Sadetta tulossa!');
      await expect(card(page)).toContainText('Sammakko ja ennuste ovat eri mieltä.');
    });
  });
});
