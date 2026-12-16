// The first tips (src/first-tips/): a new visitor on the plain map gets a
// line over it, then three tips at the top of the first place's weather,
// with "Show me" pointing at each control. Never for a link visit or a
// returning user; once put away, never again, until Settings brings it
// back. (Every other test starts with the tips put away: firstTips.)

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, offScreen, openApp, openSettings, pickPoint, test, visibleBoxes } from './helpers';

test.use({ firstTips: true });

const hint = (page: Page) => page.locator('.first-hint');
const card = (page: Page) => page.getByRole('region', { name: 'New here? A few quick tips' });
const bubble = (page: Page) => page.locator('.first-bubble');

async function firstPlace(page: Page) {
  await pickPoint(page);
  await expect(page.locator('.current__temp')).toBeVisible();
}

test.describe('first tips', () => {
  test('a new visitor: a line over the map, then three tips by the first weather', async ({
    page,
  }) => {
    await openApp(page);
    // After the level's own welcome (a few seconds), never beside it.
    await expect(hint(page)).toHaveText(
      /Tap anywhere on the map for its weather, or search for a place\./,
      { timeout: 10000 },
    );
    await expect(page.locator('.journey-toast')).toHaveCount(0);
    await firstPlace(page);
    await expect(hint(page)).toHaveCount(0);
    await expect(card(page).getByRole('listitem')).toHaveText([
      /^☆ keeps a place in your favourites/,
      /^⋯ More has the games/,
      /^⌂ Start here, in ⋯ More, makes the app open at this place/,
      /^Your level, up here/,
      /^⚙️ Settings: °C or °F, language/,
    ]);
    await card(page).getByRole('button', { name: 'Got it' }).click();
    await expect(card(page)).toHaveCount(0);

    // Put away for good: not on the next visit either.
    await page.goto('/');
    await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
    await firstPlace(page);
    await page.waitForTimeout(500);
    await expect(hint(page)).toHaveCount(0);
    await expect(card(page)).toHaveCount(0);
  });

  test('Show me: the star, ⋯ More, Start here, the level and Settings, in turn; Escape ends it', async ({
    page,
  }) => {
    await openApp(page);
    await firstPlace(page);
    await card(page).getByRole('button', { name: 'Show me' }).click();
    await expect(page.locator('.panel__favourite')).toHaveClass(/first-spot/);
    await expect(bubble(page)).toContainText('☆ keeps a place in your favourites');
    await expect(bubble(page).getByRole('button', { name: 'Next' })).toBeFocused();
    await bubble(page).getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.panel__more')).toHaveClass(/first-spot/);
    await expect(page.locator('.panel__favourite')).not.toHaveClass(/first-spot/);
    await bubble(page).getByRole('button', { name: 'Next' }).click();
    // Start here is in the ⋯ menu: it opens to show it, and closes after.
    await expect(page.locator('.panel__more')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.panel__start')).toHaveClass(/first-spot/);
    await expect(bubble(page)).toContainText('Start here, in ⋯ More');
    await bubble(page).getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('.panel__more')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#level-button')).toHaveClass(/first-spot/);
    await bubble(page).getByRole('button', { name: 'Next' }).click();
    await expect(page.locator('#settings-button')).toHaveClass(/first-spot/);
    await expect(bubble(page).getByRole('button', { name: 'Done' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bubble(page)).toHaveCount(0);
    await expect(page.locator('.first-spot')).toHaveCount(0);
    await expect(page.locator('#settings-button')).toBeFocused();
    // Escape ended the tour only: the weather is still there.
    await expect(page.locator('.current__temp')).toBeVisible();
  });

  test('a link visit came for one thing: no tips', async ({ page }) => {
    await page.goto('/#at=59.91,10.75&name=Oslo');
    await expect(page.locator('.current__temp')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(hint(page)).toHaveCount(0);
    await expect(card(page)).toHaveCount(0);
  });

  test('a returning user (favourites) gets none; Settings brings them back', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'nordic-weather:favourites',
        JSON.stringify({ version: 1, places: [{ lat: 59.91, lng: 10.75, name: 'Oslo' }] }),
      ),
    );
    await openApp(page);
    await page.waitForTimeout(500);
    await expect(hint(page)).toHaveCount(0);
    const settings = await openSettings(page);
    await settings.getByRole('button', { name: 'Show the tips again' }).click();
    await expect(settings).toBeHidden();
    await expect(hint(page)).toBeVisible({ timeout: 10000 });
    await firstPlace(page);
    await expect(card(page)).toBeVisible();
  });

  test('accessible: the line, the card and a step', async ({ page }) => {
    const scan = async () =>
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .include('.first-hint, .first-tips, .first-bubble')
          .analyze()
      ).violations.map((v) => `${v.id}: ${v.help}`);
    await openApp(page);
    await expect(hint(page)).toBeVisible({ timeout: 10000 });
    expect(await scan()).toEqual([]);
    await firstPlace(page);
    await expect(card(page)).toBeVisible();
    expect(await scan()).toEqual([]);
    await card(page).getByRole('button', { name: 'Show me' }).click();
    await expect(bubble(page)).toBeVisible();
    expect(await scan()).toEqual([]);
  });

  test(
    'fits the screen: nothing off it, each step beside its control',
    { tag: '@layout' },
    async ({ page }) => {
      await openApp(page);
      const hintBoxes = await visibleBoxes(page, { hint: '.first-hint', search: '.search' });
      expect(offScreen(page, hintBoxes)).toEqual([]);
      await firstPlace(page);
      await expect(card(page)).toBeVisible();
      await card(page).getByRole('button', { name: 'Show me' }).click();
      for (let step = 0; step < 5; step++) {
        await expect(page.locator('.first-spot')).toHaveCount(1);
        const boxes = await visibleBoxes(page, { step: '.first-bubble', spot: '.first-spot' });
        expect(boxes.map((b) => b.name)).toEqual(['step', 'spot']);
        expect(offScreen(page, boxes)).toEqual([]);
        // The line beside the control, never over it.
        const [line, spot] = boxes;
        const apart =
          line!.y >= spot!.y + spot!.height ||
          line!.y + line!.height <= spot!.y ||
          line!.x >= spot!.x + spot!.width ||
          line!.x + line!.width <= spot!.x;
        expect(apart).toBe(true);
        const next = bubble(page).getByRole('button', { name: step < 4 ? 'Next' : 'Done' });
        await next.click();
      }
      await expect(bubble(page)).toHaveCount(0);
    },
  );

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('the tips in Finnish', async ({ page }) => {
      await openApp(page);
      await expect(hint(page)).toContainText('Napauta mitä tahansa kohtaa kartalla', {
        timeout: 10000,
      });
      await firstPlace(page);
      const finnish = page.getByRole('region', { name: 'Uusi täällä? Muutama pikavinkki' });
      await expect(finnish.getByRole('button', { name: 'Näytä' })).toBeVisible();
      await expect(finnish.getByRole('button', { name: 'Selvä' })).toBeVisible();
    });
  });
});
