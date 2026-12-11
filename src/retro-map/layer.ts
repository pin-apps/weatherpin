// The 1980s skin's map (see paint.ts): while that skin is on, the
// OpenStreetMap layer is swapped for the same tiles repainted as a game map.
// Same tiles, same positions, so a tap still picks the right place; no
// extra requests (a tile loads once, with CORS, which OSM allows). Loaded
// right after start-up by main.ts; the swap follows the skin as it changes.
import L from 'leaflet';
import { COLUMNS, ROWS, repaint } from './paint';

const OSM_URL = 'https://tile.openstreetmap.org/';

const RetroTiles: new (url: string, options: L.TileLayerOptions) => L.TileLayer =
  L.TileLayer.extend({
    createTile(this: L.TileLayer, coords: L.Coords, done: L.DoneCallback): HTMLElement {
      const tile = document.createElement('canvas');
      tile.width = tile.height = 256;
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => {
        // Shrink (the browser averages), repaint, then blow up without
        // smoothing: hard-edged blocks.
        const small = document.createElement('canvas');
        small.width = COLUMNS;
        small.height = ROWS;
        const shrunk = small.getContext('2d', { willReadFrequently: true })!;
        shrunk.drawImage(image, 0, 0, COLUMNS, ROWS);
        const pixels = shrunk.getImageData(0, 0, COLUMNS, ROWS);
        repaint(pixels.data, coords.z);
        shrunk.putImageData(pixels, 0, 0);
        const big = tile.getContext('2d')!;
        big.imageSmoothingEnabled = false;
        big.drawImage(small, 0, 0, 256, 256);
        done(undefined, tile);
      };
      image.onerror = () => done(new Error('Tile not loaded'), tile);
      image.src = this.getTileUrl(coords);
      return tile;
    },
  });

function osmLayer(map: L.Map): L.TileLayer | undefined {
  let found: L.TileLayer | undefined;
  map.eachLayer((layer) => {
    const url = (layer as L.Layer & { _url?: unknown })._url;
    if (layer instanceof L.TileLayer && typeof url === 'string' && url.startsWith(OSM_URL)) {
      found = layer;
    }
  });
  return found;
}

/** Shows the repainted map while the 1980s skin is on, the real one otherwise. */
export function followSkin(map: L.Map): void {
  const osm = osmLayer(map);
  if (!osm) return;
  const retro: L.TileLayer = new RetroTiles(`${OSM_URL}{z}/{x}/{y}.png`, osm.options);
  const root = document.documentElement;
  const update = () => {
    const on = root.dataset.skin === 'eighties';
    if (on && !map.hasLayer(retro)) {
      map.removeLayer(osm);
      retro.addTo(map);
    } else if (!on && !map.hasLayer(osm)) {
      map.removeLayer(retro);
      osm.addTo(map);
    }
  };
  new MutationObserver(update).observe(root, { attributeFilter: ['data-skin'] });
  update();
}
