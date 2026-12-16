// "Move to another device" in Settings (src/backup.ts): export makes a
// JSON file of the app's own data (no caches); import on another device
// replaces favourites and settings and combines the level and squares;
// a file that isn't a backup is refused; Finnish.

import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, openApp, openSettings, test } from './helpers';

const FAVOURITES = {
  version: 1,
  places: [{ lat: 60.17, lng: 24.94, name: 'Helsinki, Finland' }],
};

/** A daily drift player id (22 base64url characters). */
const DRIVER = 'AbCdEfGhIjKlMnOpQrStUv';

async function seed(page: Page, items: Record<string, unknown>) {
  await page.addInitScript((data) => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    for (const [key, value] of Object.entries(data))
      localStorage.setItem(`nordic-weather:${key}`, JSON.stringify(value));
  }, items);
}

const stored = (page: Page, key: string) =>
  page.evaluate(
    (name) => JSON.parse(localStorage.getItem(`nordic-weather:${name}`) ?? 'null'),
    key,
  );

async function importFile(page: Page, contents: string) {
  const open = page.getByRole('dialog', { name: 'Settings' });
  const settings = (await open.isVisible()) ? open : await openSettings(page);
  const chooser = page.waitForEvent('filechooser');
  await settings.getByRole('button', { name: '📥 Import data' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'weatherpin-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(contents),
  });
  return settings;
}

test.describe('move to another device', () => {
  test("export: the app's own data in a file, no caches", async ({ page }) => {
    await seed(page, {
      favourites: FAVOURITES,
      journey: { points: 120, badges: ['thunder'], reachedId: 'rainbow' },
      squares: { version: 1, squares: { '6656:598': 'r' } },
      'saved-forecasts': { places: [] },
      'daily-drift': { player: DRIVER, nickname: 'Snowqueen' },
    });
    await openApp(page);
    const settings = await openSettings(page);
    await expect(settings.getByText('Nothing is sent anywhere')).toBeVisible();
    const download = page.waitForEvent('download');
    await settings.getByRole('button', { name: '📤 Export my data' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^weatherpin-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backup = JSON.parse(readFileSync(await file.path(), 'utf8'));
    expect(backup.app).toBe('weatherpin');
    expect(backup.version).toBe(1);
    expect(backup.saved.favourites).toEqual(FAVOURITES);
    expect(backup.saved.squares.squares).toEqual({ '6656:598': 'r' });
    // (Plus a point or two for today's visit.)
    expect(backup.saved.journey.points).toBeGreaterThanOrEqual(120);
    expect(backup.saved['saved-forecasts']).toBeUndefined();
    // The daily drift's player: the same driver on the next device.
    expect(backup.saved['daily-drift']).toEqual({ player: DRIVER, nickname: 'Snowqueen' });
    await expect(settings.getByText('Backup saved')).toBeVisible();
  });

  test('import: favourites replaced, level and squares combined', async ({ page }) => {
    await seed(page, {
      journey: {
        points: 300,
        badges: ['frost'],
        reachedId: 'snowflake',
        daysUsed: 9,
        polarNightDay: '2026-11-15',
      },
      squares: { version: 1, squares: { '1:1': 'c', '2:2': 'r' } },
    });
    await openApp(page);
    const backup = {
      app: 'weatherpin',
      version: 1,
      saved: {
        favourites: FAVOURITES,
        // A midnight sun seen today on the other device: with this one's polar
        // night, both on one day.
        journey: {
          points: 120,
          badges: ['thunder'],
          reachedId: 'rainbow',
          daysUsed: 30,
          midnightSunDay: '2026-11-15',
        },
        squares: { version: 1, squares: { '1:1': 't', '3:3': 's' } },
        unknown: { ignored: true },
      },
    };
    page.once('dialog', (dialog) => void dialog.accept());
    const reopened = page.waitForEvent('framenavigated');
    await importFile(page, JSON.stringify(backup));
    // The app opens again from the start.
    await reopened;
    await page.waitForLoadState('load');
    await expect(page.locator('#map')).toBeVisible();
    await expect.poll(() => stored(page, 'favourites')).toEqual(FAVOURITES);
    const journey = await stored(page, 'journey');
    expect(journey.points).toBeGreaterThanOrEqual(300);
    expect(journey.daysUsed).toBeGreaterThanOrEqual(30);
    expect(journey.badges).toEqual(expect.arrayContaining(['frost', 'thunder']));
    expect(journey).toMatchObject({ polarNightDay: '2026-11-15', midnightSunDay: '2026-11-15' });
    // The reopened app's day of use sees both: the badge.
    await expect
      .poll(async () =>
        ((await stored(page, 'journey')).badges as string[]).includes('polarOpposites'),
      )
      .toBe(true);
    // Never below the higher of the two (it may even go up with both combined).
    expect(['rainbow', 'breeze', 'cloud', 'shower']).not.toContain(journey.reachedId);
    expect((await stored(page, 'squares')).squares).toEqual({ '1:1': 't', '2:2': 'r', '3:3': 's' });
    expect(await stored(page, 'unknown')).toBeNull();
  });

  test('cancelled, or not a backup: nothing changes', async ({ page }) => {
    await openApp(page);
    page.once('dialog', (dialog) => void dialog.dismiss());
    await importFile(
      page,
      JSON.stringify({ app: 'weatherpin', version: 1, saved: { favourites: FAVOURITES } }),
    );
    expect(await stored(page, 'favourites')).toBeNull();

    const settings = await importFile(page, '{"hello": "world"}');
    await expect(settings.getByText("That file isn't a Weatherpin backup.")).toBeVisible();
    expect(await stored(page, 'favourites')).toBeNull();
  });
});

test.describe('move to another device in Finnish', () => {
  test.use({ locale: 'fi-FI' });

  test('the section in Finnish', async ({ page }) => {
    await openApp(page);
    await page.getByRole('button', { name: 'Asetukset' }).click();
    const settings = page.getByRole('dialog', { name: 'Asetukset' });
    await expect(settings.getByRole('heading', { name: 'Muut laitteesi' })).toBeVisible();
    // Sync first (off), then the file way.
    await expect(
      settings.getByRole('group', { name: 'Synkronointi' }).getByRole('button', { name: 'Pois' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(settings.getByText('Kerran, tiedostolla')).toBeVisible();
    await expect(settings.getByRole('button', { name: '📤 Vie tietoni' })).toBeVisible();
    await expect(settings.getByRole('button', { name: '📥 Tuo tiedot' })).toBeVisible();
  });
});
