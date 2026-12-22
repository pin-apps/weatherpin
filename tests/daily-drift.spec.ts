// The daily drift challenge (src/daily-drift/, #daily-drift or /drift):
// the lobby before, during and after a round (14:15 to 14:00 the next day,
// Helsinki time), nicknames,
// a full run sent as its steering (and replayed here with the server's own
// code: the score this browser showed must be the server's), the results
// and racing the winner. The server is faked (/api/daily-drift/*); its own
// tests are worker/daily-drift.test.ts.

import AxeBuilder from '@axe-core/playwright';
import type { Page, Route } from '@playwright/test';
import { STANDARD_CAR, carCode } from '../src/drift/car';
import { decodeSteer, encodeSteer, replayScore, type DailyRoad } from '../worker/daily-drift';
import { expect, expectRefusals, placeAction, test } from './helpers';

const DATE = '2026-11-15';
const PLACE = { name: 'Fairbanks', country: 'United States', lat: 64.84, lng: -147.72 };
const ROAD: DailyRoad = {
  surface: 'snow',
  temperature: -16.5,
  windSpeed: 3.3,
  windFrom: 236,
  night: true,
  fog: false,
  power: 1.08,
};
// The tests' clock is 2026-11-15 13:05 UTC (helpers.ts FIXED_NOW), in
// Oslo: a round's hours around it, as each test needs (14:15–14:00
// Helsinki time is 13:15–13:00 in Oslo).
const HOURS = {
  before: { opensAt: '2026-11-15T13:15:00.000Z', closesAt: '2026-11-16T13:00:00.000Z' },
  open: { opensAt: '2026-11-15T12:15:00.000Z', closesAt: '2026-11-16T12:00:00.000Z' },
  closed: { opensAt: '2026-11-14T12:15:00.000Z', closesAt: '2026-11-15T12:00:00.000Z' },
};
const TIMES = { date: DATE, ...HOURS.open };
const PLAYER = /^[A-Za-z0-9_-]{22}$/;

const dialog = (page: Page) => page.locator('#drift');
const title = (page: Page) => page.locator('.drift__title-text');

interface Fake {
  status: 'before' | 'open' | 'closed';
  /** The run endpoint's answer; default: the server's own replay. */
  answer?: (body: Record<string, string>) => { status: number; json: unknown };
  runs: Record<string, string>[];
}

function winnerRun() {
  // A run that always ends: straight on until time is up.
  return encodeSteer(Array(1800).fill(0));
}

const board = {
  date: DATE,
  ...HOURS.closed,
  status: 'closed',
  place: PLACE,
  road: ROAD,
  drivers: 12,
  top: [
    { place: 1, nickname: 'Snowqueen', score: 5120, car: carCode(STANDARD_CAR) },
    { place: 2, nickname: 'Mika_77', score: 4810, car: carCode(STANDARD_CAR) },
    { place: 3, nickname: 'Åsa', score: 3990, car: carCode(STANDARD_CAR) },
    { place: 4, nickname: 'Tester', score: 2500, car: carCode(STANDARD_CAR) },
  ],
  you: { place: 4, score: 2500, nickname: 'Tester' },
  winner: { nickname: 'Snowqueen', score: 5120, car: carCode(STANDARD_CAR), steer: winnerRun() },
};

async function fakeServer(page: Page, fake: Fake) {
  await page.route('**/api/daily-drift/**', async (route: Route) => {
    const url = new URL(route.request().url());
    const action = url.pathname.split('/').pop();
    if (action === 'today') {
      return route.fulfill({
        json:
          fake.status === 'before'
            ? { date: DATE, ...HOURS.before, status: 'before' }
            : {
                date: DATE,
                ...HOURS[fake.status],
                status: fake.status,
                place: PLACE,
                road: ROAD,
                drivers: 7,
              },
      });
    }
    if (action === 'board') {
      // This round while open: the standings so far, no winner's run yet.
      const thisRound = url.searchParams.get('date') === DATE && fake.status === 'open';
      return route.fulfill({
        json: thisRound ? { ...board, ...HOURS.open, status: 'open', winner: undefined } : board,
      });
    }
    if (action === 'run') {
      const body = route.request().postDataJSON() as Record<string, string>;
      fake.runs.push(body);
      if (fake.answer) {
        const { status, json } = fake.answer(body);
        return route.fulfill({ status, json });
      }
      const score = replayScore(DATE, ROAD, body.car!, decodeSteer(body.steer!)!);
      return route.fulfill({
        json: { score, best: score, nickname: body.nickname, triesLeft: 29, drivers: 8 },
      });
    }
    return route.fulfill({ status: 404, json: { error: 'Not found' } });
  });
}

