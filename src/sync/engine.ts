// Sync between a user's own devices (opt-in: Settings → Your other
// devices → Sync). Loaded only while sync is on (main.ts checks for the
// saved key) or when Settings shows it. Nothing is sent while it's off.
//
// When: at start, when the app comes back on screen, every 15 min while
// open, and 5 s after something synced changes here (several changes go in
// one write). Only while the app is open: no background sync.
//
// The server (worker/sync.ts) keeps one encrypted copy per sync key; this
// device reads it, merges (merge.ts), and writes back only when something
// changed. Saved here as `sync`: the secret, this device's id and name,
// and what each item looked like at the last sync. Not in Export.

import { KEYS } from '../backup';
import { onStoredChange, readStored, writeStored } from '../storage';
import { removeStored } from '../storage-more';
import {
  decrypt,
  deriveKeys,
  encrypt,
  isSecret,
  newSecret,
  toBase64Url,
  type SyncKeys,
} from './crypto';
import {
  emptyPayload,
  mergeItems,
  readPayload,
  type Device,
  type Known,
  type Payload,
} from './merge';

const STORAGE_KEY = 'sync';
const WRITE_DELAY_MS = 5000;
const READ_EVERY_MS = 15 * 60 * 1000;
const SEEN_EVERY_MS = 24 * 3600 * 1000;
const TIME_LIMIT_MS = 15000;

interface State {
  version: 1;
  secret: string;
  device: { id: string; name: string };
  known: Known;
  /** The server copy's version this device last read or wrote. */
  remote: number;
  /** When it last synced, ms. */
  synced?: number;
}

export type Status =
  | { kind: 'off' }
  | { kind: 'syncing' }
  | { kind: 'synced'; at: number }
  | { kind: 'failed'; reason: 'offline' | 'server' | 'too-big' }
  /** Sync stopped on its own: deleted on another device, or this one removed. */
  | { kind: 'stopped'; reason: 'deleted' | 'removed' | 'key-changed' };

let status: Status = { kind: 'off' };
let devices: Record<string, Device> = {};
let keys: SyncKeys | undefined;
let running: Promise<void> | undefined;
let again = false;
let writeTimer: number | undefined;
const listeners = new Set<() => void>();

function readState(): State | undefined {
  const saved = readStored(STORAGE_KEY) as Partial<State> | undefined;
  if (
    !saved ||
    saved.version !== 1 ||
    typeof saved.secret !== 'string' ||
    !isSecret(saved.secret) ||
    typeof saved.device?.id !== 'string' ||
    typeof saved.device.name !== 'string'
  ) {
    return undefined;
  }
  return {
    version: 1,
    secret: saved.secret,
    device: { id: saved.device.id, name: saved.device.name },
    known: typeof saved.known === 'object' && saved.known ? saved.known : {},
    remote: typeof saved.remote === 'number' ? saved.remote : 0,
    synced: typeof saved.synced === 'number' ? saved.synced : undefined,
  };
}

function setStatus(next: Status) {
  status = next;
  listeners.forEach((listener) => listener());
}

export function syncStatus(): Status {
  return status;
}

/** Whether this device already syncs with `secret`. */
export function syncsWith(secret: string): boolean {
  return readState()?.secret === secret;
}

export function isSyncOn(): boolean {
  return readState() !== undefined;
}

/** Calls `listener` when the status or the device list changes. */
export function onSyncChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function syncedDevices(): { id: string; device: Device; here: boolean }[] {
  const here = readState()?.device.id;
  return Object.entries(devices)
    .map(([id, device]) => ({ id, device, here: id === here }))
    .sort((a, b) => Number(b.here) - Number(a.here) || b.device.seen - a.device.seen);
}

/** The link that adds a device: the secret after the #, never sent. */
export function syncLink(): string | undefined {
  const state = readState();
  return state && `${window.location.origin}/#sync=${state.secret}`;
}

