// Official weather warnings for the rest of Europe: MeteoAlarm's, read
// through MeteoGate (EUMETNET's platform; the data is CC BY 4.0, credit
// "MeteoAlarm" and the national service). The app asks us, as for FMI:
//
//   GET /api/eu/warnings/<CC>         the country's warnings in effect (or
//                                     issued ahead): ids and their areas' boxes
//   GET /api/eu/warning/<CC>/<id>     one warning, compact, in English
//   GET /api/eu/shape/<CC>/<area>     one area's exact outline
//
// No location is ever sent: the app picks the areas whose box holds its
// point, then their outlines, then those warnings' texts. A warning that a
// newer one names in `references` (an update) is replaced; the app drops it.
//
// One Durable Object per country (index.ts, EU jurisdiction) keeps one copy
// for every Cloudflare location, so MeteoGate is asked once, not once per
// place. MeteoGate's list is per "sent" window (< 24 h each) and 100 areas a
// page; warnings in effect were sent up to ~4 days ago. So:
//  - a full read (the 4 windows, every page) when a country is first asked
//    for, and again every 6 h while people look at it: it drops the expired;
//  - between those, every 10 min, only what was sent since the last look
//    (an hour's overlap for late arrivals): usually one page;
//  - at most PAGES_PER_CALL pages per call (CPU: a few ms a page), the rest by
//    the object's alarm;
//  - a country nobody asks about costs nothing; one unasked a week is deleted.
// The list's links to each warning's file and outline are signed for about
// an hour: they're kept, and renewed (one small query) when one is asked
// for later. Files never change, so each is read once and kept a week.
// The key (METEOGATE_KEY, a Worker secret: 500 requests an hour) is optional:
// without it MeteoGate allows 50 an hour. When its count runs low the
// refreshes slow down; on 429 nothing is asked until it resets.

import { boxOf } from './cap.ts';
import {
  GRID,
  type Box,
  type EuArea,
  type EuShape,
  type EuWarning,
  type EuWarningList,
} from './types.ts';

const API = 'https://api.meteogate.eu/warnings/collections/warnings/locations';
/** MeteoGate's locations, Europe's countries (Finland, Sweden and Norway have their own sources in the app). */
export const COUNTRIES = new Set(
  'AD AT BA BE BG CH CY CZ DE DK EE ES FI FR GR HR HU IE IL IS IT LT LU LV MD ME MK MT NL NO PL PT RO RS SE SI SK UA UK'.split(
    ' ',
  ),
);
/** Each country's English: Germany labels its "en", the rest "en-GB". */
const LANGUAGE: Record<string, string> = { DE: 'en' };
const WARNING_LEVELS = '2; yellow; Moderate|3; orange; Severe|4; red; Extreme';
const USER_AGENT = 'weatherpin.app (+https://weatherpin.app)';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
export const CHECK_EVERY = 10 * MINUTE;
export const FULL_EVERY = 6 * HOUR;
/** When MeteoGate's hourly count runs low (under LOW_SHARE left). */
const CHECK_EVERY_LOW = 30 * MINUTE;
const FULL_EVERY_LOW = DAY;
const LOW_SHARE = 0.2;
/** Warnings in effect were sent up to ~4 days ago. */
const WINDOWS = 4;
const OVERLAP = HOUR;
/** Issued ahead: those starting within two days. */
const AHEAD = 2 * DAY;
// ~2–8 ms a page (215 KB, Node, measured): two keep a call near the free plan's 10 ms.
export const PAGES_PER_CALL = 2;
/** MeteoGate's pages are 100 areas; more than this is something wrong. */
const MAX_PAGES = 40;
const RETRY_AFTER = 2 * MINUTE;
/** The links in a list are signed for about an hour. */
const LINK_FRESH = 45 * MINUTE;
const KEEP_UNASKED = 7 * DAY;
const MAX_BYTES = 4 * 1024 * 1024;
const TIMEOUT_MS = 8000;
/** How long the app and Cloudflare's cache may keep each answer. */
export const LIST_CLIENT_S = 60;
export const FILE_KEEP_S = 7 * 24 * 3600;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export interface EuStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(entries: Record<string, unknown>): Promise<void>;
  delete(keys: string[]): Promise<number>;
  list<T>(options: { prefix: string }): Promise<Map<string, T>>;
  deleteAll(): Promise<void>;
  getAlarm(): Promise<number | null>;
  setAlarm(time: number): Promise<void>;
}

