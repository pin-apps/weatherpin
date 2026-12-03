// Magnetic declination: how far a compass's north is from true north,
// from NOAA's World Magnetic Model 2025 (public domain; good for
// 2025–2029, then the field has moved enough to want the next model).
// Phones' compasses point to magnetic north (iPhone Safari's heading and
// Android's absolute orientation alike); the stars need true north. In
// southern Finland the difference is ~11°, in Oslo ~5°.

const RAD = Math.PI / 180;
const MAX_DEGREE = 12;
const EPOCH = 2025;
/** The model's reference radius (km) and the WGS 84 ellipsoid. */
const MODEL_RADIUS = 6371.2;
const EARTH_A = 6378.137;
const FLATTENING = 1 / 298.257223563;
const E2 = FLATTENING * (2 - FLATTENING);

// For each degree n = 1…12 and order m = 0…n: g, h (nT) and their yearly
// change (nT/year), as in the model's coefficient file.
// prettier-ignore
const COEFFICIENTS = [
  -29351.8, 0, 12, 0,
  -1410.8, 4545.4, 9.7, -21.5,
  -2556.6, 0, -11.6, 0,
  2951.1, -3133.6, -5.2, -27.7,
  1649.3, -815.1, -8, -12.1,
  1361, 0, -1.3, 0,
  -2404.1, -56.6, -4.2, 4,
  1243.8, 237.5, 0.4, -0.3,
  453.6, -549.5, -15.6, -4.1,
  895, 0, -1.6, 0,
  799.5, 278.6, -2.4, -1.1,
  55.7, -133.9, -6, 4.1,
  -281.1, 212, 5.6, 1.6,
  12.1, -375.6, -7, -4.4,
  -233.2, 0, 0.6, 0,
  368.9, 45.4, 1.4, -0.5,
  187.2, 220.2, 0, 2.2,
  -138.7, -122.9, 0.6, 0.4,
  -142, 43, 2.2, 1.7,
  20.9, 106.1, 0.9, 1.9,
  64.4, 0, -0.2, 0,
  63.8, -18.4, -0.4, 0.3,
  76.9, 16.8, 0.9, -1.6,
  -115.7, 48.8, 1.2, -0.4,
  -40.9, -59.8, -0.9, 0.9,
  14.9, 10.9, 0.3, 0.7,
  -60.7, 72.7, 0.9, 0.9,
  79.5, 0, 0, 0,
  -77, -48.9, -0.1, 0.6,
  -8.8, -14.4, -0.1, 0.5,
  59.3, -1, 0.5, -0.8,
  15.8, 23.4, -0.1, 0,
  2.5, -7.4, -0.8, -1,
  -11.1, -25.1, -0.8, 0.6,
  14.2, -2.3, 0.8, -0.2,
  23.2, 0, -0.1, 0,
  10.8, 7.1, 0.2, -0.2,
  -17.5, -12.6, 0, 0.5,
  2, 11.4, 0.5, -0.4,
  -21.7, -9.7, -0.1, 0.4,
  16.9, 12.7, 0.3, -0.5,
  15, 0.7, 0.2, -0.6,
  -16.8, -5.2, 0, 0.3,
  0.9, 3.9, 0.2, 0.2,
  4.6, 0, 0, 0,
  7.8, -24.8, -0.1, -0.3,
  3, 12.2, 0.1, 0.3,
  -0.2, 8.3, 0.3, -0.3,
  -2.5, -3.3, -0.3, 0.3,
  -13.1, -5.2, 0, 0.2,
  2.4, 7.2, 0.3, -0.1,
  8.6, -0.6, -0.1, -0.2,
  -8.7, 0.8, 0.1, 0.4,
  -12.9, 10, -0.1, 0.1,
  -1.3, 0, 0.1, 0,
  -6.4, 3.3, 0, 0,
  0.2, 0, 0.1, 0,
  2, 2.4, 0.1, -0.2,
  -1, 5.3, 0, 0.1,
  -0.6, -9.1, -0.3, -0.1,
  -0.9, 0.4, 0, 0.1,
  1.5, -4.2, -0.1, 0,
  0.9, -3.8, -0.1, -0.1,
  -2.7, 0.9, 0, 0.2,
  -3.9, -9.1, 0, 0,
  2.9, 0, 0, 0,
  -1.5, 0, 0, 0,
  -2.5, 2.9, 0, 0.1,
  2.4, -0.6, 0, 0,
  -0.6, 0.2, 0, 0.1,
  -0.1, 0.5, -0.1, 0,
  -0.6, -0.3, 0, 0,
  -0.1, -1.2, 0, 0.1,
  1.1, -1.7, -0.1, 0,
  -1, -2.9, -0.1, 0,
  -0.2, -1.8, -0.1, 0,
  2.6, -2.3, -0.1, 0,
  -2, 0, 0, 0,
  -0.2, -1.3, 0, 0,
  0.3, 0.7, 0, 0,
  1.2, 1, 0, -0.1,
  -1.3, -1.4, 0, 0.1,
  0.6, 0, 0, 0,
  0.6, 0.6, 0.1, 0,
  0.5, -0.1, 0, 0,
  -0.1, 0.8, 0, 0,
  -0.4, 0.1, 0, 0,
  -0.2, -1, -0.1, 0,
  -1.3, 0.1, 0, 0,
  -0.7, 0.2, -0.1, -0.1,
];

