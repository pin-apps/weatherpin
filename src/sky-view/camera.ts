// The sky viewer's camera view (step 2): the back camera's picture with
// the sky drawn over it where it really is, by the phone's compass and
// tilt. The horizon and N/E/S/W, today's sun path with its hours, the sun
// and the moon; when it's dark, the brightest stars, the constellations'
// figures and names (stars.ts), and the northern lights' glow when the Sky
// section found a chance. Compasses can be 5–20° off: "☀️ Line up" and a
// tap on the real sun (or moon) turns the drawing to match. Without a
// camera the drawing still follows the phone (dark background); without a
// compass it says so, and the dome is a tap away.
//
// The picture stays on the phone: it's shown, never saved or sent.
// Loaded with its star data on the first press of "📷 Camera".

import { el } from '../dom';
import { formatHour } from '../format';
import { currentLanguage } from '../i18n';
import type { PickedPoint } from '../map';
import type { AuroraChance } from '../weather/aurora';
import { sunPlace, type SkyPlace } from '../weather/solar';
import { moonPlace } from '../weather/solunar';
import { dayPath, localIso, type PathPoint, type PlaceDay } from './dome';
import {
  focalLength,
  fromScreen,
  northAlpha,
  rotation,
  toScreen,
  viewDirection,
  type Orientation,
} from './orientation';
import { declination } from './declination';
import { figuresAt, starsAt } from './stars';
import { facing, s } from './texts';

/** Dark enough for stars and the aurora (the sun this far down). */
const DARK = -6;
/** How long to wait for a usable compass reading before saying so. */
const COMPASS_WAIT_MS = 3000;
/** Smoothing of the sensor's jitter: the share of each new reading. */
const SMOOTHING = 0.25;
/** Stars and figures move slowly: worked out again this often. */
const SKY_EVERY_MS = 30 * 1000;

// The camera view's labels by kind and name (cleared when it closes).
const labelTags = new Map<string, HTMLElement>();

// The compass error found by lining up, kept while the page is open:
// drawn directions are turned by it (degrees).
let compassError = 0;

export interface CameraInput {
  point: PickedPoint;
  day: PlaceDay;
  aurora: AuroraChance | null;
}

/**
 * Opens the camera view over `host` (the sky viewer's card). Returns a
 * function that closes it.
 */
export function openCamera(
  host: HTMLElement,
  input: CameraInput,
  // iPhone asks for the motion sensors only in the tap itself: the caller
  // asks (askForMotion) before this module has even loaded.
  motionAllowed: Promise<boolean>,
  onClose: () => void,
): () => void {
  const layer = el('div', 'sky-camera');
  layer.setAttribute('role', 'group');
  layer.setAttribute('aria-label', s('cameraTitle'));
  const video = el('video', 'sky-camera__video');
  video.muted = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  const canvas = el('canvas', 'sky-camera__overlay');
  canvas.setAttribute('aria-hidden', 'true');
  const labels = el('div', 'sky-camera__labels');
  labels.setAttribute('aria-hidden', 'true');

  const back = el('button', 'button sky-camera__back', s('back'));
  back.type = 'button';
  const lineUp = el('button', 'button sky-camera__line-up', s('lineUp'));
  lineUp.type = 'button';
  const bar = el('div', 'sky-camera__bar');
  bar.append(back, lineUp);
  const status = el('p', 'sky-camera__status', s('pointUp'));
  status.setAttribute('role', 'status');
  const note = el('p', 'sky-camera__note', s('cameraNote'));
  const bottom = el('div', 'sky-camera__bottom');
  bottom.append(status, note);
  layer.append(video, canvas, labels, bar, bottom);
  host.append(layer);
  back.focus();

  let stream: MediaStream | undefined;
  let frame = 0;
  let closed = false;
  let orientation: Orientation | undefined;
  let compassTimer = 0;
  let waitingForTap = false;

  // The camera's picture (the back camera where there is one). Without
  // one, the drawing still follows the phone over a dark background.
  const noPicture = () => layer.classList.add('sky-camera--no-picture');
  if (navigator.mediaDevices?.getUserMedia) {
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then((found) => {
        if (closed) {
          found.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = found;
        video.srcObject = found;
        void video.play().catch(() => undefined);
      }, noPicture);
  } else {
    noPicture();
  }

  // How far the compass's north is from true north here (~11° in
  // southern Finland): worked out once, it changes over years.
  const toTrueNorth = declination(input.point.lat, input.point.lng, Date.now());

  // The phone's orientation, from north. Android: deviceorientationabsolute;
  // iPhone: deviceorientation with a compass heading.
  const eventName =
    'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  const onOrientation = (event: Event) => {
    const reading = event as DeviceOrientationEvent & { webkitCompassHeading?: number };
    const magnetic = northAlpha(reading);
    if (magnetic === null || reading.beta === null || reading.gamma === null) return;
    window.clearTimeout(compassTimer);
    // The compass reads from magnetic north; the sky needs true north.
    const alpha = (magnetic - toTrueNorth + 360) % 360;
    orientation = orientation
      ? smooth(orientation, { alpha, beta: reading.beta, gamma: reading.gamma })
      : { alpha, beta: reading.beta, gamma: reading.gamma };
  };
  void motionAllowed.then((allowed) => {
    if (closed) return;
    if (allowed) window.addEventListener(eventName, onOrientation);
    compassTimer = window.setTimeout(() => {
      if (!orientation) status.textContent = s('noCompass');
    }, COMPASS_WAIT_MS);
  });

  // Today's sun path, once; the stars every half minute (they turn slowly).
  const { point } = input;
  const sunPath = dayPath('sun', point.lat, point.lng, input.day, 10);
  let sky = skyNow(input);
  let skyAt = Date.now();

  lineUp.addEventListener('click', () => {
    const body = lineUpBody(point);
    if (!body) {
      status.textContent = s('noBody');
      return;
    }
    waitingForTap = true;
    status.textContent = s(body === 'sun' ? 'tapSun' : 'tapMoon');
  });
  layer.addEventListener('pointerdown', (event) => {
    if (!waitingForTap || !orientation || (event.target as HTMLElement).closest('button')) return;
    const body = lineUpBody(point);
    if (!body) return;
    waitingForTap = false;
    const box = canvas.getBoundingClientRect();
    const matrix = rotation(orientation);
    const tapped = fromScreen(
      { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 },
      matrix,
      focalLength(box.width, box.height),
      screenAngle(),
    );
    const now = Date.now();
    const real =
      body === 'sun' ? sunPlace(point.lat, point.lng, now) : moonPlace(point.lat, point.lng, now);
    compassError = turn(tapped.azimuth - real.azimuth);
    status.textContent = s('linedUp');
  });

  const draw = () => {
    if (closed) return;
    frame = requestAnimationFrame(draw);
    if (Date.now() - skyAt > SKY_EVERY_MS) {
      sky = skyNow(input);
      skyAt = Date.now();
    }
    drawSky(canvas, labels, orientation, sky, sunPath, input.day);
    if (orientation && !waitingForTap) {
      const view = viewDirection(rotation(orientation));
      status.textContent = s('facing', {
        direction: facing(view.azimuth - compassError),
        height: `${Math.round(view.altitude)}°`.replace('-', '−'),
      });
    }
  };
  frame = requestAnimationFrame(draw);

  const close = () => {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    window.clearTimeout(compassTimer);
    window.removeEventListener(eventName, onOrientation);
    stream?.getTracks().forEach((track) => track.stop());
    labelTags.clear();
    layer.remove();
    onClose();
  };
  back.addEventListener('click', close);
  return close;
}

