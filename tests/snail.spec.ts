// "🐌 Ask the snail" (src/snail/): the Finnish children's rhyme "Etana,
// etana, näytä sarves, huomenna on pouta" in the ⋯ menu. A card with a
// snail in its shell; "Say the rhyme" makes it answer for tomorrow from the
// forecast's chance of rain: both horns out (≤ 20 %), one (in between), or
// none, staying in its shell (≥ 60 %). In the Oslo fixture tomorrow (16 Nov)
// reaches 40 %.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { expect, overlappingPairs, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo,+Norway';
const TOMORROW = '2026-11-16';

const card = (page: Page) => page.locator('.snail');

async function askTheSnail(page: Page) {
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
  await placeAction(page, 'Ask the snail');
  await expect(card(page)).toBeVisible();
}

/** Tomorrow's chances of rain all set to one value. */
async function tomorrowAt(page: Page, chance: number) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    const forecast = forecastFixture();
    const chances: number[] = forecast.hourly.precipitation_probability;
    return route.fulfill({
      json: {
        ...forecast,
        hourly: {
          ...forecast.hourly,
          precipitation_probability: forecast.hourly.time.map((time, i) =>
            time.startsWith(TOMORROW) ? chance : chances[i],
          ),
        },
      },
    });
  });
}

async function hornHeights(page: Page) {
  return Promise.all(
    ['.snail__horn--back', '.snail__horn--front'].map(
      async (selector) => (await card(page).locator(selector).boundingBox())?.height ?? 0,
    ),
  );
}

test.describe('ask the snail', () => {
  test('the rhyme first, then the answer: one horn for a maybe', async ({ page }) => {
    await askTheSnail(page);
    await expect(card(page).getByRole('heading', { name: 'Ask the snail' })).toBeVisible();
    await expect(card(page)).toContainText('Snail, snail, show your horns: will tomorrow be fair?');
    const say = card(page).getByRole('button', { name: 'Say the rhyme' });
    await expect(say).toBeFocused();
    // No answer until the rhyme is said.
    await expect(card(page).locator('.snail__headline')).toHaveCount(0);

    await say.click();
    const headline = card(page).locator('.snail__headline');
    await expect(headline).toHaveText('Tomorrow, maybe');
    await expect(headline).toBeFocused();
    await expect(card(page)).toContainText('The snail shows just one horn.');
    await expect(card(page)).toContainText(
      'The forecast for tomorrow: up to 40 % chance of rain or snow.',
    );
    await expect(card(page)).toContainText('real snails come out when');
    await expect(say).toHaveCount(0);
  });

  test('a dry day tomorrow: both horns out', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await tomorrowAt(page, 10);
    await askTheSnail(page);
    expect(Math.max(...(await hornHeights(page)))).toBeLessThan(2);
    await card(page).getByRole('button', { name: 'Say the rhyme' }).click();
    await expect(card(page).locator('.snail__headline')).toHaveText('Fair weather tomorrow!');
    await expect(card(page)).toContainText('The snail shows both its horns.');
    await expect.poll(async () => Math.min(...(await hornHeights(page)))).toBeGreaterThan(20);
  });

  test('rain tomorrow: the snail stays in its shell', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await tomorrowAt(page, 80);
    await askTheSnail(page);
    await card(page).getByRole('button', { name: 'Say the rhyme' }).click();
    await expect(card(page).locator('.snail__headline')).toHaveText('Rain tomorrow');
    await expect(card(page)).toContainText('The snail stays inside its shell.');
    expect(Math.max(...(await hornHeights(page)))).toBeLessThan(2);
  });

  test('one card at a time: the snail replaces the frog, × closes it', async ({ page }) => {
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    await placeAction(page, 'Ask the frog');
    await expect(page.locator('.frog')).toBeVisible();
    await placeAction(page, 'Ask the snail');
    await expect(card(page)).toBeVisible();
    await expect(page.locator('.quip')).toHaveCount(1);
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.quip')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'More actions' })).toBeFocused();
  });

  test(
    'fits the panel: the snail beside the rhyme, nothing overlaps',
    { tag: '@layout' },
    async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await tomorrowAt(page, 10);
      await askTheSnail(page);
      const parts = {
        snail: '.snail__art',
        ask: '.snail__ask',
        lore: '.snail__lore',
        close: '.snail .quip__close',
      };
      let boxes = await visibleBoxes(page, parts);
      expect(boxes.map((box) => box.name)).toEqual(Object.keys(parts));
      expect(overlappingPairs(boxes)).toEqual([]);

      await card(page).getByRole('button', { name: 'Say the rhyme' }).click();
      await expect(card(page).locator('.snail__headline')).toBeVisible();
      boxes = await visibleBoxes(page, { ...parts, forecast: '.snail__forecast' });
      expect(boxes.map((box) => box.name)).toEqual([...Object.keys(parts), 'forecast']);
      expect(overlappingPairs(boxes)).toEqual([]);
      const panel = (await card(page).boundingBox())!;
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(panel.x);
        expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
      }
    },
  );

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('"Kysy etanalta" and the rhyme', async ({ page }) => {
      await page.goto('/#at=59.91,10.75&name=Oslo,+Norja');
      await expect(page.locator('.current__temp')).toBeVisible();
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Kysy etanalta' }).click();
      await expect(card(page)).toContainText('Etana, etana, näytä sarves, onko huomenna pouta?');
      await card(page).getByRole('button', { name: 'Lausu loru' }).click();
      await expect(card(page).locator('.snail__headline')).toHaveText('Huomenna ehkä');
    });
  });
});
