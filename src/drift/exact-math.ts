// The few curved functions the drift game needs, giving the very same
// result in every browser and on the server. Math.sin & co. are allowed
// to differ in the last digit between engines (Safari, Chrome, the
// Worker), and over a 30 s run those digits can grow into a different
// score; the daily challenge replays each run on the server, so they must
// match exactly. Only + − × ÷ and Math.sqrt (exact everywhere) are used:
// the classic fdlibm polynomials, accurate to about the last digit.

const INV_PIO2 = 6.36619772367581382433e-1;
const PIO2_1 = 1.57079632673412561417;
const PIO2_1T = 6.07710050650619224932e-11;

const S1 = -1.66666666666666324348e-1;
const S2 = 8.33333333332248946124e-3;
const S3 = -1.98412698298579493134e-4;
const S4 = 2.75573137070700676789e-6;
const S5 = -2.50507602534068634195e-8;
const S6 = 1.58969099521155010221e-10;

const C1 = 4.16666666666666019037e-2;
const C2 = -1.38888888888741095749e-3;
const C3 = 2.48015872894767294178e-5;
const C4 = -2.75573143513906633035e-7;
const C5 = 2.0875723212981748279e-9;
const C6 = -1.13596475577881948265e-11;

/** sin on −π/4…π/4. */
function sinNear(x: number): number {
  const z = x * x;
  const r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
  return x + z * x * (S1 + z * r);
}

/** cos on −π/4…π/4. */
function cosNear(x: number): number {
  const z = x * x;
  const r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
  return 1 - (0.5 * z - z * r);
}

/** The angle as a quarter turn count and what's left (−π/4…π/4). */
function quarters(x: number): [number, number] {
  const n = Math.round(x * INV_PIO2);
  return [((n % 4) + 4) % 4, x - n * PIO2_1 - n * PIO2_1T];
}

export function sin(x: number): number {
  const [quarter, r] = quarters(x);
  if (quarter === 0) return sinNear(r);
  if (quarter === 1) return cosNear(r);
  if (quarter === 2) return -sinNear(r);
  return -cosNear(r);
}

export function cos(x: number): number {
  const [quarter, r] = quarters(x);
  if (quarter === 0) return cosNear(r);
  if (quarter === 1) return -sinNear(r);
  if (quarter === 2) return -cosNear(r);
  return sinNear(r);
}

export const hypot = (x: number, y: number) => Math.sqrt(x * x + y * y);

const ATAN_HI = [
  4.63647609000806093515e-1, 7.85398163397448278999e-1, 9.82793723247329054082e-1,
  1.570796326794896558,
];
const ATAN_LO = [
  2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17,
  6.12323399573676603587e-17,
];
const AT = [
  3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1,
  -1.1111110405462355788e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2,
  6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2,
  -3.6531572744216915527e-2, 1.62858201153657823623e-2,
] as const;

export function atan(value: number): number {
  const negative = value < 0;
  let x = Math.abs(value);
  if (x >= 7.3786976294838206464e19) return negative ? -ATAN_HI[3]! : ATAN_HI[3]!;
  let id = -1;
  if (x >= 0.4375) {
    if (x < 0.6875) {
      id = 0;
      x = (2 * x - 1) / (2 + x);
    } else if (x < 1.1875) {
      id = 1;
      x = (x - 1) / (x + 1);
    } else if (x < 2.4375) {
      id = 2;
      x = (x - 1.5) / (1 + 1.5 * x);
    } else {
      id = 3;
      x = -1 / x;
    }
  }
  const z = x * x;
  const w = z * z;
  const s1 = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10])))));
  const s2 = w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9]))));
  const result = id < 0 ? x - x * (s1 + s2) : ATAN_HI[id]! - (x * (s1 + s2) - ATAN_LO[id]! - x);
  return negative ? -result : result;
}

export function atan2(y: number, x: number): number {
  if (x > 0) return atan(y / x);
  if (x < 0) return y >= 0 ? atan(y / x) + Math.PI : atan(y / x) - Math.PI;
  if (y > 0) return Math.PI / 2;
  if (y < 0) return -Math.PI / 2;
  return 0;
}

export const acos = (x: number) => atan2(Math.sqrt((1 - x) * (1 + x)), x);

const LN2_HI = 6.9314718036912381649e-1;
const LN2_LO = 1.90821492927058770002e-10;
const INV_LN2 = 1.442695040888963387;
const P1 = 1.66666666666666019037e-1;
const P2 = -2.77777777770155933842e-3;
const P3 = 6.61375632143793436117e-5;
const P4 = -1.6533902205465251539e-6;
const P5 = 4.13813679705723846039e-8;

export function exp(x: number): number {
  const k = Math.round(x * INV_LN2);
  const hi = x - k * LN2_HI;
  const lo = k * LN2_LO;
  const r = hi - lo;
  const t = r * r;
  const c = r - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
  let y = 1 - (lo - (r * c) / (2 - c) - hi);
  // × 2^k one doubling at a time: exact, and k is small here.
  for (let i = 0; i < k; i++) y *= 2;
  for (let i = 0; i > k; i--) y /= 2;
  return y;
}
