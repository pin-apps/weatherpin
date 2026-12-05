// Weather levels (src/journey/): the chip next to ⚙, points for a day of
// use, places explored (new ~50 km areas, 5 a day; countries; continents)
// and weather badges, the level-up toast, "Your weather journey", never
// going down. Every fake forecast is in Europe/Oslo at 4.6 °C, 23 m up.

import { readFileSync } from 'node:fs';
import type { Page, TestInfo } from '@playwright/test';
import { forecastFixture } from './fixtures/forecast';
import { marineFixture } from './fixtures/marine';
import { expect, openApp, test } from './helpers';

const chip = (page: Page) => page.locator('#level-button');
const card = (page: Page) => page.getByRole('dialog', { name: 'Your weather journey' });
const toast = (page: Page) => page.locator('.journey-toast');

const link = (lat: number) => `/#at=${lat},10.75&name=Somewhere`;

/** Waits for the chip's label (its texts load just after start-up). */
async function expectLevel(page: Page, label: string, emoji: string) {
  await expect(chip(page)).toHaveAttribute('aria-label', label);
  await expect(chip(page).locator('.level-chip__emoji')).toHaveText(emoji);
}

async function openCard(page: Page) {
  await chip(page).click();
  await expect(card(page)).toBeVisible();
}

/** A saved journey before the app starts (as from earlier visits). */
async function savedJourney(page: Page, journey: Record<string, unknown>) {
  await page.addInitScript((saved) => {
    if (localStorage.getItem('nordic-weather:journey') === null) {
      localStorage.setItem('nordic-weather:journey', JSON.stringify(saved));
    }
  }, journey);
}

/** The saved journey as the app keeps it. */
async function storedJourney(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('nordic-weather:journey') ?? '{}') as Record<string, unknown>,
  );
}