async function openDaily(page: Page, fake: Fake) {
  await fakeServer(page, fake);
  await page.goto('/#daily-drift');
  await expect(dialog(page)).toBeVisible();
}

test.describe('daily drift challenge', () => {
  test('open: today’s place and road, a nickname, then the game', async ({ page }) => {
    await openDaily(page, { status: 'open', runs: [] });
    await expect(title(page)).toHaveText('Daily drift: Fairbanks');
    await expect(page.locator('.drift__title-emoji')).toHaveText('🏁');
    await expect(dialog(page)).toContainText('Fairbanks, United States');
    await expect(dialog(page)).toContainText(/Snowy road · .?16 °C · wind 7 mph/);
    await expect(dialog(page)).toContainText('Dark there now');
    await expect(dialog(page)).toContainText('7 drivers so far');
    // The hours in the player's own time zone, named: anyone anywhere can join.
    await expect(dialog(page).locator('.daily-drift__hours')).toHaveText(
      'Every day: a new place at 13:15, the results at 13:00. Times in your time zone, Europe/Oslo.',
    );
    await expect(dialog(page)).toContainText('Closes in 22 h 55 min.');
    // The standings are always there; final at 14:00 Helsinki time.
    await expect(dialog(page)).toContainText('Standings now');
    await expect(
      dialog(page).getByRole('list', { name: 'Results' }).getByRole('listitem'),
    ).toHaveText(['🥇Snowqueen5,120', '🥈Mika_774,810', '🥉Åsa3,990', '4.Tester2,500']);
    await expect(dialog(page)).toContainText('You: #4 of 12, 2,500');
    await expect(dialog(page)).toContainText('Final at 13:00 your time.');
    // The leader's run isn't given away while the round is open.
    await expect(
      dialog(page)
        .locator('.daily-drift__standings')
        .getByRole('button', { name: 'Race the winner' }),
    ).toHaveCount(0);

    // The last round's winner, to race straight from here (all round long).
    await expect(dialog(page).locator('.daily-drift__winner')).toHaveText(
      '🥇 Last round’s winner: Snowqueen, 5,120 in Fairbanks',
    );
    await dialog(page)
      .locator('.daily-drift__last')
      .getByRole('button', { name: 'Race the winner' })
      .click();
    await expect(dialog(page)).toContainText('Beat 5,120');
    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();
    await expect(dialog(page).getByRole('list', { name: 'Results' })).toBeVisible();
    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();

    // The last round's final results, its winner to race, and back.
    await dialog(page).getByRole('button', { name: 'Last round’s results' }).click();
    await expect(dialog(page).getByRole('button', { name: 'Race the winner' })).toBeVisible();
    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();

    const name = dialog(page).getByRole('textbox', { name: 'Nickname' });
    await name.fill('x!');
    await dialog(page).getByRole('button', { name: 'Drive' }).click();
    await expect(dialog(page).getByRole('alert')).toHaveText(/^Use 3–16 letters or digits/);
    await name.fill('  Test   Driver ');
    await dialog(page).getByRole('button', { name: 'Drive' }).click();
    await expect(page.locator('.drift__canvas')).toBeVisible();
    await expect(title(page)).toHaveText('Daily drift: Fairbanks');
    await expect(dialog(page)).toContainText('The weather as it was when this round opened');
    // The day's course, not the usual "next course" line.
    await expect(page.locator('.drift__next')).toHaveCount(0);

    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();
    await expect(name).toHaveValue('Test Driver');
  });

  test('a full run goes as its steering, and the server’s replay gives the very score shown', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          (window as unknown as { shared?: ShareData }).shared = data;
        },
      });
    });
    const fake: Fake = { status: 'open', runs: [] };
    await openDaily(page, fake);
    await dialog(page).getByRole('textbox', { name: 'Nickname' }).fill('Tester');
    await dialog(page).getByRole('button', { name: 'Drive' }).click();
    await page.locator('.drift__canvas').focus();
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(1200);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.down('ArrowLeft');
    await expect(page.locator('.drift__overlay')).toContainText('Score', { timeout: 80_000 });
    await page.keyboard.up('ArrowLeft');

    await expect(page.locator('.drift__status')).toHaveText(
      /^Run saved: [\d,]+\. Your best today: [\d,]+\.$/,
    );
    expect(fake.runs).toHaveLength(1);
    const run = fake.runs[0]!;
    expect(run.player).toMatch(PLAYER);
    expect(run.nickname).toBe('Tester');
    expect(run.car).toBe(carCode(STANDARD_CAR));
    const steer = decodeSteer(run.steer!)!;
    // 30 s, less 2 s for each knock, more for each bonus.
    expect(steer.length).toBeGreaterThan(300);
    // What this browser showed is what the server will store.
    const shown = Number(
      (await page.locator('.drift__overlay .fun-result__value').textContent())!.replace(/\D/g, ''),
    );
    expect(replayScore(DATE, ROAD, run.car!, steer)).toBe(shown);
    // The game's own score goes along, for the server's quick answer.
    expect(run.score as unknown).toBe(shown);

    // Shared: the closing time on Helsinki's clock, with its official
    // abbreviation (EET in winter), so it means the same anywhere.
    await page.locator('.drift__overlay').getByRole('button', { name: 'Share result' }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { shared?: ShareData }).shared?.text))
      .toMatch(
        /^I drove [\d,]+ in today’s daily drift at Fairbanks 🏁 Can you beat it before 14:00 EET\?\nhttps:\/\/.+\/drift$/,
      );

    // Kept on this device: the same player next time, the name held today.
    const saved = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('nordic-weather:daily-drift') ?? 'null'),
    );
    expect(saved).toMatchObject({ player: run.player, nickname: 'Tester', nicknameDate: DATE });
    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();
    await expect(dialog(page)).toContainText('Driving as Tester');
    await expect(dialog(page).getByRole('textbox', { name: 'Nickname' })).toHaveCount(0);
  });

  test('a nickname someone took today: asked again', async ({ page }) => {
    test.setTimeout(120_000);
    const fake: Fake = {
      status: 'open',
      runs: [],
      answer: () => ({ status: 409, json: { error: 'Nickname taken' } }),
    };
    expectRefusals(page);
    await openDaily(page, fake);
    await dialog(page).getByRole('textbox', { name: 'Nickname' }).fill('Mika_77');
    await dialog(page).getByRole('button', { name: 'Drive' }).click();
    await page.locator('.drift__canvas').focus();
    await page.keyboard.down('ArrowLeft');
    await expect(page.locator('.drift__status')).toHaveText(
      'Someone took that nickname today. Try another.',
      { timeout: 80_000 },
    );
    await page.keyboard.up('ArrowLeft');
    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();
    await expect(dialog(page).getByRole('textbox', { name: 'Nickname' })).toHaveValue('');
  });

  test('between rounds: when the next opens, and the last round’s results', async ({ page }) => {
    await openDaily(page, { status: 'before', runs: [] });
    await expect(title(page)).toHaveText('Daily drift');
    await expect(dialog(page)).toContainText('The next place is revealed in 10 min.');
    await expect(dialog(page)).toContainText('Last round: Fairbanks');
    await expect(
      dialog(page).getByRole('list', { name: 'Results' }).getByRole('listitem'),
    ).toHaveCount(4);
    await expect(dialog(page).getByRole('textbox', { name: 'Nickname' })).toHaveCount(0);
  });

  test('after 14: the results, your place, race the winner (not sent), share', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: async (data: ShareData) => {
          (window as unknown as { shared?: ShareData }).shared = data;
        },
      });
    });
    const fake: Fake = { status: 'closed', runs: [] };
    await openDaily(page, fake);
    await expect(title(page)).toHaveText('Daily drift: Fairbanks');
    const rows = dialog(page).getByRole('list', { name: 'Results' }).getByRole('listitem');
    await expect(rows).toHaveText([
      '🥇Snowqueen5,120',
      '🥈Mika_774,810',
      '🥉Åsa3,990',
      '4.Tester2,500',
    ]);
    await expect(rows.nth(3)).toHaveClass(/daily-drift__row--you/);
    await expect(dialog(page)).toContainText('You: #4 of 12, 2,500');
    await expect(dialog(page)).toContainText('The next place is revealed at 13:15 your time.');

    await dialog(page).getByRole('button', { name: 'Share result' }).click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { shared?: ShareData }).shared?.text))
      .toMatch(/^#4 of 12 in the daily drift at Fairbanks 🏁\nhttps:\/\/.+\/drift$/);

    await dialog(page).getByRole('button', { name: 'Race the winner' }).click();
    await expect(page.locator('.drift__canvas')).toBeVisible();
    await expect(page.locator('.drift__overlay')).toHaveText('Beat 5,120: tap to start');
    await expect(dialog(page)).toContainText('Practice: the results are in');
    await dialog(page).getByRole('button', { name: '‹ Daily drift' }).click();
    await expect(dialog(page).getByRole('list', { name: 'Results' })).toBeVisible();
    expect(fake.runs).toHaveLength(0);
  });

  test('the drift game leads to it (its only way in from the app)', async ({ page }) => {
    await fakeServer(page, { status: 'open', runs: [] });
    await page.goto('/#at=59.91,10.75&name=Oslo');
    await expect(page.locator('.current__temp')).toBeVisible();
    await placeAction(page, 'Drift here');
    await expect(title(page)).toHaveText('Drift: Oslo');
    await dialog(page).getByRole('button', { name: '🏁 Daily drift' }).click();
    await expect(title(page)).toHaveText('Daily drift: Fairbanks');
    await expect(page.locator('.drift__title-emoji')).toHaveText('🏁');
    await expect(dialog(page).locator('#daily-nickname')).toBeVisible();
    // The place's link stays in the address.
    await expect(page).toHaveURL(/#at=59\.91,10\.75/);
  });

  // Its styles stay in the page once loaded: they must not touch the
  // weather's (its results rows were once `.daily__row`, like the 7 days,
  // and broke them into three lines each).
  test(
    'after it, the 7 days still keep each day on one line',
    { tag: '@layout' },
    async ({ page }) => {
      await fakeServer(page, { status: 'open', runs: [] });
      await page.goto('/#at=59.91,10.75&name=Oslo');
      await expect(page.locator('.current__temp')).toBeVisible();
      await placeAction(page, 'Drift here');
      await dialog(page).getByRole('button', { name: '🏁 Daily drift' }).click();
      await expect(dialog(page).locator('#daily-nickname')).toBeVisible();
      await dialog(page).getByRole('button', { name: 'Close' }).click();
      await expect(dialog(page)).toBeHidden();
      const rows = page.locator('.daily__item > .daily__row');
      await expect(rows).toHaveCount(7);
      for (const row of await rows.all()) {
        const day = (await row.locator('.daily__day').boundingBox())!;
        const high = (await row.locator('.daily__high').boundingBox())!;
        const chevron = (await row.locator('.daily__chevron').boundingBox())!;
        const middle = (box: { y: number; height: number }) => box.y + box.height / 2;
        expect(Math.abs(middle(high) - middle(day))).toBeLessThan(12);
        expect(Math.abs(middle(chevron) - middle(day))).toBeLessThan(12);
      }
    },
  );

  test('weatherpin.app/drift opens it; closing leaves the plain map', async ({ page }) => {
    await fakeServer(page, { status: 'open', runs: [] });
    await page.goto('/drift');
    await expect(dialog(page)).toBeVisible();
    await expect(page).toHaveURL(/\/#daily-drift$/);
    await dialog(page).getByRole('button', { name: 'Close' }).click();
    await expect.poll(() => new URL(page.url()).hash).toBe('');
  });

  test('no connection: says so, and tries again', async ({ page }) => {
    expectRefusals(page);
    let fail = true;
    await page.route('**/api/daily-drift/**', (route) =>
      fail || !route.request().url().includes('/today')
        ? route.fulfill({ status: 503, body: 'busy' })
        : route.fulfill({
            json: { ...TIMES, status: 'open', place: PLACE, road: ROAD, drivers: 0 },
          }),
    );
    await page.goto('/#daily-drift');
    await expect(dialog(page)).toContainText('The daily drift couldn’t be loaded.');
    fail = false;
    await dialog(page).getByRole('button', { name: 'Try again' }).click();
    await expect(dialog(page)).toContainText('0 drivers so far');
    // The last round's results are a bonus: none, and nothing said.
    await page.waitForTimeout(500);
    await expect(dialog(page).getByRole('list', { name: 'Results' })).toHaveCount(0);
  });

  const scan = async (page: Page) =>
    (
      await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .include('#drift')
        .analyze()
    ).violations.map((v) => `${v.id}: ${v.help}`);

  test('accessible: the lobby', async ({ page }) => {
    await openDaily(page, { status: 'open', runs: [] });
    await expect(dialog(page).getByRole('textbox', { name: 'Nickname' })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('accessible: the results', async ({ page }) => {
    await openDaily(page, { status: 'closed', runs: [] });
    await expect(dialog(page).getByRole('list', { name: 'Results' })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('fits the screen', { tag: '@layout' }, async ({ page }) => {
    await openDaily(page, { status: 'closed', runs: [] });
    await expect(dialog(page).getByRole('list', { name: 'Results' })).toBeVisible();
    const overflow = await dialog(page).evaluate((card) => card.scrollWidth - card.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('the lobby in Finnish', async ({ page }) => {
      await openDaily(page, { status: 'open', runs: [] });
      await expect(title(page)).toHaveText('Päivän drifti: Fairbanks');
      await expect(dialog(page)).toContainText('7 kuljettajaa tähän mennessä');
      await expect(dialog(page).getByRole('textbox', { name: 'Nimimerkki' })).toBeVisible();
      await expect(dialog(page).getByRole('button', { name: 'Aja', exact: true })).toBeVisible();
    });
  });
});
