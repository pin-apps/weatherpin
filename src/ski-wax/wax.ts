// Ski wax by the weather (a user's request, 2026-12-10): a rule of thumb
// from the forecast's air temperature, as on wax tins and ski shops'
// charts. No open data exists for this (wax makers' daily advice is their
// own), so it's the app's own estimate and says so. Pure: no DOM, no texts.

import { currentHourIndex, type Forecast } from '../weather/api';

/** Classic grip wax: by the temperature range on the tin. */
export type Grip = 'cold' | 'blue' | 'violet' | 'wet' | 'klister' | 'icy';
/** Glide wax, for classic and skate alike. */
export type Glide = 'cold' | 'medium' | 'warm';

export interface WaxDay {
  /** "2026-12-10" */
  date: string;
  /** The daytime temperature the wax is chosen by, °C. */
  celsius: number;
  grip: Grip;
  glide: Glide;
}

/** From this much snow on the ground (m) there's skiing to wax for. */
export const SKIING_SNOW_M = 0.05;

/** Daytime: when people ski. */
const DAY_START_HOUR = 10;
const DAY_END_HOUR = 16;

/**
 * Grip wax for fine or new snow by temperature; klister when wet, or when
 * a day above zero froze again (`thawedBefore`): an icy track.
 */
export function gripWax(celsius: number, thawedBefore = false): Grip {
  if (thawedBefore && celsius <= 0) return 'icy';
  if (celsius < -10) return 'cold';
  if (celsius < -2) return 'blue';
  if (celsius <= 0) return 'violet';
  if (celsius <= 3) return 'wet';
  return 'klister';
}

export function glideWax(celsius: number): Glide {
  if (celsius < -8) return 'cold';
  if (celsius < -1) return 'medium';
  return 'warm';
}

/**
 * Today (from now on) and the next `days` days: each day's wax by its
 * daytime temperature (10–16 local time; today the hours left, or the rest
 * of the evening after 16). Days without hourly temperatures are left out.
 */
export function waxDays(forecast: Forecast, days = 3): WaxDay[] {
  const { daily } = forecast;
  const now = Math.max(0, currentHourIndex(forecast));
  const result: WaxDay[] = [];
  for (let i = 0; i <= days && i < daily.time.length; i++) {
    const date = daily.time[i];
    const temperatures = daytime(forecast, date, i === 0 ? now : 0);
    if (temperatures.length === 0) continue;
    const celsius = temperatures.reduce((sum, value) => sum + value, 0) / temperatures.length;
    // Yesterday is unknown for today: the forecast starts today.
    const before = i > 0 ? daily.temperature_2m_max[i - 1] : null;
    const thawed = typeof before === 'number' && before > 0;
    result.push({ date, celsius, grip: gripWax(celsius, thawed), glide: glideWax(celsius) });
  }
  return result;
}

function daytime(forecast: Forecast, date: string, from: number): number[] {
  const hours: { hour: number; value: number }[] = [];
  forecast.hourly.time.forEach((time, i) => {
    const value = forecast.hourly.temperature_2m[i];
    if (i < from || !time.startsWith(date) || typeof value !== 'number') return;
    hours.push({ hour: Number(time.slice(11, 13)), value });
  });
  const day = hours.filter(({ hour }) => hour >= DAY_START_HOUR && hour <= DAY_END_HOUR);
  return (day.length > 0 ? day : hours).map(({ value }) => value);
}
