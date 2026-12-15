// "🚗 Drift here" (src/drift/): the ⋯ menu opens the game for the place
// shown, the road from its weather (the test forecast: light rain, 4.6 °C,
// wind 5.7 m/s from SW), a 20 s run with the arrow keys or taps, the best
// score kept, sharing; no weather request of its own and no game code until
// it's opened. (The rules themselves: drift-physics.spec.ts.)

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { STANDARD_CAR } from '../src/drift/car';
import { forecastFixture } from './fixtures/forecast';
import { expect, offScreen, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo';
const card = (page: Page) => page.getByRole('dialog', { name: /Drift: Oslo/ });
const road = (page: Page) => page.locator('.drift__road');
const time = (page: Page) => page.locator('.drift__time');
const overlay = (page: Page) => page.locator('.drift__overlay');
const result = (page: Page) => page.locator('.drift__status');

async function openDrift(page: Page) {
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
  await placeAction(page, 'Drift here');
  await expect(card(page)).toBeVisible();
}

/** Requests to the site's own files and to Open-Meteo, counted. */
function watchRequests(page: Page) {
  const seen = { game: 0, weather: 0 };
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/^\/assets\/drift-[^/]+\.js$/.test(url.pathname)) seen.game++;
    if (url.hostname.endsWith('.open-meteo.com')) seen.weather++;
  });
  return seen;
}

