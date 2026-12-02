// Where things in the sky land on the screen in the camera view: from the
// phone's orientation (the browser's deviceorientation angles, with alpha
// measured from north) to screen points, and back. Pure maths, no page;
// tested in tests/sky-camera.spec.ts.
//
// Frames: the phone's own (x to the right of the screen, y up it, z out of
// the screen towards you; the back camera looks along −z) and the earth's
// (east, north, up). The browser's angles turn one into the other: first
// alpha about z, then beta about x, then gamma about y (W3C).

import type { SkyPlace } from '../weather/solar';

const RAD = Math.PI / 180;

export interface Orientation {
  /** Degrees; 0 when the phone's top points north, growing anticlockwise. */
  alpha: number;
  /** Degrees; front to back tilt (90 = held upright). */
  beta: number;
  /** Degrees; left to right tilt. */
  gamma: number;
}

/** 3×3 matrix, row by row: phone frame → earth frame. */
export type Matrix = readonly number[];

export function rotation({ alpha, beta, gamma }: Orientation): Matrix {
  const [ca, sa] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD)];
  const [cb, sb] = [Math.cos(beta * RAD), Math.sin(beta * RAD)];
  const [cg, sg] = [Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  return [
    ca * cg - sa * sb * sg,
    -sa * cb,
    ca * sg + sa * sb * cg,
    sa * cg + ca * sb * sg,
    ca * cb,
    sa * sg - ca * sb * cg,
    -cb * sg,
    sb,
    cb * cg,
  ];
}

/** A direction on the sky as an earth vector (east, north, up). */
function earthVector({ altitude, azimuth }: SkyPlace): [number, number, number] {
  const a = altitude * RAD;
  const z = azimuth * RAD;
  return [Math.cos(a) * Math.sin(z), Math.cos(a) * Math.cos(z), Math.sin(a)];
}

function skyPlaceOf([east, north, up]: readonly number[]): SkyPlace {
  const length = Math.hypot(east, north, up) || 1;
  return {
    altitude: Math.asin(Math.max(-1, Math.min(1, up / length))) / RAD,
    azimuth: (((Math.atan2(east, north) / RAD) % 360) + 360) % 360,
  };
}

/**
 * Screen pixels per unit of tangent: the camera view's zoom, from how much
 * of the sky the screen's long side shows (a phone camera: ~60°).
 */
export function focalLength(width: number, height: number, longSideDegrees = 60): number {
  return Math.max(width, height) / 2 / Math.tan((longSideDegrees / 2) * RAD);
}

/**
 * Where `place` lands on the screen, in pixels from its centre (x right,
 * y down), or null when it's behind the camera. `screenAngle` is the
 * page's rotation (screen.orientation.angle: 90 held sideways to the left).
 */
export function toScreen(
  place: SkyPlace,
  matrix: Matrix,
  focal: number,
  screenAngle = 0,
): { x: number; y: number } | null {
  const [e, n, u] = earthVector(place);
  // Earth → phone: the matrix turned over (it's a rotation).
  const x = matrix[0] * e + matrix[3] * n + matrix[6] * u;
  const y = matrix[1] * e + matrix[4] * n + matrix[7] * u;
  const z = matrix[2] * e + matrix[5] * n + matrix[8] * u;
  const depth = -z;
  if (depth <= 0.01) return null;
  const px = (focal * x) / depth;
  const py = (focal * y) / depth;
  const angle = screenAngle * RAD;
  // The page turned with the phone (90: its top to the left): the page's
  // right is the phone's −y then, its up the phone's x.
  const right = px * Math.cos(angle) - py * Math.sin(angle);
  const up = px * Math.sin(angle) + py * Math.cos(angle);
  return { x: right, y: -up };
}

/** The sky at a screen point (pixels from the centre, y down). */
export function fromScreen(
  point: { x: number; y: number },
  matrix: Matrix,
  focal: number,
  screenAngle = 0,
): SkyPlace {
  const angle = screenAngle * RAD;
  const right = point.x;
  const up = -point.y;
  // Back from the page's axes to the phone's.
  const px = right * Math.cos(angle) + up * Math.sin(angle);
  const py = -right * Math.sin(angle) + up * Math.cos(angle);
  const phone = [px / focal, py / focal, -1];
  const earth = [0, 1, 2].map(
    (row) =>
      matrix[row * 3] * phone[0] + matrix[row * 3 + 1] * phone[1] + matrix[row * 3 + 2] * phone[2],
  );
  return skyPlaceOf(earth);
}

/** Where the back camera points: the screen's centre on the sky. */
export function viewDirection(matrix: Matrix): SkyPlace {
  return skyPlaceOf([-matrix[2], -matrix[5], -matrix[8]]);
}

/**
 * Alpha from the browser's event: Android's deviceorientationabsolute
 * gives it from north already; iPhone Safari gives a compass heading
 * (clockwise from north) beside an alpha of its own.
 */
export function northAlpha(event: {
  alpha: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
}): number | null {
  if (typeof event.webkitCompassHeading === 'number' && event.webkitCompassHeading >= 0) {
    return (360 - event.webkitCompassHeading) % 360;
  }
  return event.absolute && event.alpha !== null ? event.alpha : null;
}
