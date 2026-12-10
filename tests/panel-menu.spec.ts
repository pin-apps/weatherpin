// The ⋯ menu in the weather panel's header: Share this place and Start
// here, out of the way of the weather. Opens below ⋯, works with the
// keyboard, closes on Escape (the panel stays), outside clicks and after
// an action; on a collapsed phone sheet it opens the sheet first.

import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import {
  expect,
  isMobileLayout,
  offScreen,
  openApp,
  overlappingPairs,
  pickPoint,
  snapshot,
  test,
  visibleBoxes,
  waitUntilStill,
} from './helpers';

const moreButton = (page: Page) => page.getByRole('button', { name: 'More actions' });
const menu = (page: Page) => page.locator('#panel-menu');

// The main list, in order.
const MAIN_ITEMS = {
  'I was here': '.panel__checkin',
  share: '.panel__share',
  picture: '.panel__postcard',
  excuse: '.panel__excuse',
  'small talk': '.panel__small-talk',
  haiku: '.panel__haiku',
  frog: '.panel__frog',
  snail: '.panel__snail',
  games: '.panel__games',
  'a past day': '.panel__past',
  'start here': '.panel__start',
};

// Behind "Games…", in order (Back first).
const GAME_ITEMS = {
  back: '.panel__games-back',
  quiz: '.panel__quiz',
  where: '.panel__where',
  balloon: '.panel__balloon',
  drift: '.panel__drift',
  maze: '.panel__maze',
};

