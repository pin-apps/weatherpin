// "My squares" in the map layers menu: the 1 km squares checked into with
// "I was here" (squares.ts), coloured by the harshest weather met there.
// Drawn on a canvas from what's saved on the device: no requests. Loaded
// when first turned on (main.ts); not kept on between visits.

import L from 'leaflet';
import { squareBounds, type Kind } from './squares';
import { onStoredChange } from '../storage';
import { savedSquares } from './squares-store';

/** Colours that read on both the light and the dark map. */
export const KIND_COLOUR: Record<Kind, string> = {
  clear: '#4f9fd6',
  fog: '#8c8ca6',
  rain: '#1f5fbf',
  snow: '#7fc4e8',
  windy: '#2fa39a',
  hot: '#e8913a',
  cold: '#7b5fc7',
  gale: '#167a6e',
  snowstorm: '#3b8fd9',
  thunder: '#d6a51f',
};
/** Squares drawn at once: plenty for any view, light for a phone. */
const MAX_DRAWN = 5000;

/** Draws the saved squares that fall in `view` into `group` (also the check-in card's map). */
export function drawSquares(group: L.LayerGroup, renderer: L.Renderer, view: L.LatLngBounds) {
  group.clearLayers();
  let drawn = 0;
  for (const [id, kind] of savedSquares()) {
    const b = squareBounds(id);
    if (
      !b ||
      !view.intersects([
        [b.south, b.west],
        [b.north, b.east],
      ])
    )
      continue;
    L.rectangle(
      [
        [b.south, b.west],
        [b.north, b.east],
      ],
      {
        renderer,
        interactive: false,
        weight: 1,
        color: KIND_COLOUR[kind],
        fillColor: KIND_COLOUR[kind],
        fillOpacity: 0.45,
      },
    ).addTo(group);
    if (++drawn >= MAX_DRAWN) break;
  }
}

export interface SquaresLayer {
  toggle(): void;
}

export function setUpSquaresLayer(map: L.Map, button: HTMLButtonElement): SquaresLayer {
  const renderer = L.canvas({ padding: 0.2 });
  const group = L.layerGroup();
  let on = false;

  function draw() {
    drawSquares(group, renderer, map.getBounds().pad(0.2));
  }

  function set(value: boolean) {
    on = value;
    button.setAttribute('aria-pressed', String(on));
    if (on) {
      draw();
      group.addTo(map);
      map.on('moveend', draw);
    } else {
      map.off('moveend', draw);
      group.remove();
    }
  }

  // Deleted (or added) elsewhere: drawn again at once.
  const redraw = () => {
    if (on) draw();
  };
  onStoredChange('squares', redraw);
  window.addEventListener('weatherpin:stored', redraw);
  return { toggle: () => set(!on) };
}