test.describe('drift game', () => {
  test('opens from the ⋯ menu: the road from the weather, no requests of its own', async ({
    page,
  }) => {
    const seen = watchRequests(page);
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    // Give everything else time to load: still no game code.
    await page.waitForTimeout(500);
    expect(seen.game).toBe(0);
    const weatherBefore = seen.weather;

    await placeAction(page, 'Drift here');
    await expect(card(page)).toBeVisible();
    // The game, and the tiny re-export file Vite adds since the daily drift
    // loads the same code (both preloaded together).
    expect(seen.game).toBeGreaterThanOrEqual(1);
    await expect(road(page)).toHaveText(/^Wet road, .?5 °C, grip 50 %$/);
    await expect(page.locator('.drift__wind')).toHaveText(/^Wind .+ from SW: it pushes the car\.$/);
    await expect(overlay(page)).toHaveText('Tap to start drifting');
    await expect(time(page)).toHaveText('30 s');
    // Nothing to share yet: Share comes with a result, in the box over the track.
    await expect(page.locator('#drift .fun-overlay__share')).toHaveCount(0);
    // The track has the focus: the arrow keys play straight away.
    await expect(page.locator('.drift__canvas')).toBeFocused();

    // Playing a little asks nothing either.
    await page.keyboard.down('ArrowLeft');
    await expect(time(page)).not.toHaveText('30 s', { timeout: 3000 });
    await page.keyboard.up('ArrowLeft');
    expect(seen.weather).toBe(weatherBefore);
  });

  test('a full run with the arrow keys: score, best kept, share', async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          (window as unknown as { shared?: ShareData }).shared = data;
        },
      });
    });
    await openDrift(page);
    await page.keyboard.down('ArrowRight');
    await expect(overlay(page)).toBeHidden();
    await page.waitForTimeout(1500);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowLeft');
    await expect(result(page)).toContainText('Time!', { timeout: 80_000 });
    await page.keyboard.up('ArrowLeft');
    await expect(time(page)).toHaveText('0 s');
    await expect(result(page)).toHaveText(/^Time! [\d,]+ points on a wet road, \d+ laps\./);
    // The result in the "again" box over the track: the score big, then what to do.
    await expect(overlay(page)).toHaveText(
      /^Score [\d,]+(New best!)?Tap to drift againShare result$/,
    );
    // Something to send now: Share, solid, in that box where the thumb is.
    const share = overlay(page).getByRole('button', { name: 'Share result' });
    await expect(share).toHaveClass(/fun-primary/);
    await expect(share).toBeInViewport({ ratio: 1 });

    // A run can end with 0 points (hits wipe drifts): then nothing is saved.
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:drift') ?? 'null'),
    );
    if (saved?.best?.rain > 0) {
      expect(saved.version).toBe(1);
      await expect(page.locator('.drift__best')).toHaveText(/^Best on a wet road: [\d,]+$/);
    } else {
      await expect(result(page)).toHaveText(/^Time! 0 points/);
    }

    await share.click();
    // Sharing doesn't start the next run.
    await expect(overlay(page)).toBeVisible();
    const sharedData = () =>
      page.evaluate(() => (window as unknown as { shared?: ShareData }).shared);
    await expect.poll(sharedData).toBeTruthy();
    const shared = (await sharedData())!;
    expect(shared.text).toMatch(
      /^I drifted [\d,]+ pts on a wet road in Oslo, .?5 °C, on weatherpin\.app\nRace my ghost on the same course:\nhttps:\/\/.+\/#drift=4\.\d{8}\.5991,1075\.rain\.46\.57\.225\.-\.00000000\.\d{3,4}\.\d+\.[A-Za-z0-9_-]+\.Oslo$/,
    );
  });

  test('taps start and steer; closing stops the game; a hidden page pauses it', async ({
    page,
  }) => {
    await openDrift(page);
    const canvas = page.locator('.drift__canvas');
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5);
    await page.mouse.down();
    await expect(overlay(page)).toBeHidden();
    await expect(time(page)).not.toHaveText('30 s', { timeout: 3000 });
    await page.mouse.up();

    // Switching away pauses it.
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(overlay(page)).toHaveText('Paused. Tap to go on.');
    const paused = await time(page).textContent();
    await page.waitForTimeout(1200);
    await expect(time(page)).toHaveText(paused!);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    });
    await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.5);
    await expect(overlay(page)).toBeHidden();

    // Closing stops it: the clock no longer runs.
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(card(page)).toBeHidden();
    const closedAt = await time(page).textContent();
    await page.waitForTimeout(1200);
    expect(await time(page).textContent()).toBe(closedAt);
  });

  test('the daily course, the lap counter, sound off until turned on', async ({ page }) => {
    await openDrift(page);
    await expect(page.locator('.drift__lap')).toHaveText(/^Lap 1 · gate 1\/[4-6]$/);
    await expect(page.locator('.drift__next')).toHaveText(
      /^New course in \d+ h \d+ min$|^New course in \d+ min$/,
    );
    // In the title bar beside ×, as in every game.
    const sound = card(page).locator('header').getByRole('button', { name: 'Sound' });
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:drift') ?? 'null'),
    );
    expect(saved.sound).toBe(true);
  });

  test("a friend's link: their weather and course, their ghost to beat", async ({ page }) => {
    const { driftHash } = await import('../src/drift/link');
    const hash = driftHash({
      day: '2026-11-15',
      lat: 69.65,
      lng: 18.96,
      surface: 'ice',
      temperature: -6,
      windSpeed: 1,
      windFrom: 270,
      night: true,
      fog: false,
      power: 1,
      car: STANDARD_CAR,
      score: 3420,
      path: [190, 360, -157, 190, 330, -157, 190, 300, -157],
      name: 'Tromsø',
    });
    await page.goto('/' + hash);
    const friend = page.getByRole('dialog', { name: /Drift: Tromsø/ });
    await expect(friend).toBeVisible();
    await expect(road(page)).toHaveText(/^Black ice, .6 °C, grip 10 % · Night: headlights only$/);
    await expect(overlay(page)).toHaveText('Beat 3,420: tap to start');
    await page.keyboard.down('ArrowLeft');
    await expect(time(page)).not.toHaveText('30 s', { timeout: 3000 });
    await page.keyboard.up('ArrowLeft');
    // Your own race: the place opens, then the game in today's weather there.
    await friend.getByRole('button', { name: 'Drive here in the current weather' }).click();
    await expect(page.locator('.panel__title')).toContainText('Tromsø');
    await expect(friend).toBeVisible();
    await expect(road(page)).toHaveText(/^Wet road, .?5 °C, grip 50 %$/);
    await expect(overlay(page)).toHaveText('Tap to start drifting');
    // Closing: the address is the place's own.
    await friend.getByRole('button', { name: 'Close' }).click();
    await expect(friend).toBeHidden();
    // (The address changes as the card's close event runs: wait for it.)
    await expect.poll(() => new URL(page.url()).hash).toMatch(/^#at=69\.65,18\.96/);
    // An odd link: nothing opens.
    await page.goto('/#drift=1.nonsense');
    await page.waitForTimeout(800);
    await expect(page.locator('#drift')).toBeHidden();
  });

  test('night and fog from the weather there', async ({ page }) => {
    const dark = forecastFixture();
    dark.current.is_day = 0;
    dark.current.weather_code = 45;
    await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
      const url = new URL(route.request().url());
      if (!url.searchParams.get('hourly')?.startsWith('temperature_2m,weather_code,')) {
        return route.fallback();
      }
      return route.fulfill({ json: dark });
    });
    await openDrift(page);
    await expect(road(page)).toHaveText(/ · Night: headlights only · Fog$/);
    // It plays in the dark (no errors drawing the headlights).
    await page.keyboard.down('ArrowRight');
    await expect(time(page)).not.toHaveText('30 s', { timeout: 3000 });
    await page.keyboard.up('ArrowRight');
  });

  test('black ice below zero after rain', async ({ page }) => {
    const icy = forecastFixture();
    icy.current.temperature_2m = -6;
    icy.current.weather_code = 3;
    icy.current.precipitation = 0;
    icy.current.wind_speed_10m = 1;
    await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
      const url = new URL(route.request().url());
      if (!url.searchParams.get('hourly')?.startsWith('temperature_2m,weather_code,')) {
        return route.fallback();
      }
      return route.fulfill({ json: icy });
    });
    await openDrift(page);
    await expect(road(page)).toHaveText(/^Black ice, .6 °C, grip 10 %$/);
    await expect(page.locator('.drift__wind')).toHaveCount(0);
  });

  test('the garage: build a car, kept for next time, back to standard', async ({ page }) => {
    const savedDrift = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem('nordic-weather:drift') ?? '{}'));
    await openDrift(page);
    // Optional: the standard car until the garage is opened.
    await expect(overlay(page)).toHaveText('Tap to start drifting');
    await card(page).getByRole('button', { name: '🔧 Garage' }).click();
    const garage = card(page);
    await expect(garage.getByRole('heading', { name: 'Garage' })).toBeFocused();
    // Today's conditions and the game-only note.
    await expect(garage.locator('.drift__road').first()).toHaveText(/^Wet road, .?5 °C/);
    await expect(garage).toContainText('A game, not driving advice.');
    const tyres = garage.getByRole('group', { name: 'Tyres' });
    await expect(tyres.getByRole('button', { name: 'All-season' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Facts, in the units shown: summer tyres and about +7 °C.
    await tyres.getByRole('button', { name: 'Summer' }).click();
    await expect(garage.locator('.drift__part-hint').first()).toContainText('below about 7 °C');
    await tyres.getByRole('button', { name: 'Studded winter' }).click();
    await expect(tyres.getByRole('button', { name: 'Studded winter' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(tyres.getByRole('button', { name: 'All-season' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await garage
      .getByRole('group', { name: 'Drive' })
      .getByRole('button', { name: 'All-wheel' })
      .click();
    // An electric motor: the power line follows it (the air doesn't matter
    // to a battery; at 5 °C it gives full power, so no line).
    const engine = garage.getByRole('group', { name: 'Engine' });
    await expect(garage.getByText(/^Air: \+\d+ % engine power$/)).toBeVisible();
    await engine.getByRole('button', { name: 'Electric' }).click();
    await expect(garage.getByText(/^Air: /)).toBeHidden();
    await expect(garage.locator('.drift__part-hint').nth(1)).toContainText(
      'less power in the cold',
    );
    await engine.getByRole('button', { name: 'Medium' }).click();
    await garage
      .getByRole('group', { name: 'Colour' })
      .getByRole('button', { name: 'Red' })
      .click();
    const door = garage.getByLabel('Name on the door (optional)');
    await door.fill('Kimi');
    // The arrows move in the name box: no run starts behind the garage.
    await door.press('ArrowLeft');
    await expect(garage.locator('.drift__car-summary')).toHaveText(
      'Your car: studded winter, all-wheel',
    );
    await garage.getByRole('button', { name: 'Drive this car' }).click();
    await expect(overlay(page)).toHaveText('Tap to start drifting');
    await expect(card(page).getByRole('button', { name: '🔧 Garage' })).toBeFocused();
    expect(await savedDrift()).toMatchObject({ car: '20200001', door: 'Kimi' });

    // Kept: the next time the garage shows this car.
    await card(page).getByRole('button', { name: 'Close' }).click();
    await openDrift(page);
    await card(page).getByRole('button', { name: '🔧 Garage' }).click();
    await expect(
      card(page)
        .getByRole('group', { name: 'Tyres' })
        .getByRole('button', { name: 'Studded winter' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(card(page).getByLabel('Name on the door (optional)')).toHaveValue('Kimi');
    await card(page).getByRole('button', { name: 'Reset to standard' }).click();
    await expect(card(page).locator('.drift__car-summary')).toHaveText('Your car: standard car');
    await card(page).getByRole('button', { name: 'Drive this car' }).click();
    const saved = await savedDrift();
    expect(saved.car).toBeUndefined();
    expect(saved.door).toBe('Kimi');
    expect(STANDARD_CAR.tyres).toBe('allSeason');
  });

  test('the garage fits the screen', { tag: '@layout' }, async ({ page }) => {
    await openDrift(page);
    await card(page).getByRole('button', { name: '🔧 Garage' }).click();
    const garage = card(page);
    await expect(garage.getByRole('heading', { name: 'Garage' })).toBeVisible();
    const viewport = page.viewportSize()!;
    // Every button a finger-sized target, nothing out to the side.
    for (const button of await garage.locator('.drift__body button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    }
    const overflow = await garage
      .locator('.drift__body')
      .evaluate((body) => body.scrollWidth - body.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    const preview = (await garage.locator('.drift__preview').boundingBox())!;
    expect(preview.width).toBeGreaterThan(100);
  });

  test('the card fits the screen', { tag: '@layout' }, async ({ page }) => {
    await openDrift(page);
    const boxes = await visibleBoxes(page, {
      'drift card': '#drift',
      track: '.drift__canvas',
      'close button': '.drift__close',
      'sound button': '#drift .fun-sound',
      'garage button': '.drift__garage',
      'daily drift button': '.drift__daily-link',
    });
    expect(boxes.map((b) => b.name)).toEqual([
      'drift card',
      'track',
      'close button',
      'sound button',
      'garage button',
      'daily drift button',
    ]);
    expect(offScreen(page, boxes)).toEqual([]);
    const track = boxes.find((b) => b.name === 'track')!;
    expect(track.height / track.width).toBeCloseTo(420 / 380, 1);
    expect(track.width).toBeGreaterThanOrEqual(160);
  });

  test('accessibility of the card and the garage', async ({ page }) => {
    await openDrift(page);
    const scan = async () =>
      (
        await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .include('#drift')
          .analyze()
      ).violations.map((v) => `${v.id}: ${v.help}`);
    expect(await scan()).toEqual([]);
    await card(page).getByRole('button', { name: '🔧 Garage' }).click();
    await expect(card(page).getByRole('heading', { name: 'Garage' })).toBeVisible();
    expect(await scan()).toEqual([]);
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('the card in Finnish', async ({ page }) => {
      await page.goto(OSLO);
      await expect(page.locator('.current__temp')).toBeVisible();
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Pelit…' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Driftaa täällä' }).click();
      await expect(page.locator('.drift__title-text')).toHaveText('Drifti: Oslo');
      await expect(road(page)).toHaveText(/^Märkä tie, .?5 °C, pito 50 %$/);
      await expect(overlay(page)).toHaveText('Napauta ja aloita driftaus');
      await page.getByRole('button', { name: '🔧 Varikko' }).click();
      await expect(page.getByRole('heading', { name: 'Varikko' })).toBeVisible();
      await expect(page.getByRole('group', { name: 'Renkaat' })).toBeVisible();
      await expect(page.locator('#drift')).toContainText('Peli, ei ajo-ohje.');
      await expect(page.locator('#drift')).not.toContainText('Tyres');
    });
  });
});
