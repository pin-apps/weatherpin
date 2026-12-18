// The daily drift challenge: one place a day for everyone, each round open
// from 14:15 to 14:00 the next day, Helsinki time; the standings while
// open, final at 14:00.
//
//   GET  /api/daily-drift/today          the day: status (before / open /
//                                        closed), times, and once open the
//                                        place, its frozen road and how many
//                                        drive
//   POST /api/daily-drift/run            a finished run: { player, nickname,
//                                        car, steer }; open hours only
//   GET  /api/daily-drift/board?date=&player=
//                                        a day's board, once it's closed
//
// One Durable Object per Helsinki date (index.ts, EU jurisdiction) keeps
// the day: the place and road, and each player's best run. The place comes
// from a hand-made list by an HMAC of the date (DAILY_DRIFT_SECRET), so
// nobody knows it beforehand; its weather is read once (one Open-Meteo
// call a day for everyone) and frozen, so everyone drives the same road.
// A run is the steering at each of the game's 60 steps a second; the
// server replays it with the game's own code (src/drift, identical bits in
// every browser: exact-math.ts) and its score is the score: a made-up
// score can't get on the board. No IP addresses or accounts: a random
// player id made on the device and a nickname, deleted 2 days after.

import { carFromCode, carStats } from '../src/drift/car.ts';
import { makeCourse } from '../src/drift/course.ts';
import {
  finish,
  finished,
  newWorld,
  step,
  windPush,
  type Steer,
  type Surface,
} from '../src/drift/physics.ts';
import { decodeSteer } from '../src/drift/steer-code.ts';
import { roadFor } from '../src/drift/surface.ts';
import { seedOf } from '../src/game-steps.ts';
import type { Forecast } from '../src/weather/api.ts';
import { PLACES } from './daily-drift-places.ts';

export { decodeSteer, encodeSteer } from '../src/drift/steer-code.ts';

// A round is named after the Helsinki date it closes: "2026-12-16" opens
// 15 Dec 14:15 and closes 16 Dec 14:00 Helsinki time (owner, 2026-12-15:
// play any time, from any time zone). The 15 minutes between are the
// results' moment, before the next place.
export const OPEN_HOUR = 14;
export const OPEN_MINUTE = 15;
export const CLOSE_HOUR = 14;
/** Runs a player may send a day (best counts). */
export const MAX_TRIES = 30;
export { MAX_STEPS } from '../src/drift/steer-code.ts';
export const BOARD_SIZE = 50;
/** The day's data goes this long after the board opens. */
export const KEEP_MS = 2 * 24 * 3600 * 1000;
/** A failed weather read is tried again this often, until someone drives. */
const WEATHER_RETRY_MS = 5 * 60 * 1000;
/**
 * Steps replayed per call when checking a run later. A 90 s run is 5,400
 * steps: ~9 ms of CPU warm but 30–90 ms when the object has just woken
 * (measured, Node), past the free plan's 10 ms a call, and Cloudflare cut
 * such runs off (a 50,000-point run wasn't saved, 2026-12-17). In slices of
 * 300 a cold start's first costs 10–25 ms, the rest mostly 1–5 ms.
 */
export const STEPS_PER_WAKE = 300;
// A 5-minute run steered left and right every step is ~36 KB of steering.
const MAX_BODY_CHARS = 48 * 1024;
// Older apps send no score and are checked at once, in one call: their
// runs end at 90 s, so nothing longer goes that way (CPU).
const MAX_STEPS_AT_ONCE = 90 * 60;

const PLAYER = /^[A-Za-z0-9_-]{22}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const NICKNAME = /^[\p{L}\p{N}][\p{L}\p{N} _-]{1,14}[\p{L}\p{N}_-]$/u;

export type Status = 'before' | 'open' | 'closed';

/** The day's road, frozen at opening (the wind's push is worked out from it). */
export interface DailyRoad {
  surface: Surface;
  temperature?: number;
  windSpeed: number;
  windFrom: number;
  night: boolean;
  fog: boolean;
  power: number;
  /** Open-Meteo's weather code then, for the words; undefined on the fallback. */
  code?: number;
}

export interface DayInfo {
  place: { name: string; country: string; lat: number; lng: number };
  road: DailyRoad;
  /** The weather couldn't be read: a dry road at 10 °C until it can. */
  fallback?: boolean;
  tried: number;
}

interface PlayerRecord {
  nickname: string;
  tries: number;
  best: number;
  car: string;
  steer: string;
  /** When the best run came: a tie goes to the earlier. */
  at: number;
}

