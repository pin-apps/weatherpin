// "⛷️ Slalom" (src/slalom/): the ⋯ menu → Games opens the day's slalom
// for the place shown, the snow from the weather there (the test forecast:
// light rain at 4.6 °C and no snow on the ground, so machine-made snow;
// wind 5.7 m/s from SW). Pick a glide wax, then ski with the keys or by
// holding a side of the slope; no weather request of its own and no game
// code until it's opened. (The rules themselves: slalom-engine.spec.ts.)

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { slalomHash } from '../src/slalom/link';
import { forecastFixture } from './fixtures/forecast';
import { expect, offScreen, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo';
const card = (page: Page, name = /Slalom: Oslo/) => page.getByRole('dialog', { name });
const time = (page: Page) => page.locator('.slalom__time');
const overlay = (page: Page) => page.locator('.slalom__overlay');
const status = (page: Page) => page.locator('.slalom__status');
const share = (page: Page) => page.locator('.slalom__share');
const overlayShare = (page: Page) => overlay(page).getByRole('button', { name: 'Share this run' });
const ghost = (page: Page) => page.locator('.slalom__ghost');
const wax = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Glide wax' }).getByRole('button', { name });

async function openSlalom(page: Page) {
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
  await placeAction(page, 'Slalom');
  // The game's code loads on the first tap: slow in WebKit on CI now and then.
  await expect(card(page)).toBeVisible({ timeout: 15_000 });
}

/** Snow on the ground, −5 °C and snowing: new snow. */
async function snowing(page: Page) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
    const forecast = forecastFixture();
    forecast.current.snow_depth = 0.3;
    forecast.current.temperature_2m = -5;
    forecast.current.weather_code = 71;
    forecast.hourly.temperature_2m = forecast.hourly.time.map(() => -5);
    forecast.hourly.weather_code = forecast.hourly.time.map(() => 71);
    forecast.daily.temperature_2m_max = forecast.daily.time.map(() => -3);
    return route.fulfill({ json: forecast });
  });
}

