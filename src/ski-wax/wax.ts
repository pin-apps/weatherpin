// Ski wax by the weather (a user's request, 2026-12-10): a rule of thumb
// from the forecast, as on wax tins and ski shops' charts. No open data
// exists for this (wax makers' daily advice is their own), so it's the
// app's own estimate and says so. Owner, 2026-12-11: more usable advice,
// the temperature range to look for on the tin and the kind of snow.
// Colours are only a hint: they vary by brand. Pure: no DOM, no texts.

import { currentHourIndex, type Forecast } from '../weather/api';

/**
 * The kind of snow the day's wax is chosen for. `noNew`: no snow today,
 * and we can't tell how old the snow is (the forecast has no yesterday).
 */
export type Snow = 'new' | 'noNew' | 'old' | 'icy' | 'wet' | 'zero' | 'cold';
/** Classic grip: a hard wax (its usual colour) or something else. */
export type Grip = 'green' | 'blue' | 'violet' | 'red' | 'wetKlister' | 'icyKlister' | 'zero';
/** The base structure for glide: finer for cold and new snow. */
export type Structure = 'fine' | 'medium' | 'coarse';

export interface WaxDay {
  /** "2026-12-10" */
  date: string;
  /** The daytime hours' coldest, warmest and mean temperature, °C. */
  low: number;
  high: number;
  celsius: number;
  snow: Snow;
  grip: Grip;
  structure: Structure;
  /** Cold in the morning, above zero later (or the other way round). */
  crossesZero: boolean;
}

/** Daytime: when people ski. */
const DAY_START_HOUR = 10;
const DAY_END_HOUR = 16;

/** Snowfall that makes the snow "new", cm in a day. */
const NEW_SNOW_CM = 1;
/** Below this the snow is "very cold": slow whatever the wax. */
const VERY_COLD = -12;
/** Snow falling this close to zero: the hardest day to wax for. */
const ZERO_BAND = 1;
/** Old, settled snow grips less: wax as if this much warmer. */
const OLD_SNOW_SHIFT = 2;

// WMO weather codes (wmo.ts).
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86]);
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);

export interface DayWeather {
  /** The daytime hours' temperatures, °C. */
  temperatures: number[];
  /** Snow falling in the daytime, or a day's snowfall of 1 cm or more. */
  snowing: boolean;
  /** Rain or sleet in the daytime. */
  raining: boolean;
  /** Snow fell the day before (or now, for today). */
  snowedBefore: boolean;
  /** Above zero before this day's skiing: the track froze again. */
  thawedBefore: boolean;
  /** No new snow for the 2 days before, all below zero. */
  oldSnow: boolean;
}

/** The kind of snow, first match wins: wet and zero beat the rest. */
export function snowKind(weather: DayWeather, celsius: number): Snow {
  if (weather.snowing && Math.abs(celsius) <= ZERO_BAND) return 'zero';
  if (weather.raining || celsius > 0) return 'wet';
  if (weather.thawedBefore) return 'icy';
  if (celsius < VERY_COLD) return 'cold';
  if (weather.snowing || weather.snowedBefore) return 'new';
  if (weather.oldSnow) return 'old';
  return 'noNew';
}

/** Classic grip: klister for wet or icy tracks, else a hard wax by temperature. */
export function gripWax(snow: Snow, celsius: number, snowing = false): Grip {
  if (snow === 'zero') return 'zero';
  if (snow === 'icy') return 'icyKlister';
  if (snow === 'wet') return snowing && celsius <= 3 ? 'red' : 'wetKlister';
  const effective = snow === 'old' ? celsius + OLD_SNOW_SHIFT : celsius;
  if (effective < -10) return 'green';
  if (effective < -2) return 'blue';
  if (effective <= 0) return 'violet';
  return 'red';
}

export function structure(snow: Snow, celsius: number): Structure {
  if (snow === 'wet' || snow === 'zero') return 'coarse';
  if (snow === 'new' || snow === 'cold' || celsius < -8) return 'fine';
  return 'medium';
}

/** The day's wax from its weather: pure, for the tests. */
export function waxDay(date: string, weather: DayWeather): WaxDay {
  const { temperatures } = weather;
  const low = Math.min(...temperatures);
  const high = Math.max(...temperatures);
  const celsius = temperatures.reduce((sum, value) => sum + value, 0) / temperatures.length;
  const snow = snowKind(weather, celsius);
  return {
    date,
    low,
    high,
    celsius,
    snow,
    grip: gripWax(snow, celsius, weather.snowing),
    structure: structure(snow, celsius),
    crossesZero: low < -0.5 && high > 0.5,
  };
}

/**
 * Today (from now on) and the next `days` days, by the daytime hours
 * (10–16 local time; today the hours left, or the rest of the evening
 * after 16). Days without hourly temperatures are left out.
 */
export function waxDays(forecast: Forecast, days = 3): WaxDay[] {
  const { daily } = forecast;
  const now = Math.max(0, currentHourIndex(forecast));
  const snowfall = (i: number) => (daily.snowfall_sum?.[i] ?? 0) >= NEW_SNOW_CM;
  const result: WaxDay[] = [];
  for (let i = 0; i <= days && i < daily.time.length; i++) {
    const date = daily.time[i];
    const hours = daytime(forecast, date, i === 0 ? now : 0);
    if (hours.length === 0) continue;
    const codes = hours.map(({ code }) => code);
    const before = i > 0 ? daily.temperature_2m_max[i - 1] : earlierToday(forecast, date, now);
    result.push(
      waxDay(date, {
        temperatures: hours.map(({ value }) => value),
        snowing: codes.some((code) => SNOW_CODES.has(code)) || snowfall(i),
        raining: codes.some((code) => RAIN_CODES.has(code)),
        snowedBefore: i > 0 ? snowfall(i - 1) : (forecast.current.snowfall ?? 0) > 0,
        thawedBefore: typeof before === 'number' && before > 0,
        // Yesterday is unknown for today and tomorrow: the forecast starts today.
        oldSnow:
          i >= 2 &&
          !snowfall(i - 1) &&
          !snowfall(i - 2) &&
          [i - 1, i - 2].every((day) => (daily.temperature_2m_max[day] ?? 1) <= 0),
      }),
    );
  }
  return result;
}

interface Hour {
  hour: number;
  value: number;
  code: number;
}

function daytime(forecast: Forecast, date: string, from: number): Hour[] {
  const hours: Hour[] = [];
  forecast.hourly.time.forEach((time, i) => {
    const value = forecast.hourly.temperature_2m[i];
    if (i < from || !time.startsWith(date) || typeof value !== 'number') return;
    hours.push({
      hour: Number(time.slice(11, 13)),
      value,
      code: forecast.hourly.weather_code[i] ?? -1,
    });
  });
  const day = hours.filter(({ hour }) => hour >= DAY_START_HOUR && hour <= DAY_END_HOUR);
  return day.length > 0 ? day : hours;
}

/** Today's warmest hour so far: above zero then, frozen now, is an icy track. */
function earlierToday(forecast: Forecast, date: string, now: number): number | null {
  const values = forecast.hourly.temperature_2m
    .slice(0, now)
    .filter(
      (value, i): value is number =>
        forecast.hourly.time[i].startsWith(date) && typeof value === 'number',
    );
  return values.length > 0 ? Math.max(...values) : null;
}