/** A run sent but not yet checked (key `pending:<at>:<player>`, oldest first). */
interface PendingRun {
  player: string;
  car: string;
  steer: string;
  at: number;
}

export interface DailyStorage {
  get<T>(key: string): Promise<T | undefined>;
  put(entries: Record<string, unknown>): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(options: { prefix: string }): Promise<Map<string, T>>;
  deleteAll(): Promise<void>;
  getAlarm(): Promise<number | null>;
  setAlarm(time: number): Promise<void>;
}

export interface DailyDeps {
  fetch(input: string, init?: RequestInit): Promise<Response>;
  now(): number;
  /** DAILY_DRIFT_SECRET: picks the day's place unseen. */
  secret?: string;
  /** DAILY_DRIFT_HIDDEN: nicknames the owner hid, comma-separated. */
  hidden?: string;
}

const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'",
  'Referrer-Policy': 'no-referrer',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: HEADERS });
const error = (status: number, message: string) => json({ error: message }, status);

// ── Helsinki time ──

const HELSINKI = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Helsinki',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function helsinkiParts(ms: number) {
  const parts: Record<string, string> = {};
  for (const part of HELSINKI.formatToParts(ms)) parts[part.type] = part.value;
  return parts;
}

/** The Helsinki date at a moment, "2026-12-15". */
export function helsinkiDate(ms: number): string {
  const p = helsinkiParts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}

/** How far Helsinki's clock is ahead of UTC at a moment (2 or 3 h). */
function offsetAt(ms: number): number {
  const p = helsinkiParts(ms);
  const asUtc = Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** The moment a Helsinki date's clock shows `hour`:`minute`. */
export function helsinkiTime(date: string, hour: number, minute = 0): number {
  const [y, m, d] = date.split('-').map(Number);
  const wall = Date.UTC(y!, m! - 1, d!, hour, minute);
  return wall - offsetAt(wall - offsetAt(wall));
}

export function windowOf(date: string): { opensAt: number; closesAt: number } {
  return {
    opensAt: helsinkiTime(previousDate(date), OPEN_HOUR, OPEN_MINUTE),
    closesAt: helsinkiTime(date, CLOSE_HOUR),
  };
}

/** The round open now (or, 14:00–14:15, the one whose results just came out). */
export function roundAt(now: number): string {
  const today = helsinkiDate(now);
  return now < helsinkiTime(today, OPEN_HOUR, OPEN_MINUTE) ? today : nextDate(today);
}

export function statusAt(date: string, now: number): Status {
  const { opensAt, closesAt } = windowOf(date);
  return now < opensAt ? 'before' : now < closesAt ? 'open' : 'closed';
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days)).toISOString().slice(0, 10);
}

export const previousDate = (date: string) => addDays(date, -1);
const nextDate = (date: string) => addDays(date, 1);

export const isDate = (text: string | null): text is string =>
  !!text && DATE.test(text) && !Number.isNaN(Date.parse(text));

// ── The run ──

/**
 * The run's score, replayed exactly as the game plays it (drift.ts): the
 * day's course, road and car, a step per steering value. Undefined unless
 * the run ends on its very last step (a cut or padded run).
 */
export function replayScore(
  date: string,
  road: DailyRoad,
  carCode: string,
  steer: readonly Steer[],
): number | undefined {
  const replay = startReplay(date, road, carCode);
  if (!replay) return undefined;
  const result = replayOn(replay, steer, steer.length);
  return result === 'more' ? undefined : result;
}

/** A replay under way: the world and how many steps are done. */
export interface Replay {
  world: ReturnType<typeof newWorld>;
  done: number;
}

export function startReplay(date: string, road: DailyRoad, carCode: string): Replay | undefined {
  const car = carFromCode(carCode);
  if (!car) return undefined;
  const world = newWorld(
    road.surface,
    windPush(road.windSpeed, road.windFrom),
    makeCourse(date),
    carStats(car, { temperature: road.temperature, power: road.power }),
  );
  return { world, done: 0 };
}

/**
 * Up to `count` more steps: 'more' while steps are left, then the score,
 * or undefined if the run doesn't end exactly at its last step.
 */
export function replayOn(
  replay: Replay,
  steer: readonly Steer[],
  count: number,
): number | 'more' | undefined {
  const { world } = replay;
  const until = Math.min(steer.length, replay.done + count);
  for (; replay.done < until; replay.done++) {
    if (finished(world)) return undefined;
    step(world, steer[replay.done]!);
  }
  if (replay.done < steer.length) return 'more';
  if (!finished(world)) return undefined;
  finish(world);
  return Math.round(world.score);
}