export interface EuDeps {
  fetch(input: string, init?: RequestInit): Promise<Response>;
  now(): number;
  /** METEOGATE_KEY: 500 requests an hour instead of 50. Never logged. */
  key?: string;
  timeoutMs?: number;
}

/** A window of "sent" times to read, from page `page` on. */
interface Job {
  from: number;
  to: number;
  page: number;
  /** Part of a full read (its end drops what it didn't see). */
  full: boolean;
}

interface Meta {
  country: string;
  /** Last asked for by the app: refreshes happen only then. */
  askedAt: number;
  queue: Job[];
  /** A full read's number; every warning seen carries the latest. */
  generation: number;
  fullStartedAt?: number;
  fullAt?: number;
  /** Up to when "sent" has been read (the next check reads from here). */
  checkedTo?: number;
  updatedAt?: number;
  failedAt?: number;
  pausedUntil?: number;
  /** MeteoGate's count left this hour, as a share of its limit. */
  share?: number;
}

/** A warning as the list gives it: its areas, links and when it was seen. */
interface Stored {
  /** When MeteoAlarm's hub got it (ISO): its window, to renew links. */
  hub: string;
  seen: number;
  superseded?: true;
  file: string;
  linkedAt: number;
  areas: Record<string, { box: Box; shape: string }>;
}

// ── Answers ──

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'",
  'Referrer-Policy': 'no-referrer',
};

function json(body: unknown, status: number, cacheSeconds = 0): Response {
  const cache =
    cacheSeconds >= FILE_KEEP_S
      ? `public, max-age=${cacheSeconds}, immutable`
      : cacheSeconds > 0
        ? `public, max-age=${cacheSeconds}`
        : 'no-store';
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...HEADERS, 'Cache-Control': cache },
  });
}

const error = (status: number, message: string) => json({ error: message }, status);

export type EuRoute =
  | { kind: 'warnings'; country: string }
  | { kind: 'warning' | 'shape'; country: string; id: string };

/** What a /api/eu/… path asks for, or undefined if it's no such path. */
export function euRoute(pathname: string): EuRoute | undefined {
  const match = /^\/api\/eu\/(warnings|warning|shape)\/([A-Z]{2})(?:\/([^/]+))?$/.exec(pathname);
  if (!match || !COUNTRIES.has(match[2])) return undefined;
  const [, kind, country, id] = match;
  if (kind === 'warnings') return id === undefined ? { kind, country } : undefined;
  if (id === undefined || !UUID.test(id)) return undefined;
  return { kind: kind as 'warning' | 'shape', country, id };
}

// ── Reading MeteoGate ──

const iso = (time: number) => new Date(time).toISOString().replace(/\.\d+Z$/, 'Z');

class RateLimited extends Error {
  readonly resetSeconds: number;

  constructor(resetSeconds: number) {
    super('MeteoGate: 429');
    this.resetSeconds = resetSeconds;
  }
}

