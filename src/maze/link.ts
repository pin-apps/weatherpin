// A weather maze run as a link, to challenge a friend:
// #maze=1.20261201.6017,2494.puddles.46.57.225.r.1820[.<name>]
// version, the maze's day, the place (centidegrees), the ground, the
// temperature (tenths of °C, or "n"), the wind (tenths of m/s) and where it
// blows from, the sky ("n" night, "f" fog, "t" thunder, "r" rain or "s"
// snow falling; "-" none) and the score, then the place's name. The maze is
// the day's (the same for everyone) and the weather the run's own, so the
// friend plays the same maze in the same weather. Odd links are ignored.

import type { Ground } from './world';

export interface SharedMaze {
  day: string;
  lat: number;
  lng: number;
  ground: Ground;
  temperature?: number;
  windSpeed: number;
  windFrom: number;
  night: boolean;
  fog: boolean;
  thunder: boolean;
  falling: 'none' | 'rain' | 'snow';
  score: number;
  name?: string;
}

const PREFIX = '#maze=';
const VERSION = '1';
const GROUNDS: Ground[] = ['dry', 'puddles', 'snow', 'ice'];
const NAME_MAX = 60;

export const isMazeLink = (hash: string) => hash.startsWith(PREFIX);

export function mazeHash(run: SharedMaze): string {
  const sky =
    (run.night ? 'n' : '') +
    (run.fog ? 'f' : '') +
    (run.thunder ? 't' : '') +
    (run.falling === 'rain' ? 'r' : run.falling === 'snow' ? 's' : '');
  const parts = [
    VERSION,
    run.day.replace(/-/g, ''),
    `${Math.round(run.lat * 100)},${Math.round(run.lng * 100)}`,
    run.ground,
    run.temperature === undefined ? 'n' : String(Math.round(run.temperature * 10)),
    String(Math.round(run.windSpeed * 10)),
    String(Math.round(run.windFrom) % 360),
    sky || '-',
    String(Math.round(run.score)),
  ];
  const name = run.name ? cleanName(run.name) : '';
  if (name) parts.push(encodeURIComponent(name));
  return PREFIX + parts.join('.');
}

export function readMazeHash(hash: string): SharedMaze | undefined {
  if (!isMazeLink(hash)) return undefined;
  const parts = hash.slice(PREFIX.length).split('.');
  if (parts[0] !== VERSION || parts.length < 9) return undefined;
  const [, day, place, ground, temperature, wind, from, sky, score, ...nameParts] = parts;
  const dayMatch = /^(\d{4})(\d{2})(\d{2})$/.exec(day);
  const placeMatch = /^(-?\d{1,5}),(-?\d{1,5})$/.exec(place);
  if (!dayMatch || !placeMatch || !GROUNDS.includes(ground as Ground)) return undefined;
  // Night, fog and thunder once each, in that order; rain or snow last.
  if (!/^(-|n?f?t?[rs]?)$/.test(sky) || sky === '') return undefined;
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
    ground: ground as Ground,
    temperature: temp === null ? undefined : temp / 10,
    windSpeed: windTenths / 10,
    windFrom,
    night: sky.includes('n'),
    fog: sky.includes('f'),
    thunder: sky.includes('t'),
    falling: sky.includes('r') ? 'rain' : sky.includes('s') ? 'snow' : 'none',
    score: points,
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
