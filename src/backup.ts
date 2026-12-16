// "Move to another device" in Settings (loaded with the Settings code):
// export everything the app keeps on this device to a small JSON file
// (the share sheet: AirDrop, Save to Files…; else a download), and import
// such a file on another device. No server: the file goes only where the
// user sends it. Caches (saved forecasts, the weather symbols' cache) are
// left out. Importing replaces this device's items with the file's,
// except the level and the squares, which are combined (the higher totals,
// both sets of squares), so nothing earned is lost either way.

import { LEVELS } from './journey/levels';
import { KIND_OF, KINDS } from './journey/squares';
import { readStored, writeStored } from './storage';
import { allStored } from './storage-more';

const APP = 'weatherpin';
const VERSION = 1;
/** Plenty for 50,000 squares and the rest. */
export const MAX_FILE_BYTES = 2 * 1024 * 1024;

/** What a backup holds: the user's own data and choices, not caches. */
export const KEYS = [
  'favourites',
  'start-place',
  'opens-to',
  'units',
  'language',
  'theme',
  'skin',
  'rain-radar',
  'weather-layer',
  'folded-sections',
  'journey',
  'squares',
  'quiz',
  'where',
  'balloon',
  'drift',
  'slalom',
  'advent',
  // The daily drift's random player id and nickname: one driver on all of
  // a user's devices (else another device's nickname reads "taken").
  'daily-drift',
];

interface Backup {
  app: typeof APP;
  version: number;
  saved: Record<string, unknown>;
}

/** This device's date, "2026-11-29", for the file name. */
function today(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function backupFile(): File {
  const all = allStored();
  const saved: Record<string, unknown> = {};
  for (const key of KEYS) if (key in all) saved[key] = all[key];
  const backup: Backup = { app: APP, version: VERSION, saved };
  return new File([JSON.stringify(backup)], `weatherpin-backup-${today()}.json`, {
    type: 'application/json',
  });
}

/** Hands the file over: the share sheet where it takes files, else a download. */
export async function exportBackup(): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const file = backupFile();
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

/** The backup in a file's text, or undefined when it isn't one. */
export function readBackup(text: string): Record<string, unknown> | undefined {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return undefined;
  }
  const backup = data as Partial<Backup> | null;
  if (!backup || backup.app !== APP || backup.version !== VERSION) return undefined;
  if (!backup.saved || typeof backup.saved !== 'object' || Array.isArray(backup.saved))
    return undefined;
  // Only the known items; each is checked again by its own code when read.
  const saved: Record<string, unknown> = {};
  for (const key of KEYS) {
    const value = (backup.saved as Record<string, unknown>)[key];
    if (value !== undefined && value !== null) saved[key] = value;
  }
  return saved;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
const number = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
const levelOf = (value: unknown) => LEVELS.findIndex((level) => level.id === value);

/** Two levels' saves as one: the higher numbers, everything from both lists. */
export function mergeJourney(here: unknown, file: unknown): unknown {
  if (!isObject(file)) return here;
  if (!isObject(here)) return file;
  const merged: Record<string, unknown> = { ...here, ...file };
  for (const key of ['points', 'daysUsed', 'streak']) {
    merged[key] = Math.max(number(here[key]), number(file[key]));
  }
  for (const key of ['badges', 'tasks', 'areas', 'countries', 'continents']) {
    merged[key] = [...new Set([...strings(here[key]), ...strings(file[key])])];
  }
  merged.reachedId =
    levelOf(here.reachedId) >= levelOf(file.reachedId) ? here.reachedId : file.reachedId;
  // The later "last day of use", and of a polar night and a midnight sun
  // seen (both on one day earn a badge; dates sort as text).
  for (const key of ['day', 'polarNightDay', 'midnightSunDay']) {
    const days = [here[key], file[key]].filter((d): d is string => typeof d === 'string').sort();
    if (days.length) merged[key] = days[days.length - 1];
  }
  return merged;
}

/** Both devices' squares; the harsher weather where both have one. */
export function mergeSquares(here: unknown, file: unknown): unknown {
  const squaresOf = (value: unknown) =>
    isObject(value) && isObject(value.squares) ? (value.squares as Record<string, unknown>) : {};
  const merged: Record<string, string> = {};
  for (const source of [squaresOf(here), squaresOf(file)]) {
    for (const [id, letter] of Object.entries(source)) {
      if (typeof letter !== 'string' || !KIND_OF[letter]) continue;
      const before = merged[id];
      if (!before || KINDS.indexOf(KIND_OF[letter]) > KINDS.indexOf(KIND_OF[before]))
        merged[id] = letter;
    }
  }
  return { version: 1, squares: merged };
}

/** Writes the backup's items on this device; false if the browser wouldn't save them. */
export function importBackup(saved: Record<string, unknown>): boolean {
  let ok = true;
  for (const [key, value] of Object.entries(saved)) {
    let item = value;
    if (key === 'journey') item = mergeJourney(readStored(key), value);
    if (key === 'squares') item = mergeSquares(readStored(key), value);
    ok = writeStored(key, item) && ok;
  }
  return ok;
}
