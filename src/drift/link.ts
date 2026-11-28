// A drift run as a link, to race a friend's ghost:
// #drift=2.20261128.6017,2494.ice.-60.90.270.nf.3420.<path>[.<name>]
// version, the course's day, the place (centidegrees), the road, the
// temperature (tenths of °C, or "n"), the wind (tenths of m/s) and where it
// blows from, night and fog ("n", "f", both or "-"; version 2), the score, the car's path (a point every 10 steps: x, y and
// heading×100 as zigzag-varint steps in base64url, as the balloon's link
// does), and the place's name. The weather is the run's own: the friend
// races on the same road in the same weather. Odd or impossible links are
// ignored.

import { HEIGHT, WIDTH, type Surface } from './physics';

export interface SharedRun {
  day: string;
  lat: number;
  lng: number;
  surface: Surface;
  temperature?: number;
  windSpeed: number;
  windFrom: number;
  night: boolean;
  fog: boolean;
  score: number;
  /** x, y, heading×100 every 10 steps. */
  path: number[];
  name?: string;
}

const PREFIX = '#drift=';
const VERSION = '2';
export const PATH_EVERY_STEPS = 10;
const SURFACES: Surface[] = ['dry', 'rain', 'snow', 'ice', 'glare'];
// A long run: 30 s plus bonuses, never more than ~3 minutes.
const MAX_POINTS = 1200;
const NAME_MAX = 60;

export const isDriftLink = (hash: string) => hash.startsWith(PREFIX);

/** The world's path (a point every 2 steps) thinned to one every 10. */
export function thinPath(path: readonly number[]): number[] {
  const every = PATH_EVERY_STEPS / 2;
  const thinned: number[] = [];
  for (let i = 0; i + 2 < path.length; i += every * 3)
    thinned.push(path[i], path[i + 1], path[i + 2]);
  return thinned.slice(0, MAX_POINTS * 3);
}

export function driftHash(run: SharedRun): string {
  const parts = [
    VERSION,
    run.day.replace(/-/g, ''),
    `${Math.round(run.lat * 100)},${Math.round(run.lng * 100)}`,
    run.surface,
    run.temperature === undefined ? 'n' : String(Math.round(run.temperature * 10)),
    String(Math.round(run.windSpeed * 10)),
    String(Math.round(run.windFrom) % 360),
    (run.night ? 'n' : '') + (run.fog ? 'f' : '') || '-',
    String(Math.round(run.score)),
    encode(run.path),
  ];
  const name = run.name ? cleanName(run.name) : '';
  if (name) parts.push(encodeURIComponent(name));
  return PREFIX + parts.join('.');
}

export function readDriftHash(hash: string): SharedRun | undefined {
  if (!isDriftLink(hash)) return undefined;
  const parts = hash.slice(PREFIX.length).split('.');
  // Version 1 (before night and fog): no sky field.
  if (parts[0] === '1') parts.splice(7, 0, '-');
  else if (parts[0] !== VERSION) return undefined;
  if (parts.length < 10) return undefined;
  const [, day, place, surface, temperature, wind, from, sky, score, path, ...nameParts] = parts;
  if (!/^(-|n|f|nf)$/.test(sky)) return undefined;
  const dayMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(day);
  const placeMatch = /^(-?\d{1,5}),(-?\d{1,5})$/.exec(place);
  if (!dayMatch || !placeMatch || !SURFACES.includes(surface as Surface)) return undefined;
  const isoDay = `${dayMatch[1]}-${dayMatch[2]}-${dayMatch[3]}`;
  if (Number.isNaN(Date.parse(isoDay))) return undefined;
  const lat = Number(placeMatch[1]) / 100;
  const lng = Number(placeMatch[2]) / 100;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return undefined;
  const whole = (text: string, min: number, max: number) =>
    /^-?\d{1,7}$/.test(text) && Number(text) >= min && Number(text) <= max
      ? Number(text)
      : undefined;
  const temp = temperature === 'n' ? null : whole(temperature, -900, 600);
  const windTenths = whole(wind, 0, 1000);
  const windFrom = whole(from, 0, 359);
  const points = whole(score, 0, 9_999_999);
  if (
    temp === undefined ||
    windTenths === undefined ||
    windFrom === undefined ||
    points === undefined
  ) {
    return undefined;
  }
  const decoded = decode(path);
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
    surface: surface as Surface,
    temperature: temp === null ? undefined : temp / 10,
    windSpeed: windTenths / 10,
    windFrom,
    night: sky.includes('n'),
    fog: sky.includes('f'),
    score: points,
    path: decoded,
    ...(name ? { name } : {}),
  };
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

function encode(path: readonly number[]): string {
  const bytes: number[] = [];
  let previous = [0, 0, 0];
  for (let i = 0; i + 2 < path.length; i += 3) {
    const next = [path[i], path[i + 1], path[i + 2]];
    for (let k = 0; k < 3; k++) pushVarint(bytes, next[k] - previous[k]);
    previous = next;
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function decode(text: string): number[] | undefined {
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
  if (shift !== 0 || values.length % 3 !== 0 || values.length / 3 > MAX_POINTS) return undefined;
  const path: number[] = [];
  const at = [0, 0, 0];
  for (let i = 0; i < values.length; i += 3) {
    for (let k = 0; k < 3; k++) at[k] += values[i + k];
    // The car never leaves the track.
    if (at[0] < 0 || at[0] > WIDTH || at[1] < 0 || at[1] > HEIGHT) return undefined;
    path.push(at[0], at[1], at[2]);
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
