// Sync between a user's own devices (src/sync/, worker/sync.ts): off by
// default with nothing sent; a new sync on one device, joined on another
// with the link (pasted, or opened); changes going both ways; the copy on
// the server unreadable; turning off; deleting. The fake server runs the
// Worker's own sync code (worker/sync.ts) on an in-memory store.

import type { Page, Route } from '@playwright/test';
import { handleSyncObject, type SyncStorage } from '../worker/sync';
import { anotherDevice, expect, openApp, openSettings, test } from './helpers';

function fakeSyncServer() {
  const objects = new Map<string, Map<string, unknown>>();
  const requests: string[] = [];
  const storageFor = (id: string): SyncStorage => {
    let items = objects.get(id);
    if (!items) objects.set(id, (items = new Map()));
    const store = items;
    return {
      async get<T>(key: string) {
        return store.get(key) as T | undefined;
      },
      async put(entries) {
        for (const [key, value] of Object.entries(entries)) store.set(key, value);
      },
      async deleteAll() {
        store.clear();
      },
      async setAlarm() {},
    };
  };
  async function handle(route: Route) {
    const request = route.request();
    const url = new URL(request.url());
    const id = url.pathname.split('/').pop()!;
    requests.push(request.method());
    const answer = await handleSyncObject(
      new Request(url, {
        method: request.method(),
        headers: request.headers(),
        body: request.postData() ?? undefined,
      }),
      storageFor(id),
      () => Date.now(),
    );
    await route.fulfill({
      status: answer.status,
      headers: Object.fromEntries(answer.headers),
      body: await answer.text(),
    });
  }
  const saved = () =>
    [...objects.values()].map((items) => JSON.stringify(items.get('saved') ?? null)).join('');
  return { handle, requests, saved };
}

/** Answers the app's questions: yes, unless `answer` says otherwise. Returns what was asked. */
async function serve(
  page: Page,
  server: ReturnType<typeof fakeSyncServer>,
  answer: (question: string) => boolean = () => true,
) {
  const asked: string[] = [];
  await page.route('**/api/sync/**', server.handle);
  page.on('dialog', (dialog) => {
    asked.push(dialog.message());
    void (answer(dialog.message()) ? dialog.accept() : dialog.dismiss());
  });
  return asked;
}

const syncGroup = (settings: ReturnType<Page['locator']>) =>
  settings.getByRole('group', { name: 'Sync', exact: true });

async function turnOn(page: Page) {
  const settings = await openSettings(page);
  await syncGroup(settings).getByRole('button', { name: 'On' }).click();
  return settings;
}

async function linkOf(page: Page): Promise<string> {
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: '➕ Add a device' }).click();
  const link = settings.getByRole('textbox', { name: 'Sync link' });
  await expect(link).toHaveValue(/#sync=[A-Za-z0-9_-]{43}$/);
  return link.inputValue();
}

