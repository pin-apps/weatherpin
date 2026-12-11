// A slalom run as a link, to race a friend's ghost on the same course:
// #slalom=1.20261211.5991,1075.noNew.-50.57.225.nf.312.<path>[.<name>]
// version, the course's day, the place (centidegrees), the snow, the
// temperature (tenths of °C, or "n"), the wind (tenths of m/s) and where it
// blows from, the sky ("n" night, "f" fog, "s" snowing or "r" raining, or
// "-"), the time (tenths of a second, missed gates' seconds included), the
// skier's path (world.ts: a point every ⅓ s, x in 1 px and y in 2 px, as
// zigzag-varint steps in base64url, as the drift link does) and the
// place's name. The weather is the run's own: the friend skis the same
// course in the same snow. Odd or impossible links are ignored.

import { PATH_EVERY, SNOW, WIDTH, type SlalomSnow } from './world';

export interface SharedRun {
  day: string;
  lat: number;
  lng: number;
  snow: SlalomSnow;
  temperature?: number;
  windSpeed: number;
  windFrom: number;
  night: boolean;
  fog: boolean;
  falling: 'none' | 'rain' | 'snow';
  /** Seconds, missed gates included. */
  time: number;
  /** x, y every PATH_EVERY steps (world.ts). */
  path: number[];
  name?: string;
}

const PREFIX = '#slalom=';
const VERSION = '1';
const SCALE = [1, 2] as const;
// The course ends well above this (makeCourse: under 3,700 px).
const MAX_Y = 5000;
// 120 s at 3 points a second.
const MAX_POINTS = (120 * 60) / PATH_EVERY + 2;
const NAME_MAX = 60;
// iPhone chat apps (Signal) stop treating ~1,000-character addresses as
// links (drift/link.ts); a run over ~50 s loses the end of its ghost.
const PATH_TEXT_MAX = 420;

export const isSlalomLink = (hash: string) => hash.startsWith(PREFIX);

export function slalomHash(run: SharedRun): string {
  const sky =
    (run.night ? 'n' : '') +
      (run.fog ? 'f' : '') +
      (run.falling === 'snow' ? 's' : run.falling === 'rain' ? 'r' : '') || '-';
  const parts = [
    VERSION,
    run.day.replace(/-/g, ''),
    `${Math.round(run.lat * 100)},${Math.round(run.lng * 100)}`,
    run.snow,
    run.temperature === undefined ? 'n' : String(Math.round(run.temperature * 10)),
    String(Math.round(run.windSpeed * 10)),
    String(Math.round(run.windFrom) % 360),
    sky,
    String(Math.round(run.time * 10)),
    encodePath(run.path, PATH_TEXT_MAX),
  ];
  const name = run.name ? cleanName(run.name) : '';
  if (name) parts.push(encodeURIComponent(name));
  return PREFIX + parts.join('.');
}

export function readSlalomHash(hash: string): SharedRun | undefined {
  if (!isSlalomLink(hash)) return undefined;
  const parts = hash.slice(PREFIX.length).split('.');
  if (parts[0] !== VERSION || parts.length < 10) return undefined;
  const [, day, place, snow, temperature, wind, from, sky, time, path, ...nameParts] = parts;
  if (!(snow in SNOW) || !/^(-|n?f?[sr]?)$/.test(sky) || sky === '') return undefined;
  const isoDay = isoDate(day);
  const placeMatch = /^(-?\d{1,5}),(-?\d{1,5})$/.exec(place);
  if (!isoDay || !placeMatch) return undefined;
  const lat = Number(placeMatch[1]) / 100;
  const lng = Number(placeMatch[2]) / 100;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  const temp = temperature === 'n' ? null : whole(temperature, -900, 600);
  const windTenths = whole(wind, 0, 1000);
  const windFrom = whole(from, 0, 359);
  const tenths = whole(time, 1, 99_999);
  if (
    temp === undefined ||
    windTenths === undefined ||
    windFrom === undefined ||
    tenths === undefined
  ) {
    return undefined;
  }
  const decoded = decodePath(path);
  if (!decoded) return undefined;
  let name: string | undefined;
  if (nameParts.length) {
    try {
      name = cleanName(decodeURIComponent(nameParts.join('.'))) || undefined;
    } catch {
      name = undefined;
    }
  }
  return {
    day: isoDay,
    lat,
    lng,
    snow: snow as SlalomSnow,
    temperature: temp === null ? undefined : temp / 10,
    windSpeed: windTenths / 10,
    windFrom,
    night: sky.includes('n'),
    fog: sky.includes('f'),
    falling: sky.includes('s') ? 'snow' : sky.includes('r') ? 'rain' : 'none',
    time: tenths / 10,
    path: decoded,
    ...(name ? { name } : {}),
  };
}

