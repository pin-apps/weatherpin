// A drift run as a link, to race a friend's ghost:
// #drift=2.20261128.6017,2494.ice.-60.90.270.nf.3420.<path>[.<name>]
// version, the course's day, the place (centidegrees), the road, the
// temperature (tenths of °C, or "n"), the wind (tenths of m/s) and where it
// blows from, night and fog ("n", "f", both or "-"; version 2), the car
// (car.ts `carCode`: a digit per part and the colour) and the air's engine
// power in thousandths (version 4), the score, the car's path (a point every 10 steps: x, y and
// heading×100 as zigzag-varint steps in base64url, as the balloon's link
// does), and the place's name. The weather is the run's own: the friend
// races on the same road in the same weather. Odd or impossible links are
// ignored.

import { STANDARD_CAR, carCode, carFromCode, type Car } from './car';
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
  /** The engine's power from the air (car.ts `airPower`), 1 when unknown. */
  power: number;
  /** The car the run was driven with (standard in links before version 4). */
  car: Car;
  score: number;
  /** x, y, heading×100, a point every `pathEvery` steps. */
  path: number[];
  /** Set when read from a link (writing always uses the newest shape). */
  pathEvery?: number;
  name?: string;
}

const PREFIX = '#drift=';
// Version 3: a shorter path (chat apps stop linking long addresses): a
// point every 30 steps (½ s), x and y in 2 px, the heading in 0.05 rad,
// the first minute only. Versions 1 and 2: every 10 steps, 1 px, 0.01 rad.
// Version 4 (the garage, 2026-11-30) adds the car and the air's power
// after the sky; older links open with the standard car and power 1.
const VERSION = '4';
const SHAPES: Record<string, { every: number; scale: [number, number, number] }> = {
  '1': { every: 10, scale: [1, 1, 1] },
  '2': { every: 10, scale: [1, 1, 1] },
  '3': { every: 30, scale: [2, 2, 5] },
  '4': { every: 30, scale: [2, 2, 5] },
};
const PATH_EVERY_STEPS = SHAPES[VERSION].every;
const GHOST_STEPS = 60 * 60;
const SURFACES: Surface[] = ['dry', 'rain', 'snow', 'ice', 'glare'];
// A long run: 30 s plus bonuses, never more than ~3 minutes.
const MAX_POINTS = 1200;
const NAME_MAX = 60;
// iPhone chat apps (Signal) stop treating ~1,000-character addresses as
// links; longer runs lose the end of their ghost path to stay under this.
const PATH_TEXT_MAX = 420;

export const isDriftLink = (hash: string) => hash.startsWith(PREFIX);

/** The world's path (a point every 2 steps) thinned for a link. */
export function thinPath(path: readonly number[]): number[] {
  const every = PATH_EVERY_STEPS / 2;
  const thinned: number[] = [];
  for (let i = 0; i + 2 < path.length; i += every * 3)
    thinned.push(path[i], path[i + 1], path[i + 2]);
  return thinned.slice(0, (GHOST_STEPS / PATH_EVERY_STEPS) * 3);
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
    carCode(run.car),
    String(Math.round(run.power * 1000)),
    String(Math.round(run.score)),
    shortEnough(run.path),
  ];
  const name = run.name ? cleanName(run.name) : '';
  if (name) parts.push(encodeURIComponent(name));
  return PREFIX + parts.join('.');
}

export function readDriftHash(hash: string): SharedRun | undefined {
  if (!isDriftLink(hash)) return undefined;
  const parts = hash.slice(PREFIX.length).split('.');
  // Version 1 (before night and fog): no sky field.
  const shape = SHAPES[parts[0]];
  if (!shape) return undefined;
  if (parts[0] === '1') parts.splice(7, 0, '-');
  if (Number(parts[0]) < 4) parts.splice(8, 0, carCode(STANDARD_CAR), '1000');
  if (parts.length < 12) return undefined;
  const [
    ,
    day,
    place,
    surface,
    temperature,
    wind,
    from,
    sky,
    code,
    air,
    score,
    path,
    ...nameParts
  ] = parts;
  const car = carFromCode(code);
  if (!car) return undefined;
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
  const power = whole(air, 800, 1200);
  if (
    power === undefined ||
    temp === undefined ||
    windTenths === undefined ||
    windFrom === undefined ||
    points === undefined
  ) {
    return undefined;
  }
  const decoded = decode(path, shape.scale);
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
    power: power / 1000,
    car,
    score: points,
    path: decoded,
    pathEvery: shape.every,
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

function shortEnough(path: readonly number[]): string {
  let points = Math.floor(path.length / 3);
  let text = encode(path, SHAPES[VERSION].scale);
  while (text.length > PATH_TEXT_MAX && points > 1) {
    points = Math.floor((points * PATH_TEXT_MAX) / text.length);
    text = encode(path.slice(0, points * 3), SHAPES[VERSION].scale);
  }
  return text;
}

function encode(path: readonly number[], scale: readonly number[]): string {
  const bytes: number[] = [];
  let previous = [0, 0, 0];
  for (let i = 0; i + 2 < path.length; i += 3) {
    const next = [0, 1, 2].map((k) => Math.round(path[i + k] / scale[k]));
    for (let k = 0; k < 3; k++) pushVarint(bytes, next[k] - previous[k]);
    previous = next;
  }
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function decode(text: string, scale: readonly number[]): number[] | undefined {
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
    const [x, y, heading] = [0, 1, 2].map((k) => at[k] * scale[k]);
    // The car never leaves the track.
    if (x < 0 || x > WIDTH || y < 0 || y > HEIGHT) return undefined;
    path.push(x, y, heading);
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
