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

async function serve(page: Page, server: ReturnType<typeof fakeSyncServer>) {
  await page.route('**/api/sync/**', server.handle);
  page.on('dialog', (dialog) => void dialog.accept());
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