test.describe('slalom', () => {
  test('opens from Games: the snow there, the wax, no requests of its own', async ({ page }) => {
    const seen = { game: 0, weather: 0 };
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (/^\/assets\/slalom-[^/]+\.js$/.test(url.pathname)) seen.game++;
      if (url.hostname.endsWith('.open-meteo.com')) seen.weather++;
    });
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    // Give everything else time to load: still no game code.
    await page.waitForTimeout(500);
    expect(seen.game).toBe(0);
    const weatherBefore = seen.weather;

    await placeAction(page, 'Slalom');
    await expect(card(page)).toBeVisible();
    expect(seen.game).toBe(1);
    // No snow on the ground in the test weather: machine-made snow.
    await expect(page.locator('.slalom__weather')).toHaveText(
      /^Machine-made snow: a firm piste, .?5 °C$/,
    );
    await expect(page.locator('.slalom__wind')).toHaveText(
      /^Wind .+ from SW: it pushes you sideways\.$/,
    );
    await expect(wax(page, 'All-round')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.slalom__wax-hint')).toContainText(
      'Cold below -8 °C · medium -8 °C…-1 °C · warm above -1 °C',
    );
    await expect(overlay(page)).toHaveText('Tap to start: through every gate, as fast as you can');
    await expect(time(page)).toHaveText('0.0 s');
    await expect(page.locator('.slalom__gates')).toHaveText('Gates 0/18');
    await expect(card(page)).toContainText('Just a game');
    // The slope has the focus: the keys play straight away.
    await expect(page.locator('.slalom__canvas')).toBeFocused();

    await page.keyboard.down('ArrowLeft');
    await expect(overlay(page)).toBeHidden();
    await expect(time(page)).not.toHaveText('0.0 s', { timeout: 3000 });
    // No wax change mid-run.
    await expect(wax(page, 'Warm')).toBeDisabled();
    await page.keyboard.up('ArrowLeft');
    expect(seen.weather).toBe(weatherBefore);

    // Sound: off until turned on, then kept for next time.
    const sound = page.locator('.slalom__sound');
    await expect(sound).toHaveAccessibleName('Sound off');
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await sound.click();
    await expect(sound).toHaveAccessibleName('Sound on');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:slalom') ?? 'null'),
    );
    expect(saved.sound).toBe(true);

    // Closing stops it; opening again starts a fresh run.
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(card(page)).toBeHidden();
    await placeAction(page, 'Slalom');
    await expect(time(page)).toHaveText('0.0 s');
    await expect(sound).toHaveAccessibleName('Sound on');
  });

  test('a run to the finish: the time, the wax verdict, the best kept, shared', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (data: ShareData) => {
          (window as unknown as { shared?: ShareData }).shared = data;
          return Promise.resolve();
        },
      });
    });
    // The page's clock under the test's hand: a run passes in seconds.
    await page.clock.install();
    await openSlalom(page);
    // The wax is kept for next time.
    await wax(page, 'Medium').click();
    await expect(wax(page, 'Medium')).toHaveAttribute('aria-pressed', 'true');
    await expect(wax(page, 'All-round')).toHaveAttribute('aria-pressed', 'false');

    // With sound on: a whole run's swish, gates, thuds and finish play without errors.
    await page.locator('.slalom__sound').click();
    await expect(page.locator('.slalom__sound')).toHaveAttribute('aria-pressed', 'true');
    // Nothing to share yet, and no ghost.
    await expect(share(page)).toBeDisabled();
    await expect(ghost(page)).toBeHidden();

    // Straight down: through some gates, past others.
    await page.locator('.slalom__canvas').focus();
    await page.keyboard.press(' ');
    await expect(overlay(page)).toBeHidden();
    await page.clock.runFor(125_000);
    await expect(status(page)).toHaveText(
      /^Finished in \d+\.\d s(, through every gate!|: \d+ missed, \+\d+ s\.)$/,
    );
    // The result in the "again" box over the slope.
    await expect(overlay(page)).toHaveText(
      /^Time \d+\.\d sNew best!Tap to ski againShare this run$/,
    );
    // +4.6 °C: the warm wax was the right one.
    await expect(page.locator('.slalom__wax-result')).toHaveText(
      'Right wax for 5 °C: Warm. Yours: Medium.',
    );
    await expect(page.locator('.slalom__best')).toHaveText(/^Your best in this snow: \d+\.\d s$/);
    await expect(wax(page, 'Warm')).toBeEnabled();
    // The run is today's ghost to beat.
    await expect(ghost(page)).toHaveText(/^Ghost: your best run today, \d+\.\d s$/);

    // A result to send: Share is the main button, the link carries the run.
    await expect(share(page)).toHaveClass(/fun-primary/);
    // Shared from the result box over the slope, where a phone's thumb is
    // (the slope fills the screen; the other Share is below it).
    await expect(overlayShare(page)).toBeInViewport({ ratio: 1 });
    // A real tap on phones: the slope's touch handling mustn't eat it.
    if (test.info().project.use.hasTouch) await overlayShare(page).tap();
    else await overlayShare(page).click();
    // Sharing doesn't start the next run.
    await expect(overlay(page)).toBeVisible();
    const sharedData = () =>
      page.evaluate(() => (window as unknown as { shared?: ShareData }).shared);
    await expect.poll(sharedData).toBeTruthy();
    expect((await sharedData())!.text).toMatch(
      /^I skied the day's slalom in \d+\.\d s in Oslo \(Machine-made snow, .?5 °C\) on weatherpin\.app\nRace my ghost on the same course:\nhttps:\/\/.+\/#slalom=1\.\d{8}\.5991,1075\.machine\.46\.57\.225\.r\.\d{3}\.[A-Za-z0-9_-]+\.Oslo$/,
    );

    // Again, after a moment: a fresh run.
    await page.clock.runFor(800);
    await page.locator('.slalom__canvas').focus();
    await page.keyboard.press(' ');
    await expect(overlay(page)).toBeHidden();
    await expect(status(page)).toHaveText('');
    await expect(share(page)).not.toHaveClass(/fun-primary/);

    // Opened again later: the wax and the best are still there.
    await card(page).getByRole('button', { name: 'Close' }).click();
    await page.goto('/');
    await openSlalom(page);
    await expect(wax(page, 'Medium')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.slalom__best')).toBeVisible();
    await expect(ghost(page)).toBeVisible();
  });

  test("a friend's link: their snow and course, their ghost to beat", async ({ page }) => {
    test.setTimeout(120_000);
    await page.clock.install();
    const hash = slalomHash({
      day: '2026-11-15',
      lat: 69.65,
      lng: 18.96,
      snow: 'icy',
      temperature: -6,
      windSpeed: 1,
      windFrom: 270,
      night: true,
      fog: false,
      falling: 'none',
      time: 31.2,
      path: [160, 120, 160, 160, 165, 200, 170, 240],
      name: 'Tromsø',
    });
    await page.goto('/' + hash);
    const friend = card(page, /Slalom: Tromsø/);
    await expect(friend).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.slalom__weather')).toHaveText(
      /^Icy slope: fast, you slide wide in the turns, .6 °C · Night/,
    );
    await expect(overlay(page)).toHaveText('Beat 31.2 s: tap to start');
    await expect(ghost(page)).toHaveText('Ghost: the run to beat, 31.2 s');

    await page.locator('.slalom__canvas').focus();
    await page.keyboard.press(' ');
    await page.clock.runFor(125_000);
    await expect(status(page)).toHaveText(
      /^Finished in .+ (You beat the ghost by \d+\.\d s!|\d+\.\d s behind the ghost\.)$/,
    );
    // Not your own ghost: a friend's course stays theirs.
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:slalom') ?? 'null'),
    );
    expect(saved.ghost).toBeUndefined();

    // Closing: the link is used up.
    await friend.getByRole('button', { name: 'Close' }).click();
    await expect(friend).toBeHidden();
    await expect.poll(() => new URL(page.url()).hash).toBe('');
    // An odd link: nothing opens.
    await page.goto('/#slalom=1.nonsense');
    await page.waitForTimeout(800);
    await expect(page.locator('#slalom')).toBeHidden();
  });

  test('snow on the ground: the kind of snow from the ski wax rules', async ({ page }) => {
    await snowing(page);
    await openSlalom(page);
    await expect(page.locator('.slalom__weather')).toHaveText(
      'New snow: grippy, a little slow, -5 °C',
    );
  });

  test('the card fits the screen', { tag: '@layout' }, async ({ page }) => {
    await openSlalom(page);
    const boxes = await visibleBoxes(page, {
      'slalom card': '#slalom',
      slope: '.slalom__canvas',
      'close button': '.slalom__close',
      'all-round wax': '.slalom__wax-button >> nth=0',
      'warm wax': '.slalom__wax-button >> nth=3',
    });
    expect(boxes.map((b) => b.name)).toEqual([
      'slalom card',
      'slope',
      'close button',
      'all-round wax',
      'warm wax',
    ]);
    // Share, under the slope: may scroll into view, never off the side.
    const shareBox = (await share(page).boundingBox())!;
    expect(shareBox.height).toBeGreaterThanOrEqual(44);
    expect(shareBox.x).toBeGreaterThanOrEqual(0);
    expect(shareBox.x + shareBox.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    const soundBox = (await page.locator('.slalom__sound').boundingBox())!;
    expect(soundBox.height).toBeGreaterThanOrEqual(44);
    expect(soundBox.x).toBeGreaterThanOrEqual(shareBox.x + shareBox.width);
    expect(soundBox.x + soundBox.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    expect(offScreen(page, boxes)).toEqual([]);
    const slope = boxes.find((b) => b.name === 'slope')!;
    expect(slope.width / slope.height).toBeCloseTo(320 / 400, 1);
    expect(slope.width).toBeGreaterThanOrEqual(180);
    for (const name of ['all-round wax', 'warm wax']) {
      expect(boxes.find((b) => b.name === name)!.height).toBeGreaterThanOrEqual(44);
    }
  });

  test('accessibility of the card', async ({ page }) => {
    await openSlalom(page);
    const violations = (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .include('#slalom')
        .analyze()
    ).violations.map((v) => `${v.id}: ${v.help}`);
    expect(violations).toEqual([]);
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('Pujottelu: tykkilumi ja luistovoide', async ({ page }) => {
      await page.goto(OSLO);
      await expect(page.locator('.current__temp')).toBeVisible();
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Pelit…' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Pujottelu' }).click();
      await expect(card(page, /Pujottelu: Oslo/)).toBeVisible({ timeout: 15_000 });
      await expect(page.locator('.slalom__weather')).toHaveText(/^Tykkilumi: kova rinne, .?5 °C$/);
      await expect(page.getByRole('group', { name: 'Luistovoide' })).toBeVisible();
    });
  });
});
