// The stars and constellations for the camera view (camera.ts): where
// each one is in the sky (height and compass direction) for a place and a
// moment, from the catalogue in stars-data.ts (names in `language`). The same maths as the sun
// and moon (weather/solar.ts). Positions are for the year 2000: the sky
// has shifted ~0.4° since, far less than a phone's compass can tell.

import type { Language } from '../i18n';
import { siderealDegrees, skyPlace, type SkyPlace } from '../weather/solar';
import { FIGURES, STAR_NAMES, STARS } from './stars-data';

const RAD = Math.PI / 180;
const LANGUAGES: Language[] = ['en', 'fi', 'sv', 'nb'];

/** Height and direction of a point on the sky (degrees, J2000). */
export function starPlace(
  rightAscension: number,
  declination: number,
  lat: number,
  lng: number,
  utcMs: number,
): SkyPlace {
  return skyPlace(
    (siderealDegrees(utcMs) + lng - rightAscension) * RAD,
    lat * RAD,
    declination * RAD,
  );
}

export interface SkyStar extends SkyPlace {
  /** Brightness: lower is brighter (Sirius −1.5, faint ones 3.5). */
  magnitude: number;
  /** Only the brightest and best-known have one. */
  name?: string;
}

export interface SkyFigure {
  name: string;
  /** Each stroke of the figure, point by point. */
  strokes: SkyPlace[][];
  /** Where to write its name: the middle of its points. */
  centre: SkyPlace;
}

function nameIn(names: readonly string[], language: Language): string {
  return names[LANGUAGES.indexOf(language)] ?? names[0];
}

/** The stars above the horizon (or just below it), brightest first. */
export function starsAt(lat: number, lng: number, utcMs: number, language: Language): SkyStar[] {
  const names = new Map(STAR_NAMES.map(([index, ...rest]) => [index, nameIn(rest, language)]));
  const stars: SkyStar[] = [];
  for (let i = 0; i < STARS.length; i += 3) {
    const place = starPlace(STARS[i] / 10, STARS[i + 1] / 10, lat, lng, utcMs);
    if (place.altitude < -2) continue;
    stars.push({ ...place, magnitude: STARS[i + 2] / 10, name: names.get(i / 3) });
  }
  return stars;
}

/** The constellations with at least one point above the horizon. */
export function figuresAt(
  lat: number,
  lng: number,
  utcMs: number,
  language: Language,
): SkyFigure[] {
  const figures: SkyFigure[] = [];
  for (const [names, strokes] of FIGURES) {
    const placed = strokes.map((stroke) => {
      const points: SkyPlace[] = [];
      for (let i = 0; i < stroke.length; i += 2) {
        points.push(starPlace(stroke[i] / 10, stroke[i + 1] / 10, lat, lng, utcMs));
      }
      return points;
    });
    const all = placed.flat();
    if (!all.some((point) => point.altitude > 0)) continue;
    figures.push({ name: nameIn(names, language), strokes: placed, centre: middle(all) });
  }
  return figures;
}

/** The middle of points on the sky (their average direction). */
function middle(points: SkyPlace[]): SkyPlace {
  let east = 0;
  let north = 0;
  let up = 0;
  for (const { altitude, azimuth } of points) {
    const a = altitude * RAD;
    const z = azimuth * RAD;
    east += Math.cos(a) * Math.sin(z);
    north += Math.cos(a) * Math.cos(z);
    up += Math.sin(a);
  }
  const length = Math.hypot(east, north, up) || 1;
  return {
    altitude: Math.asin(up / length) / RAD,
    azimuth: (((Math.atan2(east, north) / RAD) % 360) + 360) % 360,
  };
}
