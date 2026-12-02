// Screenshot comparisons: a few screens against approved pictures in
// tests/visual.spec.ts-snapshots/, so a change to how the app looks shows
// up in review instead of slipping through. They cover both sides of the
// look rule (main features calm, fun features bold): the weather panel and
// Settings, the levels card and the advent calendar.
//
// Only in CI's Docker image (fonts and rendering differ elsewhere), only in
// Chromium on the iPhone and the computer. A screen that changes on
// purpose: run "Update visual baselines" (add the label `update-visuals` to
// the pull request), then commit the pictures it makes (see README).

import type { Page } from '@playwright/test';
import { expect, placeAction, test, waitForMapStill, waitForTiles } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo';

test.beforeEach(({ browserName }, testInfo) => {
  test.skip(!process.env.CI && !process.env.VISUAL, 'Only in CI: rendering differs elsewhere.');
  test.skip(
    browserName !== 'chromium' || !['iphone-13', 'desktop'].includes(testInfo.project.name),
    'One engine, a phone and a computer.',
  );
});

/** The weather at Oslo, the map and panel settled. */
async function openOslo(page: Page) {
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
  await waitForMapStill(page);
  await waitForTiles(page);
}

// The place's clock ticks with the test's real time: hidden in the pictures.
const ticking = (page: Page) => [page.locator('.local-time__value')];

test('calm: the weather panel', { tag: '@layout' }, async ({ page }) => {
  await openOslo(page);
  // The panel only: the map can carry a passing "New level" note.
  await expect(page.locator('#panel')).toHaveScreenshot('weather.png', { mask: ticking(page) });
});

test('calm: Settings', { tag: '@layout' }, async ({ page }) => {
  await openOslo(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings).toBeVisible();
  await expect(settings).toHaveScreenshot('settings.png');
});

test('bold: the levels card', { tag: '@layout' }, async ({ page }) => {
  await openOslo(page);
  const chip = page.locator('#level-button');
  await expect(chip).toHaveAttribute('aria-label', /^Your level:/);
  await chip.click();
  const card = page.getByRole('dialog', { name: 'Your weather journey' });
  await expect(card.locator('.fun-tiles')).toBeVisible();
  await expect(card).toHaveScreenshot('levels.png');
});

test('bold: the advent calendar', { tag: '@layout' }, async ({ page }) => {
  // Door 5 opened on the 5th: the grid with one door open.
  await page.clock.setSystemTime(new Date(2026, 11, 5, 12, 0));
  await openOslo(page);
  await placeAction(page, 'Advent calendar');
  const calendar = page.locator('#advent');
  await expect(calendar.locator('.advent__door')).toHaveCount(24);
  await expect(calendar).toHaveScreenshot('advent.png');
});
