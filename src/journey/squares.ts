// "I was here": the 1 km squares the user has checked into, and the
// weather met in each. The rules, pure (squares-store.ts saves the list, on
// the device only, never sent). Each square counts once; coming back in harsher weather tops
// it up to that weather's points. Used by the check-in (checkin.ts), the
// "My squares" map layer and its picture.

/** A square's height in degrees: about 1 km north to south. */
const SQUARE_DEG = 0.009;
/** Squares kept: ~20 characters each, so about 1 MB at most. */
export const MAX_SQUARES = 50_000;
/** Points for a new square, times the weather's multiplier. */
export const SQUARE_POINTS = 3;
/** How rough a position may be, and how far from the place shown. */
export const MAX_ACCURACY_M = 250;
export const MAX_DISTANCE_KM = 2;

/** Weather met in a square, mildest first (a later one is "harsher"). */
export const KINDS = [
  'clear',
  'fog',
  'rain',
  'snow',
  'windy',
  'hot',
  'cold',
  'gale',
  'snowstorm',
  'thunder',
] as const;
export type Kind = (typeof KINDS)[number];

export const MULTIPLIER: Record<Kind, number> = {
  clear: 1,
  fog: 1,
  rain: 2,
  snow: 2,
  windy: 2,
  hot: 2,
  cold: 2,
  gale: 2,
  snowstorm: 2,
  thunder: 3,
};
const TOP_MULTIPLIER = Math.max(...Object.values(MULTIPLIER));

/** Saved as one letter per square to keep the list small. */
export const LETTER: Record<Kind, string> = {
  clear: 'c',
  fog: 'f',
  rain: 'r',
  snow: 's',
  windy: 'w',
  hot: 'h',
  cold: 'k',
  gale: 'g',
  snowstorm: 'b',
  thunder: 't',
};
export const KIND_OF = Object.fromEntries(
  Object.entries(LETTER).map(([kind, l]) => [l, kind]),
) as Record<string, Kind>;

export interface WeatherNow {
  code: number;
  temperature: number;
  /** m/s; null or missing when the model has none. */
  gusts?: number | null;
  /** Today's daylight in seconds (0 in the polar night). */
  daylightSeconds?: number | null;
}

const SNOW_CODES = [71, 73, 75, 77, 85, 86];
const isRain = (code: number) => (code >= 51 && code <= 67) || (code >= 80 && code <= 82);

/** The one word for the weather now, the most notable first. */
export function weatherKind(weather: WeatherNow): Kind {
  const gusts = weather.gusts ?? 0;
  const snowing = SNOW_CODES.includes(weather.code);
  if (weather.code >= 95) return 'thunder';
  if (snowing && gusts >= 15) return 'snowstorm';
  if (gusts >= 20) return 'gale';
  if (weather.temperature <= -15) return 'cold';
  if (weather.temperature >= 30) return 'hot';
  if (gusts >= 15) return 'windy';
  if (snowing) return 'snow';
  if (isRain(weather.code)) return 'rain';
  if (weather.code === 45 || weather.code === 48) return 'fog';
  return 'clear';
}

/** Been-there badges: only from a check-in, apart from the badges for places looked at. */
export const HERE_BADGES = [
  'hereThunder',
  'hereSnowstorm',
  'hereFrost',
  'hereHeat',
  'hereGale',
  'hereFog',
  'herePolarNight',
  'hereMidnightSun',
  'squares10',
  'squares100',
  'squares500',
] as const;

export function hereBadges(weather: WeatherNow, squares: number): string[] {
  const badges: string[] = [];
  const kind = weatherKind(weather);
  if (kind === 'thunder') badges.push('hereThunder');
  if (kind === 'snowstorm') badges.push('hereSnowstorm');
  if (weather.temperature <= -20) badges.push('hereFrost');
  if (weather.temperature >= 30) badges.push('hereHeat');
  if ((weather.gusts ?? 0) >= 20) badges.push('hereGale');
  if (weather.code === 45 || weather.code === 48) badges.push('hereFog');
  if (weather.daylightSeconds === 0) badges.push('herePolarNight');
  if (weather.daylightSeconds != null && weather.daylightSeconds >= 86340)
    badges.push('hereMidnightSun');
  for (const count of [10, 100, 500]) if (squares >= count) badges.push(`squares${count}`);
  return badges;
}

const rowScale = (row: number) =>
  Math.max(Math.cos(((row + 0.5) * SQUARE_DEG * Math.PI) / 180), 0.01);
const wrap = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;

/** The square a point is in: "row:col", rows of equal height, columns about as wide. */
export function squareAt(lat: number, lng: number): string {
  const row = Math.floor(lat / SQUARE_DEG);
  const col = Math.floor((wrap(lng) * rowScale(row)) / SQUARE_DEG);
  return `${row}:${col}`;
}

export interface Bounds {
  south: number;
  north: number;
  west: number;
  east: number;
}

export function squareBounds(id: string): Bounds | undefined {
  const match = /^(-?\d+):(-?\d+)$/.exec(id);
  if (!match) return undefined;
  const row = Number(match[1]);
  const col = Number(match[2]);
  const scale = rowScale(row);
  return {
    south: row * SQUARE_DEG,
    north: (row + 1) * SQUARE_DEG,
    west: (col * SQUARE_DEG) / scale,
    east: ((col + 1) * SQUARE_DEG) / scale,
  };
}

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Whether a square could still earn more in harsher weather. */
export const canTopUp = (multiplier: number) => multiplier < TOP_MULTIPLIER;
