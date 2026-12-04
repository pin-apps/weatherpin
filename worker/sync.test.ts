// Unit tests for sync's storage (sync.ts): reading, the first write, the
// write proof, another device writing first (412), too soon (429), size,
// deleting, and the 400-day expiry alarm. An in-memory stand-in for a
// Durable Object's storage. Run: npm run test:worker

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  handleSyncObject,
  isSyncId,
  KEEP_UNUSED_MS,
  MAX_DATA_CHARS,
  MIN_WRITE_GAP_MS,
  syncIdOf,
  type SyncStorage,
} from './sync.ts';

const ID = 'a'.repeat(43);
const PROOF = 'P'.repeat(43);
const OTHER_PROOF = 'Q'.repeat(43);

function memoryStorage() {
  const items = new Map<string, unknown>();
  let alarm: number | undefined;
  const storage: SyncStorage = {
    async get<T>(key: string) {
      return items.get(key) as T | undefined;
    },
    async put(entries) {
      for (const [key, value] of Object.entries(entries)) items.set(key, structuredClone(value));
    },
    async deleteAll() {
      items.clear();
    },
    async setAlarm(time) {
      alarm = time;
    },
  };
  return { storage, items, alarm: () => alarm };
}

function setup() {
  const memory = memoryStorage();
  const clock = { now: Date.parse('2026-12-04T10:00:00Z') };
  const call = (method: string, body?: unknown, proof: string | null = PROOF) => {
    const headers: Record<string, string> = {};
    if (proof !== null) headers['X-Sync-Proof'] = proof;
    const request = new Request(`https://weatherpin.app/api/sync/${ID}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return handleSyncObject(request, memory.storage, () => clock.now);
  };
  return { memory, clock, call };
}

test('ids and paths: 43 base64url characters only', () => {
  assert.equal(isSyncId(ID), true);
  assert.equal(isSyncId('a'.repeat(42)), false);
  assert.equal(isSyncId(`${'a'.repeat(42)}/`), false);
  assert.equal(syncIdOf(`/api/sync/${ID}`), ID);
  assert.equal(syncIdOf('/api/sync/../fmi'), '');
  assert.equal(syncIdOf('/api/fmi/warnings'), undefined);
});

test('nothing yet: version 0; the first write is version 1 and reads back', async () => {
  const { call } = setup();
  const none = await call('GET');
  assert.equal(none.status, 200);
  assert.deepEqual(await none.json(), { version: 0 });
  const written = await call('PUT', { version: 0, data: 'ciphertext-1' });
  assert.equal(written.status, 200);
  assert.deepEqual(await written.json(), { version: 1 });
  const read = await call('GET');
  assert.equal(read.status, 200);
  assert.equal(read.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await read.json(), { version: 1, data: 'ciphertext-1' });
});

test('the write proof: needed to write and delete, kept only as a hash', async () => {
  const { call, memory } = setup();
  assert.equal((await call('PUT', { version: 0, data: 'x' }, null)).status, 401);
  assert.equal((await call('PUT', { version: 0, data: 'x' }, 'short')).status, 401);
  await call('PUT', { version: 0, data: 'x' });
  const saved = memory.items.get('saved') as { proofHash: string };
  assert.notEqual(saved.proofHash, PROOF);
  assert.match(saved.proofHash, /^[0-9a-f]{64}$/);
  assert.equal((await call('PUT', { version: 1, data: 'y' }, OTHER_PROOF)).status, 403);
  assert.equal((await call('DELETE', undefined, OTHER_PROOF)).status, 403);
});

test('another device wrote first: 412 with the newer version', async () => {
  const { call, clock } = setup();
  await call('PUT', { version: 0, data: 'a' });
  clock.now += MIN_WRITE_GAP_MS;
  await call('PUT', { version: 1, data: 'b' });
  clock.now += MIN_WRITE_GAP_MS;
  const stale = await call('PUT', { version: 1, data: 'c' });
  assert.equal(stale.status, 412);
  assert.equal(((await stale.json()) as { version: number }).version, 2);
  assert.deepEqual(await (await call('GET')).json(), { version: 2, data: 'b' });
});

test('one write a second; too big or not { version, data } is refused', async () => {
  const { call, clock } = setup();
  await call('PUT', { version: 0, data: 'a' });
  assert.equal((await call('PUT', { version: 1, data: 'b' })).status, 429);
  clock.now += MIN_WRITE_GAP_MS;
  assert.equal((await call('PUT', { version: 1, data: 'b' })).status, 200);
  clock.now += MIN_WRITE_GAP_MS;
  assert.equal(
    (await call('PUT', { version: 2, data: 'x'.repeat(MAX_DATA_CHARS + 1) })).status,
    413,
  );
  assert.equal((await call('PUT', { version: 2 })).status, 400);
  assert.equal((await call('PUT', { version: '2', data: 'b' })).status, 400);
});

test('deleting removes it; then a new start is possible', async () => {
  const { call, memory } = setup();
  await call('PUT', { version: 0, data: 'a' });
  assert.equal((await call('DELETE')).status, 204);
  assert.equal(memory.items.size, 0);
  assert.deepEqual(await (await call('GET')).json(), { version: 0 });
});

test('kept 400 days from the last use (read or write)', async () => {
  const { call, clock, memory } = setup();
  await call('PUT', { version: 0, data: 'a' });
  assert.equal(memory.alarm(), clock.now + KEEP_UNUSED_MS);
  clock.now += 30 * 24 * 3600 * 1000;
  await call('GET');
  assert.equal(memory.alarm(), clock.now + KEEP_UNUSED_MS);
});

test('other methods: 405', async () => {
  const { call } = setup();
  assert.equal((await call('POST', { version: 0, data: 'a' })).status, 405);
});