// ── Nicknames ──

/** The nickname as shown: trimmed, single spaces. */
export const tidyNickname = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ');

/** The same name however it's written: case, spaces, - and _ don't count. */
export const nicknameKey = (name: string) =>
  name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');

// Words no nickname may hold (the owner can hide others: DAILY_DRIFT_HIDDEN).
// Kept to clear cases: short words would also catch ordinary names.
const BLOCKED = [
  'fuck',
  'shit',
  'cunt',
  'nigger',
  'nigga',
  'faggot',
  'whore',
  'bitch',
  'rape',
  'nazi',
  'hitler',
  'porn',
  'pussy',
  'slut',
  'vittu',
  'huora',
  'kyrpä',
  'kyrpa',
  'mulkku',
  'neekeri',
  'fitta',
  'jävla',
  'javla',
  'fitte',
  'faen',
  'hore',
];
const LOOKALIKE: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
};

export function nicknameAllowed(name: string): boolean {
  if (!NICKNAME.test(name)) return false;
  const plain = nicknameKey(name).replace(/[013457]/g, (c) => LOOKALIKE[c]!);
  return !BLOCKED.some((word) => plain.includes(word));
}

// ── The day's place and road ──

async function placeIndex(date: string, secret: string | undefined): Promise<number> {
  if (!secret) return seedOf(`daily-drift:${date}`) % PLACES.length;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = new DataView(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(date)));
  return mac.getUint32(0) % PLACES.length;
}

/** The day's place: never the same as yesterday's. */
export async function placeOf(date: string, secret: string | undefined) {
  let index = await placeIndex(date, secret);
  if (index === (await placeIndex(previousDate(date), secret))) index = (index + 1) % PLACES.length;
  const [name, country, lat, lng] = PLACES[index]!;
  return { name, country, lat, lng };
}

const FALLBACK_ROAD: DailyRoad = {
  surface: 'dry',
  temperature: 10,
  windSpeed: 0,
  windFrom: 0,
  night: false,
  fog: false,
  power: 1,
};

