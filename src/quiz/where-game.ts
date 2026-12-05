// "Where is this weather?" — the rules, apart from its screens (where.ts):
// which 5 places a day's game has, how far a guess is, and its points and
// coloured box. The record (today's result, streak, best) is kept like the
// temperature quiz's (game.ts), as nordic-weather:where.
//
// The daily is the same for everyone in the world on the same UTC day, from
// the date as a seed (not the temperature quiz's: other places).

// No imports from game.ts (storage): these rules run in tests without a page.
import { seededRandom } from '../game-steps';
import { randomLandPoint } from '../places/random-place';

/** Places a game, as the temperature quiz (game.ts's ROUNDS). */
const ROUNDS = 5;

/** A text as a number (FNV-1a), to seed the day's random places. */
function hashText(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export interface Point {
  lat: number;
  lng: number;
}

/** The day's places (`random` for free play). */
export function wherePlaces(day: string, random?: () => number): Point[] {
  const next = random ?? seededRandom(hashText(`weatherpin-where-${day}`));
  return Array.from({ length: ROUNDS }, () => randomLandPoint(next));
}

const EARTH_RADIUS_KM = 6371;
const KM_PER_MILE = 1.609344;

/** Great-circle distance in km. */
export function distanceKm(a: Point, b: Point): number {
  const radians = Math.PI / 180;
  const dLat = (b.lat - a.lat) * radians;
  const dLng = (b.lng - a.lng) * radians;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export type Box = '🟩' | '🟨' | '🟥';

export interface DistanceScore {
  points: number;
  box: Box;
  km: number;
}

// Points fall off smoothly: about 78 at 500 km, 61 at 1,000 km, 37 at
// 2,000 km, 8 at 5,000 km. Green within 500 km, yellow within 1,500 km.
const FALL_OFF_KM = 2000;
const GREEN_KM = 500;
const YELLOW_KM = 1500;

export function scoreDistance(km: number): DistanceScore {
  const points = Math.round(100 * Math.exp(-km / FALL_OFF_KM));
  const box: Box = km <= GREEN_KM ? '🟩' : km <= YELLOW_KM ? '🟨' : '🟥';
  return { points, box, km };
}

/** "1,234 km", or in miles for °F users ("767 mi"), in the app's language. */
export function formatDistance(km: number, miles: boolean, locale?: string): string {
  const value = Math.round(miles ? km / KM_PER_MILE : km);
  return `${value.toLocaleString(locale)} ${miles ? 'mi' : 'km'}`;
}