test.describe('⋯ menu', () => {
  test(
    'the weather starts right under the header; the menu opens over it',
    { tag: '@layout' },
    async ({ page }, testInfo) => {
      await openApp(page);
      await pickPoint(page);
      await expect(page.locator('.current__temp')).toBeVisible();
      // No row of buttons between the place's name and the weather.
      const header = (await page.locator('.panel__header').boundingBox())!;
      const body = (await page.locator('.panel__body').boundingBox())!;
      expect(body.y - (header.y + header.height)).toBeLessThanOrEqual(1);

      await expect(menu(page)).toBeHidden();
      await moreButton(page).click();
      await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'true');
      await expect(menu(page)).toBeVisible();
      await snapshot(page, testInfo, 'menu open');

      // Every action, on screen, below ⋯ (above it where there's no room
      // below: a phone on its side), big enough to tap.
      // (A small phone's sheet rises to tall to make room: wait for it.)
      await expect
        .poll(async () => offScreen(page, await visibleBoxes(page, MAIN_ITEMS)))
        .toEqual([]);
      await waitUntilStill(page.locator('#panel'));
      const boxes = await visibleBoxes(page, MAIN_ITEMS);
      expect(boxes.map((b) => b.name)).toEqual(Object.keys(MAIN_ITEMS));
      expect(offScreen(page, boxes)).toEqual([]);
      const more = (await moreButton(page).boundingBox())!;
      const up = await menu(page).evaluate((element) =>
        element.classList.contains('panel__menu--up'),
      );
      expect(up).toBe(page.viewportSize()!.height < 480);
      for (const box of boxes) {
        if (up) expect(box.y + box.height).toBeLessThanOrEqual(more.y + 4);
        else expect(box.y).toBeGreaterThanOrEqual(more.y + more.height - 4);
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
      }

      // Games…: the games in its place, the sheet where it was.
      const panelTop = (await page.locator('#panel').boundingBox())!.y;
      await page.locator('.panel__games').click();
      const gameBoxes = await visibleBoxes(page, GAME_ITEMS);
      expect(gameBoxes.map((b) => b.name)).toEqual(Object.keys(GAME_ITEMS));
      expect(offScreen(page, gameBoxes)).toEqual([]);
      for (const box of gameBoxes) {
        expect(box.y).toBeGreaterThanOrEqual(more.y + more.height - 4);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      expect((await page.locator('#panel').boundingBox())!.y).toBe(panelTop);
      await snapshot(page, testInfo, 'games open');
    },
  );

  test('works with the keyboard; Escape closes the menu, not the panel', async ({ page }) => {
    await openApp(page);
    await pickPoint(page);
    await moreButton(page).focus();
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeVisible();
    // The main list, in order, up to Games…
    for (const selector of Object.values(MAIN_ITEMS).slice(0, 9)) {
      await page.keyboard.press('Tab');
      await expect(page.locator(selector)).toBeFocused();
    }
    // Games… swaps in the games, Back first, and Back returns.
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('.panel__games-back')).toBeFocused();
    for (const selector of Object.values(GAME_ITEMS).slice(1)) {
      await page.keyboard.press('Tab');
      await expect(page.locator(selector)).toBeFocused();
    }
    for (let i = 1; i < Object.keys(GAME_ITEMS).length; i++) await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.panel__games-back')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.panel__games')).toBeFocused();
    await expect(page.locator('.panel__balloon')).toBeHidden();
    await page.keyboard.press('Tab');
    await expect(page.locator('.panel__past')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('.panel__start')).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();
    await expect(moreButton(page)).toBeFocused();
    await expect(moreButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#panel')).toBeVisible();

    // An action from the keyboard (Start here, the last item): the menu
    // closes, focus back on ⋯.
    await page.keyboard.press('Enter');
    for (let i = 0; i < 11; i++) await page.keyboard.press('Tab');
    await expect(page.locator('.panel__start')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu(page)).toBeHidden();
    await expect(moreButton(page)).toBeFocused();
    await expect(page.locator('.panel__start-mark')).toBeVisible();
  });

  test('says what Start here did, as the menu has closed', async ({ page }) => {
    await openApp(page);
    await pickPoint(page);
    const status = page.locator('.panel__action-status');
    await moreButton(page).click();
    await page.getByRole('button', { name: 'Start here' }).click();
    await expect(menu(page)).toBeHidden();
    await expect(status).toHaveText('The app will open here.');

    await moreButton(page).click();
    await expect(page.getByRole('button', { name: 'Start here' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Start here' }).click();
    await expect(status).toHaveText('The app will open at the world map.');
  });

  test('a click outside closes it', async ({ page }) => {
    await openApp(page);
    await pickPoint(page);
    await moreButton(page).click();
    await expect(menu(page)).toBeVisible();
    await page.locator('#panel-title').click();
    await expect(menu(page)).toBeHidden();
    await expect(page.locator('#panel')).toBeVisible();
  });

  test('another place closes it', async ({ page }) => {
    await openApp(page);
    await pickPoint(page);
    await moreButton(page).click();
    await expect(menu(page)).toBeVisible();
    await page.locator('#search-input').fill('Oslo');
    await page.getByRole('listbox', { name: 'Places' }).getByRole('option').first().click();
    await expect(page.locator('#panel-title')).toHaveText('Oslo, Norway');
    await expect(menu(page)).toBeHidden();
  });

  test(
    "December's longer menu (the advent calendar too) fits on screen",
    { tag: '@layout' },
    async ({ page }) => {
      await page.clock.setSystemTime(new Date(2026, 11, 3, 12, 0));
      await openApp(page);
      await pickPoint(page);
      await expect(page.locator('.current__temp')).toBeVisible();
      await moreButton(page).click();
      const items = { ...MAIN_ITEMS, advent: '.panel__advent' };
      await expect(page.locator('.panel__advent')).toBeVisible();
      await expect.poll(async () => offScreen(page, await visibleBoxes(page, items))).toEqual([]);
      expect(await visibleBoxes(page, items)).toHaveLength(Object.keys(items).length);
    },
  );

  test(
    'the longest menu (December and snow: advent and ski wax too) fits on screen',
    { tag: '@layout' },
    async ({ page }) => {
      await page.clock.setSystemTime(new Date(2026, 11, 3, 12, 0));
      await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
        if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
        const forecast = forecastFixture();
        forecast.current.snow_depth = 0.2;
        return route.fulfill({ json: forecast });
      });
      await openApp(page);
      await pickPoint(page);
      await expect(page.locator('.current__temp')).toBeVisible();
      await moreButton(page).click();
      const items = { ...MAIN_ITEMS, advent: '.panel__advent', 'ski wax': '.panel__ski-wax' };
      await expect(page.locator('.panel__ski-wax')).toBeVisible();
      await expect.poll(async () => offScreen(page, await visibleBoxes(page, items))).toEqual([]);
      expect(await visibleBoxes(page, items)).toHaveLength(Object.keys(items).length);
    },
  );

  test(
    'on a collapsed phone sheet, opens the sheet first',
    { tag: '@layout' },
    async ({ page }) => {
      test.skip(!isMobileLayout(page), 'bottom sheet is phone-only');
      await openApp(page);
      await pickPoint(page);
      const handle = page.getByRole('button', { name: 'Weather details' });
      await handle.click();
      await expect(handle).toHaveAttribute('aria-expanded', 'false');

      await moreButton(page).click();
      await expect(handle).toHaveAttribute('aria-expanded', 'true');
      await expect(menu(page)).toBeVisible();
      await expect
        .poll(async () => offScreen(page, await visibleBoxes(page, MAIN_ITEMS)))
        .toEqual([]);
    },
  );
});

