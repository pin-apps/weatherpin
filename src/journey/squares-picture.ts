// "📸 Share my squares" (the levels card): a 1080×1080 picture of the
// squares checked into, coloured by their harshest weather, with the count,
// points and been-there badges. No coordinates or place names on it. To the
// share sheet or downloaded (share-picture.ts). Loaded on demand.

import { sharePicture } from '../share-picture';
import { savedJourney } from './award';
import { KIND_COLOUR } from './squares-layer';
import { HERE_BADGES, squareBounds } from './squares';
import { savedSquares } from './squares-store';
import { counted, journeyText, type TextName } from './texts';

const SIZE = 1080;

export function drawSquaresPicture(): HTMLCanvasElement {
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
  g.fillText(`📍 ${journeyText('hereTitle')}`, 70, 130);
  g.fillStyle = '#bcd3e3';
  g.font = '38px system-ui, sans-serif';
  g.fillText(
    journeyText('squaresPicture', {
      squares: counted('squaresPlain', 'squaresPlainOne', squares.size),
      points: counted('points', 'pointsOne', journey.points, 'points'),
    }),
    70,
    195,
  );

  // The squares fitted into the box, north up; kilometres the same both ways.
  const box = { x: 70, y: 250, size: 700 };
  g.fillStyle = 'rgba(255,255,255,0.06)';
  g.fillRect(box.x, box.y, box.size, box.size);
  const shapes = [...squares].flatMap(([id, kind]) => {
    const b = squareBounds(id);
    return b ? [{ b, kind }] : [];
  });
  if (shapes.length > 0) {
    const south = Math.min(...shapes.map((s) => s.b.south));
    const north = Math.max(...shapes.map((s) => s.b.north));
    const west = Math.min(...shapes.map((s) => s.b.west));
    const east = Math.max(...shapes.map((s) => s.b.east));
    const xScale = Math.cos(((south + north) / 2) * (Math.PI / 180));
    const span = Math.max(north - south, (east - west) * xScale, 0.05);
    const px = (box.size - 40) / span;
    const left = box.x + box.size / 2 - ((east - west) * xScale * px) / 2;
    const top = box.y + box.size / 2 - ((north - south) * px) / 2;
    for (const { b, kind } of shapes) {
      g.fillStyle = KIND_COLOUR[kind];
      g.fillRect(
        left + (b.west - west) * xScale * px,
        top + (north - b.north) * px,
        Math.max((b.east - b.west) * xScale * px - 1, 3),
        Math.max((b.north - b.south) * px - 1, 3),
      );
    }
  }

  g.font = '32px system-ui, sans-serif';
  g.fillStyle = '#ffffff';
  let y = 290;
  for (const id of HERE_BADGES.filter((badge) => journey.badges.includes(badge))) {
    g.fillText(`🏅 ${journeyText(id as TextName)}`, 800, y, 250);
    y += 52;
  }
  g.fillStyle = '#8fb0c6';
  g.font = '30px system-ui, sans-serif';
  g.fillText('weatherpin.app', 70, 1030);
  return canvas;
}

export async function shareSquares(say: (text: string) => void): Promise<void> {
  const canvas = drawSquaresPicture();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;
  await sharePicture(blob, 'weatherpin-my-squares.png', journeyText('hereTitle'), say);
}