test.describe('sync between devices', () => {
  test('off by default: Settings says Off and nothing is sent', async ({ page }) => {
    const server = fakeSyncServer();
    await serve(page, server);
    await openApp(page);
    const settings = await openSettings(page);
    await expect(syncGroup(settings).getByRole('button', { name: 'Off' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await settings.getByRole('button', { name: '°F' }).click();
    // Proving nothing happens takes a wait: longer than sync's 5 s delay.
    await page.waitForTimeout(6000);
    expect(server.requests).toEqual([]);
  });

  test('a new sync, joined with its link on another device; changes go both ways', async ({
    page,
  }, testInfo) => {
    const server = fakeSyncServer();
    await serve(page, server);
    await openApp(page);
    let settings = await openSettings(page);
    await settings.getByRole('button', { name: '°F' }).click();
    await syncGroup(settings).getByRole('button', { name: 'On' }).click();
    await expect(settings.getByText(/encrypted on this device/)).toBeVisible();
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    await expect(settings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible();
    const link = await linkOf(page);

    // The copy on the server can't be read: no settings in it as text.
    expect(server.saved()).not.toContain('fahrenheit');
    expect(server.saved()).not.toContain(link.split('#sync=')[1]);

    // The other device: still °C, until it joins.
    const other = await anotherDevice(page, testInfo);
    await serve(other.page, server);
    await openApp(other.page);
    const otherSettings = await turnOn(other.page);
    await expect(otherSettings.getByRole('button', { name: '°C' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await otherSettings.getByLabel('Or paste the link from your other device').fill(link);
    await otherSettings.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(otherSettings.getByRole('button', { name: '°F' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(otherSettings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible({
      timeout: 20000,
    });
    const devices = otherSettings.getByRole('list', { name: 'Synced devices' });
    await expect(devices.getByRole('listitem')).toHaveCount(2, { timeout: 20000 });
    await expect(devices.getByRole('listitem').first()).toContainText('(this one)');

    // A change there reaches here on the next sync.
    await otherSettings.getByRole('button', { name: '°C' }).click();
    await expect
      .poll(() => server.requests.filter((method) => method === 'PUT').length, {
        timeout: 20000,
      })
      .toBeGreaterThanOrEqual(3);
    settings = page.getByRole('dialog', { name: 'Settings' });
    await expect(async () => {
      await settings.getByRole('button', { name: 'Sync now' }).click();
      await expect(settings.getByRole('button', { name: '°C' })).toHaveAttribute(
        'aria-pressed',
        'true',
        { timeout: 2000 },
      );
    }).toPass({ timeout: 20000 });
    expect(other.problems).toEqual([]);
    await other.page.context().close();
  });

  test('the level chip shows the level synced from another device at once', async ({
    page,
  }, testInfo) => {
    const server = fakeSyncServer();
    await serve(page, server);
    // This device: ❄️ Snowflake (120 points, 7 days of use).
    await page.addInitScript(() =>
      localStorage.setItem(
        'nordic-weather:journey',
        JSON.stringify({ points: 640, daysUsed: 8, streak: 8, badges: [], reachedId: 'snowflake' }),
      ),
    );
    await openApp(page);
    await expect(page.locator('.level-chip__emoji')).toHaveText('❄️');
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    const link = await linkOf(page);

    // A new device: 💧 at first, ❄️ once joined, without reopening.
    const other = await anotherDevice(page, testInfo);
    await serve(other.page, server);
    await openApp(other.page);
    const chip = other.page.locator('.level-chip__emoji');
    await expect(chip).not.toHaveText('❄️');
    const otherSettings = await turnOn(other.page);
    await otherSettings.getByLabel('Or paste the link from your other device').fill(link);
    await otherSettings.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(chip).toHaveText('❄️');
    expect(other.problems).toEqual([]);
    await other.page.context().close();
  });

  test('the daily drift player syncs: one driver, one nickname, on every device', async ({
    page,
  }, testInfo) => {
    const server = fakeSyncServer();
    await serve(page, server);
    const driver = { player: 'AbCdEfGhIjKlMnOpQrStUv', nickname: 'Snowqueen' };
    await page.addInitScript(
      (value) => localStorage.setItem('nordic-weather:daily-drift', value),
      JSON.stringify(driver),
    );
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    const link = await linkOf(page);

    const other = await anotherDevice(page, testInfo);
    await serve(other.page, server);
    await openApp(other.page);
    const otherSettings = await turnOn(other.page);
    await otherSettings.getByLabel('Or paste the link from your other device').fill(link);
    await otherSettings.getByRole('button', { name: 'Join', exact: true }).click();
    await expect
      .poll(() =>
        other.page.evaluate(() =>
          JSON.parse(localStorage.getItem('nordic-weather:daily-drift') ?? 'null'),
        ),
      )
      .toEqual(driver);
    expect(other.problems).toEqual([]);
    await other.page.context().close();
  });

  // Both devices synced before either had a daily drift player; then one
  // device drives. The other must take that player, not delete it (it had
  // never had one), even if its game made a new player before syncing.
  for (const otherMadeOne of [false, true]) {
    test(`a daily drift player made after joining reaches the other device${otherMadeOne ? ', over a new one it made before syncing' : ''}`, async ({
      page,
    }, testInfo) => {
      const server = fakeSyncServer();
      await serve(page, server);
      await openApp(page);
      const settings = await turnOn(page);
      await settings.getByRole('button', { name: 'Start new sync' }).click();
      const link = await linkOf(page);
      const other = await anotherDevice(page, testInfo);
      await serve(other.page, server);
      await openApp(other.page);
      const otherSettings = await turnOn(other.page);
      await otherSettings.getByLabel('Or paste the link from your other device').fill(link);
      await otherSettings.getByRole('button', { name: 'Join', exact: true }).click();
      await expect(
        otherSettings.getByRole('status').filter({ hasText: /On · synced/ }),
      ).toBeVisible({ timeout: 20000 });

      const stored = (on: Page) =>
        on.evaluate(() => JSON.parse(localStorage.getItem('nordic-weather:daily-drift') ?? 'null'));
      const driver = { player: 'AbCdEfGhIjKlMnOpQrStUv', nickname: 'Snowqueen' };
      await page.evaluate(
        (value) => localStorage.setItem('nordic-weather:daily-drift', value),
        JSON.stringify(driver),
      );
      const puts = () => server.requests.filter((method) => method === 'PUT').length;
      const sent = puts();
      await settings.getByRole('button', { name: 'Sync now' }).click();
      await expect.poll(puts).toBeGreaterThan(sent);
      if (otherMadeOne) {
        // What the game saves when it opens with no player yet.
        await other.page.evaluate(() =>
          localStorage.setItem(
            'nordic-weather:daily-drift',
            JSON.stringify({ player: 'ZyXwVuTsRqPoNmLkJiHgFe' }),
          ),
        );
      }
      await expect(async () => {
        await otherSettings.getByRole('button', { name: 'Sync now' }).click();
        expect(await stored(other.page)).toEqual(driver);
      }).toPass({ timeout: 20000 });
      // And it's still there on the first device after its next sync
      // (a fixed wait: proving it isn't removed).
      const asked = server.requests.length;
      await settings.getByRole('button', { name: 'Sync now' }).click();
      await expect.poll(() => server.requests.length).toBeGreaterThan(asked);
      await page.waitForTimeout(1000);
      expect(await stored(page)).toEqual(driver);
      expect(other.problems).toEqual([]);
      await other.page.context().close();
    });
  }

  test('a sync link opened in the browser: joins, and leaves the address', async ({
    page,
  }, testInfo) => {
    const server = fakeSyncServer();
    await serve(page, server);
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    await expect(settings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible();
    const link = await linkOf(page);

    const other = await anotherDevice(page, testInfo);
    await serve(other.page, server);
    await other.page.goto(`/${link.slice(link.indexOf('#'))}`);
    const otherSettings = other.page.getByRole('dialog', { name: 'Settings' });
    await expect(otherSettings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible({
      timeout: 20000,
    });
    // The key isn't left in the address (or the history).
    expect(other.page.url()).not.toContain('#sync=');
    expect(other.problems).toEqual([]);
    await other.page.context().close();
  });

  test('deleting the synced copy stops sync on the other devices too', async ({
    page,
  }, testInfo) => {
    const server = fakeSyncServer();
    await serve(page, server);
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    const link = await linkOf(page);
    const other = await anotherDevice(page, testInfo);
    await serve(other.page, server);
    await openApp(other.page);
    const otherSettings = await turnOn(other.page);
    await otherSettings.getByLabel('Or paste the link from your other device').fill(link);
    await otherSettings.getByRole('button', { name: 'Join', exact: true }).click();
    await expect(otherSettings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible({
      timeout: 20000,
    });

    await settings.getByRole('button', { name: 'Delete synced data' }).click();
    await expect(syncGroup(settings).getByRole('button', { name: 'Off' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(server.saved()).toBe('null');

    await otherSettings.getByRole('button', { name: /Sync now|Try again/ }).click();
    await expect(
      otherSettings.getByText('Sync stopped: the synced data was deleted'),
    ).toBeVisible();
    await expect(syncGroup(otherSettings).getByRole('button', { name: 'Off' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(other.problems).toEqual([]);
    await other.page.context().close();
  });

  test('starting asks first, saying what is kept where; no means nothing is sent', async ({
    page,
  }) => {
    const server = fakeSyncServer();
    const asked = await serve(page, server, () => false);
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('encrypted on this device');
    expect(asked[0]).toContain('Cloudflare, set to store it only in the EU');
    expect(asked[0]).toContain('180 days');
    await page.waitForTimeout(1000);
    expect(server.requests).toEqual([]);
    await expect(settings.getByRole('button', { name: 'Start new sync' })).toBeVisible();
  });

  test('the only device turned off: the copy on the server can be deleted too', async ({
    page,
  }) => {
    const server = fakeSyncServer();
    const asked = await serve(page, server);
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    await expect(settings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible();
    expect(server.saved()).not.toBe('null');
    await syncGroup(settings).getByRole('button', { name: 'Off' }).click();
    await expect(syncGroup(settings).getByRole('button', { name: 'Off' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(asked.at(-1)).toContain('This is the only synced device');
    await expect.poll(() => server.saved()).toBe('null');
  });

  test('"Clear saved data" with sync on: the copy on the server can go too', async ({ page }) => {
    const server = fakeSyncServer();
    const asked = await serve(page, server);
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    await expect(settings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible();
    await settings.getByRole('button', { name: 'Clear saved data' }).click();
    await expect.poll(() => server.saved()).toBe('null');
    expect(asked.at(-1)).toContain('Also delete the synced copy from the server');
    await page.waitForURL((url) => !url.hash);
    // The app reopens after clearing: ask again while it's mid-reload.
    await expect
      .poll(() =>
        page.evaluate(() => localStorage.getItem('nordic-weather:sync')).catch(() => 'reloading'),
      )
      .toBeNull();
  });

  test('turned off: nothing more is sent', async ({ page }) => {
    const server = fakeSyncServer();
    await serve(page, server);
    await openApp(page);
    const settings = await turnOn(page);
    await settings.getByRole('button', { name: 'Start new sync' }).click();
    await expect(settings.getByRole('status').filter({ hasText: /On · synced/ })).toBeVisible();
    await syncGroup(settings).getByRole('button', { name: 'Off' }).click();
    await expect(syncGroup(settings).getByRole('button', { name: 'Off' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const before = server.requests.length;
    await settings.getByRole('button', { name: '°F' }).click();
    await page.waitForTimeout(6000);
    expect(server.requests.length).toBe(before);
  });
});
