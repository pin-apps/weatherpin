// "🌦️ Weather maze" (src/maze/): the ⋯ menu → Games opens a first-person
// maze for the place shown, its weather from the weather there (the test
// forecast: light rain, 4.6 °C, wind 5.7 m/s from SW: puddles); a three-minute
// run with the keys or the touch cross and ☀️; no weather request of its own and no
// game code until it's opened. (The rules themselves: maze-engine.spec.ts.)

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { mazeHash } from '../src/maze/link';
import { expect, offScreen, placeAction, test, visibleBoxes } from './helpers';

const OSLO = '/#at=59.91,10.75&name=Oslo';
const card = (page: Page) => page.getByRole('dialog', { name: /Weather maze: Oslo/ });
const weather = (page: Page) => page.locator('.maze__weather');
const time = (page: Page) => page.locator('.maze__time');
const overlay = (page: Page) => page.locator('.maze__overlay');
const status = (page: Page) => page.locator('.maze__status');

async function openMaze(page: Page) {
  await page.goto(OSLO);
  await expect(page.locator('.current__temp')).toBeVisible();
  await placeAction(page, 'Weather maze');
  // The game's code loads on the first tap: in WebKit on a slow CI machine
  // that took over the usual 5 s now and then (2026-12-01).
  await expect(card(page)).toBeVisible({ timeout: 15_000 });
}

/**
 * Five game steps per drawn frame instead of one, for the runs that play the
 * whole three minutes on the test's clock: the game catches up at most 5
 * steps a frame (`stepsDue`), so the run is the same, but WebKit draws ~2,200
 * frames instead of ~11,500 (it took over a minute and hit the time limit on
 * a busy CI machine now and then, 2026-12-11). After `page.clock.install()`.
 */
async function fewerFrames(page: Page) {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (callback) =>
      window.setTimeout(() => callback(performance.now()), 84);
    window.cancelAnimationFrame = (id) => window.clearTimeout(id);
  });
}

/** Serves this forecast instead of the usual test one. */
async function withForecast(page: Page, forecast: ReturnType<typeof forecastFixture>) {
  await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
    const url = new URL(route.request().url());
    if (!url.searchParams.get('hourly')?.startsWith('temperature_2m,weather_code,')) {
      return route.fallback();
    }
    return route.fulfill({ json: forecast });
  });
}

