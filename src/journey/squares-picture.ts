// "📸 Share my squares" (the levels card): the squares checked into on an
// OpenStreetMap map, drawn like the level card (postcard.ts,
// drawSquaresCard): the sky of the place shown, the count and points, the
// been-there badges. No coordinates or names on it. A few standard tiles
// for one press (OSM's usage policy; they send CORS headers, so the
// picture can be saved); without them (offline) a plain map colour. To the
// share sheet or downloaded (share-picture.ts). Loaded on demand.

import { sharePicture } from '../share-picture';
import type { Forecast } from '../weather/api';
import { savedJourney } from './award';
import { LEVELS, levelIndex } from './levels';
import { KIND_COLOUR } from './squares-layer';
import {
  HERE_BADGES,
  MULTIPLIER,
  SQUARE_POINTS,
  squareAt,
  squareBounds,
  type Bounds,
} from './squares';
import { savedSquares } from './squares-store';
import { counted, journeyText, levelName, type TextName } from './texts';

const TILE = 256;
const MAX_ZOOM = 16;
const TILE_TIMEOUT_MS = 8000;

/** Web Mercator pixels at `zoom`. */
function project(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = TILE * 2 ** zoom;
  const sin = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function loadTile(z: number, x: number, y: number): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(undefined), TILE_TIMEOUT_MS);
    image.onload = () => {
      window.clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      window.clearTimeout(timer);
      resolve(undefined);
    };
    image.src = `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
  });
}

/** The squares' extent, with a few km around, so one square has some map. */
function extent(all: Bounds[]): Bounds {
  const pad = 0.015;
  return {
    south: Math.min(...all.map((b) => b.south)) - pad,
    north: Math.max(...all.map((b) => b.north)) + pad,
    west: Math.min(...all.map((b) => b.west)) - pad * 2,
    east: Math.max(...all.map((b) => b.east)) + pad * 2,
  };
}

/**
 * "12 squares: 36 points" and "⛈️ Storm: 413 points in total": the squares'
 * own share apart from the level's points (days of use, places, badges…), so
 * a big total doesn't read as one check-in's. Each square's points are 3 × its
 * weather's multiplier (top-ups add up to that).
 */
export function squaresTally(): { squares: string; total: string } {
  const all = [...savedSquares().values()];
  const points = all.reduce((sum, kind) => sum + SQUARE_POINTS * MULTIPLIER[kind], 0);
  const journey = savedJourney();
  const level = LEVELS[levelIndex(journey)];
  return {
    squares: journeyText('squaresTally', {
      squares: counted('squaresPlain', 'squaresPlainOne', all.length),
      points: counted('points', 'pointsOne', points, 'points'),
    }),
    total: journeyText('levelTotal', {
      level: `${level.emoji} ${levelName(level.id)}`,
      points: counted('points', 'pointsOne', journey.points, 'points'),
    }),
  };
}

/** One check-in's picture: its square outlined, the map close around it. */
export interface Focus {
  lat: number;
  lng: number;
  heading: string;
  summary: string;
  /** The weather then, under the summary. */
  line: string;
}

export async function drawSquaresPicture(forecast?: Forecast, focus?: Focus): Promise<Blob> {
  const { drawSquaresCard, SQUARES_MAP: box } = await import('../postcard');
  const squares = [...savedSquares()].flatMap(([id, kind]) => {
    const b = squareBounds(id);
    return b ? [{ b, kind }] : [];
  });
  const journey = savedJourney();
  const tiles: { image: HTMLImageElement; x: number; y: number }[] = [];
  const shapes: { x: number; y: number; width: number; height: number; colour: string }[] = [];
  const focusSquare = focus && squareBounds(squareAt(focus.lat, focus.lng));
  let highlight: { x: number; y: number; width: number; height: number } | undefined;

  if (squares.length > 0 || focusSquare) {
    const area = extent(focusSquare ? [focusSquare] : squares.map((s) => s.b));
    // The closest zoom where every square fits in the box.
    let zoom = MAX_ZOOM;
    for (; zoom > 1; zoom--) {
      const nw = project(area.north, area.west, zoom);
      const se = project(area.south, area.east, zoom);
      if (se.x - nw.x <= box.width && se.y - nw.y <= box.height) break;
    }
    const nw = project(area.north, area.west, zoom);
    const se = project(area.south, area.east, zoom);
    // The box's top-left corner in world pixels, the squares in the middle.
    const left = (nw.x + se.x) / 2 - box.width / 2;
    const top = (nw.y + se.y) / 2 - box.height / 2;
    const count = 2 ** zoom;
    const loads: Promise<void>[] = [];
    for (let ty = Math.floor(top / TILE); ty * TILE < top + box.height; ty++) {
      if (ty < 0 || ty >= count) continue;
      for (let tx = Math.floor(left / TILE); tx * TILE < left + box.width; tx++) {
        const x = tx * TILE - left;
        const y = ty * TILE - top;
        loads.push(
          loadTile(zoom, ((tx % count) + count) % count, ty).then((image) => {
            if (image) tiles.push({ image, x, y });
          }),
        );
      }
    }
    await Promise.all(loads);
    const place = (b: Bounds) => {
      const a = project(b.north, b.west, zoom);
      const c = project(b.south, b.east, zoom);
      return {
        x: a.x - left,
        y: a.y - top,
        width: Math.max(c.x - a.x, 4),
        height: Math.max(c.y - a.y, 4),
      };
    };
    for (const { b, kind } of squares) {
      const shape = place(b);
      // Only those on the map (a check-in's picture shows its neighbourhood).
      if (
        shape.x > box.width ||
        shape.y > box.height ||
        shape.x + shape.width < 0 ||
        shape.y + shape.height < 0
      )
        continue;
      shapes.push({ ...shape, colour: KIND_COLOUR[kind] });
    }
    if (focusSquare) highlight = place(focusSquare);
  }

  const badges = HERE_BADGES.filter((id) => journey.badges.includes(id)).map((id) =>
    journeyText(id as TextName),
  );
  const tally = squaresTally();
  if (focus)
    return drawSquaresCard({
      heading: focus.heading,
      summary: focus.summary,
      lines: [focus.line, `${tally.squares} · ${tally.total}`],
      tiles,
      squares: shapes,
      highlight,
      forecast,
    });
  return drawSquaresCard({
    heading: journeyText('squaresHeading'),
    summary: tally.squares,
    lines: [tally.total, badges.length > 0 ? `🏅 ${badges.join(' · ')}` : ''],
    tiles,
    squares: shapes,
    forecast,
  });
}

export async function shareSquares(
  say: (text: string) => void,
  forecast?: Forecast,
  focus?: Focus,
): Promise<void> {
  let picture: Blob;
  try {
    picture = await drawSquaresPicture(forecast, focus);
  } catch {
    say(journeyText('pictureFailed'));
    return;
  }
  const name = focus ? 'weatherpin-i-was-here.png' : 'weatherpin-my-squares.png';
  await sharePicture(picture, name, focus?.heading ?? journeyText('squaresHeading'), say);
}