/** The page's rotation (90 when the phone is held sideways to the left). */
function screenAngle(): number {
  return screen.orientation?.angle ?? 0;
}

/** −180…180 degrees. */
function turn(degrees: number): number {
  return (((degrees % 360) + 540) % 360) - 180;
}

/** A new reading eased in, so the drawing doesn't shake. */
function smooth(old: Orientation, next: Orientation): Orientation {
  const ease = (a: number, b: number) => a + turn(b - a) * SMOOTHING;
  return {
    alpha: (ease(old.alpha, next.alpha) + 360) % 360,
    beta: ease(old.beta, next.beta),
    gamma: ease(old.gamma, next.gamma),
  };
}

/** What to line up with: the sun if it's up, else the moon, else nothing. */
function lineUpBody(point: PickedPoint): 'sun' | 'moon' | null {
  const now = Date.now();
  if (sunPlace(point.lat, point.lng, now).altitude > 0) return 'sun';
  if (moonPlace(point.lat, point.lng, now).altitude > 0) return 'moon';
  return null;
}

interface SkyNow {
  sun: SkyPlace;
  moon: SkyPlace;
  dark: boolean;
  stars: ReturnType<typeof starsAt>;
  figures: ReturnType<typeof figuresAt>;
  aurora: boolean;
  north: boolean;
}

function skyNow({ point, aurora }: CameraInput): SkyNow {
  const now = Date.now();
  const sun = sunPlace(point.lat, point.lng, now);
  const dark = sun.altitude < DARK;
  return {
    sun,
    moon: moonPlace(point.lat, point.lng, now),
    dark,
    stars: dark ? starsAt(point.lat, point.lng, now, currentLanguage()) : [],
    figures: dark ? figuresAt(point.lat, point.lng, now, currentLanguage()) : [],
    aurora: dark && aurora !== null,
    north: point.lat >= 0,
  };
}

const SUN = '#ffd23f';
const SUN_GOLDEN = '#ff9a3c';
const MOON = '#e9edf3';
const LINE = 'rgb(255 255 255 / 70%)';
const FIGURE = 'rgb(160 200 255 / 55%)';
const AURORA = '#3ddc84';

