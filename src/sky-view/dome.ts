// The sky viewer's numbers, without a page: where the sun and moon are
// over a day at a place, when the sun rises and sets and in which
// direction, and the place's own clock (its time zone, so midsummer gets
// summer time). Drawn by sky-view.ts; tested in tests/sky-view.spec.ts.

import { sunPlace, type SkyPlace } from '../weather/solar';
import { moonPlace } from '../weather/solunar';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** The sun's centre at sunrise and sunset (refraction and its size). */
const SUNRISE_ALTITUDE = -0.833;
const STEP_MS = 2 * MINUTE_MS;

/** Milliseconds the place's clock is ahead of UTC at `utcMs`. */
export function zoneOffset(timeZone: string, utcMs: number, fallbackMs: number): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    }).formatToParts(utcMs);
    const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const local = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
    );
    return local - Math.floor(utcMs / MINUTE_MS) * MINUTE_MS;
  } catch {
    return fallbackMs;
  }
}

/** A day at a place: its date, when it starts (UTC) and its clock offset. */
export interface PlaceDay {
  date: string;
  start: number;
  offset: number;
}

/** "2026-06-21" at the place: 00:00 there, in UTC milliseconds. */
export function placeDay(date: string, timeZone: string, fallbackMs: number): PlaceDay {
  const [year, month, day] = date.split('-').map(Number);
  const midnight = Date.UTC(year, month - 1, day);
  // The offset at noon: a clock change happens at night.
  const offset = zoneOffset(timeZone, midnight + DAY_MS / 2, fallbackMs);
  return { date, start: midnight - offset, offset };
}

/** "2026-06-21T14:05" on the place's clock for a UTC moment. */
export function localIso(utcMs: number, day: PlaceDay): string {
  return new Date(utcMs + day.offset).toISOString().slice(0, 16);
}

export interface PathPoint extends SkyPlace {
  /** UTC milliseconds. */
  time: number;
}

/** The sun or the moon every `stepMinutes` through the day. */
export function dayPath(
  body: 'sun' | 'moon',
  lat: number,
  lng: number,
  day: PlaceDay,
  stepMinutes = 10,
): PathPoint[] {
  const place = body === 'sun' ? sunPlace : moonPlace;
  const points: PathPoint[] = [];
  for (let time = day.start; time <= day.start + DAY_MS; time += stepMinutes * MINUTE_MS) {
    const { altitude, azimuth } = place(lat, lng, time);
    points.push({ time, altitude, azimuth });
  }
  return points;
}

export interface Crossing {
  time: number;
  azimuth: number;
  rising: boolean;
}

/**
 * Sunrise and sunset in the day (found in 2-minute steps, then
 * interpolated): none when the sun stays up or stays down.
 */
export function sunCrossings(lat: number, lng: number, day: PlaceDay): Crossing[] {
  const crossings: Crossing[] = [];
  let previous = sunPlace(lat, lng, day.start);
  for (let time = day.start + STEP_MS; time <= day.start + DAY_MS; time += STEP_MS) {
    const now = sunPlace(lat, lng, time);
    const wasUp = previous.altitude >= SUNRISE_ALTITUDE;
    const isUp = now.altitude >= SUNRISE_ALTITUDE;
    if (wasUp !== isUp) {
      const share = (SUNRISE_ALTITUDE - previous.altitude) / (now.altitude - previous.altitude);
      const at = time - STEP_MS + share * STEP_MS;
      crossings.push({ time: at, azimuth: sunPlace(lat, lng, at).azimuth, rising: isUp });
    }
    previous = now;
  }
  return crossings;
}

/** Midsummer and midwinter for the hemisphere, in the year of `date`. */
export function solstices(date: string, lat: number): { midsummer: string; midwinter: string } {
  const year = date.slice(0, 4);
  const june = `${year}-06-21`;
  const december = `${year}-12-21`;
  return lat >= 0
    ? { midsummer: june, midwinter: december }
    : { midsummer: december, midwinter: june };
}

/**
 * A point in the sky on the dome, seen from above like the map (north up,
 * east right): the horizon is the rim, straight up the centre. x and y run
 * from −1 to 1 (y down, as on a canvas).
 */
export function domePoint(place: SkyPlace): { x: number; y: number } {
  const distance = 1 - Math.max(0, place.altitude) / 90;
  const angle = (place.azimuth * Math.PI) / 180;
  return { x: distance * Math.sin(angle), y: -distance * Math.cos(angle) };
}