// A tester never found ⋯ and never scrolled the weather (2026-12-06): the
// button says "More", the credit scrolls with the weather instead of being
// pinned under it, "More to explore" ends the weather, and a fade shows
// there's more below.
test.describe('finding the rest: "⋯ More", the end of the weather, the fade', () => {
  const explore = (page: Page) => page.locator('.panel__explore');

  test(
    '"⋯ More" fits the header; the credit and More to explore end the weather',
    {
      tag: '@layout',
    },
    async ({ page }) => {
      await openApp(page);
      await pickPoint(page);
      await expect(moreButton(page)).toContainText('More');
      expect(
        overlappingPairs(
          await visibleBoxes(page, {
            title: '.panel__heading',
            favourite: '.panel__favourite',
            more: '.panel__more',
            close: '.panel__close',
          }),
        ),
      ).toEqual([]);
      // Last in the scrolling weather, not pinned below it.
      await expect(page.locator('.panel__body > :last-child')).toHaveClass('panel__end');
      await expect(page.locator('.panel__body .panel__credit')).toContainText('Open-Meteo.com');
      await expect(explore(page).getByRole('heading', { name: 'More to explore' })).toBeAttached();
      await expect(explore(page).getByRole('button')).toHaveText([
        /Games/,
        /Ask the frog/,
        /Weather on a day/,
        /Share as a picture/,
      ]);
      await explore(page).scrollIntoViewIfNeeded();
      expect(overlappingPairs(await visibleBoxes(page, { items: '.panel__explore-item' }))).toEqual(
        [],
      );
    },
  );

  test('More to explore opens the same things as the ⋯ menu', async ({ page }) => {
    await openApp(page);
    await pickPoint(page);
    await explore(page).getByRole('button', { name: 'Games' }).click();
    await expect(menu(page).getByRole('button', { name: 'Temperature quiz' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toBeHidden();

    await explore(page).getByRole('button', { name: 'Ask the frog' }).click();
    await expect(page.locator('.frog')).toBeVisible();

    await explore(page).getByRole('button', { name: 'Weather on a day…' }).click();
    await expect(page.getByRole('dialog', { name: 'Weather on a day' })).toBeVisible();
  });

  test('a fade at the bottom while there is more weather, gone at the end', async ({ page }) => {
    await openApp(page);
    await pickPoint(page);
    const content = page.locator('#panel-content');
    await expect(content).toHaveClass(/panel__content--more/);
    await page.locator('.panel__body').evaluate((body) => (body.scrollTop = body.scrollHeight));
    await expect(content).not.toHaveClass(/panel__content--more/);
  });
});
