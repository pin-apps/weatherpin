// The sky viewer (src/sky-view/): "🔭 See the sun and moon in the sky" at the top
// of the Sky section opens the sky as a dome seen from above, with the day's
// sun path, sunrise and sunset, the sun and moon at the slider's time, and
// the northern lights when the Sky section found a chance. Worked out in
// the browser (no request). The test clock: Sunday 15 Nov 2026, 14:05 in
// Oslo.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { expect, offScreen, overlappingPairs, test, visibleBoxes, isMobileLayout } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo,+Norway';
const HELSINKI = '/#at=60.17,24.94&name=Helsinki,+Finland';
const TROMSO = '/#at=69.65,18.96&name=Troms%C3%B8,+Norway';

const viewer = (page: Page) => page.locator('#sky-view');
const sun = (page: Page) => viewer(page).locator('.sky-view__sun');
const height = (page: Page) => viewer(page).locator('.sky-view__height');
const riseSet = (page: Page) => viewer(page).locator('.sky-view__rise-set');
const day = (page: Page, name: string) => viewer(page).getByRole('button', { name });

async function openViewer(page: Page, link = OSLO) {
  await page.goto(link);
  await expect(page.locator('.current__temp')).toBeVisible();
  await page.getByRole('button', { name: '🔭 See the sun and moon in the sky' }).click();
  await expect(viewer(page)).toBeVisible();
}