/** Degrees east of true north that a compass points (west negative). */
export function declination(lat: number, lng: number, utcMs: number): number {
  const years = (utcMs - Date.UTC(EPOCH, 0, 1)) / (365.25 * 24 * 3600 * 1000);

  // From latitude on the ellipsoid (at sea level) to the Earth's centre.
  const phi = lat * RAD;
  const curvature = EARTH_A / Math.sqrt(1 - E2 * Math.sin(phi) ** 2);
  const p = curvature * Math.cos(phi);
  const z = curvature * (1 - E2) * Math.sin(phi);
  const r = Math.hypot(p, z);
  const centric = Math.asin(z / r);
  // Colatitude, kept just off the poles (the east part divides by its sine).
  const theta = Math.min(Math.max(Math.PI / 2 - centric, 1e-9), Math.PI - 1e-9);
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);

  // Schmidt semi-normalised Legendre functions and their slopes (by theta).
  const size = MAX_DEGREE + 1;
  const P = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  const dP = Array.from({ length: size }, () => new Array<number>(size).fill(0));
  P[0][0] = 1;
  for (let n = 1; n <= MAX_DEGREE; n++) {
    for (let m = 0; m <= n; m++) {
      if (n === m) {
        P[n][m] = sinT * P[n - 1][m - 1];
        dP[n][m] = sinT * dP[n - 1][m - 1] + cosT * P[n - 1][m - 1];
      } else {
        const k = n === 1 ? 0 : ((n - 1) ** 2 - m ** 2) / ((2 * n - 1) * (2 * n - 3));
        const back = n >= 2 ? P[n - 2][m] : 0;
        const dBack = n >= 2 ? dP[n - 2][m] : 0;
        P[n][m] = cosT * P[n - 1][m] - k * back;
        dP[n][m] = cosT * dP[n - 1][m] - sinT * P[n - 1][m] - k * dBack;
      }
    }
  }

  let north = 0;
  let east = 0;
  let down = 0;
  let schmidtM0 = 1;
  let row = 0;
  for (let n = 1; n <= MAX_DEGREE; n++) {
    schmidtM0 *= (2 * n - 1) / n;
    let schmidt = schmidtM0;
    const scale = (MODEL_RADIUS / r) ** (n + 2);
    for (let m = 0; m <= n; m++, row += 4) {
      if (m > 0) schmidt *= Math.sqrt(((n - m + 1) * (m === 1 ? 2 : 1)) / (n + m));
      const g = COEFFICIENTS[row] + years * COEFFICIENTS[row + 2];
      const h = COEFFICIENTS[row + 1] + years * COEFFICIENTS[row + 3];
      const cosM = Math.cos(m * lng * RAD);
      const sinM = Math.sin(m * lng * RAD);
      const value = schmidt * P[n][m];
      north += scale * (g * cosM + h * sinM) * schmidt * dP[n][m];
      east += (scale * m * (g * sinM - h * cosM) * value) / sinT;
      down -= scale * (n + 1) * (g * cosM + h * sinM) * value;
    }
  }
  // Back from the Earth's centre to the ellipsoid: only north tilts.
  const tilt = centric - phi;
  const northHere = north * Math.cos(tilt) - down * Math.sin(tilt);
  return Math.atan2(east, northHere) / RAD;
}
