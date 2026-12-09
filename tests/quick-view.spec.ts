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

const OSLO = { name: 'Oslo', lat: 59.91, lng: 10.75 };
const TAMPERE = { name: 'Tampere', lat: 61.5, lng: 23.76 };

async function withFavourites(page: Page, places = [OSLO, TAMPERE]) {
  await page.addInitScript((saved) => {
    localStorage.setItem(
      'nordic-weather:favourites',
      JSON.stringify({ version: 1, places: saved }),
    );
  }, places);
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
/** The page shown now (the others are inert). */
const SHOWN = '.quick-view__page:not([inert])';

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
    await expect(view.locator(SHOWN).locator('.quick-view__temp')).toHaveText(/°/);
    await expect(view.locator(SHOWN).locator('.quick-view__feels')).toContainText('Feels like');
    await expect(view.locator(SHOWN).locator('.quick-view__feels')).toContainText(/High .+, low /);
    await expect(view.locator(SHOWN).locator('.quick-view__status')).toContainText(
      /Start place · Updated/,
    );
    // Always a warnings line: none in effect, and whose.
    await expect(view.locator(SHOWN).locator('.warnings__coverage')).toContainText(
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
    await expect(view.locator(SHOWN).locator('.hourly__item')).toHaveCount(24);
    await expect(view.locator(SHOWN).locator('.hourly__item').first()).toContainText('Now');
    const strip = view.locator(SHOWN).locator('ol.hourly');
    expect(await strip.evaluate((list) => list.scrollWidth > list.clientWidth)).toBe(true);
    await view.locator(SHOWN).locator('.hourly__item').last().scrollIntoViewIfNeeded();
    await expect(view.locator(SHOWN).locator('.hourly__item').last()).toBeInViewport();
    await expect(view.locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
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
      const box = quickView(page).locator(SHOWN).locator('.warning').first();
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
      await expect(view.locator(SHOWN).locator('.quick-view__temp')).toHaveText(/°/);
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
    await expect(view.locator(SHOWN).locator('.quick-view__temp')).toHaveText(/°C/);
    await view.getByRole('button', { name: 'Settings' }).click();
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await settings.getByRole('button', { name: '°F' }).click();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    await expect(view.locator(SHOWN).locator('.quick-view__temp')).toHaveText(/°F/);
    await expect(view.locator(SHOWN).locator('.quick-view__feels')).not.toContainText('°C');
    await expect(view.locator(SHOWN).locator('.hourly__temp').first()).toHaveText(/°F/);
    await expect(view.locator(SHOWN).locator('.quick-view__high').first()).toHaveText(/°F/);

    // Opening the app again: °F from the start.
    await page.goto('/');
    await page.goto('/#homescreen');
    await expect(quickView(page).locator(SHOWN).locator('.quick-view__temp')).toHaveText(/°F/);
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
      await withFavourites(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      const first = view.locator(SHOWN);
      await expect(first.locator('.quick-view__day')).toHaveCount(3);
      await expect(first.locator('.warnings__coverage')).toBeVisible();

      // The top row, the page and the map button, then the parts inside the
      // page (which may scroll: its parts can sit under the button, clipped).
      expect(
        overlappingPairs(
          await visibleBoxes(page, {
            previous: '.quick-view__previous',
            dots: '.quick-view__dots',
            next: '.quick-view__next',
            here: '.quick-view__here',
            settings: '.quick-view__settings',
            page: '.quick-view__page:not([inert])',
            map: '.quick-view__map',
          }),
        ),
      ).toEqual([]);
      expect(
        overlappingPairs(
          await visibleBoxes(page, {
            place: '.quick-view__place',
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
        previous: '.quick-view__previous',
        next: '.quick-view__next',
        here: '.quick-view__here',
        settings: '.quick-view__settings',
        place: '.quick-view__page:not([inert]) .quick-view__place',
        temperature: '.quick-view__page:not([inert]) .quick-view__temp',
      });
      expect(top).toHaveLength(6);
      for (const arrow of [
        view.locator('.quick-view__previous'),
        view.locator('.quick-view__next'),
      ]) {
        const button = (await arrow.boundingBox())!;
        expect(button.height).toBeGreaterThanOrEqual(44);
        // The ‹ › sit in the middle of their circles (a typed character
        // sat low and to one side on iPhone).
        const icon = (await arrow.locator('svg').boundingBox())!;
        expect(Math.abs(icon.x + icon.width / 2 - (button.x + button.width / 2))).toBeLessThan(1);
        expect(Math.abs(icon.y + icon.height / 2 - (button.y + button.height / 2))).toBeLessThan(1);
      }
      expect(offScreen(page, top)).toEqual([]);
      // One screen, like an app: the view itself never scrolls; the place
      // and the map button stay put (only the middle scrolls, where it
      // doesn't fit).
      const map = view.getByRole('button', { name: 'Open the map' });
      await expect(map).toBeInViewport({ ratio: 1 });
      expect(await view.evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight)).toBe(0);
      // Nor sideways: only the strip of pages and the hour strip do.
      const wider = await view.evaluate((dialog) =>
        [dialog, ...dialog.querySelectorAll('.quick-view__body, .quick-view__page')]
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

  test.describe('pages: the start place, then the favourites', () => {
    /** The forecast requests for a latitude (the fake services answer all). */
    function forecastsFor(page: Page, lat: number): string[] {
      const asked: string[] = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (
          url.hostname === 'api.open-meteo.com' &&
          url.searchParams.get('latitude') === String(lat)
        )
          asked.push(request.url());
      });
      return asked;
    }

    test('opens at the start place; ‹ › and the keys go through the favourites', async ({
      page,
    }) => {
      await startPlace(page);
      await withFavourites(page);
      await page.goto('/#homescreen');
      await expect(quickView(page)).toBeVisible();
      // To the left: the 📍 page; to the right, the favourites.
      await expect(
        page.getByRole('button', { name: 'Previous place: Where you are' }),
      ).toBeEnabled();
      const next = page.getByRole('button', { name: 'Next place: Oslo' });
      await next.click();
      // The dialog is named after the page shown.
      const oslo = page.getByRole('dialog', { name: 'Oslo' });
      await expect(oslo).toBeVisible();
      await expect(
        oslo.locator('.quick-view__page:not([inert]) .quick-view__status'),
      ).toContainText(/Favourite · Updated/);
      await expect(oslo.locator('.quick-view__page:not([inert]) .quick-view__day')).toHaveCount(3);
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('dialog', { name: 'Tampere' })).toBeVisible();
      await expect(page.getByRole('button', { name: /^Next place/ })).toBeDisabled();
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      await expect(quickView(page)).toBeVisible();
      // Only the page shown can be read: the others are inert.
      await expect(page.locator('.quick-view__page:not([inert])')).toHaveCount(1);
    });

    test("a favourite's weather loads only when its page is shown", async ({ page }) => {
      await startPlace(page);
      await withFavourites(page);
      const oslo = forecastsFor(page, OSLO.lat);
      const tampere = forecastsFor(page, TAMPERE.lat);
      await page.goto('/#homescreen');
      await expect(quickView(page).locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
      // Opening costs what it did: no requests for the other pages.
      await page.waitForTimeout(1000);
      expect(oslo).toEqual([]);
      expect(tampere).toEqual([]);
      // Shown: Oslo's; and once swiped, the next one's too.
      await page.getByRole('button', { name: 'Next place: Oslo' }).click();
      await expect.poll(() => oslo.length).toBe(1);
      await expect.poll(() => tampere.length).toBe(1);
      // Back and forth again: this visit's copy, no new requests.
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowRight');
      await expect(page.getByRole('dialog', { name: 'Oslo' })).toBeVisible();
      expect(oslo).toHaveLength(1);
    });

    test('a swipe changes the page; scrolling the hours does not', async ({ page }) => {
      await startPlace(page);
      await withFavourites(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      await expect(view.locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
      // The hour strip scrolls on its own.
      await view
        .locator(SHOWN)
        .locator('.hourly')
        .evaluate((strip) => strip.scrollBy({ left: 300 }));
      await page.waitForTimeout(300);
      await expect(quickView(page)).toBeVisible();
      // A swipe across the page (as the strip of pages scrolls): the start
      // place is the second page (📍 first), Oslo the third.
      await page
        .locator('.quick-view__pages')
        .evaluate((strip) => strip.scrollTo({ left: 2 * strip.clientWidth }));
      await expect(page.getByRole('dialog', { name: 'Oslo' })).toBeVisible();
    });

    test("Open the map on a favourite's page: the map at that place", async ({ page }) => {
      await startPlace(page);
      await withFavourites(page);
      await page.goto('/#homescreen');
      await page.getByRole('button', { name: 'Next place: Oslo' }).click();
      const oslo = page.getByRole('dialog', { name: 'Oslo' });
      await oslo.getByRole('button', { name: 'Open the map' }).click();
      await expect(page.locator('.quick-view')).toHaveCount(0);
      await expect(page.locator('#panel .panel__title')).toContainText('Oslo');
      expect(new URL(page.url()).hash).toMatch(/^#at=59\.91,10\.75/);
    });

    test('no favourites: the 📍 page and the start place', async ({ page }) => {
      await startPlace(page);
      await page.goto('/#homescreen');
      await expect(quickView(page)).toBeVisible();
      await expect(page.locator('.quick-view__dot')).toHaveCount(2);
      await expect(page.getByRole('button', { name: /^Next place/ })).toBeDisabled();
    });

    test('many favourites: "2 / 13" instead of dots', async ({ page }) => {
      await startPlace(page);
      await withFavourites(
        page,
        Array.from({ length: 11 }, (_, i) => ({ name: `Place ${i + 1}`, lat: 50 + i, lng: 10 })),
      );
      await page.goto('/#homescreen');
      await expect(page.locator('.quick-view__dots')).toHaveText('2 / 13');
      await expect(page.locator('.quick-view__dot')).toHaveCount(0);
    });
  });

  test.describe('📍 the weather where you are, first on the left', () => {
    /**
     * The browser's location, faked: counts the asks; `found` or a refusal.
     * (Helsinki's Kamppi, rounded by the app to 60.17, 24.93.)
     */
    async function fakeLocation(page: Page, answer: 'found' | 'refused') {
      await page.addInitScript((result) => {
        const asked = { count: 0 };
        (window as unknown as { locationAsks: typeof asked }).locationAsks = asked;
        Object.defineProperty(navigator, 'geolocation', {
          value: {
            getCurrentPosition(found: PositionCallback, failed: PositionErrorCallback) {
              asked.count++;
              if (result === 'found') {
                found({
                  coords: { latitude: 60.1689, longitude: 24.9318, accuracy: 30 },
                  timestamp: Date.now(),
                } as GeolocationPosition);
              } else {
                failed({
                  code: 1,
                  PERMISSION_DENIED: 1,
                  POSITION_UNAVAILABLE: 2,
                  TIMEOUT: 3,
                  message: 'denied',
                } as GeolocationPositionError);
              }
            },
          },
        });
      }, answer);
    }
    const asks = (page: Page) =>
      page.evaluate(
        () => (window as unknown as { locationAsks: { count: number } }).locationAsks.count,
      );

    test('never asked on opening; 📍 asks, then shows the weather there', async ({ page }) => {
      await startPlace(page);
      await withFavourites(page);
      await fakeLocation(page, 'found');
      const forecasts: string[] = [];
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.hostname === 'api.open-meteo.com' && url.searchParams.get('latitude') === '60.17')
          forecasts.push(url.searchParams.get('longitude')!);
      });
      await page.goto('/#homescreen');
      await expect(quickView(page).locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
      // Swiping to the 📍 page doesn't ask either: it shows the button.
      await page.getByRole('button', { name: 'Previous place: Where you are' }).click();
      const here = page.getByRole('dialog', { name: 'Where you are' });
      await expect(here.getByRole('button', { name: 'Show the weather where I am' })).toBeVisible();
      await expect(here.getByText('asked for only when you press the button')).toBeVisible();
      expect(await asks(page)).toBe(0);

      await here.getByRole('button', { name: 'Show the weather where I am' }).click();
      await expect(here.locator('.quick-view__page:not([inert]) .quick-view__day')).toHaveCount(3);
      await expect(
        here.locator('.quick-view__page:not([inert]) .quick-view__status'),
      ).toContainText('Your location · Updated');
      expect(await asks(page)).toBe(1);
      // Rounded to about 1 km before it's sent.
      expect(forecasts).toContain('24.93');
    });

    test('📍 in the top row: straight to the weather where you are', async ({ page }) => {
      await startPlace(page);
      await fakeLocation(page, 'found');
      await page.goto('/#homescreen');
      await expect(quickView(page).locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
      await page.getByRole('button', { name: 'Weather where I am', exact: true }).click();
      const here = page.getByRole('dialog', { name: 'Where you are' });
      await expect(here.locator('.quick-view__page:not([inert]) .quick-view__day')).toHaveCount(3);
      expect(await asks(page)).toBe(1);
    });

    test(
      '📍 and ⚙ are the map screen’s own icons, centred in their circles',
      {
        tag: '@layout',
      },
      async ({ page }) => {
        await startPlace(page);
        await page.goto('/#homescreen');
        const view = quickView(page);
        await expect(view.locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
        const shapes = (selector: string) =>
          page
            .locator(selector)
            .first()
            .evaluate((svg) => svg.innerHTML.replace(/\s+/g, ' '));
        expect(await shapes('.quick-view__here svg')).toBe(await shapes('#locate-button svg'));
        expect(await shapes('.quick-view__settings svg')).toBe(
          await shapes('#settings-button svg'),
        );
        // Safari put the inline icons off centre (owner, 2026-12-05).
        for (const button of ['.quick-view__here', '.quick-view__settings']) {
          const circle = await page.locator(button).boundingBox();
          const icon = await page.locator(`${button} svg`).boundingBox();
          if (!circle || !icon) throw new Error(`${button} not shown`);
          expect(Math.abs(icon.x + icon.width / 2 - (circle.x + circle.width / 2))).toBeLessThan(1);
          expect(Math.abs(icon.y + icon.height / 2 - (circle.y + circle.height / 2))).toBeLessThan(
            1,
          );
        }
      },
    );

    test('refused: says so calmly, and the button stays for another try', async ({ page }) => {
      await startPlace(page);
      await fakeLocation(page, 'refused');
      await page.goto('/#homescreen');
      await expect(quickView(page).locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
      await page.getByRole('button', { name: 'Weather where I am', exact: true }).click();
      const here = page.getByRole('dialog', { name: 'Where you are' });
      await expect(
        here.getByRole('status').filter({ hasText: 'Location access is blocked' }),
      ).toBeVisible();
      await expect(here.getByRole('button', { name: 'Show the weather where I am' })).toBeVisible();
    });
  });

  test.describe('on an iPhone 13 from the home screen (no browser bars)', () => {
    test.use({ viewport: { width: 390, height: 760 } });

    test('everything fits, ‹ › included: nothing to scroll', async ({ page }) => {
      await startPlace(page);
      await withFavourites(page);
      await page.goto('/#homescreen');
      const view = quickView(page);
      const first = view.locator(SHOWN);
      await expect(first.locator('.quick-view__day')).toHaveCount(3);
      await expect(first.locator('.quick-view__extras .aqi')).toBeVisible();
      const middle = view.locator(SHOWN);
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
      await expect(view.locator(SHOWN).locator('.quick-view__day')).toHaveCount(3);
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
      await expect(view.locator(SHOWN).locator('.quick-view__status')).toContainText(
        'Aloituspaikka',
      );
      await expect(view.getByText('Seuraavat 24 tuntia')).toBeVisible();
      await expect(view.getByText('Tulevat päivät')).toBeVisible();
      await expect(view.getByRole('region', { name: 'Ilmanlaatu' })).toBeVisible();
      await expect(view.getByRole('region', { name: 'UV tänään' })).toBeVisible();
      await expect(view.locator(SHOWN).locator('.quick-view__feels')).toContainText(
        /Ylin .+, alin /,
      );
    });
  });
});
