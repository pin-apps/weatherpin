// "📸 Share my squares" (the levels card): a 1080×1080 picture of the
// squares checked into, on an OpenStreetMap background, coloured by their
// harshest weather, with the count, points and been-there badges. A few
// standard tiles for one press (OSM's usage policy; they send CORS headers,
// so the canvas can be saved), credited on the picture. Without tiles
// (offline) the squares stand on a plain background. To the share sheet or
// downloaded (share-picture.ts). Loaded on demand.

import { sharePicture } from '../share-picture';
import { savedJourney } from './award';
import { KIND_COLOUR } from './squares-layer';
import { HERE_BADGES, squareBounds, type Bounds } from './squares';
import { savedSquares } from './squares-store';
import { counted, journeyText, type TextName } from './texts';

const SIZE = 1080;
const TILE = 256;
const MAX_ZOOM = 16;
/** The map box on the picture. */
const BOX = { x: 40, y: 230, width: 1000, height: 700 };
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

/** The squares' extent, at least ~3 km across so one square has some map around it. */
function extent(shapes: { b: Bounds }[]): Bounds {
  const south = Math.min(...shapes.map((s) => s.b.south));
  const north = Math.max(...shapes.map((s) => s.b.north));
  const west = Math.min(...shapes.map((s) => s.b.west));
  const east = Math.max(...shapes.map((s) => s.b.east));
  const pad = 0.015;
  return { south: south - pad, north: north + pad, west: west - pad * 2, east: east + pad * 2 };
}

export async function drawSquaresPicture(): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, SIZE);
  sky.addColorStop(0, '#16324a');
  sky.addColorStop(1, '#0c1a26');
  g.fillStyle = sky;
  g.fillRect(0, 0, SIZE, SIZE);

  const squares = savedSquares();
  const journey = savedJourney();
  g.fillStyle = '#ffffff';
  g.font = 'bold 72px system-ui, sans-serif';
  g.fillText(`📍 ${journeyText('hereTitle')}`, 40, 120);
  g.fillStyle = '#bcd3e3';
  g.font = '38px system-ui, sans-serif';
  g.fillText(
    journeyText('squaresPicture', {
      squares: counted('squaresPlain', 'squaresPlainOne', squares.size),
      points: counted('points', 'pointsOne', journey.points, 'points'),
    }),
    40,
    185,
  );

  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(BOX.x, BOX.y, BOX.width, BOX.height);
  const shapes = [...squares].flatMap(([id, kind]) => {
    const b = squareBounds(id);
    return b ? [{ b, kind }] : [];
  });
  if (shapes.length > 0) {
    const area = extent(shapes);
    // The closest zoom where every square fits in the box.
    let zoom = MAX_ZOOM;
    for (; zoom > 1; zoom--) {
      const nw = project(area.north, area.west, zoom);
      const se = project(area.south, area.east, zoom);
      if (se.x - nw.x <= BOX.width && se.y - nw.y <= BOX.height) break;
    }
    const nw = project(area.north, area.west, zoom);
    const se = project(area.south, area.east, zoom);
    // The box's top-left corner in world pixels, the squares in the middle.
    const left = (nw.x + se.x) / 2 - BOX.width / 2;
    const top = (nw.y + se.y) / 2 - BOX.height / 2;

    g.save();
    g.beginPath();
    g.rect(BOX.x, BOX.y, BOX.width, BOX.height);
    g.clip();
    const tiles: Promise<void>[] = [];
    const count = 2 ** zoom;
    for (let ty = Math.floor(top / TILE); ty * TILE < top + BOX.height; ty++) {
      if (ty < 0 || ty >= count) continue;
      for (let tx = Math.floor(left / TILE); tx * TILE < left + BOX.width; tx++) {
        const wrapped = ((tx % count) + count) % count;
        const x = BOX.x + tx * TILE - left;
        const y = BOX.y + ty * TILE - top;
        tiles.push(
          loadTile(zoom, wrapped, ty).then((image) => {
            if (image) g.drawImage(image, x, y, TILE, TILE);
          }),
        );
      }
    }
    await Promise.all(tiles);
    for (const { b, kind } of shapes) {
      const a = project(b.north, b.west, zoom);
      const c = project(b.south, b.east, zoom);
      const x = BOX.x + a.x - left;
      const y = BOX.y + a.y - top;
      const w = Math.max(c.x - a.x, 4);
      const h = Math.max(c.y - a.y, 4);
      g.globalAlpha = 0.55;
      g.fillStyle = KIND_COLOUR[kind];
      g.fillRect(x, y, w, h);
      g.globalAlpha = 1;
      g.strokeStyle = KIND_COLOUR[kind];
      g.lineWidth = 2;
      g.strokeRect(x, y, w, h);
    }
    g.restore();
    // The map's credit (OSM's licence), on the map's corner.
    g.font = '22px system-ui, sans-serif';
    const credit = '© OpenStreetMap contributors';
    const width = g.measureText(credit).width;
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(BOX.x + BOX.width - width - 16, BOX.y + BOX.height - 32, width + 16, 32);
    g.fillStyle = '#1b2a36';
    g.fillText(credit, BOX.x + BOX.width - width - 8, BOX.y + BOX.height - 9);
  }

  // The been-there badges under the map, in two columns.
  g.font = '30px system-ui, sans-serif';
  g.fillStyle = '#ffffff';
  HERE_BADGES.filter((badge) => journey.badges.includes(badge))
    .slice(0, 4)
    .forEach((id, i) => {
      g.fillText(
        `🏅 ${journeyText(id as TextName)}`,
        40 + (i % 2) * 500,
        985 + Math.floor(i / 2) * 42,
        470,
      );
    });
  g.fillStyle = '#8fb0c6';
  g.font = '28px system-ui, sans-serif';
  g.textAlign = 'right';
  g.fillText('weatherpin.app', SIZE - 40, 1062);
  return canvas;
}

export async function shareSquares(say: (text: string) => void): Promise<void> {
  const canvas = await drawSquaresPicture();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  await sharePicture(blob, 'weatherpin-my-squares.png', journeyText('hereTitle'), say);
}
