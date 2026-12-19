// How two devices' data become one (pure: no storage, no network).
//
// Each item (favourites, units, the level…) is synced whole, with the time
// it last changed. This device remembers what each item looked like at
// the last sync (a short hash), so it can tell its own changes from the
// other devices': the newer change wins; when both changed the same item
// since, this device's (just now) wins, except the level and the squares,
// which are combined as Import does, so nothing earned is lost, and the
// daily drift player, where the one with a nickname wins.
//
// Joining a sync: the synced items replace this device's (as Import), the
// level and squares are combined, and items only this device has go up.

import { mergeJourney, mergeSquares } from '../backup';

export interface Item {
  /** Missing: the item was removed (e.g. no start place any more). */
  value?: unknown;
  changed: number;
}

export interface Device {
  name: string;
  /** When it last synced (updated at most once a day). */
  seen: number;
}

/** What the server keeps, encrypted. */
export interface Payload {
  app: 'weatherpin';
  version: 1;
  items: Record<string, Item>;
  devices: Record<string, Device>;
  /** Devices removed in Settings: they stop syncing when they next do. */
  removed: string[];
}

/** What this device remembers of each item at the last sync. */
export type Known = Record<string, { hash: string; changed: number }>;

export interface Merged {
  /** Items to write on this device (undefined: remove it). */
  apply: Record<string, unknown>;
  items: Record<string, Item>;
  known: Known;
}

// The daily drift player: a device that opened the game before its first
// sync made a new player with no nickname; the one with a nickname wins,
// so one person stays one driver.
function mergeDailyDrift(here: unknown, there: unknown): unknown {
  const named = (value: unknown) =>
    typeof (value as { nickname?: unknown } | null)?.nickname === 'string';
  return named(here) || !named(there) ? here : there;
}

const COMBINED: Record<string, (here: unknown, there: unknown) => unknown> = {
  journey: mergeJourney,
  squares: mergeSquares,
  'daily-drift': mergeDailyDrift,
};

/** A short fingerprint of a stored value (FNV-1a and the length). */
export function hashOf(value: unknown): string {
  const text = value === undefined ? '' : JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${(hash >>> 0).toString(36)}.${text.length}`;
}

export function emptyPayload(): Payload {
  return { app: 'weatherpin', version: 1, items: {}, devices: {}, removed: [] };
}

/** A payload read from the server, checked (it came over the network). */
export function readPayload(text: string): Payload | undefined {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
  if (!isObject(parsed) || parsed.app !== 'weatherpin' || parsed.version !== 1) return undefined;
  const payload = emptyPayload();
  if (isObject(parsed.items)) {
    for (const [key, item] of Object.entries(parsed.items)) {
      if (!isObject(item) || typeof item.changed !== 'number') continue;
      payload.items[key] =
        'value' in item ? { value: item.value, changed: item.changed } : { changed: item.changed };
    }
  }
  if (isObject(parsed.devices)) {
    for (const [id, device] of Object.entries(parsed.devices)) {
      if (!isObject(device) || typeof device.name !== 'string' || typeof device.seen !== 'number')
        continue;
      payload.devices[id] = { name: device.name.slice(0, 60), seen: device.seen };
    }
  }
  if (Array.isArray(parsed.removed)) {
    payload.removed = parsed.removed.filter((id): id is string => typeof id === 'string');
  }
  return payload;
}

/**
 * Merges this device's items (`local`, by key) with the synced ones.
 * `known` empty means this device is joining.
 */
export function mergeItems(
  keys: readonly string[],
  local: Record<string, unknown>,
  known: Known,
  remote: Record<string, Item>,
  now: number,
): Merged {
  const joining = Object.keys(known).length === 0;
  const apply: Record<string, unknown> = {};
  const items: Record<string, Item> = {};
  const nextKnown: Known = {};

  for (const key of keys) {
    const here = local[key];
    const there = remote[key];
    const was = known[key];
    // An item this device never had and still hasn't is no change here
    // (not a removal): another device made it after this one joined, or
    // it's a kind of item added to sync later.
    const changedHere = joining
      ? there === undefined && here !== undefined
      : was
        ? was.hash !== hashOf(here)
        : here !== undefined;
    const changedThere = there !== undefined && (joining || !was || there.changed > was.changed);

    let item: Item | undefined;
    if (changedThere && (changedHere || joining) && COMBINED[key] && here !== undefined) {
      // Both have it: the level and squares are combined.
      item = { value: COMBINED[key](here, there.value), changed: now };
    } else if (changedHere) {
      item = here === undefined ? { changed: now } : { value: here, changed: now };
    } else if (changedThere) {
      item = there;
    } else if (there) {
      item = there;
    } else if (here !== undefined) {
      item = { value: here, changed: was?.changed ?? now };
    }
    if (!item) continue;
    items[key] = item;
    if (hashOf(item.value) !== hashOf(here)) apply[key] = item.value;
    nextKnown[key] = { hash: hashOf(item.value), changed: item.changed };
  }
  return { apply, items, known: nextKnown };
}
