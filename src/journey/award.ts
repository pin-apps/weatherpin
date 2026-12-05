// Points towards the weather levels (chip.ts), worked out on demand and
// saved on the device only. Levels never go down: points only add up.
// Exploring counts most: new ~50 km areas (a few a day, so tapping the map
// at random isn't the way up), new countries and continents, and weather
// badges for having looked at a place in extreme weather. The harder
// badges (HARD_BADGES) add rarer weather, a polar night and a midnight sun
// on the same day, and the daily games' best results.

import { readStored, writeStored } from '../storage';
import type { Forecast } from '../weather/api';
import { HERE_BADGES } from './squares';
import { JOURNEY_KEY, LEVELS, levelIndex, savedTotals, type JourneyEvent } from './levels';

const POINTS = {
  day: 1,
  quiz: 2,
  share: 3,
  area: 2,
  country: 10,
  continent: 25,
  badge: 15,
  task: 5,
};

/** First steps: the app's features to try, 5 points each once. */
export const TASKS = [
  'search',
  'favourite',
  'locate',
  'radar',
  'quiz',
  'share',
  'pastDay',
  'sky',
  'startPlace',
  'randomPlace',
];
/** All first steps done: this badge. */
const ALL_TASKS_BADGE = 'pro';
/** New areas and new countries that count in a day. */
const AREAS_PER_DAY = 5;
const COUNTRIES_PER_DAY = 3;
/** Areas kept (the oldest go): enough for years, small to store. */
const MAX_AREAS = 2000;
/** An area is a square of half a degree: about 55 km north to south. */
const AREA_STEP = 0.5;
/** Secret badges: the easter eggs (sauna, Santa, a weather record place). */
export const SECRETS = ['sauna', 'santa', 'record'];
/** The harder badges, in the card's order; each new one is announced. */
export const HARD_BADGES = [
  'deepFreeze',
  'scorcher',
  'hurricane',
  'freezingRain',
  'deluge',
  'monsterWaves',
  'polarOpposites',
  'perfectQuiz',
  'globetrotter',
  'gameStreak',
] as const;
/** Their limits, in metric (texts.ts shows them in the units chosen). */
export const HARD_LIMITS = {
  deepFreeze: -50,
  scorcher: 48,
  /** Gusts in m/s: hurricane force on the Beaufort scale (118 km/h). */
  hurricane: 33,
  /** Rain forecast for today, mm. */
  deluge: 100,
  /** Wave height, m. */
  monsterWaves: 8,
  /** Days of daily games in a row. */
  gameStreak: 7,
};
/** Freezing drizzle and freezing rain (WMO weather codes). */
const FREEZING_CODES = [56, 57, 66, 67];
/** A day of a game's daily, all five places green (quiz/where-game.ts). */
const ALL_GREEN = '🟩'.repeat(5);
/** Away this long, the level was "resting". */
const RESTING_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface Journey {
  version: 3;
  points: number;
  /** Days the app has been used, and the highest level reached. */
  daysUsed: number;
  reached: number;
  /** Badge ids (texts.ts names them). */
  badges: string[];
  /** First steps done. */
  tasks: string[];
  /** The last day the app was used (this device's date) and days in a row. */
  day?: string;
  streak: number;
  areas: string[];
  areaDay?: string;
  areasToday: number;
  /** ISO country codes ("FI"), when the place's country is known. */
  countries: string[];
  countryDay?: string;
  countriesToday: number;
  continents: string[];
  shareDay?: string;
  quizDay?: string;
  /** The last days (this device's date) a polar night and a midnight sun were seen. */
  polarNightDay?: string;
  midnightSunDay?: string;
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** The first ladder (until 2026-11-26), by its saved index. */
const OLD_LADDER = ['breeze', 'cloud', 'storm', 'aurora', 'diamond'];

/**
 * The level reached in a save from before levels were saved by name: by
 * its index on the first ladder, or, older still, from points (that
 * ladder's 0, 30, 150, 600, 2,000 + 5 badges). Kept, mapped by name.
 */
function olderReached(saved: Record<string, unknown>, points: number, badges: number): number {
  let id = 'breeze';
  if (typeof saved.reached === 'number') id = OLD_LADDER[saved.reached] ?? id;
  else if (points >= 2000 && badges >= 5) id = 'diamond';
  else if (points >= 600) id = 'aurora';
  else if (points >= 150) id = 'storm';
  else if (points >= 30) id = 'cloud';
  return Math.max(
    0,
    LEVELS.findIndex((level) => level.id === id),
  );
}

export function savedJourney(): Journey {
  const saved = (readStored(JOURNEY_KEY) ?? {}) as Partial<Journey>;
  const number = (value: unknown) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
  const text = (value: unknown) => (typeof value === 'string' ? value : undefined);
  // Days of use and the level reached (kept from before days counted).
  const totals = savedTotals();
  const { daysUsed } = totals;
  const raw = saved as Record<string, unknown>;
  const reached =
    typeof raw.reachedId === 'string' || Object.keys(raw).length === 0
      ? totals.reached
      : olderReached(raw, totals.points, totals.badges.length);
  return {
    version: 3,
    points: number(saved.points),
    daysUsed,
    reached,
    badges: strings(saved.badges),
    tasks: strings(saved.tasks),
    day: text(saved.day),
    streak: number(saved.streak),
    areas: strings(saved.areas),
    areaDay: text(saved.areaDay),
    areasToday: number(saved.areasToday),
    countries: strings(saved.countries),
    countryDay: text(saved.countryDay),
    countriesToday: number(saved.countriesToday),
    continents: strings(saved.continents),
    shareDay: text(saved.shareDay),
    quizDay: text(saved.quizDay),
    polarNightDay: text(saved.polarNightDay),
    midnightSunDay: text(saved.midnightSunDay),
  };
}

/** This device's date, "2026-11-26". */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/** The continent of a place from its time zone ("Europe/Oslo"). */
export function continentOf(timezone: string, lat: number, lng: number): string | undefined {
  const area = timezone.split('/')[0];
  if (area === 'America') return lat < 12.5 && lng > -79 ? 'south-america' : 'north-america';
  if (area === 'Australia' || area === 'Pacific') return 'oceania';
  if (area === 'Arctic') return 'europe';
  if (['Europe', 'Africa', 'Asia', 'Antarctica'].includes(area)) return area.toLowerCase();
  // Atlantic and Indian Ocean islands: no continent.
  return undefined;
}

/** The weather badges a place's forecast earns now. */
export function badgesFor(forecast: Forecast): string[] {
  const {
    temperature_2m: temperature,
    weather_code: code,
    wind_gusts_10m: gusts,
  } = forecast.current;
  const daylight = forecast.daily.daylight_duration[0] ?? null;
  const rain = forecast.daily.precipitation_sum[0] ?? 0;
  const { elevation } = forecast;
  const badges: string[] = [];
  if (temperature <= -30) badges.push('frost');
  if (temperature >= 40) badges.push('heat');
  if (code >= 95) badges.push('thunder');
  if (daylight === 0) badges.push('polarNight');
  if (daylight != null && daylight >= 86340) badges.push('midnightSun');
  if (elevation !== undefined && elevation < 0) badges.push('belowSea');
  if (elevation !== undefined && elevation >= 3000) badges.push('high');
  if (temperature <= HARD_LIMITS.deepFreeze) badges.push('deepFreeze');
  if (temperature >= HARD_LIMITS.scorcher) badges.push('scorcher');
  if ((gusts ?? 0) >= HARD_LIMITS.hurricane) badges.push('hurricane');
  if (FREEZING_CODES.includes(code)) badges.push('freezingRain');
  if (rain >= HARD_LIMITS.deluge) badges.push('deluge');
  return badges;
}

/**
 * The game badges the daily games' saved records earn (quiz/game.ts keeps
 * the best, the streak and today's boxes), so a result from before these
 * badges counts too.
 */
export function gameBadges(): string[] {
  const record = (key: string) => {
    const saved = readStored(key) as Record<string, unknown> | undefined;
    const number = (value: unknown) => (typeof value === 'number' ? value : 0);
    return {
      best: number(saved?.best),
      streak: number(saved?.streak),
      boxes: typeof saved?.boxes === 'string' ? saved.boxes : '',
    };
  };
  const quiz = record('quiz');
  const where = record('where');
  const badges: string[] = [];
  if (quiz.best >= 500) badges.push('perfectQuiz');
  if (where.boxes === ALL_GREEN) badges.push('globetrotter');
  if (Math.max(quiz.streak, where.streak) >= HARD_LIMITS.gameStreak) badges.push('gameStreak');
  return badges;
}

/** What's news for the toast: a secret badge, a new level, back after a while, a first visit. */
export type AwardNews =
  'level-up' | 'welcome-back' | 'first-visit' | `secret:${string}` | `badge:${string}`;

/**
 * First steps already done before they counted (or in another way): a
 * favourite saved, a start place, the rain radar on.
 */
function doneAlready(): string[] {
  const done: string[] = [];
  const favourites = readStored('favourites') as { places?: unknown[] } | undefined;
  if (Array.isArray(favourites?.places) && favourites.places.length > 0) done.push('favourite');
  if (readStored('start-place') !== undefined) done.push('startPlace');
  if ((readStored('rain-radar') as { on?: unknown } | undefined)?.on === true) done.push('radar');
  return done;
}

/** Adds the points `event` earns, saves, and says whether that's news. */
export function award(event: JourneyEvent): AwardNews[] {
  const journey = savedJourney();
  const before = levelIndex(journey);
  const day = today();
  let welcomeBack = false;
  let firstVisit = false;
  const task = (id: string) => {
    if (!TASKS.includes(id) || journey.tasks.includes(id)) return;
    journey.tasks.push(id);
    journey.points += POINTS.task;
    if (TASKS.every((done) => journey.tasks.includes(done))) badge(ALL_TASKS_BADGE);
  };
  let secret: string | undefined;
  const hardFound: string[] = [];
  const badge = (id: string) => {
    if (journey.badges.includes(id)) return;
    journey.badges.push(id);
    journey.points += POINTS.badge;
    if (HARD_BADGES.includes(id as never)) hardFound.push(id);
  };

  switch (event.kind) {
    case 'day':
      if (journey.day === day) break;
      if (!journey.day && journey.points === 0) firstVisit = true;
      if (journey.day && daysBetween(journey.day, day) >= RESTING_DAYS) welcomeBack = true;
      journey.streak = journey.day && daysBetween(journey.day, day) === 1 ? journey.streak + 1 : 1;
      journey.day = day;
      journey.daysUsed++;
      journey.points += POINTS.day;
      break;
    case 'share':
      if (journey.shareDay === day) break;
      journey.shareDay = day;
      journey.points += POINTS.share;
      break;
    case 'quiz':
      if (journey.quizDay === event.day) break;
      journey.quizDay = event.day;
      journey.points += POINTS.quiz;
      break;
    case 'aurora':
      badge('aurora');
      break;
    case 'country':
      if (journey.countryDay !== day) {
        journey.countryDay = day;
        journey.countriesToday = 0;
      }
      if (journey.countries.includes(event.code)) break;
      if (journey.countriesToday >= COUNTRIES_PER_DAY) break;
      journey.countries.push(event.code);
      journey.countriesToday++;
      journey.points += POINTS.country;
      break;
    case 'task':
      task(event.id);
      break;
    case 'checkin':
      journey.points += Math.max(0, Math.round(event.points));
      event.badges.filter((id) => HERE_BADGES.includes(id as never)).forEach(badge);
      break;
    case 'secret':
      if (!SECRETS.includes(event.id) || journey.badges.includes(event.id)) break;
      badge(event.id);
      secret = event.id;
      break;
    case 'place': {
      if (journey.areaDay !== day) {
        journey.areaDay = day;
        journey.areasToday = 0;
      }
      const area = `${Math.floor(event.lat / AREA_STEP)},${Math.floor(event.lng / AREA_STEP)}`;
      if (!journey.areas.includes(area) && journey.areasToday < AREAS_PER_DAY) {
        journey.areas = [...journey.areas, area].slice(-MAX_AREAS);
        journey.areasToday++;
        journey.points += POINTS.area;
      }
      const continent = continentOf(event.forecast.timezone, event.lat, event.lng);
      if (continent && !journey.continents.includes(continent)) {
        journey.continents.push(continent);
        journey.points += POINTS.continent;
      }
      const found = badgesFor(event.forecast);
      found.forEach(badge);
      if (found.includes('polarNight')) journey.polarNightDay = day;
      if (found.includes('midnightSun')) journey.midnightSunDay = day;
      break;
    }
    case 'sea':
      if (event.waves >= HARD_LIMITS.monsterWaves) badge('monsterWaves');
      break;
  }

  // Both on the same day: one in each hemisphere (also after a sync).
  if (journey.polarNightDay === day && journey.midnightSunDay === day) badge('polarOpposites');
  gameBadges().forEach(badge);
  doneAlready().forEach(task);
  const after = levelIndex(journey);
  journey.reached = Math.max(journey.reached, after);
  // The level reached is saved by name, so a longer ladder keeps it.
  const { reached, ...rest } = journey;
  writeStored(JOURNEY_KEY, { ...rest, reachedId: LEVELS[reached].id });
  const news: AwardNews[] = [];
  if (secret) news.push(`secret:${secret}`);
  news.push(...hardFound.map((id) => `badge:${id}` as const));
  if (after > before) news.push('level-up');
  else if (welcomeBack) news.push('welcome-back');
  else if (firstVisit) news.push('first-visit');
  return news;
}