test.describe('sky viewer', () => {
  test('today: the sun and moon now, sunrise and sunset, no requests', async ({ page }) => {
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    // The place's own requests done (the warnings come last).
    await expect(page.locator('.warnings-status')).not.toHaveText('Checking…');
    const requests: string[] = [];
    page.on('request', (request) => requests.push(request.url()));
    await page.getByRole('button', { name: '🔭 See the sun and moon in the sky' }).click();
    await expect(viewer(page).getByRole('heading', { name: 'The sky over Oslo' })).toBeVisible();

    await expect(day(page, 'Today')).toHaveAttribute('aria-pressed', 'true');
    await expect(viewer(page).locator('.sky-view__clock')).toHaveText('14:05');
    await expect(height(page)).toHaveText('8°');
    await expect(sun(page)).toHaveText("The sun's height at 14:05, in the southwest");
    await expect(riseSet(page)).toHaveText(
      '↑ Sunrise 08:14 in the southeast · ↓ sunset 15:48 in the southwest',
    );
    await expect(viewer(page).locator('.sky-view__moon')).toHaveText(
      /^\S+ Moon: 1° high, in the southeast$/,
    );
    await expect(viewer(page).locator('.sky-view__aurora')).toBeHidden();
    // The dome is a picture with words for screen readers.
    await expect(viewer(page).locator('canvas')).toHaveAttribute(
      'aria-label',
      /^The sky over Oslo on .+: the sun’s path, the sun and the moon at 14:05$/,
    );
    // Only the viewer's own code and styles: no data asked for.
    expect(requests.filter((url) => !url.includes('/assets/'))).toEqual([]);

    await viewer(page).getByRole('button', { name: 'Close' }).click();
    await expect(viewer(page)).toBeHidden();
  });

  test('midsummer and midwinter, summer time; the slider moves the sun', async ({ page }) => {
    await openViewer(page);
    await day(page, 'Midsummer').click();
    await expect(day(page, 'Midsummer')).toHaveAttribute('aria-pressed', 'true');
    await expect(day(page, 'Today')).toHaveAttribute('aria-pressed', 'false');
    // Oslo's summer time: sunrise before 4, in the northeast.
    await expect(riseSet(page)).toHaveText(
      /^↑ Sunrise 03:5\d in the northeast · ↓ sunset 22:\d\d in the northwest$/,
    );
    await expect(height(page)).toHaveText('53°');

    await day(page, 'Midwinter').click();
    await expect(riseSet(page)).toHaveText(
      '↑ Sunrise 09:18 in the southeast · ↓ sunset 15:12 in the southwest',
    );
    await viewer(page).getByLabel('Time').fill('1320');
    await expect(viewer(page).locator('.sky-view__clock')).toHaveText('22:00');
    await expect(height(page)).toHaveText('−47°');
    await expect(sun(page)).toHaveText('The sun at 22:00: below the horizon, in the northwest');
    // Back to today: now again.
    await day(page, 'Today').click();
    await expect(viewer(page).locator('.sky-view__clock')).toHaveText('14:05');
  });

  test('far north: polar night at midwinter, midnight sun at midsummer', async ({ page }) => {
    await openViewer(page, TROMSO);
    await day(page, 'Midwinter').click();
    await expect(riseSet(page)).toHaveText('The sun stays below the horizon all day (polar night)');
    await day(page, 'Midsummer').click();
    await expect(riseSet(page)).toHaveText('The sun stays up all day (midnight sun)');
  });

  test('the northern lights the Sky section found: which way to look, now only', async ({
    page,
  }) => {
    // 22:05 in Helsinki, dark and clear: a 35 % chance (fixtures/aurora.ts).
    await page.clock.setSystemTime(new Date('2026-11-15T20:05:00Z'));
    await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
      if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
      const forecast = forecastFixture();
      forecast.current.time = '2026-11-15T22:00';
      forecast.current.is_day = 0;
      return route.fulfill({ json: forecast });
    });
    await page.goto(HELSINKI);
    await expect(page.locator('.sky__aurora')).toBeVisible();
    await page.getByRole('button', { name: '🔭 See the sun and moon in the sky' }).click();
    const aurora = viewer(page).locator('.sky-view__aurora');
    await expect(aurora).toHaveText('🌌 Northern lights: chance 35 % now, look north');
    await day(page, 'Midsummer').click();
    await expect(aurora).toBeHidden();
  });

  test('fits the screen: the whole screen on phones', { tag: '@layout' }, async ({ page }) => {
    await openViewer(page);
    const boxes = await visibleBoxes(page, {
      dome: '.sky-view__dome',
      today: '.sky-view__day[data-day="today"]',
      midsummer: '.sky-view__day[data-day="midsummer"]',
      midwinter: '.sky-view__day[data-day="midwinter"]',
      time: '.sky-view__time',
      close: '.sky-view__close',
    });
    expect(boxes.map((b) => b.name)).toEqual([
      'dome',
      'today',
      'midsummer',
      'midwinter',
      'time',
      'close',
    ]);
    expect(overlappingPairs(boxes)).toEqual([]);
    expect(offScreen(page, boxes)).toEqual([]);
    for (const b of boxes.slice(1)) expect(b.height).toBeGreaterThanOrEqual(44);
    // The dome: round, and big enough to read.
    const dome = boxes[0];
    expect(Math.abs(dome.width - dome.height)).toBeLessThanOrEqual(1);
    expect(dome.width).toBeGreaterThanOrEqual(180);
    // The days on one row, even on the narrowest phone.
    const [, today, , midwinter] = boxes;
    expect(Math.abs(today.y - midwinter.y)).toBeLessThanOrEqual(1);
    if (isMobileLayout(page)) {
      const size = page.viewportSize()!;
      const card = (await viewer(page).boundingBox())!;
      expect(Math.round(card.width)).toBe(size.width);
      expect(Math.round(card.height)).toBe(size.height);
    }
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('the texts in Finnish', async ({ page }) => {
      await page.goto(OSLO);
      await expect(page.locator('.current__temp')).toBeVisible();
      await page.getByRole('button', { name: '🔭 Katso aurinko ja kuu taivaalla' }).click();
      await expect(viewer(page).getByRole('heading', { name: 'Taivas: Oslo' })).toBeVisible();
      await expect(day(page, 'Keskitalvi')).toBeVisible();
      await expect(sun(page)).toHaveText(/^Auringon korkeus klo 14.05, lounaassa$/);
      await expect(riseSet(page)).toHaveText(
        /^↑ Aurinko nousee 08.14 kaakossa · ↓ laskee 15.48 lounaassa$/,
      );
    });
  });
});