/** The weather there now, as the game's road (one Open-Meteo call). */
export async function readRoad(
  place: { lat: number; lng: number },
  deps: Pick<DailyDeps, 'fetch'>,
): Promise<DailyRoad | undefined> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lng),
    current:
      'temperature_2m,precipitation,weather_code,wind_speed_10m,wind_direction_10m,snow_depth,is_day,surface_pressure',
    hourly: 'precipitation',
    past_days: '1',
    forecast_days: '1',
    timezone: 'auto',
    temperature_unit: 'celsius',
    wind_speed_unit: 'ms',
    precipitation_unit: 'mm',
  }).toString();
  try {
    const response = await deps.fetch(url.toString(), {
      headers: { 'User-Agent': 'weatherpin.app daily drift (+https://weatherpin.app)' },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return undefined;
    const forecast = (await response.json()) as Forecast;
    if (typeof forecast?.current?.temperature_2m !== 'number') return undefined;
    const road = roadFor(forecast);
    return {
      surface: road.surface,
      temperature: road.temperature,
      windSpeed: road.windSpeed,
      windFrom: road.windFrom,
      night: road.night,
      fog: road.fog,
      power: road.power,
      code: forecast.current.weather_code,
    };
  } catch {
    return undefined;
  }
}

// ── The day's Durable Object ──

/** The request's own date and action: /<date>/<action> (index.ts sends them so). */
function route(request: Request): { date: string; action: string } | undefined {
  const [, date = '', action = ''] = new URL(request.url).pathname.split('/');
  return isDate(date) ? { date, action } : undefined;
}

async function dayInfo(date: string, storage: DailyStorage, deps: DailyDeps): Promise<DayInfo> {
  const now = deps.now();
  const saved = await storage.get<DayInfo>('info');
  if (saved && !saved.fallback) return saved;
  if (saved && (now - saved.tried < WEATHER_RETRY_MS || (await storage.get<number>('count')))) {
    return saved;
  }
  const place = saved?.place ?? (await placeOf(date, deps.secret));
  const road = await readRoad(place, deps);
  const info: DayInfo = road
    ? { place, road, tried: now }
    : { place, road: FALLBACK_ROAD, fallback: true, tried: now };
  await storage.put({ info });
  if ((await storage.getAlarm()) === null) {
    await storage.setAlarm(windowOf(date).closesAt + KEEP_MS);
  }
  return info;
}

const times = (date: string) => {
  const { opensAt, closesAt } = windowOf(date);
  return {
    date,
    opensAt: new Date(opensAt).toISOString(),
    closesAt: new Date(closesAt).toISOString(),
  };
};

export async function handleDailyObject(
  request: Request,
  storage: DailyStorage,
  deps: DailyDeps,
): Promise<Response> {
  const where = route(request);
  if (!where) return error(404, 'Not found');
  const { date, action } = where;
  const status = statusAt(date, deps.now());

  if (action === 'today' && request.method === 'GET') {
    if (status === 'before') return json({ ...times(date), status });
    const info = await dayInfo(date, storage, deps);
    return json({
      ...times(date),
      status,
      place: info.place,
      road: info.road,
      drivers: (await storage.get<number>('count')) ?? 0,
    });
  }

  if (action === 'run' && request.method === 'POST') {
    if (status !== 'open')
      return error(409, `The challenge is ${status === 'before' ? 'not open yet' : 'closed'}`);
    return handleRun(date, request, storage, deps);
  }

  if (action === 'board' && request.method === 'GET') {
    // Standings while open (owner, 2026-12-15), final at 14:00 Helsinki
    // time; the winner's run only then (its line is the day's answer).
    if (status === 'before') return error(403, 'The round hasn’t opened yet');
    return handleBoard(date, status === 'closed', request, storage, deps);
  }

  return error(405, 'Not allowed');
}

async function handleRun(
  date: string,
  request: Request,
  storage: DailyStorage,
  deps: DailyDeps,
): Promise<Response> {
  const text = await request.text();
  if (text.length > MAX_BODY_CHARS) return error(413, 'Too big');
  let body: {
    player?: unknown;
    nickname?: unknown;
    car?: unknown;
    steer?: unknown;
    score?: unknown;
  };
  try {
    body = JSON.parse(text) ?? {};
  } catch {
    return error(400, 'Not JSON');
  }
  const { player, nickname, car, steer } = body;
  if (typeof player !== 'string' || !PLAYER.test(player)) return error(400, 'Bad player');
  if (typeof car !== 'string' || car.length > 40) return error(400, 'Bad car');
  if (typeof steer !== 'string') return error(400, 'Bad run');
  const steps = decodeSteer(steer);
  if (!steps) return error(400, 'Bad run');

  const key = `player:${player}`;
  const record = await storage.get<PlayerRecord>(key);
  const entries: Record<string, unknown> = {};
  let name = record?.nickname;
  if (!name) {
    if (typeof nickname !== 'string') return error(400, 'Bad nickname');
    name = tidyNickname(nickname);
    if (!nicknameAllowed(name)) return error(422, 'Nickname not allowed');
    const nameKey = `nick:${nicknameKey(name)}`;
    if (await storage.get<string>(nameKey)) return error(409, 'Nickname taken');
    entries[nameKey] = player;
    entries.count = ((await storage.get<number>('count')) ?? 0) + 1;
  }
  const tries = (record?.tries ?? 0) + 1;
  if (tries > MAX_TRIES) return error(429, 'No more runs today');

  // The game's own score (apps since 2026-12-17): the run is checked
  // afterwards, a few steps a call (STEPS_PER_WAKE), and the server's
  // score is what counts. Older apps send none: checked at once, as before.
  const claimed = body.score;
  if (typeof claimed === 'number' && Number.isInteger(claimed) && claimed >= 0 && claimed < 1e7) {
    const now = deps.now();
    entries[key] = record
      ? { ...record, tries }
      : { nickname: name, tries, best: 0, car, steer: '', at: now };
    const pending: PendingRun = { player, car, steer, at: now };
    entries[`pending:${String(now).padStart(15, '0')}:${player}`] = pending;
    // The alarm needs the day (index.ts reads it back).
    entries.date = date;
    await storage.put(entries);
    await storage.setAlarm(now);
    return json({
      score: claimed,
      best: Math.max(record?.best ?? 0, claimed),
      nickname: name,
      triesLeft: MAX_TRIES - tries,
      drivers: (entries.count as number | undefined) ?? (await storage.get<number>('count')) ?? 0,
      checking: true,
    });
  }

  if (steps.length > MAX_STEPS_AT_ONCE) return error(400, 'Bad run');
  const info = await dayInfo(date, storage, deps);
  const score = replayScore(date, info.road, car, steps);
  if (score === undefined) return error(422, 'The run doesn’t replay');

  const better = !record || score > record.best;
  entries[key] = better
    ? { nickname: name, tries, best: score, car, steer, at: deps.now() }
    : { ...record, tries };
  await storage.put(entries);
  return json({
    score,
    best: better ? score : record!.best,
    nickname: name,
    triesLeft: MAX_TRIES - tries,
    drivers: (entries.count as number | undefined) ?? (await storage.get<number>('count')) ?? 0,
  });
}

async function handleBoard(
  date: string,
  final: boolean,
  request: Request,
  storage: DailyStorage,
  deps: DailyDeps,
): Promise<Response> {
  const hidden = new Set(
    (deps.hidden ?? '')
      .split(',')
      .map((name) => nicknameKey(name))
      .filter(Boolean),
  );
  const players = [...(await storage.list<PlayerRecord>({ prefix: 'player:' })).entries()]
    .map(([key, record]) => ({ player: key.slice('player:'.length), ...record }))
    // A first run still being checked (a second or two) has no steering yet.
    .filter((record) => record.steer !== '' && !hidden.has(nicknameKey(record.nickname)))
    .sort((a, b) => b.best - a.best || a.at - b.at);
  const info = await storage.get<DayInfo>('info');
  const you = new URL(request.url).searchParams.get('player');
  const yourPlace = you ? players.findIndex((record) => record.player === you) : -1;
  const winner = players[0];
  return json({
    ...times(date),
    status: final ? 'closed' : 'open',
    place: info?.place,
    road: info?.road,
    drivers: players.length,
    top: players.slice(0, BOARD_SIZE).map((record, index) => ({
      place: index + 1,
      nickname: record.nickname,
      score: record.best,
      car: record.car,
    })),
    you:
      yourPlace >= 0
        ? {
            place: yourPlace + 1,
            score: players[yourPlace]!.best,
            nickname: players[yourPlace]!.nickname,
          }
        : undefined,
    winner:
      final && winner
        ? { nickname: winner.nickname, score: winner.best, car: winner.car, steer: winner.steer }
        : undefined,
  });
}

// ── Checking runs later ──

// The replay under way per object, kept between its calls (each its own
// CPU allowance). If Cloudflare drops the object meanwhile, it starts again.
const replays = new WeakMap<object, { key: string; replay: Replay }>();

/**
 * The day's alarm: checks the oldest sent run a slice at a time, then the
 * next; with none left, waits for the day's deletion (2 days after close).
 */
export async function dailyAlarm(
  date: string,
  storage: DailyStorage,
  deps: DailyDeps,
): Promise<void> {
  const deleteAt = windowOf(date).closesAt + KEEP_MS;
  const queue = await storage.list<PendingRun>({ prefix: 'pending:' });
  const [key, run] = [...queue.entries()].sort(([a], [b]) => (a < b ? -1 : 1))[0] ?? [];
  if (!key || !run) {
    if (deps.now() >= deleteAt) await storage.deleteAll();
    else await storage.setAlarm(deleteAt);
    return;
  }
  const steer = decodeSteer(run.steer) ?? [];
  let under = replays.get(storage);
  if (under?.key !== key) {
    const info = await dayInfo(date, storage, deps);
    const replay = startReplay(date, info.road, run.car);
    under = replay && { key, replay };
    if (under) replays.set(storage, under);
  }
  const result = under ? replayOn(under.replay, steer, STEPS_PER_WAKE) : undefined;
  if (result !== 'more') {
    replays.delete(storage);
    const entries: Record<string, unknown> = {};
    const recordKey = `player:${run.player}`;
    const record = await storage.get<PlayerRecord>(recordKey);
    // A run that doesn't replay (made up, or a bug) only used up a try.
    if (record && result !== undefined && (result > record.best || record.steer === '')) {
      entries[recordKey] = { ...record, best: result, car: run.car, steer: run.steer, at: run.at };
    }
    if (Object.keys(entries).length) await storage.put(entries);
    await storage.delete(key);
  }
  await storage.setAlarm(deps.now());
}

// ── The front: which day's object a request goes to ──

/**
 * The Durable Object path for /api/daily-drift/… ("/<date>/<action>"), or a
 * response when the request goes no further.
 */
export function dailyRoute(
  request: Request,
  now: number,
): { date: string; path: string } | Response {
  const url = new URL(request.url);
  const action = url.pathname.slice('/api/daily-drift/'.length);
  const today = roundAt(now);
  if (action === 'today' || action === 'run') return { date: today, path: `/${today}/${action}` };
  if (action === 'board') {
    const date = url.searchParams.get('date') ?? previousDate(today);
    if (!isDate(date) || date > today || date < previousDate(previousDate(today))) {
      return error(404, 'No board for that day');
    }
    return { date, path: `/${date}/board${url.search}` };
  }
  return error(404, 'Not found');
}