async function fetchJson(
  deps: EuDeps,
  url: string,
  keyed: boolean,
): Promise<{ body: unknown; response: Response }> {
  const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': USER_AGENT };
  if (keyed && deps.key) headers.apikey = deps.key;
  const response = await deps.fetch(url, {
    headers,
    signal: AbortSignal.timeout(deps.timeoutMs ?? TIMEOUT_MS),
  });
  if (response.status === 429) {
    throw new RateLimited(Number(response.headers.get('X-RateLimit-Reset')) || 15 * 60);
  }
  if (response.status === 204) return { body: undefined, response };
  if (!response.ok) throw new Error(`MeteoGate: HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > MAX_BYTES) throw new Error('MeteoGate: too big');
  return { body: JSON.parse(text), response };
}

interface Feature {
  id?: string;
  links?: { rel?: string; href?: string }[];
  properties?: { alertId?: string; supersededAt?: string | null; hubTime?: string };
  geometry?: { type?: string; coordinates?: unknown } | null;
}

interface Page {
  features?: Feature[];
  metadata?: { total_pages?: number };
}

/** The box (GRID units, rounded outwards) around a GeoJSON polygon's points. */
function boxOfGeometry(geometry: Feature['geometry']): Box | undefined {
  const points: number[] = [];
  const walk = (value: unknown): void => {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === 'number' && typeof value[1] === 'number') {
      points.push(value[0], value[1]);
    } else value.forEach(walk);
  };
  walk(geometry?.coordinates);
  if (points.length < 2) return undefined;
  let [south, west, north, east] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 2) {
    const [lng, lat] = [points[i], points[i + 1]];
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return undefined;
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lng);
    east = Math.max(east, lng);
  }
  // Outwards, but not a whole unit for floating-point dust (53.7 × 200).
  const out = 1e-6;
  return [
    Math.floor(south * GRID + out),
    Math.floor(west * GRID + out),
    Math.ceil(north * GRID - out),
    Math.ceil(east * GRID - out),
  ];
}

const linkOf = (feature: Feature, rel: string) =>
  feature.links?.find((link) => link.rel === rel)?.href ?? '';

/** Only MeteoAlarm's own file store: a link is fetched as given. */
const ownLink = (url: string) => url.startsWith('https://meteo.fra1.digitaloceanspaces.com/');

/**
 * Puts one page's areas into the stored warnings (changed ones in `changed`).
 * Returns how many pages the window has.
 */
export function takePage(
  page: Page,
  stored: Map<string, Stored>,
  changed: Set<string>,
  generation: number,
  now: number,
): number {
  for (const feature of page.features ?? []) {
    const alertId = feature.properties?.alertId;
    const areaId = feature.id;
    if (!alertId || !areaId || !UUID.test(alertId) || !UUID.test(areaId)) continue;
    const file = linkOf(feature, 'json');
    const shape = linkOf(feature, 'geometry');
    const box = boxOfGeometry(feature.geometry);
    if (!ownLink(file) || !ownLink(shape) || !box) continue;
    const key = `a:${alertId}`;
    const entry: Stored = stored.get(key) ?? {
      hub: feature.properties?.hubTime ?? iso(now),
      seen: generation,
      file,
      linkedAt: now,
      areas: {},
    };
    entry.seen = generation;
    entry.file = file;
    entry.linkedAt = now;
    // A replaced warning is only remembered as replaced: no areas or links.
    if (feature.properties?.supersededAt) entry.superseded = true;
    if (entry.superseded) entry.areas = {};
    else entry.areas[areaId] = { box, shape };
    stored.set(key, entry);
    changed.add(key);
  }
  return Math.min(Math.max(1, page.metadata?.total_pages ?? 1), MAX_PAGES);
}

function windowUrl(country: string, from: number, to: number, page: number, now: number): string {
  const query = new URLSearchParams({
    f: 'json',
    datetime: `${iso(from)}/${iso(to)}`,
    active: `${iso(now)}/${iso(now + AHEAD)}`,
    language: LANGUAGE[country] ?? 'en-GB',
    // Yellow, orange and red: green means "no warning" (the Netherlands
    // sends many), and a list without them saves the app reading each.
    awareness_level: WARNING_LEVELS,
  });
  if (page > 1) query.set('page', String(page));
  return `${API}/${country}?${query}`;
}

/** Remembers MeteoGate's count left this hour, to slow down when it's low. */
function noteCount(meta: Meta, response: Response): void {
  const left = Number(response.headers.get('X-RateLimit-Remaining'));
  const limit = Number(response.headers.get('X-RateLimit-Limit'));
  if (Number.isFinite(left) && limit > 0) meta.share = left / limit;
}

/** The windows of a full read: 4 days back, each just under 24 h. */
function fullJobs(now: number): Job[] {
  return Array.from({ length: WINDOWS }, (_, i) => ({
    from: now - (i + 1) * DAY + 1000,
    to: now - i * DAY,
    page: 1,
    full: true,
  }));
}

/** False while MeteoGate said 429 (until its reset) or just failed. */
function mayAsk(meta: Meta, now: number): boolean {
  if (meta.pausedUntil && now < meta.pausedUntil) return false;
  return !(meta.failedAt && now - meta.failedAt < RETRY_AFTER);
}

/** What to read now, if anything: a full read, a check, or nothing. */
function plan(meta: Meta, now: number): void {
  if (meta.queue.length > 0 || !mayAsk(meta, now)) return;
  const low = (meta.share ?? 1) < LOW_SHARE;
  const fullEvery = low ? FULL_EVERY_LOW : FULL_EVERY;
  const checkEvery = low ? CHECK_EVERY_LOW : CHECK_EVERY;
  if (
    !meta.fullAt ||
    now - meta.fullAt > fullEvery ||
    !meta.checkedTo ||
    now - meta.checkedTo > DAY - OVERLAP
  ) {
    meta.generation += 1;
    meta.fullStartedAt = now;
    meta.queue = fullJobs(now);
    meta.checkedTo = now;
  } else if (now - meta.checkedTo > checkEvery) {
    meta.queue = [{ from: meta.checkedTo - OVERLAP, to: now, page: 1, full: false }];
    meta.checkedTo = now;
  }
}

/** Reads up to PAGES_PER_CALL pages from the queue. */
async function work(meta: Meta, storage: EuStorage, deps: EuDeps): Promise<void> {
  const now = deps.now();
  if (meta.pausedUntil && now >= meta.pausedUntil) meta.pausedUntil = undefined;
  const stored = await storage.list<Stored>({ prefix: 'a:' });
  const changed = new Set<string>();
  try {
    for (let i = 0; i < PAGES_PER_CALL && meta.queue.length > 0; i++) {
      const job = meta.queue[0];
      const { body, response } = await fetchJson(
        deps,
        windowUrl(meta.country, job.from, job.to, job.page, now),
        true,
      );
      noteCount(meta, response);
      const pages = body ? takePage(body as Page, stored, changed, meta.generation, now) : 1;
      if (job.page < pages) job.page += 1;
      else meta.queue.shift();
    }
    meta.updatedAt = now;
    meta.failedAt = undefined;
  } catch (failure) {
    if (failure instanceof RateLimited) meta.pausedUntil = now + failure.resetSeconds * 1000;
    else meta.failedAt = now;
  }
  const entries: Record<string, unknown> = { meta };
  for (const key of changed) entries[key] = stored.get(key);
  await putAll(storage, entries);
  if (
    meta.queue.length === 0 &&
    meta.fullStartedAt !== undefined &&
    !meta.failedAt &&
    !meta.pausedUntil
  ) {
    await finishFull(meta, stored, storage);
  }
}

/** A full read is done: what it didn't see has expired or gone. */
async function finishFull(
  meta: Meta,
  stored: Map<string, Stored>,
  storage: EuStorage,
): Promise<void> {
  const gone: string[] = [];
  for (const [key, entry] of stored) {
    if (entry.seen >= meta.generation) continue;
    const id = key.slice(2);
    gone.push(key, `w:${id}`, ...Object.keys(entry.areas).map((area) => `s:${area}`));
  }
  meta.fullAt = meta.fullStartedAt;
  meta.fullStartedAt = undefined;
  for (let i = 0; i < gone.length; i += 128) await storage.delete(gone.slice(i, i + 128));
  await storage.put({ meta });
}

/** storage.put takes at most 128 keys at a time. */
async function putAll(storage: EuStorage, entries: Record<string, unknown>): Promise<void> {
  const keys = Object.keys(entries);
  for (let i = 0; i < keys.length; i += 128) {
    await storage.put(Object.fromEntries(keys.slice(i, i + 128).map((key) => [key, entries[key]])));
  }
}

async function metaOf(storage: EuStorage, country: string): Promise<Meta> {
  return (await storage.get<Meta>('meta')) ?? { country, askedAt: 0, queue: [], generation: 0 };
}

/** Wakes the object for the rest of the queue, else to delete an unasked country. */
async function schedule(meta: Meta, storage: EuStorage, now: number): Promise<void> {
  const pending = meta.queue.length > 0;
  const blocked = meta.pausedUntil && now < meta.pausedUntil ? meta.pausedUntil : undefined;
  const retry = meta.failedAt ? meta.failedAt + RETRY_AFTER : undefined;
  const asked = now - meta.askedAt < CHECK_EVERY;
  const next =
    pending && asked ? Math.max(now + 1000, blocked ?? 0, retry ?? 0) : meta.askedAt + KEEP_UNASKED;
  await storage.setAlarm(next);
}

// ── Answers to the app ──

async function listOf(storage: EuStorage, meta: Meta, now: number): Promise<EuWarningList> {
  const stored = await storage.list<Stored>({ prefix: 'a:' });
  const read = await storage.list<EuWarning | null>({ prefix: 'w:' });
  const replaced = new Set<string>();
  for (const warning of read.values()) warning?.references.forEach((id) => replaced.add(id));
  const warnings: EuWarningList['warnings'] = [];
  for (const [key, entry] of stored) {
    if (entry.superseded) continue;
    const id = key.slice(2);
    const known = read.get(`w:${id}`);
    // Read already: not one to show (green, a cancel, ended or replaced).
    if (known === null) continue;
    if (known && (known.msgType === 'Cancel' || replaced.has(known.identifier))) continue;
    if (known?.expires && Date.parse(known.expires) < now) continue;
    const areas: EuArea[] = Object.entries(entry.areas).map(([area, { box }]) => ({
      id: area,
      box,
    }));
    warnings.push({ id, areas });
  }
  const failing = !!(meta.failedAt || (meta.pausedUntil && now < meta.pausedUntil));
  return {
    ...(meta.updatedAt ? { updated: iso(meta.updatedAt) } : {}),
    ...(failing ? { stale: true } : {}),
    complete: meta.fullAt !== undefined,
    warnings,
  };
}

const LEVELS: Record<string, EuWarning['level']> = { '2': 'yellow', '3': 'orange', '4': 'red' };

interface CapInfo {
  language?: string;
  event?: string;
  headline?: string;
  description?: string;
  instruction?: string;
  onset?: string;
  expires?: string;
  senderName?: string;
  web?: string;
  parameter?: { valueName?: string; value?: string }[];
}

interface CapFile {
  identifier?: string;
  msgType?: string;
  references?: string;
  info?: CapInfo[];
}

const text = (value: unknown, max = 4000) =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

/** CAP's "sender,identifier,sent sender,identifier,sent …" → the identifiers. */
export function referencesOf(references: unknown): string[] {
  if (typeof references !== 'string') return [];
  return references
    .trim()
    .split(/\s+/)
    .map((triple) => triple.split(',')[1])
    .filter((id): id is string => !!id);
}

/** A warning's CAP file (MeteoAlarm's JSON) made compact, in English; null if not one to show. */
export function compactAlert(id: string, cap: CapFile): EuWarning | null {
  const infos = Array.isArray(cap.info) ? cap.info : [];
  const info = infos.find((i) => i.language?.toLowerCase().startsWith('en')) ?? infos[0];
  const msgType = cap.msgType === 'Update' || cap.msgType === 'Cancel' ? cap.msgType : 'Alert';
  if (!info || typeof cap.identifier !== 'string') return null;
  const parameter = (name: string) =>
    info.parameter
      ?.find((p) => p.valueName === name)
      ?.value?.split(';')
      .map((s) => s.trim());
  const level = LEVELS[parameter('awareness_level')?.[0] ?? ''];
  // Green ("no warning") isn't a warning; a cancel still is news: it ends its references.
  if (!level && msgType !== 'Cancel') return null;
  const web = text(info.web, 500);
  return {
    id,
    identifier: cap.identifier,
    msgType,
    references: referencesOf(cap.references),
    level: level ?? 'yellow',
    ...(parameter('awareness_type')?.[1] ? { type: parameter('awareness_type')![1] } : {}),
    event: text(info.event, 200) ?? '',
    ...(text(info.headline, 300) ? { headline: text(info.headline, 300) } : {}),
    description: text(info.description) ?? '',
    ...(text(info.instruction) ? { instruction: text(info.instruction) } : {}),
    ...(text(info.onset, 40) ? { onset: text(info.onset, 40) } : {}),
    ...(text(info.expires, 40) ? { expires: text(info.expires, 40) } : {}),
    ...(text(info.senderName, 200) ? { sender: text(info.senderName, 200) } : {}),
    ...(web && /^https?:\/\//.test(web) ? { web: web.replace(/^http:/, 'https:') } : {}),
  };
}

/** A GeoJSON outline → closed rings in GRID units (outer rings only), points in a row merged. */
export function ringsOf(geojson: unknown): number[][] {
  const geometry = (geojson as { geometry?: { type?: string; coordinates?: unknown } })?.geometry;
  const polygons =
    geometry?.type === 'Polygon'
      ? [geometry.coordinates]
      : geometry?.type === 'MultiPolygon'
        ? (geometry.coordinates as unknown[])
        : [];
  const rings: number[][] = [];
  for (const polygon of polygons as unknown[][]) {
    const outer = polygon?.[0];
    if (!Array.isArray(outer)) continue;
    const ring: number[] = [];
    for (const point of outer as unknown[]) {
      if (!Array.isArray(point)) continue;
      const [lng, lat] = point as number[];
      if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) continue;
      const [y, x] = [Math.round(lat * GRID), Math.round(lng * GRID)];
      if (ring.length >= 2 && ring[ring.length - 2] === y && ring[ring.length - 1] === x) continue;
      ring.push(y, x);
    }
    if (ring.length < 8) continue;
    if (ring[0] !== ring[ring.length - 2] || ring[1] !== ring[ring.length - 1])
      ring.push(ring[0], ring[1]);
    rings.push(ring);
  }
  return rings;
}

/**
 * The stored entry with fresh links: if they're over 45 min old, the small
 * window of "sent" times around when the hub got it is read again.
 */
async function freshEntry(
  key: string,
  meta: Meta,
  storage: EuStorage,
  deps: EuDeps,
): Promise<Stored | undefined> {
  const entry = await storage.get<Stored>(key);
  const now = deps.now();
  if (!entry || now - entry.linkedAt < LINK_FRESH) return entry;
  if (meta.pausedUntil && now < meta.pausedUntil) throw new RateLimited(0);
  const hub = Date.parse(entry.hub);
  const stored = new Map([[key, entry]]);
  const changed = new Set<string>();
  try {
    for (let page = 1, pages = 1; page <= pages && page <= PAGES_PER_CALL; page++) {
      const { body, response } = await fetchJson(
        deps,
        windowUrl(meta.country, hub - 30 * MINUTE, hub + MINUTE, page, now),
        true,
      );
      noteCount(meta, response);
      if (!body) break;
      pages = takePage(body as Page, stored, changed, entry.seen, now);
      if (stored.get(key)!.linkedAt === now) break;
    }
  } catch (failure) {
    if (failure instanceof RateLimited) meta.pausedUntil = now + failure.resetSeconds * 1000;
    await storage.put({ meta });
    throw failure;
  }
  await storage.put({ meta, [key]: stored.get(key) });
  return stored.get(key);
}

async function warningFile(
  id: string,
  meta: Meta,
  storage: EuStorage,
  deps: EuDeps,
): Promise<Response> {
  const kept = await storage.get<EuWarning | null>(`w:${id}`);
  if (kept !== undefined) return json(kept ?? { id, none: true }, 200, FILE_KEEP_S);
  const entry = await freshEntry(`a:${id}`, meta, storage, deps);
  if (!entry) return error(404, 'Not a warning in effect');
  const { body } = await fetchJson(deps, entry.file, false);
  const warning = compactAlert(id, (body ?? {}) as CapFile);
  await storage.put({ [`w:${id}`]: warning });
  return json(warning ?? { id, none: true }, 200, FILE_KEEP_S);
}

async function shapeFile(
  area: string,
  meta: Meta,
  storage: EuStorage,
  deps: EuDeps,
): Promise<Response> {
  const kept = await storage.get<EuShape>(`s:${area}`);
  if (kept) return json(kept, 200, FILE_KEEP_S);
  const stored = await storage.list<Stored>({ prefix: 'a:' });
  const key = [...stored].find(([, entry]) => area in entry.areas)?.[0];
  const entry = key && (await freshEntry(key, meta, storage, deps));
  const link = entry && entry.areas[area];
  if (!link) return error(404, 'Not an area in effect');
  const { body } = await fetchJson(deps, link.shape, false);
  const polygons = ringsOf(body);
  // No usable outline: the list's box stands in for it.
  const [s, w, n, e] = link.box;
  const rings = polygons.length > 0 ? polygons : [[s, w, s, e, n, e, n, w, s, w]];
  const shape: EuShape = { id: area, polygons: rings, box: boxOf(rings) };
  await storage.put({ [`s:${area}`]: shape });
  return json(shape, 200, FILE_KEEP_S);
}

// A Durable Object takes the next request while one waits for MeteoGate:
// each country's requests and alarms run one after another instead, so two
// never read the same pages or save over each other.
const queues = new WeakMap<object, Promise<unknown>>();

function oneAtATime<T>(storage: EuStorage, task: () => Promise<T>): Promise<T> {
  const next = (queues.get(storage) ?? Promise.resolve()).then(task, task);
  queues.set(
    storage,
    next.catch(() => undefined),
  );
  return next;
}

/** One country's object: answers the three paths (index.ts checks who asks). */
export function handleEuObject(
  request: Request,
  storage: EuStorage,
  deps: EuDeps,
): Promise<Response> {
  return oneAtATime(storage, () => answer(request, storage, deps));
}

async function answer(request: Request, storage: EuStorage, deps: EuDeps): Promise<Response> {
  const route = euRoute(new URL(request.url).pathname);
  if (!route) return error(404, 'Not found');
  const meta = await metaOf(storage, route.country);
  const now = deps.now();
  try {
    if (route.kind === 'warning') return await warningFile(route.id, meta, storage, deps);
    if (route.kind === 'shape') return await shapeFile(route.id, meta, storage, deps);
    meta.askedAt = now;
    plan(meta, now);
    if (meta.queue.length > 0 && mayAsk(meta, now)) await work(meta, storage, deps);
    else await storage.put({ meta });
    await schedule(meta, storage, now);
    const list = await listOf(storage, meta, now);
    // A first visit while MeteoGate fails: nothing to show, say so.
    if (!list.complete && list.warnings.length === 0 && list.stale) {
      return error(502, "MeteoAlarm's warnings couldn't be read");
    }
    return json(list, 200, list.complete ? LIST_CLIENT_S : 0);
  } catch {
    return error(502, "MeteoAlarm's warnings couldn't be read");
  }
}

/** The object's alarm: the rest of a read, or deleting a country nobody asked about for a week. */
export function euAlarm(storage: EuStorage, deps: EuDeps): Promise<void> {
  return oneAtATime(storage, () => alarm(storage, deps));
}

async function alarm(storage: EuStorage, deps: EuDeps): Promise<void> {
  const meta = await storage.get<Meta>('meta');
  const now = deps.now();
  if (!meta || now - meta.askedAt >= KEEP_UNASKED) {
    await storage.deleteAll();
    return;
  }
  if (meta.queue.length > 0 && mayAsk(meta, now)) {
    await work(meta, storage, deps);
  }
  await schedule(meta, storage, now);
}
