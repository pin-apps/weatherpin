// The player's own car (the garage, 2026-11-30): parts that change how it
// drives, each a trade-off, and the weather deciding which ones pay off.
// Pure (no page): `carStats()` turns a build and the weather into the
// numbers physics.ts drives with. The standard car is the drift game's car
// as it was before the garage: every multiplier 1, so old best scores and
// shared links stay fair. No score bonuses: a build changes the score only
// through how the car drives. Numbers are starting points, tuned on the
// user's iPhone.

import type { Surface } from './physics.ts';
import { exp } from './exact-math.ts';

export const TYRES = ['allSeason', 'summer', 'studded', 'slicks'] as const;
export const ENGINES = ['medium', 'small', 'big', 'electric'] as const;
export const DRIVES = ['rear', 'front', 'awd'] as const;
export const BODIES = ['coupe', 'hatch', 'estate'] as const;
export const STEERINGS = ['normal', 'quick', 'slow'] as const;
export const SPOILERS = ['none', 'small', 'big'] as const;
export const LIGHTS = ['standard', 'bright', 'fog'] as const;
/** 'theme' is the app's accent colour (the car before the garage). */
export const CAR_COLOURS = ['theme', 'red', 'yellow', 'green', 'white', 'black'] as const;

export interface Car {
  tyres: (typeof TYRES)[number];
  engine: (typeof ENGINES)[number];
  drive: (typeof DRIVES)[number];
  body: (typeof BODIES)[number];
  steering: (typeof STEERINGS)[number];
  spoiler: (typeof SPOILERS)[number];
  lights: (typeof LIGHTS)[number];
  colour: (typeof CAR_COLOURS)[number];
}

/** The parts that change the driving, in the order a link writes them. */
export const PARTS = {
  tyres: TYRES,
  engine: ENGINES,
  drive: DRIVES,
  body: BODIES,
  steering: STEERINGS,
  spoiler: SPOILERS,
  lights: LIGHTS,
} as const;
export type PartName = keyof typeof PARTS;

export const STANDARD_CAR: Car = {
  tyres: 'allSeason',
  engine: 'medium',
  drive: 'rear',
  body: 'coupe',
  steering: 'normal',
  spoiler: 'none',
  lights: 'standard',
  colour: 'theme',
};

/** What physics.ts drives with. */
export interface CarStats {
  /** How much of the sideways slide each step takes away, per road. */
  grip: Record<Surface, number>;
  /** Grip in a puddle, as a share of the road's. */
  puddleGrip: number;
  accel: number;
  maxSpeed: number;
  steerRate: number;
  /** Steps for the steering to reach full lock. */
  steerRamp: number;
  /** 0…1: how much less the car turns at top speed (front-wheel drive). */
  understeer: number;
  /** The wind's push on this car, as a share of the standard car's. */
  wind: number;
  /** Extra grip at top speed (a spoiler), as a share. */
  speedGrip: number;
  /** How far the lights reach at night and in fog, as a share of standard. */
  nightView: number;
  fogView: number;
}

/** The grip the drift game always had (a share of the slide per step). */
export const BASE_GRIP: Record<Surface, number> = {
  dry: 0.2,
  rain: 0.1,
  snow: 0.05,
  ice: 0.02,
  glare: 0.008,
};

export const STANDARD_STATS: CarStats = {
  grip: BASE_GRIP,
  puddleGrip: 0.4,
  accel: 0.08,
  maxSpeed: 3.5,
  steerRate: 0.06,
  steerRamp: 8,
  understeer: 0,
  wind: 1,
  speedGrip: 0,
  nightView: 1,
  fogView: 1,
};

/** The air where the car drives (from the forecast already loaded). */
export interface Air {
  /** °C now. */
  temperature?: number;
  /** Ground-level pressure, hPa. */
  pressure?: number;
  /** Metres above sea level (used when there's no pressure). */
  elevation?: number;
}

const ROADS: Surface[] = ['dry', 'rain', 'snow', 'ice', 'glare'];

// Tyres on each road, as a share of all-season grip.
const TYRE_GRIP: Record<Car['tyres'], Record<Surface, number>> = {
  allSeason: { dry: 1, rain: 1, snow: 1, ice: 1, glare: 1 },
  summer: { dry: 1.1, rain: 1.05, snow: 0.6, ice: 0.7, glare: 0.7 },
  studded: { dry: 0.85, rain: 0.9, snow: 1.3, ice: 2.5, glare: 2.5 },
  slicks: { dry: 1.25, rain: 0.5, snow: 0.4, ice: 0.6, glare: 0.6 },
};

/**
 * Summer tyres harden in the cold (a rule of thumb: below about +7 °C) and
 * studded winter tyres go soft in warmth: a share of their grip, gradual.
 */
export function tyreWarmth(tyres: Car['tyres'], temperature: number | undefined): number {
  if (temperature === undefined) return 1;
  if (tyres === 'summer') return 1 - 0.2 * clamp((7 - temperature) / 10, 0, 1);
  if (tyres === 'studded') return 1 - 0.15 * clamp((temperature - 15) / 10, 0, 1);
  return 1;
}

/**
 * The engine's power from the air: denser air (cold, high pressure) burns
 * more fuel, thinner air (warm, high up) less. 1 at 15 °C and 1013.25 hPa,
 * and when the weather isn't known; kept within −12 %…+8 %.
 */