/** Makes the level picture (downloaded), attaches it, returns its size. */
async function levelPicture(page: Page, testInfo: TestInfo, name: string) {
  const download = page.waitForEvent('download');
  await card(page).getByRole('button', { name: '📸 Share my level' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('weatherpin-level.png');
  const path = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(path);
  const png = readFileSync(path);
  await testInfo.attach(name, { body: png, contentType: 'image/png' });
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

test.describe('weather levels', () => {
  test('a first visit: Dewdrop, a point for the day, a hint', async ({ page }) => {
    await openApp(page);
    await expectLevel(page, 'Your level: Dewdrop, 1 of 10 points', '💧');
    await expect(toast(page)).toHaveText(
      'Your weather level: 💧 Dewdrop. Tap it to see how to grow!',
    );
    // The ring: 1 of Breeze's 10 points. No glow: that's for a new level.
    await expect
      .poll(() => chip(page).evaluate((b) => b.style.getPropertyValue('--level-progress')))
      .toBe('0.1');
    await expect(chip(page)).not.toHaveClass(/is-new-level/);
    await openCard(page);
    await expect(card(page).locator('.journey__points')).toHaveText('1 point');
  });

  test('a place: a new area and a new continent', async ({ page }) => {
    await page.goto(link(59.91));
    await expect(page.locator('.current__temp')).toBeVisible();
    // 1 (today) + 2 (area) + 25 (Europe).
    await expectLevel(page, 'Your level: Breeze, 28 of 30 points', '🌬️');
  });

  test('a searched place adds its country: up to Breeze, with a toast', async ({ page }) => {
    await openApp(page);
    await page.locator('#search-input').fill('Oslo');
    await page.getByRole('option').first().click();
    await expect(page.locator('#panel-title')).toHaveText('Oslo, Norway');
    // 1 + 10 (Norway) + 5 (a first step) + 2 + 25 = 43: Breeze (Cloud needs 2 days).
    await expectLevel(page, 'Your level: Breeze, 43 points', '🌬️');
    await expect(toast(page)).toHaveText('New level: 🌬️ Breeze!');
    await expect(chip(page)).toHaveClass(/is-new-level/);
    // Towards Cloud: the points are there, 1 of its 2 days.
    expect(await chip(page).evaluate((b) => b.style.getPropertyValue('--level-progress'))).toBe(
      '0.5',
    );
    await expect(toast(page)).toHaveAttribute('role', 'status');
  });

  test('only 5 new areas count in a day', async ({ page }) => {
    for (const lat of [59.91, 60.91, 61.91, 62.91, 63.91, 64.91]) {
      await page.goto(link(lat));
      await expect(page.locator('.current__temp')).toBeVisible();
    }
    // 1 + 25 + 5 × 2.
    await expectLevel(page, 'Your level: Breeze, 36 points', '🌬️');
    await openCard(page);
    // The numbers as tiles: the value big, its words under it.
    await expect(card(page).locator('.journey__areas')).toHaveText('5 areas');
    await expect(card(page).locator('.journey__countries')).toHaveText('0 countries');
    await expect(card(page).locator('.journey__continents')).toHaveText('1 continent');
  });

  test('a weather badge: -30 °C frost', async ({ page }) => {
    await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
      if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
      const forecast = forecastFixture();
      forecast.current.temperature_2m = -31;
      return route.fulfill({ json: forecast });
    });
    await page.goto(link(59.91));
    await expect(page.locator('.current__temp')).toBeVisible();
    // 28 + 15.
    await expectLevel(page, 'Your level: Breeze, 43 points', '🌬️');
    await openCard(page);
    const frost = card(page).locator('.journey__badge', { hasText: '-30 °C frost' });
    await expect(frost).toHaveClass(/is-earned/);
    await expect(card(page)).toContainText('+40 °C heat');
    await expect(card(page)).toContainText('Above 3,000 m');
    await expect(card(page).locator('.journey__badge', { hasText: 'Thunderstorm' })).toContainText(
      'not yet',
    );
  });

  test('harder badges: rare weather at a place, each announced', async ({ page }) => {
    await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
      if (!new URL(route.request().url()).searchParams.has('hourly')) return route.fallback();
      const forecast = forecastFixture();
      forecast.current.temperature_2m = -52;
      forecast.current.wind_gusts_10m = 34;
      forecast.current.weather_code = 67;
      forecast.daily.precipitation_sum[0] = 120;
      return route.fulfill({ json: forecast });
    });
    await page.goto(link(59.91));
    await expect(page.locator('.current__temp')).toBeVisible();
    await expect(toast(page)).toContainText('New badge: 🧊 -50 °C deep freeze!');
    await expect(toast(page)).toContainText('New badge: 🌀 Gusts of 74 mph!');
    // 28 + 15 for −30° frost and each of the 4 harder badges.
    await expectLevel(page, 'Your level: Breeze, 103 points', '🌬️');
    await openCard(page);
    await expect(card(page)).toContainText('Harder badges 4/10');
    await expect(card(page).locator('.journey__hard .journey__badge.is-earned')).toHaveText([
      '🧊 -50 °C deep freeze',
      '🌀 Gusts of 74 mph',
      '🌧️ Freezing rain',
      '☔ 100 mm of rain in a day',
    ]);
    await expect(
      card(page).locator('.journey__hard .journey__badge', { hasText: '+48 °C scorcher' }),
    ).toContainText('not yet');
  });

  test('harder badges: monster waves from the sea weather', async ({ page }) => {
    await page.route('https://marine-api.open-meteo.com/**', (route) => {
      const marine = marineFixture('sea');
      marine.current.wave_height = 9.1;
      return route.fulfill({ json: marine });
    });
    await page.goto(link(59.91));
    await expect(toast(page)).toContainText('New badge: 🏄 8.0 m waves!');
    await openCard(page);
    await expect(card(page).locator('.journey__hard .journey__badge.is-earned')).toHaveText([
      '🏄 8.0 m waves',
    ]);
  });

  test('harder badges: polar night and midnight sun on one day', async ({ page }) => {
    // North of the fake places: polar night; south: the sun never sets.
    await page.route('https://api.open-meteo.com/v1/forecast**', (route) => {
      const url = new URL(route.request().url());
      if (!url.searchParams.has('hourly')) return route.fallback();
      const forecast = forecastFixture();
      const north = Number(url.searchParams.get('latitude')) > 0;
      forecast.daily.daylight_duration[0] = north ? 0 : 86_400;
      return route.fulfill({ json: forecast });
    });
    await page.goto(link(78.2));
    await expect(page.locator('.current__temp')).toBeVisible();
    await expect.poll(() => storedJourney(page)).toMatchObject({ polarNightDay: '2026-11-15' });
    await page.goto(link(-75.1));
    await expect(toast(page)).toContainText(
      'New badge: ☯️ Polar night and midnight sun on one day!',
    );
    await openCard(page);
    await expect(card(page).locator('.journey__hard .journey__badge.is-earned')).toHaveText([
      '☯️ Polar night and midnight sun on one day',
    ]);
  });

  test('game badges: earned from results saved before they existed', async ({ page }) => {
    await page.addInitScript(() => {
      const day = { version: 1, day: '2026-11-14', lastDay: '2026-11-14' };
      localStorage.setItem(
        'nordic-weather:quiz',
        JSON.stringify({ ...day, score: 410, boxes: '🟩🟩🟨🟩🟥', streak: 7, best: 500 }),
      );
      localStorage.setItem(
        'nordic-weather:where',
        JSON.stringify({ ...day, score: 452, boxes: '🟩🟩🟩🟩🟩', streak: 2, best: 452 }),
      );
    });
    await openApp(page);
    await expect(toast(page)).toContainText('New badge: 🎯 Perfect quiz 500/500!');
    // 1 for the day + 3 × 15.
    await expectLevel(page, 'Your level: Breeze, 46 points', '🌬️');
    await openCard(page);
    await expect(card(page).locator('.journey__hard .journey__badge.is-earned')).toHaveText([
      '🎯 Perfect quiz 500/500',
      '🌍 Globetrotter: 5 × 🟩',
      '📆 7 daily games in a row',
    ]);
  });

  test('a share counts once a day', async ({ page }) => {
    await openApp(page);
    await expectLevel(page, 'Your level: Dewdrop, 1 of 10 points', '💧');
    await page.evaluate(() => window.dispatchEvent(new Event('weatherpin:shared')));
    await expectLevel(page, 'Your level: Dewdrop, 9 of 10 points', '💧');
    await page.evaluate(() => window.dispatchEvent(new Event('weatherpin:shared')));
    await page.waitForTimeout(500);
    await expectLevel(page, 'Your level: Dewdrop, 9 of 10 points', '💧');
  });

  test('the card: level, progress, streak, badges', async ({ page }) => {
    await savedJourney(page, {
      version: 1,
      points: 412,
      badges: ['thunder'],
      day: '2026-11-14',
      streak: 3,
      areas: [],
      areasToday: 0,
      countries: ['FI', 'SE'],
      continents: ['europe'],
    });
    await openApp(page);
    await expectLevel(page, 'Your level: Storm, 413 points', '⛈️');
    await openCard(page);
    await expect(card(page).locator('.journey__level')).toHaveText('⛈️ Storm');
    await expect(card(page)).toContainText('413 points');
    await expect(card(page)).toContainText('Next: 🌪️ Whirlwind: 16 more days of use, 1 more badge');
    // Saved before days of use counted: Storm stays, the days start now.
    await expect(card(page).locator('.journey__days')).toHaveText('4 📅 days of use');
    await expect(card(page).locator('progress')).toHaveAttribute('value', '0');
    // Yesterday and today: 4 days in a row.
    await expect(card(page).locator('.journey__streak')).toHaveText('4 🔥 days in a row');
    await expect(card(page).locator('.journey__stats')).toHaveText(
      '4 📅 days of use4 🔥 days in a row0 areas2 countries1 continent',
    );
    await expect(card(page).locator('.journey__badge.is-earned')).toHaveText(['⛈️ Thunderstorm']);
    await expect(card(page)).toContainText('Weather badges 1/8');
    await expect(card(page)).toContainText('Harder badges 0/10');
    // An earned badge's emoji in full colour, one still to find greyed.
    const icon = (earned: boolean) =>
      card(page)
        .locator(
          `.journey__badge${earned ? '.is-earned' : ':not(.is-earned)'} .journey__badge-icon`,
        )
        .first();
    await expect(icon(true)).toHaveCSS('filter', 'none');
    await expect(icon(true)).toHaveCSS('opacity', '1');
    await expect(icon(false)).toHaveCSS('filter', 'grayscale(1)');
    // The emblem's ring: how far to the next level.
    await expect(card(page).locator('.journey__emoji')).toHaveAttribute(
      'style',
      '--journey-progress: 0;',
    );
    // All levels: what each needs; reached ones ticked, Storm the current one.
    const levels = card(page).locator('.journey__level-row');
    await expect(levels).toHaveCount(10);
    await expect(levels.first()).toHaveText('✓ 💧 Dewdrop: the start');
    await expect(levels.nth(4)).toHaveText('✓ 🌈 Rainbow: 80 points · 5 days');
    await expect(card(page).locator('[aria-current="step"]')).toHaveText(
      '✓ ⛈️ Storm: 180 points · 10 days',
    );
    await expect(levels.nth(7)).toHaveText('○ 🌪️ Whirlwind: 300 points · 20 days · 2 badges');
    await expect(levels.locator('.journey__task-mark', { hasText: '✓' })).toHaveCount(7);
    await expect(card(page)).not.toContainText('Storm also needs 7 days');
    await card(page).getByRole('button', { name: 'Close' }).click();
    await expect(card(page)).toBeHidden();
  });

  test('never goes down: back after a long while, the level was resting', async ({ page }) => {
    await savedJourney(page, {
      version: 1,
      points: 650,
      badges: [],
      day: '2026-09-01',
      streak: 12,
      areas: [],
      areasToday: 0,
      countries: [],
      continents: [],
    });
    await openApp(page);
    await expectLevel(page, 'Your level: Aurora, 651 of 2000 points', '🌌');
    await expect(toast(page)).toHaveText('Welcome back! Your level was resting 💤');
    await openCard(page);
    await expect(card(page).locator('.journey__streak')).toHaveText('1 🔥 day in a row');
  });

  test('the top level needs 5 weather badges too', async ({ page }) => {
    await savedJourney(page, {
      version: 1,
      points: 2500,
      badges: ['frost', 'heat'],
      day: '2026-11-15',
      streak: 1,
      areas: [],
      areasToday: 0,
      countries: [],
      continents: [],
    });
    await openApp(page);
    await expectLevel(page, 'Your level: Aurora, 2500 points', '🌌');
    await openCard(page);
    await expect(card(page)).toContainText(
      'Next: 💎 Diamond dust: 99 more days of use, 3 more badges',
    );
  });

  test('points alone are not enough: Rainbow needs 5 days of use', async ({ page }) => {
    await savedJourney(page, {
      version: 2,
      points: 500,
      daysUsed: 3,
      reached: 1,
      badges: [],
      day: '2026-11-14',
      streak: 3,
      areas: [],
      areasToday: 0,
      countries: [],
      countriesToday: 0,
      continents: [],
    });
    await openApp(page);
    // Today makes 4 days: Shower at most, however many points.
    await expectLevel(page, 'Your level: Shower, 501 points', '🌦️');
    await openCard(page);
    await expect(card(page)).toContainText('Next: 🌈 Rainbow: 1 more day of use');
  });

  test('only 3 new countries count in a day', async ({ page }) => {
    await openApp(page);
    // Oslo NO, Oslo US, Oslob PH, Oslon FR.
    for (const index of [0, 1, 2, 3]) {
      await page.locator('#search-input').fill('Oslo');
      await page.getByRole('option').nth(index).click();
      await expect(page.locator('.current__temp')).toBeVisible();
    }
    await expect
      .poll(async () => {
        await openCard(page);
        const text = (await card(page).locator('.journey__countries').textContent()) ?? '';
        await card(page).getByRole('button', { name: 'Close' }).click();
        return text;
      })
      .toContain('3 countries');
  });

  test('easter eggs are secret badges: the sauna', async ({ page }) => {
    // No new level to come from it: Europe and today's areas are done.
    await savedJourney(page, {
      version: 3,
      points: 60,
      reachedId: 'shower',
      daysUsed: 1,
      badges: [],
      tasks: [],
      day: '2026-11-15',
      streak: 1,
      areas: [],
      areaDay: '2026-11-15',
      areasToday: 5,
      countries: [],
      countriesToday: 0,
      continents: ['europe'],
    });
    await openApp(page);
    await openCard(page);
    await expect(card(page)).toContainText('🔒 3 secret badges still to find');
    await expect(card(page)).not.toContainText('Löyly master');
    await card(page).getByRole('button', { name: 'Close' }).click();

    await page.locator('#search-input').fill('sauna');
    await page.getByRole('option', { name: /Saunalahti/ }).click();
    await expect(page.getByRole('region', { name: 'Sauna', exact: true })).toBeVisible();
    await expect(toast(page)).toHaveText('Secret badge found: 🧖 Löyly master!');
    await expectLevel(page, 'Your level: Shower, 75 of 80 points', '🌦️');
    await openCard(page);
    await expect(card(page).locator('.journey__badge.is-earned')).toHaveText(['🧖 Löyly master']);
    await expect(card(page)).toContainText('🔒 2 secret badges still to find');
  });

  test('first steps: a checklist, 5 points each', async ({ page }) => {
    await openApp(page);
    await openCard(page);
    await expect(card(page)).toContainText('🎒 First steps: 0/10');
    await card(page).getByRole('button', { name: 'Close' }).click();
    await page.locator('#search-input').fill('Oslo');
    await page.getByRole('option').first().click();
    await expect(page.locator('.current__temp')).toBeVisible();
    await expectLevel(page, 'Your level: Breeze, 43 points', '🌬️');
    await openCard(page);
    await expect(card(page)).toContainText('🎒 First steps: 1/10');
    await expect(card(page).locator('.journey__task.is-done')).toHaveText(['✓ Search for a place']);
  });

  test('first steps done before they counted are ticked', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        'nordic-weather:favourites',
        JSON.stringify({ version: 1, places: [{ name: 'Oslo', lat: 59.91, lng: 10.75 }] }),
      );
    });
    await openApp(page);
    // 1 + 5.
    await expectLevel(page, 'Your level: Dewdrop, 6 of 10 points', '💧');
    await openCard(page);
    await expect(card(page).locator('.journey__task.is-done')).toHaveText(['✓ Save a favourite']);
  });

  test('all first steps: the Weather pro badge', async ({ page }) => {
    await savedJourney(page, {
      version: 3,
      points: 100,
      reachedId: 'shower',
      daysUsed: 1,
      badges: [],
      tasks: [
        'search',
        'favourite',
        'locate',
        'radar',
        'quiz',
        'pastDay',
        'sky',
        'startPlace',
        'randomPlace',
      ],
      day: '2026-11-15',
      streak: 1,
      areas: [],
      areasToday: 0,
      countries: [],
      countriesToday: 0,
      continents: [],
    });
    await openApp(page);
    await page.evaluate(() => window.dispatchEvent(new Event('weatherpin:shared')));
    // 100 + 3 (share) + 5 (the last step) + 15 (the badge).
    await expectLevel(page, 'Your level: Shower, 123 points', '🌦️');
    await openCard(page);
    await expect(card(page)).toContainText('🎒 First steps: all done ✓');
    await expect(card(page).locator('.journey__badge.is-earned')).toHaveText(['🎓 Weather pro']);
  });

  test('a save with a streak but no days of use counts the day already seen', async ({ page }) => {
    // Saved the day levels came, before days of use were counted.
    await savedJourney(page, {
      version: 1,
      points: 30,
      badges: [],
      day: '2026-11-15',
      streak: 1,
      areas: [],
      areasToday: 0,
      countries: [],
      continents: [],
    });
    await openApp(page);
    await openCard(page);
    await expect(card(page).locator('.journey__days')).toHaveText('1 📅 day of use');
    await expect(card(page).locator('.journey__streak')).toHaveText('1 🔥 day in a row');
  });

  test(
    'the card fits: the emblem beside the name, nothing sideways',
    { tag: '@layout' },
    async ({ page }) => {
      await openApp(page);
      await openCard(page);
      const emblem = (await card(page).locator('.journey__emoji').boundingBox())!;
      const name = (await card(page).locator('.journey__name').boundingBox())!;
      expect(name.x).toBeGreaterThanOrEqual(emblem.x + emblem.width);
      expect(emblem.width).toBeGreaterThanOrEqual(64);
      const overflow = await card(page)
        .locator('.settings__content')
        .evaluate((box) => box.scrollWidth - box.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    },
  );

  test(
    'the fun look: numbers as tiles, badges in a grid, every word inside its tile',
    { tag: '@layout' },
    async ({ page }) => {
      await savedJourney(page, {
        version: 1,
        points: 412,
        badges: ['thunder'],
        day: '2026-11-14',
        streak: 3,
        areas: [],
        areasToday: 0,
        countries: ['FI', 'SE'],
        continents: ['europe'],
      });
      await openApp(page);
      await openCard(page);
      // Badges sit side by side (a grid, not a long list): 3 to a row, 2 on
      // the narrowest phones (whole words beat a third column there).
      const perRow = page.viewportSize()!.width < 360 ? 2 : 3;
      const badges = card(page).locator('.journey__badges').first().locator('.fun-badge');
      const tops = await badges.evaluateAll(
        (items, count) => items.slice(0, count).map((item) => item.getBoundingClientRect().top),
        perRow,
      );
      expect(new Set(tops).size).toBe(1);
      // No tile or badge cuts or spills a word ("Thunderstorm", "continents").
      const spilled = await card(page)
        .locator('.fun-tile__label, .fun-tile__value, .fun-badge__name')
        .evaluateAll((parts) =>
          parts
            .filter((part) => part.scrollWidth > part.clientWidth + 1)
            .map((part) => part.textContent),
        );
      expect(spilled).toEqual([]);
      // One heading style: the sections' headings look the same.
      const headings = await card(page)
        .locator('.fun-heading')
        .evaluateAll((items) =>
          items.map((item) => {
            const style = getComputedStyle(item);
            return `${style.fontSize} ${style.fontWeight} ${style.textTransform}`;
          }),
        );
      expect(headings.length).toBeGreaterThanOrEqual(4);
      expect(new Set(headings).size).toBe(1);
      // The main action is solid.
      await expect(card(page).locator('.journey__share')).toHaveCSS(
        'color',
        await card(page).evaluate((box) => getComputedStyle(box).backgroundColor),
      );
    },
  );

  test('a big enough button next to Settings', { tag: '@layout' }, async ({ page }) => {
    await openApp(page);
    const box = (await chip(page).boundingBox())!;
    const settings = (await page.locator('#settings-button').boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(settings.x);
    // The search box stays usable on the narrowest phones.
    expect((await page.locator('.search__input').boundingBox())!.width).toBeGreaterThanOrEqual(180);
  });

  test('brag: the level as a picture, with the weather shown', async ({ page }, testInfo) => {
    await page.goto(link(59.91));
    await expect(page.locator('.current__temp')).toBeVisible();
    await expectLevel(page, 'Your level: Breeze, 28 of 30 points', '🌬️');
    await openCard(page);
    expect(await levelPicture(page, testInfo, 'level picture, with the weather')).toEqual([
      1080, 1080,
    ]);
    await expect(card(page).locator('.journey__status')).toHaveText('Picture saved');
    // Sharing counts too: 28 + 3, and + 5 as a first step (Cloud needs 2 days).
    await expectLevel(page, 'Your level: Breeze, 36 points', '🌬️');
  });

  test('the level picture with no place shown', async ({ page }, testInfo) => {
    await openApp(page);
    await openCard(page);
    expect(await levelPicture(page, testInfo, 'level picture, no place')).toEqual([1080, 1080]);
  });

  test.describe('when the browser blocks storage', () => {
    test.beforeEach(async ({ page }) => {
      await page.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', {
          get() {
            throw new DOMException('Storage is blocked', 'SecurityError');
          },
        });
      });
    });

    test('the chip still shows, the weather still works', async ({ page }) => {
      await page.goto(link(59.91));
      await expect(page.locator('.current__temp')).toBeVisible();
      await expectLevel(page, 'Your level: Dewdrop, 0 of 10 points', '💧');
    });
  });

  test.describe('in °F', () => {
    // A US English browser: °F, so feet too.
    test.use({ locale: 'en-US' });

    test('badges say their temperatures and height in °F and feet', async ({ page }) => {
      await openApp(page);
      await openCard(page);
      // The weather badges and the check-in ones.
      await expect(card(page)).toContainText('-22 °F frost');
      await expect(card(page)).toContainText('+104 °F heat');
      await expect(card(page)).toContainText('Above 9,843 ft');
      await expect(card(page)).toContainText('Out at -4 °F');
      await expect(card(page)).toContainText('Out at +86 °F');
      await expect(card(page)).toContainText('-58 °F deep freeze');
      await expect(card(page)).toContainText('+118 °F scorcher');
      await expect(card(page)).toContainText('Gusts of 74 mph');
      await expect(card(page)).toContainText('3.94 in of rain in a day');
      await expect(card(page)).toContainText('26.2 ft waves');
      await expect(card(page)).not.toContainText('°C');
    });
  });

  test.describe('in Finnish', () => {
    test.use({ locale: 'fi-FI' });

    test('Kastepisara', async ({ page }) => {
      await openApp(page);
      await expectLevel(page, 'Tasosi: Kastepisara, 1/10 pistettä', '💧');
      await chip(page).click();
      await expect(page.getByRole('dialog', { name: 'Sääseikkailusi' })).toContainText('Säämerkit');
    });

    test('long badge names stay inside their tiles', { tag: '@layout' }, async ({ page }) => {
      // Every badge earned, so the longest names (Ennätysmetsästäjä, Sääammattilainen) show.
      await savedJourney(page, {
        version: 3,
        points: 700,
        reachedId: 'aurora',
        daysUsed: 50,
        badges: [
          'frost',
          'thunder',
          'polarNight',
          'sauna',
          'santa',
          'record',
          'pro',
          'hereSnowstorm',
        ],
        tasks: [],
        day: '2026-11-15',
        streak: 4,
        areas: [],
        areasToday: 0,
        countries: [],
        countriesToday: 0,
        continents: [],
      });
      await openApp(page);
      await chip(page).click();
      const badges = page.locator('.journey__badge');
      await expect(badges.filter({ hasText: 'Ennätysmetsästäjä' })).toBeAttached();
      const spill = await badges.evaluateAll((items) =>
        items
          .filter((item) => item.scrollWidth > item.clientWidth + 1)
          .map((item) => item.textContent),
      );
      expect(spill).toEqual([]);
    });
  });
});