/** The secret from a pasted link or code; undefined if it isn't one. */
export function secretFrom(text: string): string | undefined {
  const secret = text.trim().replace(/^.*#sync=/, '');
  return isSecret(secret) ? secret : undefined;
}

/** "iPhone · home screen app", "Mac · Chrome": a name for this device. */
export function deviceName(): string {
  const agent = navigator.userAgent;
  const touchMac = /Macintosh/.test(agent) && navigator.maxTouchPoints > 1;
  const kind = /iPhone/.test(agent)
    ? 'iPhone'
    : /iPad/.test(agent) || touchMac
      ? 'iPad'
      : /Android/.test(agent)
        ? 'Android'
        : /Macintosh/.test(agent)
          ? 'Mac'
          : /Windows/.test(agent)
            ? 'Windows'
            : /Linux/.test(agent)
              ? 'Linux'
              : 'Device';
  const installed =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  const browser = installed
    ? 'app'
    : /Edg\//.test(agent)
      ? 'Edge'
      : /Firefox\/|FxiOS/.test(agent)
        ? 'Firefox'
        : /Chrome\/|CriOS/.test(agent)
          ? 'Chrome'
          : /Safari\//.test(agent)
            ? 'Safari'
            : 'browser';
  return `${kind} · ${browser}`;
}

async function request(method: string, state: State, body?: unknown): Promise<Response> {
  keys ??= await deriveKeys(state.secret);
  const headers: Record<string, string> = {};
  if (method !== 'GET') headers['X-Sync-Proof'] = keys.proof;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`/api/sync/${keys.id}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(TIME_LIMIT_MS),
    keepalive: method === 'PUT' && document.visibilityState === 'hidden',
  });
}

function localItems(): Record<string, unknown> {
  const items: Record<string, unknown> = {};
  for (const key of KEYS) items[key] = readStored(key);
  return items;
}

// True while writing other devices' changes here: not a change to send.
let applying = false;

/** Writes what other devices changed; the app's listeners redraw. */
function applyHere(apply: Record<string, unknown>) {
  applying = true;
  try {
    for (const [key, value] of Object.entries(apply)) {
      if (value === undefined) removeStored(key);
      else writeStored(key, value);
    }
  } finally {
    applying = false;
  }
}

function forget(reason?: 'deleted' | 'removed' | 'key-changed') {
  removeStored(STORAGE_KEY);
  keys = undefined;
  devices = {};
  window.clearTimeout(writeTimer);
  setStatus(reason ? { kind: 'stopped', reason } : { kind: 'off' });
}

async function syncOnce(): Promise<void> {
  const state = readState();
  if (!state) return;
  keys ??= await deriveKeys(state.secret);

  const read = await request('GET', state);
  let remote: Payload | undefined;
  let version = 0;
  if (!read.ok) throw new Error('server');
  const body = (await read.json()) as { version: number; data?: string };
  if (!body.data) {
    // Nothing there, but there was: deleted from another device.
    if (state.remote > 0) return forget('deleted');
  } else {
    version = body.version;
    remote = readPayload(await decrypt(keys.aes, body.data));
    if (!remote) throw new Error('server');
  }
  if (remote?.removed.includes(state.device.id)) return forget('removed');

  const now = Date.now();
  const merged = mergeItems(KEYS, localItems(), state.known, remote?.items ?? {}, now);
  // Compared with what was read, to send only when something changed.
  const before = remote && JSON.stringify(remote);
  const payload: Payload = remote ? (JSON.parse(before!) as Payload) : emptyPayload();
  payload.items = merged.items;
  const me = payload.devices[state.device.id];
  if (!me || me.name !== state.device.name || now - me.seen > SEEN_EVERY_MS) {
    payload.devices[state.device.id] = { name: state.device.name, seen: now };
  }
  applyHere(merged.apply);

  const changed = JSON.stringify(payload) !== before;
  if (changed) {
    const data = await encrypt(keys.aes, JSON.stringify(payload));
    const written = await request('PUT', state, { version, data });
    if (written.status === 412 || written.status === 429) {
      again = true;
      return;
    }
    if (written.status === 413) throw new Error('too-big');
    if (!written.ok) throw new Error('server');
    version = ((await written.json()) as { version: number }).version;
  }
  devices = payload.devices;
  writeStored(STORAGE_KEY, { ...state, known: merged.known, remote: version, synced: now });
  setStatus({ kind: 'synced', at: now });
}

/** Syncs now (one run at a time; a request meanwhile runs once more after). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  if (!readState()) return Promise.resolve();
  setStatus({ kind: 'syncing' });
  running = (async () => {
    let tries = 0;
    do {
      again = false;
      try {
        await syncOnce();
      } catch (error) {
        const reason =
          error instanceof Error && error.message === 'too-big'
            ? 'too-big'
            : navigator.onLine === false ||
                error instanceof TypeError ||
                (error instanceof DOMException && error.name === 'TimeoutError')
              ? 'offline'
              : 'server';
        setStatus({ kind: 'failed', reason });
        again = false;
      }
      tries++;
      if (again && tries < 3) await new Promise((done) => window.setTimeout(done, WRITE_DELAY_MS));
    } while (again && tries < 3);
  })().finally(() => {
    running = undefined;
  });
  return running;
}

function syncSoon() {
  if (applying || !readState()) return;
  window.clearTimeout(writeTimer);
  writeTimer = window.setTimeout(() => void syncNow(), WRITE_DELAY_MS);
}

let watching = false;

/** Starts syncing if it's on: at once, then on the moments above. */
export function startSync(): Promise<void> {
  if (!readState()) return Promise.resolve();
  if (!watching) watch();
  return syncNow();
}

function watch() {
  watching = true;
  // A change here, by this tab or another: sent a few seconds later. Our
  // own writes of others' changes come back here too; merging finds
  // nothing new then, and nothing is sent.
  for (const key of KEYS) onStoredChange(key, syncSoon);
  window.addEventListener('weatherpin:stored', syncSoon);
  document.addEventListener('visibilitychange', () => {
    if (!readState()) return;
    if (document.visibilityState === 'visible') void syncNow();
    // Leaving with a change not sent yet: send it now.
    else if (writeTimer !== undefined) {
      window.clearTimeout(writeTimer);
      writeTimer = undefined;
      void syncNow();
    }
  });
  window.setInterval(() => {
    if (readState() && document.visibilityState === 'visible') void syncNow();
  }, READ_EVERY_MS);
}

function begin(secret: string) {
  writeStored(STORAGE_KEY, {
    version: 1,
    secret,
    device: { id: toBase64Url(crypto.getRandomValues(new Uint8Array(9))), name: deviceName() },
    known: {},
    remote: 0,
  } satisfies State);
  keys = undefined;
  return startSync();
}

/** Starts a new sync from this device's data. */
export function startNewSync(): Promise<void> {
  return begin(newSecret());
}

/** Joins another device's sync: its items replace this one's (levels combined). */
export function joinSync(secret: string): Promise<void> {
  return begin(secret);
}

/** Stops syncing on this device; its data stays. */
export function turnOff(): void {
  forget();
}

/** Deletes the copy from the server; every device stops when it next syncs. */
export async function deleteSynced(): Promise<boolean> {
  const state = readState();
  if (!state) return false;
  try {
    const answer = await request('DELETE', state);
    if (!answer.ok) return false;
  } catch {
    return false;
  }
  forget();
  return true;
}

/** Takes another device off the list; it stops when it next syncs. */
export async function removeDevice(id: string): Promise<void> {
  await mutate((payload) => {
    delete payload.devices[id];
    if (!payload.removed.includes(id)) payload.removed.push(id);
  });
}

/** Renames this device in the list. */
export async function renameDevice(name: string): Promise<void> {
  const state = readState();
  const clean = name.trim().slice(0, 60);
  if (!state || !clean) return;
  writeStored(STORAGE_KEY, { ...state, device: { ...state.device, name: clean } });
  await syncNow();
}

/**
 * A new key: the same data under a new secret, the old copy deleted, so
 * an old link stops working. Other devices join again with the new link.
 */
export async function changeKey(): Promise<boolean> {
  const state = readState();
  if (!state) return false;
  await syncNow();
  if (status.kind !== 'synced') return false;
  try {
    const answer = await request('DELETE', state);
    if (!answer.ok) return false;
  } catch {
    return false;
  }
  // Starts again from this device's data, as one.
  await begin(newSecret());
  return true;
}

async function mutate(change: (payload: Payload) => void): Promise<void> {
  const state = readState();
  if (!state) return;
  try {
    keys ??= await deriveKeys(state.secret);
    const read = await request('GET', state);
    if (!read.ok) throw new Error('server');
    const body = (await read.json()) as { version: number; data?: string };
    if (!body.data) throw new Error('server');
    const payload = readPayload(await decrypt(keys.aes, body.data));
    if (!payload) throw new Error('server');
    change(payload);
    const data = await encrypt(keys.aes, JSON.stringify(payload));
    const written = await request('PUT', state, { version: body.version, data });
    if (!written.ok) throw new Error('server');
    const { version } = (await written.json()) as { version: number };
    devices = payload.devices;
    writeStored(STORAGE_KEY, { ...state, remote: version });
    setStatus({ kind: 'synced', at: Date.now() });
  } catch {
    setStatus({ kind: 'failed', reason: navigator.onLine === false ? 'offline' : 'server' });
  }
}
