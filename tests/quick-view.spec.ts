// Quick view (src/quick-view/, src/opens-to.ts): the start place's weather
// on one screen, from the home screen icon (faked: Safari's
// navigator.standalone), at #homescreen, or always by Settings → Opens to.
// A link to a place always opens the map.

import type { Page } from '@playwright/test';
import {
  expect,
  offScreen,
  openSettings,
  overlappingPairs,
  test,
  visibleBoxes,
  waitForTiles,
} from './helpers';

const HELSINKI = { lat: 60.17, lng: 24.94, name: 'Helsinki' };

async function startPlace(page: Page) {
  await page.addInitScript((place) => {
    localStorage.setItem('nordic-weather:start-place', JSON.stringify({ version: 1, place }));
  }, HELSINKI);
}

/** Opened from the home screen icon (as Safari tells the page). */
async function fromHomeScreen(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'standalone', { get: () => true });
  });
}

async function opensTo(page: Page, value: 'auto' | 'quick' | 'map') {
  await page.addInitScript((choice) => {
    localStorage.setItem('nordic-weather:opens-to', JSON.stringify({ version: 1, value: choice }));
  }, value);
}

const quickView = (page: Page) => page.getByRole('dialog', { name: 'Helsinki' });

async function expectMap(page: Page) {
  await expect(page.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await waitForTiles(page);
  await expect(page.locator('.quick-view')).toHaveCount(0);
}

test.describe('quick view', () => {
  test('from the home screen: the start place on one screen, then the map', async ({ page }) => {
    await startPlace(page);
    await fromHomeScreen(page);
    await page.goto('/');
    const view = quickView(page);
    await expect(view).toBeVisible();
    await expect(view.locator('.quick-view__temp')).toHaveText(/°/);
    await expect(view.locator('.quick-view__feels')).toContainText('Feels like');
    await expect(view.locator('.quick-view__feels')).toContainText(/High .+, low /);
    await expect(view.locator('.quick-view__status')).toContainText(/Start place · Updated/);
    // Always a warnings line: none in effect, and whose.
    await expect(view.locator('.warnings__coverage')).toContainText(
      'No official warnings in effect',
    );
    // Air quality on the place's scale, and today's UV peak with the hours
    // that need sun protection (as in the panel).
    const air = view.getByRole('region', { name: 'Air quality' });
    await expect(air).toHaveText(/Air quality\s*30\s*Fair\s*European AQI/);
    const uv = view.getByRole('region', { name: 'UV today' });
    await expect(uv.locator('.uv')).toHaveText('3 Moderate');
    await expect(uv).toContainText('Sun protection 11:00–13:00');
    // A whole day, scrolled sideways as in the panel.
    await expect(view.locator('.hourly__item')).toHaveCount(24);
    await expect(view.locator('.hourly__item').first()).toContainText('Now');
    const strip = view.locator('ol.hourly');
    expect(await strip.evaluate((list) => list.scrollWidth > list.clientWidth)).toBe(true);
    await view.locator('.hourly__item').last().scrollIntoViewIfNeeded();
    await expect(view.locator('.hourly__item').last()).toBeInViewport();
    await expect(view.locator('.quick-view__day')).toHaveCount(3);
    // The address stays plain while it's open.
    expect(new URL(page.url()).hash).toBe('');

    await view.getByRole('button', { name: 'Open the map' }).click();
    await expect(page.locator('.quick-view')).toHaveCount(0);
    await expect(page.locator('#panel .panel__title')).toContainText('Helsinki');
    await expect(page.locator('.current__temp')).toBeVisible();
    expect(new URL(page.url()).hash).toMatch(/^#at=60\.17,24\.94/);
  });

  test.describe('with a warning in effect', () => {
    test.use({ warningsMode: 'active' });

    test('its box, opened on a tap', async ({ page }) => {
      await startPlace(page);
      await page.goto('/#homescreen');
      const box = quickView(page).locator('.warning').first();
      await expect(box).toBeVisible();
      await box.locator('summary').click();
      await expect(box.locator('.warning__text').first()).toBeVisible();
    });
  });

  test.describe('when air quality fails to load', () => {
    test.use({ airQualityMode: 'server-error' });

    test('a dash, and the weather as usual', async ({ page }) => {
      await startPlace(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      await expect(view.getByRole('region', { name: 'Air quality' })).toHaveText(
        /Air quality\s*–$/,
      );
      await expect(view.getByRole('region', { name: 'UV today' }).locator('.uv')).toBeVisible();
      await expect(view.locator('.quick-view__temp')).toHaveText(/°/);
    });
  });

  test('in a browser it opens at the map; #homescreen opens Quick view', async ({ page }) => {
    await startPlace(page);
    await page.goto('/');
    await expect(page.locator('.current__temp')).toBeVisible();
    await expect(page.locator('.quick-view')).toHaveCount(0);

    await page.goto('/#homescreen');
    await expect(quickView(page)).toBeVisible();
    // Escape leaves it for the map, like the button.
    await page.keyboard.press('Escape');
    await expect(page.locator('.quick-view')).toHaveCount(0);
    await expect(page.locator('.current__temp')).toBeVisible();
  });

  test('Settings: Opens to Quick view in a browser too, or the map from the home screen', async ({
    page,
  }) => {
    await startPlace(page);
    await opensTo(page, 'quick');
    await page.goto('/');
    await expect(quickView(page)).toBeVisible();

    await opensTo(page, 'map');
    await fromHomeScreen(page);
    await page.goto('/');
    await expect(page.locator('.current__temp')).toBeVisible();
    await expect(page.locator('.quick-view')).toHaveCount(0);
  });

  test('a link to a place always opens the map, even from the home screen', async ({ page }) => {
    await startPlace(page);
    await fromHomeScreen(page);
    await page.goto('/#at=59.91,10.75&name=Oslo');
    await expect(page.locator('#panel .panel__title')).toContainText('Oslo');
    await expect(page.locator('.quick-view')).toHaveCount(0);
  });

  test('°C/°F: chosen in Settings over it, the view follows at once', async ({ page }) => {
    await startPlace(page);
    await page.goto('/#homescreen');
    const view = quickView(page);
    await expect(view.locator('.quick-view__temp')).toHaveText(/°C/);
    await view.getByRole('button', { name: 'Settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await settings.getByRole('button', { name: '°F' }).click();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    await expect(view.locator('.quick-view__temp')).toHaveText(/°F/);
    await expect(view.locator('.quick-view__feels')).not.toContainText('°C');
    await expect(view.locator('.hourly__temp').first()).toHaveText(/°F/);
    await expect(view.locator('.quick-view__high').first()).toHaveText(/°F/);

    // Opening the app again: °F from the start.
    await page.goto('/');
    await page.goto('/#homescreen');
    await expect(quickView(page).locator('.quick-view__temp')).toHaveText(/°F/);
  });

  test('no start place: the map as before, and Settings has nothing to choose', async ({
    page,
  }) => {
    await fromHomeScreen(page);
    await page.goto('/#homescreen');
    await expectMap(page);
    const settings = await openSettings(page);
    await expect(settings.getByRole('group', { name: 'Opens to' })).toBeHidden();
    await expect(settings.getByRole('button', { name: 'Open Quick view' })).toBeHidden();
  });

  test('Settings: the choice is saved; Open Quick view opens it', async ({ page }) => {
    await startPlace(page);
    await page.goto('/');
    await expect(page.locator('.current__temp')).toBeVisible();
    const settings = await openSettings(page);
    const group = settings.getByRole('group', { name: 'Opens to' });
    await expect(group.getByRole('button', { name: 'Automatic' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await group.getByRole('button', { name: 'Quick view' }).click();
    await expect(group.getByRole('button', { name: 'Quick view' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem('nordic-weather:opens-to')!)),
    ).toEqual({ version: 1, value: 'quick' });

    await settings.getByRole('button', { name: 'Open Quick view' }).click();
    await expect(settings).toBeHidden();
    await expect(quickView(page)).toBeVisible();
    // ⚙ in Quick view opens Settings over it.
    await quickView(page).getByRole('button', { name: 'Settings' }).click();
    await expect(settings).toBeVisible();
  });

  test(
    'fits the screen: nothing overlaps, the top on screen, the map button reachable',
    {
      tag: '@layout',
    },
    async ({ page }) => {
      await startPlace(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      await expect(view.locator('.quick-view__day')).toHaveCount(3);
      await expect(view.locator('.warnings__coverage')).toBeVisible();

      // The three areas side by side, then the parts inside the middle one
      // (which may scroll: its parts can sit under the map button, clipped).
      expect(
        overlappingPairs(
          await visibleBoxes(page, {
            place: '.quick-view__place',
            settings: '.quick-view__settings',
            middle: '.quick-view__middle',
            map: '.quick-view__map',
          }),
        ),
      ).toEqual([]);
      expect(
        overlappingPairs(
          await visibleBoxes(page, {
            icon: '.quick-view__icon',
            temperature: '.quick-view__temp',
            feels: '.quick-view__feels',
            air: '.quick-view__fact:first-child',
            uv: '.quick-view__fact:last-child',
            warnings: '.quick-view__warnings',
            hours: '.quick-view__hours',
            days: '.quick-view__days',
          }),
        ),
      ).toEqual([]);
      const top = await visibleBoxes(page, {
        place: '.quick-view__place',
        settings: '.quick-view__settings',
        temperature: '.quick-view__temp',
      });
      expect(top).toHaveLength(3);
      expect(offScreen(page, top)).toEqual([]);
      // One screen, like an app: the view itself never scrolls; the place
      // and the map button stay put (only the middle scrolls, where it
      // doesn't fit).
      const map = view.getByRole('button', { name: 'Open the map' });
      await expect(map).toBeInViewport({ ratio: 1 });
      expect(await view.evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight)).toBe(0);
      // Nor sideways: only the hour strip does.
      const wider = await view.evaluate((dialog) =>
        [dialog, ...dialog.querySelectorAll('.quick-view__body, .quick-view__middle')]
          .filter((part) => part.scrollWidth > part.clientWidth)
          .map((part) => `${part.className} ${part.scrollWidth}/${part.clientWidth}`),
      );
      expect(wider).toEqual([]);
      const box = (await map.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);

      // Readable: nothing under 13 px.
      const tooSmall = await page.evaluate(() =>
        [...document.querySelectorAll('.quick-view *')]
          .filter((element) => !element.closest('.visually-hidden'))
          .filter((element) =>
            [...element.childNodes].some(
              (node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim(),
            ),
          )
          .map((element) => ({
            text: element.textContent!.trim().slice(0, 30),
            px: parseFloat(getComputedStyle(element).fontSize),
          }))
          .filter((item) => item.px < 13)
          .map((item) => `"${item.text}" is ${item.px} px`),
      );
      expect(tooSmall).toEqual([]);
    },
  );

  test.describe('on an iPhone 13 from the home screen (no browser bars)', () => {
    test.use({ viewport: { width: 390, height: 760 } });

    test('everything fits: nothing to scroll', async ({ page }) => {
      await startPlace(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      await expect(view.locator('.quick-view__day')).toHaveCount(3);
      await expect(view.locator('.quick-view__extras .aqi')).toBeVisible();
      const middle = view.locator('.quick-view__middle');
      expect(await middle.evaluate((part) => part.scrollHeight - part.clientHeight)).toBe(0);
    });
  });

  test(
    'follows the colours chosen in Settings: the 1990s skin',
    { tag: '@layout' },
    async ({ page }) => {
      await startPlace(page);
      await page.addInitScript(() => localStorage.setItem('nordic-weather:skin', '"nineties"'));
      await page.goto('/#homescreen');
      const view = quickView(page);
      await expect(view.locator('.quick-view__day')).toHaveCount(3);
      const look = await view.evaluate((dialog) => {
        const style = (selector: string) => getComputedStyle(dialog.querySelector(selector)!);
        return {
          skin: document.documentElement.dataset.skin,
          dark: document.documentElement.dataset.theme === 'dark',
          background: getComputedStyle(dialog).backgroundColor,
          font: style('.quick-view__day').fontFamily,
          temperature: style('.quick-view__temp').fontFamily,
          bar: style('.quick-view__top').backgroundColor,
          place: style('.quick-view__place').color,
          corners: style('.quick-view__map').borderRadius,
        };
      });
      expect(look.skin).toBe('nineties');
      // Tahoma, the typewriter temperature, square buttons; in light a grey
      // window with a navy title bar, in dark a green-on-black DOS terminal.
      expect(look.font).toContain('Tahoma');
      expect(look.temperature).toContain('Courier New');
      if (look.dark) {
        expect(look.background).toBe('rgb(10, 10, 10)');
        expect(look.place).toBe('rgb(51, 255, 102)');
      } else {
        expect(look.background).toBe('rgb(223, 223, 223)');
        expect(look.bar).toBe('rgb(0, 0, 128)');
        expect(look.place).toBe('rgb(255, 255, 255)');
      }
      expect(look.corners).toBe('0px');
    },
  );

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('"Pikanäkymä" texts', async ({ page }) => {
      await startPlace(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      await expect(view.getByRole('button', { name: 'Avaa kartta' })).toBeVisible();
      await expect(view.locator('.quick-view__status')).toContainText('Aloituspaikka');
      await expect(view.getByText('Seuraavat 24 tuntia')).toBeVisible();
      await expect(view.getByText('Tulevat päivät')).toBeVisible();
      await expect(view.getByRole('region', { name: 'Ilmanlaatu' })).toBeVisible();
      await expect(view.getByRole('region', { name: 'UV tänään' })).toBeVisible();
      await expect(view.locator('.quick-view__feels')).toContainText(/Ylin .+, alin /);
    });
  });
});