test.describe('weather maze', () => {
  test('opens from Games: the weather there, no requests of its own', async ({ page }) => {
    const seen = { game: 0, weather: 0 };
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (/^\/assets\/maze-game-[^/]+\.js$/.test(url.pathname)) seen.game++;
      if (url.hostname.endsWith('.open-meteo.com')) seen.weather++;
    });
    await page.goto(OSLO);
    await expect(page.locator('.current__temp')).toBeVisible();
    // Give everything else time to load: still no game code.
    await page.waitForTimeout(500);
    expect(seen.game).toBe(0);
    const weatherBefore = seen.weather;

    await placeAction(page, 'Weather maze');
    await expect(card(page)).toBeVisible();
    expect(seen.game).toBe(1);
    await expect(weather(page)).toHaveText(/^Puddles: you slide in them, .?5 °C$/);
    await expect(page.locator('.maze__wind')).toHaveText(
      /^Wind .+ from SW: it blows your sunshine sideways\.$/,
    );
    await expect(overlay(page)).toHaveText('Tap to start: find the sun ☀️ (clouds are a bonus)');
    await expect(time(page)).toHaveText('180 s');
    await expect(page.locator('.maze__clouds')).toHaveText('Clouds 6');
    await expect(card(page)).toContainText('Just a game');
    // The view has the focus: the keys play straight away.
    await expect(page.locator('.maze__canvas')).toBeFocused();

    // Walking and turning asks nothing either.
    await page.keyboard.down('ArrowUp');
    await expect(overlay(page)).toBeHidden();
    await expect(time(page)).not.toHaveText('180 s', { timeout: 3000 });
    await page.keyboard.up('ArrowUp');
    expect(seen.weather).toBe(weatherBefore);

    // Closing stops it; opening again starts a fresh run.
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(card(page)).toBeHidden();
    await placeAction(page, 'Weather maze');
    await expect(time(page)).toHaveText('180 s');
  });

  test('a run to the end with the keys: time, the result, play again', async ({ page }) => {
    test.setTimeout(150_000);
    // The page's clock under the test's hand: three minutes pass in seconds.
    await page.clock.install();
    await fewerFrames(page);
    await openMaze(page);
    // Walk, turn and shoot round the maze until time runs out (or you're out).
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('ArrowRight');
    await page.keyboard.down(' ');
    await page.clock.runFor(185_000);
    await expect(status(page)).toHaveText(/^(Time|Out)! /);
    await page.keyboard.up(' ');
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await expect(status(page)).toHaveText(
      /^(Time! [\d,]+ points, \d clouds cleared\. The exit is the glowing sun\.|Out! [\d,]+ points, \d clouds cleared\.)$/,
    );
    // The result in the "again" box over the view: the score big, then what to do.
    await expect(overlay(page)).toHaveText(/^Score [\d,]+Tap to play againShare result$/);
    // Again: a fresh run.
    await page.clock.runFor(800);
    await page.keyboard.press('ArrowUp');
    await expect(overlay(page)).toBeHidden();
    await expect(status(page)).toHaveText('');
  });

  test("a friend's link: their maze and weather, the score to beat, share", async ({ page }) => {
    // 185 s of maze time: ~20 s in WebKit with fewerFrames (over 2 min before).
    test.setTimeout(240_000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          (window as unknown as { shared?: ShareData }).shared = data;
        },
      });
    });
    await page.clock.install();
    await fewerFrames(page);
    const hash = mazeHash({
      day: '2026-11-20',
      lat: 69.65,
      lng: 18.96,
      ground: 'snow',
      temperature: -6,
      windSpeed: 1,
      windFrom: 270,
      night: true,
      fog: false,
      thunder: false,
      falling: 'snow',
      score: 9_999_999,
      name: 'Tromsø',
    });
    expect(hash).toBe('#maze=1.20261120.6965,1896.snow.-60.10.270.ns.9999999.Troms%C3%B8');
    await page.goto('/' + hash);
    const friend = page.getByRole('dialog', { name: 'Weather maze: Tromsø' });
    await expect(friend).toBeVisible();
    await expect(weather(page)).toHaveText(
      /^Snowdrifts slow you down, .6 °C · Night: a torch only$/,
    );
    await expect(overlay(page)).toHaveText('Beat 9,999,999: tap to start');
    // An old day's maze: no "new maze in".
    await expect(friend).not.toContainText('New maze in');
    // Share comes with a result, in the "again" box over the view.
    const share = overlay(page).getByRole('button', { name: 'Share result' });
    await expect(share).toHaveCount(0);

    await page.keyboard.down('ArrowUp');
    await page.keyboard.down('ArrowRight');
    await page.clock.runFor(185_000);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.up('ArrowUp');
    await expect(status(page)).toHaveText(/ 9,999,999 to beat: try again!$/);

    // Sharing passes on the same day and weather, with this run's score.
    await share.click();
    const sharedData = () =>
      page.evaluate(() => (window as unknown as { shared?: ShareData }).shared);
    await expect.poll(sharedData).toBeTruthy();
    expect((await sharedData())!.text).toMatch(
      /^I scored [\d,]+ points in the weather maze in Tromsø, .6 °C, on weatherpin\.app\nTry the same maze in the same weather:\nhttps:\/\/.+\/#maze=1\.20261120\.6965,1896\.snow\.-60\.10\.270\.ns\.\d+\.Troms%C3%B8$/,
    );

    // Closing: the address goes back to plain.
    await friend.getByRole('button', { name: 'Close' }).click();
    await expect(friend).toBeHidden();
    await expect.poll(() => new URL(page.url()).hash).toBe('');
    // An odd link: nothing opens.
    await page.goto('/#maze=1.nonsense');
    await page.clock.runFor(800);
    await expect(page.locator('#maze')).toBeHidden();
  });

  test('touch: the cross walks and turns, ☀️ shoots (Game Boy style)', async ({
    page,
    hasTouch,
  }) => {
    test.skip(!hasTouch, 'The touch controls show only on touch screens.');
    await openMaze(page);
    const cross = page.locator('.maze__cross');
    const arrow = (way: string) => page.locator(`.maze__arrow--${way}`);
    const held = async () => {
      const ways = [];
      for (const way of ['up', 'down', 'left', 'right']) {
        if ((await arrow(way).getAttribute('data-held')) !== null) ways.push(way);
      }
      return ways.join(' ');
    };
    await expect(arrow('up')).toHaveAccessibleName('Walk forward');
    await expect(page.locator('.maze__fire')).toHaveAccessibleName('Shoot sunshine');
    // Measured once the card has stopped moving (hover waits for that): a
    // box taken while it still slides in put the press on the view instead
    // (flaky in WebKit, 2026-12-02).
    await cross.hover();
    const box = (await cross.boundingBox())!;
    const at = (dx: number, dy: number) =>
      page.mouse.move(box.x + box.width * (0.5 + dx / 2), box.y + box.height * (0.5 + dy / 2), {
        steps: 2,
      });
    // Pressing ▲ starts the run and walks (a mouse here: the same pointer
    // events as a thumb).
    await at(0, -0.7);
    await page.mouse.down();
    await expect(overlay(page)).toBeHidden();
    await expect.poll(held).toBe('up');
    await expect(time(page)).not.toHaveText('180 s', { timeout: 3000 });
    // Sliding round without lifting: up and right (walk and turn), then right.
    await at(0.6, -0.6);
    await expect.poll(held).toBe('up right');
    await at(0.7, 0);
    await expect.poll(held).toBe('right');
    // The middle asks for nothing; slipping off the cross still counts.
    await at(0, 0);
    await expect.poll(held).toBe('');
    await at(-1.6, 0.1);
    await expect.poll(held).toBe('left');
    await page.mouse.up();
    await expect.poll(held).toBe('');

    // ☀️ shoots while held.
    const fire = page.locator('.maze__fire');
    const fireBox = (await fire.boundingBox())!;
    await page.mouse.move(fireBox.x + fireBox.width / 2, fireBox.y + fireBox.height / 2);
    await page.mouse.down();
    await expect(fire).toHaveAttribute('data-held', '');
    await page.mouse.up();
    await expect(fire).not.toHaveAttribute('data-held');
  });

  test('slow turning: a toggle that stays on while the page is open', async ({ page }) => {
    await openMaze(page);
    const slow = card(page).getByRole('button', { name: '🐢 Slow turning' });
    await expect(slow).toHaveAttribute('aria-pressed', 'false');
    await slow.click();
    await expect(slow).toHaveAttribute('aria-pressed', 'true');
    await card(page).getByRole('button', { name: 'Close' }).click();
    await placeAction(page, 'Weather maze');
    await expect(card(page).getByRole('button', { name: '🐢 Slow turning' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('sound: off at first, a toggle kept while the page is open', async ({ page }) => {
    await openMaze(page);
    const sound = card(page).getByRole('button', { name: 'Sound' });
    await expect(sound).toHaveAttribute('aria-pressed', 'false');
    await expect(sound).toHaveText('🔇');
    await sound.click();
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await expect(sound).toHaveText('🔊');
    // It plays with sound: walking, bumping, shooting (no errors).
    await page.locator('.maze__canvas').focus();
    await page.keyboard.down('ArrowUp');
    await page.keyboard.down(' ');
    await expect(time(page)).not.toHaveText('180 s', { timeout: 3000 });
    await page.waitForTimeout(1500);
    await page.keyboard.up(' ');
    await page.keyboard.up('ArrowUp');
    await card(page).getByRole('button', { name: 'Close' }).click();
    await placeAction(page, 'Weather maze');
    await expect(card(page).getByRole('button', { name: 'Sound' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('night, fog and thunder from the weather there', async ({ page }) => {
    const stormy = forecastFixture();
    stormy.current.is_day = 0;
    stormy.current.weather_code = 95;
    await withForecast(page, stormy);
    await openMaze(page);
    await expect(weather(page)).toHaveText(/ · Night: a torch only · Thunder$/);
    // It plays in the dark and the storm (no errors drawing them).
    await page.keyboard.down('ArrowUp');
    await expect(time(page)).not.toHaveText('180 s', { timeout: 3000 });
    await page.keyboard.up('ArrowUp');

    const foggy = forecastFixture();
    foggy.current.weather_code = 45;
    foggy.current.temperature_2m = -3;
    foggy.current.precipitation = 0;
    foggy.current.snow_depth = 0.2;
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await withForecast(page, foggy);
    await page.goto('/');
    await openMaze(page);
    await expect(weather(page)).toHaveText(
      /^Ice: you slide everywhere, .3 °C · Fog: you see only a little way$/,
    );
  });

  test('the card fits the screen', { tag: '@layout' }, async ({ page, hasTouch }) => {
    await openMaze(page);
    const boxes = await visibleBoxes(page, {
      'maze card': '#maze',
      view: '.maze__canvas',
      'close button': '.maze__close',
      'slow turning': '.maze__slow',
      sound: '#maze .fun-sound',
      cross: '.maze__cross',
      shoot: '.maze__fire',
    });
    expect(boxes.map((b) => b.name)).toEqual([
      'maze card',
      'view',
      'close button',
      'slow turning',
      'sound',
      // The touch controls only with a touch screen.
      ...(hasTouch ? ['cross', 'shoot'] : []),
    ]);
    expect(offScreen(page, boxes)).toEqual([]);
    const view = boxes.find((b) => b.name === 'view')!;
    expect(view.width / view.height).toBeCloseTo(320 / 240, 1);
    expect(view.width).toBeGreaterThanOrEqual(200);
    const slow = boxes.find((b) => b.name === 'slow turning')!;
    expect(slow.height).toBeGreaterThanOrEqual(44);
    expect(boxes.find((b) => b.name === 'sound')!.height).toBeGreaterThanOrEqual(44);
    if (hasTouch) {
      // Big enough for a thumb, and apart from the view and each other.
      const cross = boxes.find((b) => b.name === 'cross')!;
      const shoot = boxes.find((b) => b.name === 'shoot')!;
      expect(cross.width).toBeGreaterThanOrEqual(3 * 44);
      expect(shoot.width).toBeGreaterThanOrEqual(56);
      const apart = (a: typeof view, b: typeof view) =>
        a.x + a.width <= b.x + 1 ||
        b.x + b.width <= a.x + 1 ||
        a.y + a.height <= b.y + 1 ||
        b.y + b.height <= a.y + 1;
      expect(apart(cross, view)).toBe(true);
      expect(apart(shoot, view)).toBe(true);
      expect(apart(cross, shoot)).toBe(true);
    }
  });

  test('accessibility of the card', async ({ page }) => {
    await openMaze(page);
    const violations = (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .include('#maze')
        .analyze()
    ).violations.map((v) => `${v.id}: ${v.help}`);
    expect(violations).toEqual([]);
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('the card in Finnish', async ({ page }) => {
      await page.goto(OSLO);
      await expect(page.locator('.current__temp')).toBeVisible();
      await page.getByRole('button', { name: 'Lisää toimintoja' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Pelit…' }).click();
      await page.locator('#panel-menu').getByRole('button', { name: 'Säälabyrintti' }).click();
      await expect(page.locator('.maze__title-text')).toHaveText('Säälabyrintti: Oslo');
      await expect(weather(page)).toHaveText(/^Lätäköitä: niissä liukuu, .?5 °C$/);
      await expect(overlay(page)).toHaveText(
        'Napauta ja aloita: etsi aurinko ☀️ (pilvet ovat lisäpisteitä)',
      );
      await expect(page.locator('#maze')).toContainText('Vain peli');
      await expect(page.locator('.maze__arrow--up')).toHaveAttribute(
        'aria-label',
        'Kävele eteenpäin',
      );
      await expect(page.locator('.maze__fire')).toHaveAttribute(
        'aria-label',
        'Ammu auringonpaistetta',
      );
      await expect(page.locator('#maze')).not.toContainText('Puddles');
    });
  });
});