/** "20261211" → "2026-12-11", or undefined for anything else. */
function isoDate(day: string): string | undefined {
  const match = /^(\d{4})(\d{2})(\d{2})$/.exec(day);
  if (!match) return undefined;
  const iso = `${match[1]}-${match[2]}-${match[3]}`;
  return Number.isNaN(Date.parse(iso)) ? undefined : iso;
}

function whole(text: string, min: number, max: number): number | undefined {
  return /^-?\d{1,7}$/.test(text) && Number(text) >= min && Number(text) <= max
    ? Number(text)
    : undefined;
}

/** A place name for a link: no control characters, one line, kept short. */
function cleanName(name: string): string {
  return [
    ...name
      .replace(/\p{Cc}/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, NAME_MAX)
    .join('')
    .trim();
}

/** The path as text (also how the best run of the day is saved), cut to `max` characters. */
export function encodePath(path: readonly number[], max = Infinity): string {
  let points = Math.floor(path.length / 2);
  let text = encode(path);
  while (text.length > max && points > 1) {
    points = Math.floor((points * max) / text.length);
    text = encode(path.slice(0, points * 2));
  }
  return text;
}

function encode(path: readonly number[]): string {
  const bytes: number[] = [];
  let previous = [0, 0];
  for (let i = 0; i + 1 < path.length; i += 2) {
    const next = [0, 1].map((k) => Math.round(path[i + k] / SCALE[k]));
    for (let k = 0; k < 2; k++) pushVarint(bytes, next[k] - previous[k]);
    previous = next;
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/** The path back from text; undefined for anything odd. */
export function decodePath(text: string): number[] | undefined {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return undefined;
  let binary: string;
  try {
    binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  } catch {
    return undefined;
  }
  const values: number[] = [];
  let value = 0;
  let shift = 0;
  for (const char of binary) {
    const byte = char.charCodeAt(0);
    value |= (byte & 0x7f) << shift;
    shift += 7;
    if (shift > 28) return undefined;
    if (!(byte & 0x80)) {
      values.push(value & 1 ? -((value + 1) >>> 1) : value >>> 1);
      value = 0;
      shift = 0;
    }
  }
  if (shift !== 0 || values.length % 2 !== 0 || values.length / 2 > MAX_POINTS) return undefined;
  const path: number[] = [];
  const at = [0, 0];
  for (let i = 0; i < values.length; i += 2) {
    for (let k = 0; k < 2; k++) at[k] += values[i + k];
    const x = at[0] * SCALE[0];
    const y = at[1] * SCALE[1];
    // The skier never leaves the slope.
    if (x < 0 || x > WIDTH || y < 0 || y > MAX_Y) return undefined;
    path.push(x, y);
  }
  return path;
}

function pushVarint(bytes: number[], signed: number) {
  let value = signed < 0 ? -signed * 2 - 1 : signed * 2;
  while (value >= 0x80) {
    bytes.push((value & 0x7f) | 0x80);
    value = Math.floor(value / 128);
  }
  bytes.push(value);
}

/** Where a ghost is after `steps` steps: between two path points; undefined once it's done. */
export function ghostAt(
  path: readonly number[],
  steps: number,
): { x: number; y: number; heading: number } | undefined {
  const points = path.length / 2;
  if (points < 2) return undefined;
  const at = steps / PATH_EVERY;
  const i = Math.floor(at);
  if (i >= points - 1) return undefined;
  const k = at - i;
  const [x1, y1, x2, y2] = path.slice(i * 2, i * 2 + 4);
  return {
    x: x1 + (x2 - x1) * k,
    y: y1 + (y2 - y1) * k,
    // Which way it moves: 0 is straight down the slope.
    heading: Math.atan2(x2 - x1, Math.max(0.01, y2 - y1)),
  };
}