function drawSky(
  canvas: HTMLCanvasElement,
  labels: HTMLElement,
  orientation: Orientation | undefined,
  sky: SkyNow,
  sunPath: PathPoint[],
  day: PlaceDay,
): void {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
  if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  if (!orientation) {
    for (const tag of labels.children) (tag as HTMLElement).hidden = true;
    return;
  }

  const matrix = rotation(orientation);
  const focal = focalLength(width, height);
  const angle = screenAngle();
  // Drawn where the phone believes it is: turned by the lined-up error.
  const at = (place: SkyPlace) => {
    const p = toScreen(
      { altitude: place.altitude, azimuth: place.azimuth + compassError },
      matrix,
      focal,
      angle,
    );
    return p && { x: width / 2 + p.x, y: height / 2 + p.y };
  };
  const onScreen = (p: { x: number; y: number } | null) =>
    p !== null && p.x > -40 && p.x < width + 40 && p.y > -40 && p.y < height + 40;
  const path = (points: SkyPlace[], colour: string, lineWidth: number, dash: number[] = []) => {
    context.strokeStyle = colour;
    context.lineWidth = lineWidth;
    context.setLineDash(dash);
    context.beginPath();
    let drawing = false;
    for (const place of points) {
      const p = at(place);
      if (!p || Math.abs(p.x - width / 2) > 3 * width) {
        drawing = false;
        continue;
      }
      if (drawing) context.lineTo(p.x, p.y);
      else context.moveTo(p.x, p.y);
      drawing = true;
    }
    context.stroke();
    context.setLineDash([]);
  };
  // Labels are kept and moved, not made again each frame: one per name.
  const used = new Set<HTMLElement>();
  const label = (text: string, place: SkyPlace, className: string, dy = 0) => {
    const p = at(place);
    if (!onScreen(p)) return;
    const key = `${className} ${text}`;
    let tag = labelTags.get(key);
    if (!tag) {
      tag = el('span', `sky-camera__label ${className}`, text);
      labelTags.set(key, tag);
      labels.append(tag);
    }
    tag.hidden = false;
    tag.style.transform = `translate(${Math.round(p!.x)}px, ${Math.round(p!.y + dy)}px) translate(-50%, -50%)`;
    used.add(tag);
  };

  // The horizon, with north, east, south and west on it.
  const horizon: SkyPlace[] = [];
  for (let azimuth = 0; azimuth <= 360; azimuth += 5) horizon.push({ altitude: 0, azimuth });
  path(horizon, LINE, 1.5);
  s('compass')
    .split(' ')
    .forEach((letter, i) =>
      label(letter, { altitude: 0, azimuth: i * 90 }, 'sky-camera__compass', -14),
    );

  // The northern lights: a glow above the poleward horizon.
  if (sky.aurora) {
    const toward = sky.north ? 0 : 180;
    for (const [altitude, alpha] of [
      [4, 0.5],
      [10, 0.3],
      [16, 0.15],
    ]) {
      const band: SkyPlace[] = [];
      for (let azimuth = toward - 45; azimuth <= toward + 45; azimuth += 5) {
        band.push({ altitude, azimuth });
      }
      context.globalAlpha = alpha;
      path(band, AURORA, 14);
    }
    context.globalAlpha = 1;
  }

  // The stars and the constellations' figures, when it's dark.
  for (const figure of sky.figures) {
    for (const stroke of figure.strokes) path(stroke, FIGURE, 1.2);
    label(figure.name, figure.centre, 'sky-camera__figure');
  }
  context.fillStyle = '#fff';
  for (const star of sky.stars) {
    const p = at(star);
    if (!onScreen(p)) continue;
    context.beginPath();
    context.arc(p!.x, p!.y, Math.max(1, 3.4 - 0.7 * star.magnitude), 0, 2 * Math.PI);
    context.fill();
    if (star.name) label(star.name, star, 'sky-camera__star', 14);
  }

  // Today's sun path with its hours (golden low down), then the moon and sun.
  const up = sunPath.filter((place) => place.altitude > -1);
  path(up, SUN, 2.5);
  path(
    up.filter((place) => place.altitude < 6),
    SUN_GOLDEN,
    2.5,
  );
  context.font = `600 12px ${getComputedStyle(canvas).fontFamily}`;
  context.textAlign = 'center';
  for (const place of sunPath) {
    if (place.altitude < 0) continue;
    const local = localIso(place.time, day);
    if (!local.endsWith(':00')) continue;
    const p = at(place);
    if (!onScreen(p)) continue;
    context.fillStyle = SUN;
    context.beginPath();
    context.arc(p!.x, p!.y, 3, 0, 2 * Math.PI);
    context.fill();
    context.fillStyle = '#fff';
    context.fillText(formatHour(local), p!.x, p!.y - 9);
  }
  for (const [body, colour, radius, name] of [
    [sky.moon, MOON, 12, s('moon')],
    [sky.sun, SUN, 16, s('sun')],
  ] as const) {
    if (body.altitude < -1) continue;
    const p = at(body);
    if (!p) continue;
    context.fillStyle = colour;
    context.shadowColor = colour;
    context.shadowBlur = 18;
    context.beginPath();
    context.arc(p.x, p.y, radius, 0, 2 * Math.PI);
    context.fill();
    context.shadowBlur = 0;
    label(name, body, 'sky-camera__body', radius + 12);
  }
  for (const tag of labelTags.values()) if (!used.has(tag)) tag.hidden = true;
}