export function airPower(air: Air): number {
  if (air.temperature === undefined && air.pressure === undefined && air.elevation === undefined) {
    return 1;
  }
  const pressure = air.pressure ?? 1013.25 * exp(-(air.elevation ?? 0) / 8400);
  const kelvin = (air.temperature ?? 15) + 273.15;
  const density = (pressure / 1013.25) * (288.15 / kelvin);
  return clamp(density, 0.88, 1.08);
}

/** The weather a build drives in: the temperature, and the engine's air. */
export interface Weather {
  /** °C now (tyres by temperature). */
  temperature?: number;
  /** `airPower()` there: 1 when not known. */
  power?: number;
}

/**
 * A cold battery gives less power (said to be noticeable below about
 * +5 °C): down to 85 % at −20 °C and colder; 1 when the weather isn't known.
 */
export function batteryPower(temperature: number | undefined): number {
  if (temperature === undefined) return 1;
  return 1 - 0.15 * clamp((5 - temperature) / 25, 0, 1);
}

/** The engine's power here: the air for fuel engines, the cold for a battery. */
export function enginePower(car: Car, weather: Weather): number {
  return car.engine === 'electric' ? batteryPower(weather.temperature) : (weather.power ?? 1);
}

/** The numbers a build drives with in this weather. */
export function carStats(car: Car, weather: Weather = {}): CarStats {
  let grip = 1;
  let accel = 1;
  let maxSpeed = 1;
  let steerRate = 1;
  let steerRamp = STANDARD_STATS.steerRamp;
  let understeer = 0;
  let wind = 1;
  let speedGrip = 0;
  let nightView = 1;
  let fogView = 1;
  let puddleGrip = STANDARD_STATS.puddleGrip;

  switch (car.engine) {
    case 'small':
      accel *= 0.8;
      maxSpeed *= 0.92;
      grip *= 1.03;
      break;
    case 'big':
      accel *= 1.25;
      maxSpeed *= 1.08;
      grip *= 0.95;
      break;
    case 'electric':
      // Instant pull; the heavy battery steadies it in wind but slides wide.
      accel *= 1.35;
      maxSpeed *= 0.97;
      grip *= 0.94;
      wind *= 0.8;
      break;
  }
  switch (car.drive) {
    case 'front':
      understeer = 0.35;
      grip *= 1.05;
      break;
    case 'awd':
      grip *= 1.2;
      accel *= 1.05;
      break;
  }
  switch (car.body) {
    case 'hatch':
      wind *= 1.4;
      accel *= 1.05;
      grip *= 0.97;
      break;
    case 'estate':
      wind *= 0.6;
      accel *= 0.92;
      maxSpeed *= 0.97;
      break;
  }
  switch (car.steering) {
    case 'quick':
      steerRate *= 1.25;
      steerRamp = 5;
      break;
    case 'slow':
      steerRate *= 0.8;
      steerRamp = 12;
      break;
  }
  switch (car.spoiler) {
    case 'small':
      speedGrip = 0.07;
      maxSpeed *= 0.97;
      break;
    case 'big':
      speedGrip = 0.15;
      maxSpeed *= 0.95;
      break;
  }
  switch (car.lights) {
    case 'bright':
      nightView = 1.4;
      accel *= 0.99;
      break;
    case 'fog':
      fogView = 1.5;
      nightView = 1.1;
      accel *= 0.99;
      break;
  }
  if (car.tyres === 'slicks') puddleGrip = 0.2;

  // The air (or a cold battery): all of it to the pull, a little to the top speed.
  const power = enginePower(car, weather);
  accel *= power;
  maxSpeed *= 1 + (power - 1) * 0.3;

  const warmth = tyreWarmth(car.tyres, weather.temperature);
  const roadGrip = {} as Record<Surface, number>;
  for (const road of ROADS) {
    roadGrip[road] = BASE_GRIP[road] * TYRE_GRIP[car.tyres][road] * warmth * grip;
  }
  return {
    grip: roadGrip,
    puddleGrip,
    accel: STANDARD_STATS.accel * accel,
    maxSpeed: STANDARD_STATS.maxSpeed * maxSpeed,
    steerRate: STANDARD_STATS.steerRate * steerRate,
    steerRamp,
    understeer,
    wind,
    speedGrip,
    nightView,
    fogView,
  };
}

/** One character per part and the colour: a build in a link or a save. */
export function carCode(car: Car): string {
  const parts = (Object.keys(PARTS) as PartName[]).map((name) =>
    String((PARTS[name] as readonly string[]).indexOf(car[name])),
  );
  return parts.join('') + String(CAR_COLOURS.indexOf(car.colour));
}

/** A build from its code; undefined for anything odd. */
export function carFromCode(code: string): Car | undefined {
  const names = Object.keys(PARTS) as PartName[];
  if (!new RegExp(`^\\d{${names.length + 1}}$`).test(code)) return undefined;
  const car = { ...STANDARD_CAR } as Record<string, string>;
  for (const [i, name] of names.entries()) {
    const value = (PARTS[name] as readonly string[])[Number(code[i])];
    if (value === undefined) return undefined;
    car[name] = value;
  }
  const colour = CAR_COLOURS[Number(code[names.length])];
  if (colour === undefined) return undefined;
  car.colour = colour;
  return car as unknown as Car;
}

/** A build that is the standard car in every part that drives. */
export const isStandard = (car: Car) =>
  (Object.keys(PARTS) as PartName[]).every((name) => car[name] === STANDARD_CAR[name]);

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}
