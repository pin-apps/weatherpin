// The squares checked into with "I was here" (rules in squares.ts), saved
// on the device only as one letter per square: never sent anywhere.

import { readStored, writeStored } from '../storage';
import { removeStored } from '../storage-more';
import {
  KIND_OF,
  KINDS,
  LETTER,
  MAX_SQUARES,
  MULTIPLIER,
  SQUARE_POINTS,
  squareAt,
  squareBounds,
  weatherKind,
  type Kind,
  type WeatherNow,
} from './squares';

const KEY = 'squares';

/** The saved squares and the harshest weather met in each. */
export function savedSquares(): Map<string, Kind> {
  const saved = readStored(KEY) as { squares?: unknown } | undefined;
  const squares = new Map<string, Kind>();
  if (saved?.squares && typeof saved.squares === 'object') {
    for (const [id, letter] of Object.entries(saved.squares as Record<string, unknown>)) {
      const kind = typeof letter === 'string' ? KIND_OF[letter] : undefined;
      if (kind && squareBounds(id)) squares.set(id, kind);
      if (squares.size >= MAX_SQUARES) break;
    }
  }
  return squares;
}

function save(squares: Map<string, Kind>): boolean {
  const letters: Record<string, string> = {};
  for (const [id, kind] of squares) letters[id] = LETTER[kind];
  return writeStored(KEY, { version: 1, squares: letters });
}

export interface CheckIn {
  square: string;
  kind: Kind;
  points: number;
  /** The square's multiplier before (0 for a new square) and now. */
  from: number;
  to: number;
  /** Squares visited, this one included. */
  count: number;
  /** False when nothing could be saved (blocked or full storage). */
  saved: boolean;
}

/** What checking in here would give, without saving anything. */
export function previewSquare(lat: number, lng: number, weather: WeatherNow): CheckIn {
  const squares = savedSquares();
  const square = squareAt(lat, lng);
  const before = squares.get(square);
  const from = before ? MULTIPLIER[before] : 0;
  const to = Math.max(from, MULTIPLIER[weatherKind(weather)]);
  const full = !before && squares.size >= MAX_SQUARES;
  return {
    square,
    kind: weatherKind(weather),
    points: full ? 0 : SQUARE_POINTS * (to - from),
    from,
    to,
    count: squares.size + (before || full ? 0 : 1),
    saved: !full,
  };
}

/** Checks in at a point in this weather: saves the square and works out the points. */
export function checkIn(lat: number, lng: number, weather: WeatherNow): CheckIn {
  const squares = savedSquares();
  const square = squareAt(lat, lng);
  const kind = weatherKind(weather);
  const before = squares.get(square);
  const from = before ? MULTIPLIER[before] : 0;
  const to = Math.max(from, MULTIPLIER[kind]);
  const full = !before && squares.size >= MAX_SQUARES;
  if (!full && (!before || KINDS.indexOf(kind) > KINDS.indexOf(before))) squares.set(square, kind);
  const saved = !full && save(squares);
  return {
    square,
    kind,
    points: saved ? SQUARE_POINTS * (to - from) : 0,
    from,
    to,
    count: squares.size,
    saved,
  };
}

/**
 * "Delete my squares" (levels card, Settings): asks first, then removes the
 * squares only. Points, badges and the level stay (levels never go down).
 * True when they were deleted.
 */
export function deleteSquares(confirmText: string): boolean {
  if (!window.confirm(confirmText)) return false;
  return removeStored(KEY);
}
