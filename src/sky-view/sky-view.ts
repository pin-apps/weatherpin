// "🔭 See the sun and moon in the sky" (first in the Sky section): the sky over the
// place as a dome seen from above, like the map: the day's sun path with
// its hours (golden light in orange), where the sun rises and sets, the
// sun and the moon at the time on the slider, and the northern lights'
// direction when the Sky section found a chance now. Today, midsummer or
// midwinter. Worked out in the browser (dome.ts): no request. Full screen
// on phones, a card on larger screens; a fun screen in the bold look.
// Loaded on the first press, with its CSS and texts.

import './sky-view.css';
import { el } from '../dom';
import { funResult } from '../fun';
import { formatClockTime, formatHour, formatLongDay, formatPercent } from '../format';
import { t } from '../i18n';
import type { PickedPoint } from '../map';
import type { Forecast } from '../weather/api';
import type { AuroraChance } from '../weather/aurora';
import { moonPhase } from '../weather/moon';
import { sunPlace } from '../weather/solar';
import { moonPlace } from '../weather/solunar';
import {
  dayPath,
  domePoint,
  localIso,
  placeDay,
  solstices,
  sunCrossings,
  type PathPoint,
  type PlaceDay,
} from './dome';
import { s, where } from './texts';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
/** The slider's step, minutes. */
const STEP = 5;
/** Golden light: the sun this low (degrees) colours the path orange. */
const GOLDEN = 6;
/** Dark enough to see an aurora (as in the Sky section). */
const AURORA_DARK = -6;
/** The aurora shows within this many minutes of now. */
const AURORA_MINUTES = 60;

type DayChoice = 'today' | 'midsummer' | 'midwinter';

interface State {
  point: PickedPoint;
  forecast: Forecast;
  aurora: AuroraChance | null;
  choice: DayChoice;
  day: PlaceDay;
  /** Minutes after the day's start on the slider. */
  minutes: number;
}

let parts: ReturnType<typeof build> | undefined;
/** Closes the camera view while it's open. */
let closeCamera: (() => void) | undefined;

/** iPhone: the motion sensors' permission, asked in the tap; elsewhere yes. */
function askForMotion(): Promise<boolean> {
  // (Not there at all on some browsers, and outside secure pages.)
  if (typeof DeviceOrientationEvent === 'undefined') return Promise.resolve(false);
  const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
    .requestPermission;
  if (typeof ask !== 'function') return Promise.resolve(true);
  return ask.call(DeviceOrientationEvent).then(
    (answer) => answer === 'granted',
    () => false,
  );
}

let state: State | undefined;

function build() {
  const dialog = el('dialog', 'sky-view');
  dialog.id = 'sky-view';
  dialog.setAttribute('aria-labelledby', 'sky-view-title');

  const title = el('h2', 'about__title sky-view__title');
  title.id = 'sky-view-title';
  const close = el('button', 'about__close sky-view__close');
  close.type = 'button';
  close.setAttribute('aria-label', t('Close'));
  close.append(el('span', undefined, '×'));
  close.firstElementChild!.setAttribute('aria-hidden', 'true');
  close.addEventListener('click', () => dialog.close());
  // Closing the viewer closes the camera too (and stops it).
  dialog.addEventListener('close', () => closeCamera?.());
  const header = el('header', 'about__header');
  header.append(title, close);

  const canvas = el('canvas', 'sky-view__dome');
  canvas.setAttribute('role', 'img');

  const days = el('div', 'sky-view__days');
  days.setAttribute('role', 'group');
  days.setAttribute('aria-label', s('day'));
  const dayButtons = (['today', 'midsummer', 'midwinter'] as const).map((choice) => {
    const button = el('button', 'button sky-view__day', s(choice));
    button.type = 'button';
    button.dataset.day = choice;
    button.addEventListener('click', () => chooseDay(choice));
    return button;
  });
  days.append(...dayButtons);

  const slider = el('input', 'sky-view__time');
  slider.type = 'range';
  slider.min = '0';
  slider.max = String(24 * 60 - STEP);
  slider.step = String(STEP);
  slider.id = 'sky-view-time';
  slider.addEventListener('input', () => {
    if (!state) return;
    state.minutes = Number(slider.value);
    show();
  });
  const timeLabel = el('label', 'sky-view__time-label');
  timeLabel.htmlFor = slider.id;
  const clock = el('output', 'sky-view__clock');
  timeLabel.append(`${s('time')} `, clock);

  // The camera view (camera.ts, loaded on the first press): on phones and
  // tablets, which have a compass and a back camera.
  const camera = el('button', 'button fun-primary sky-view__camera', s('camera'));
  camera.type = 'button';
  camera.hidden = !window.matchMedia('(pointer: coarse)').matches;
  const cameraStatus = el('span', 'sky-view__camera-status');
  cameraStatus.setAttribute('role', 'status');
  camera.addEventListener('click', () => {
    if (!state) return;
    const motion = askForMotion();
    cameraStatus.textContent = '';
    const { point, aurora } = state;
    const fallback = state.forecast.utc_offset_seconds * 1000;
    const day = placeDay(state.forecast.daily.time[0], state.forecast.timezone, fallback);
    import('./camera').then(
      ({ openCamera }) => {
        closeCamera = openCamera(content, { point, day, aurora }, motion, () => {
          closeCamera = undefined;
          camera.focus();
        });
      },
      () => (cameraStatus.textContent = t("Couldn't open it. Check your connection.")),
    );
  });

  const result = el('div', 'sky-view__result');
  const riseSet = el('p', 'sky-view__rise-set');
  const moon = el('p', 'sky-view__moon');
  const aurora = el('p', 'sky-view__aurora');
  const note = el('p', 'sky-view__note', s('howToRead'));

  const side = el('div', 'sky-view__side');
  side.append(days, timeLabel, slider, camera, cameraStatus, result, riseSet, moon, aurora, note);
  const main = el('div', 'sky-view__main');
  main.append(canvas, side);
  const content = el('div', 'sky-view__content');
  content.append(header, main);
  dialog.append(content);
  document.body.append(dialog);

  // The dome follows the card's size (a phone turned, a window resized).
  new ResizeObserver(() => {
    if (dialog.open) draw();
  }).observe(canvas);

  return {
    dialog,
    title,
    canvas,
    dayButtons,
    slider,
    clock,
    result,
    riseSet,
    moon,
    aurora,
  };
}

/** Opens the viewer for the place shown, at today's time there. */
export function openSkyView(
  point: PickedPoint,
  forecast: Forecast,
  aurora: AuroraChance | null,
): void {
  parts ??= build();
  const fallback = forecast.utc_offset_seconds * 1000;
  const day = placeDay(forecast.daily.time[0], forecast.timezone, fallback);
  const minutes = Math.min(
    24 * 60 - STEP,
    Math.max(0, Math.round((Date.now() - day.start) / MINUTE_MS / STEP) * STEP),
  );
  state = { point, forecast, aurora, choice: 'today', day, minutes };
  parts.title.textContent = s('title', { place: placeName(point) });
  show();
  if (!parts.dialog.open) parts.dialog.showModal();
  draw();
}

function placeName(point: PickedPoint): string {
  return point.name?.split(',')[0] ?? `${point.lat.toFixed(2)}, ${point.lng.toFixed(2)}`;
}

function chooseDay(choice: DayChoice): void {
  if (!state) return;
  const { forecast, point } = state;
  const today = forecast.daily.time[0];
  const dates = solstices(today, point.lat);
  const date = choice === 'today' ? today : dates[choice];
  const fallback = forecast.utc_offset_seconds * 1000;
  state.choice = choice;
  state.day = placeDay(date, forecast.timezone, fallback);
  // Today: back to now there; another day keeps the slider's time.
  if (choice === 'today') {
    state.minutes = Math.min(
      24 * 60 - STEP,
      Math.max(0, Math.round((Date.now() - state.day.start) / MINUTE_MS / STEP) * STEP),
    );
  }
  show();
}

/** The moment on the slider, UTC milliseconds. */
function chosenMoment(current: State): number {
  return current.day.start + current.minutes * MINUTE_MS;
}

function clockText(utcMs: number, day: PlaceDay): string {
  return formatClockTime(localIso(utcMs, day));
}

/** The texts beside the dome, then the dome. */
function show(): void {
  if (!parts || !state) return;
  const { point, day } = state;
  const moment = chosenMoment(state);
  const time = clockText(moment, day);

  for (const button of parts.dayButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.day === state.choice));
  }
  parts.slider.value = String(state.minutes);
  parts.slider.setAttribute('aria-valuetext', time);
  parts.clock.textContent = time;

  const sun = sunPlace(point.lat, point.lng, moment);
  const height = `${Math.round(sun.altitude)}°`.replace('-', '−');
  const value = el('span', 'sky-view__height', height);
  const line = el(
    'span',
    'sky-view__sun',
    s(sun.altitude >= 0 ? 'sunUp' : 'sunDown', { time, where: where(sun.azimuth) }),
  );
  parts.result.replaceChildren(funResult(value, line));

  const crossings = sunCrossings(point.lat, point.lng, day);
  const rise = crossings.find((crossing) => crossing.rising);
  const set = crossings.find((crossing) => !crossing.rising);
  const values = {
    rise: rise ? clockText(rise.time, day) : '',
    riseWhere: rise ? where(rise.azimuth) : '',
    set: set ? clockText(set.time, day) : '',
    setWhere: set ? where(set.azimuth) : '',
  };
  parts.riseSet.textContent =
    rise && set
      ? s('riseSet', values)
      : rise
        ? s('riseOnly', values)
        : set
          ? s('setOnly', values)
          : s(
              sunPlace(point.lat, point.lng, day.start + 12 * HOUR_MS).altitude > 0
                ? 'upAllDay'
                : 'downAllDay',
            );

  const moonNow = moonPlace(point.lat, point.lng, moment);
  const emoji = moonPhase(moment, point.lat).emoji;
  parts.moon.textContent =
    moonNow.altitude >= 0
      ? s('moonUp', {
          emoji,
          height: `${Math.round(moonNow.altitude)}°`,
          where: where(moonNow.azimuth),
        })
      : s('moonDown', { emoji });

  const auroraShown = showsAurora(state, moment, sun.altitude);
  parts.aurora.hidden = !auroraShown;
  if (auroraShown && state.aurora) {
    parts.aurora.textContent = s(point.lat >= 0 ? 'auroraNorth' : 'auroraSouth', {
      percent: formatPercent(state.aurora.percent),
    });
  }

  parts.canvas.setAttribute(
    'aria-label',
    s('dome', { place: placeName(point), date: formatLongDay(day.date), time }),
  );
  draw();
}

/** Only near now, in the dark, when the Sky section found a chance. */
function showsAurora(current: State, moment: number, sunAltitude: number): boolean {
  return (
    current.aurora !== null &&
    current.choice === 'today' &&
    Math.abs(moment - Date.now()) <= AURORA_MINUTES * MINUTE_MS &&
    sunAltitude < AURORA_DARK
  );
}

// Colours of the sky itself (a picture, the same in light and dark mode).
const SKY_DAY = '#8cc8ee';
const SKY_TWILIGHT = '#4f5f97';
const SKY_NIGHT = '#141b33';
const SUN = '#ffd23f';
const SUN_GOLDEN = '#ff9a3c';
const MOON = '#e9edf3';
const AURORA = '#3ddc84';

function skyColour(sunAltitude: number): string {
  if (sunAltitude >= GOLDEN) return SKY_DAY;
  if (sunAltitude >= AURORA_DARK) return SKY_TWILIGHT;
  return SKY_NIGHT;
}

function draw(): void {
  if (!parts || !state) return;
  const { canvas } = parts;
  const size = canvas.clientWidth;
  if (size === 0) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(size * ratio);
  canvas.height = Math.round(size * ratio);
  const context = canvas.getContext('2d');
  if (!context) return;
  context.scale(ratio, ratio);

  const style = getComputedStyle(canvas);
  const textColour = style.getPropertyValue('--color-text').trim() || '#000';
  const font = (px: number, weight = 600) => `${weight} ${px}px ${style.fontFamily}`;

  const centre = size / 2;
  // Room outside the rim for the compass letters.
  const radius = size / 2 - 22;
  const at = (place: { altitude: number; azimuth: number }) => {
    const { x, y } = domePoint(place);
    return { x: centre + x * radius, y: centre + y * radius };
  };
  const onRim = (azimuth: number, extra: number) => {
    const angle = (azimuth * Math.PI) / 180;
    return {
      x: centre + (radius + extra) * Math.sin(angle),
      y: centre - (radius + extra) * Math.cos(angle),
    };
  };

  const { point, day } = state;
  const moment = chosenMoment(state);
  const sun = sunPlace(point.lat, point.lng, moment);

  // The sky, coloured by the light at that moment.
  context.beginPath();
  context.arc(centre, centre, radius, 0, 2 * Math.PI);
  context.fillStyle = skyColour(sun.altitude);
  context.fill();

  // Rings at 30° and 60°, and the north–south and east–west lines.
  context.strokeStyle = 'rgb(255 255 255 / 35%)';
  context.lineWidth = 1;
  context.setLineDash([3, 4]);
  for (const altitude of [30, 60]) {
    context.beginPath();
    context.arc(centre, centre, radius * (1 - altitude / 90), 0, 2 * Math.PI);
    context.stroke();
  }
  context.beginPath();
  context.moveTo(centre, centre - radius);
  context.lineTo(centre, centre + radius);
  context.moveTo(centre - radius, centre);
  context.lineTo(centre + radius, centre);
  context.stroke();
  context.setLineDash([]);

  // North, east, south and west around the rim.
  context.fillStyle = textColour;
  context.font = font(14, 700);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  s('compass')
    .split(' ')
    .forEach((letter, i) => {
      const { x, y } = onRim(i * 90, 12);
      context.fillText(letter, x, y);
    });

  // The northern lights: a glow on the poleward horizon.
  if (showsAurora(state, moment, sun.altitude)) {
    const toward = point.lat >= 0 ? 0 : 180;
    const from = ((toward - 40 - 90) * Math.PI) / 180;
    const to = ((toward + 40 - 90) * Math.PI) / 180;
    context.strokeStyle = AURORA;
    for (const [width, alpha] of [
      [18, 0.25],
      [8, 0.6],
    ]) {
      context.globalAlpha = alpha;
      context.lineWidth = width;
      context.beginPath();
      context.arc(centre, centre, radius - width / 2, from, to);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  // The moon's path, faint and dashed; the sun's, golden low down.
  drawPath(context, dayPath('moon', point.lat, point.lng, day), at, () => ({
    colour: 'rgb(233 237 243 / 55%)',
    width: 1.5,
    dash: [4, 5],
  }));
  drawPath(context, dayPath('sun', point.lat, point.lng, day), at, (altitude) => ({
    colour: altitude < GOLDEN ? SUN_GOLDEN : SUN,
    width: 3,
    dash: [],
  }));

  // The full hours along the sun's path.
  for (let hour = 0; hour < 24; hour++) {
    const time = day.start + hour * HOUR_MS;
    const place = sunPlace(point.lat, point.lng, time);
    if (place.altitude < 0) continue;
    const { x, y } = at(place);
    context.fillStyle = SUN;
    context.beginPath();
    context.arc(x, y, 2.5, 0, 2 * Math.PI);
    context.fill();
  }

  // Sunrise and sunset: a mark on the rim.
  for (const crossing of sunCrossings(point.lat, point.lng, day)) {
    const inner = onRim(crossing.azimuth, -10);
    const outer = onRim(crossing.azimuth, 0);
    context.strokeStyle = SUN_GOLDEN;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(inner.x, inner.y);
    context.lineTo(outer.x, outer.y);
    context.stroke();
  }

  // The moon and the sun at the slider's time (below the horizon: a ring
  // on the rim shows which way they are).
  const moon = moonPlace(point.lat, point.lng, moment);
  drawBody(context, moon.altitude >= 0 ? at(moon) : onRim(moon.azimuth, 0), 8, MOON, moon.altitude);
  drawBody(context, sun.altitude >= 0 ? at(sun) : onRim(sun.azimuth, 0), 11, SUN, sun.altitude);

  // Every second hour named, on top so the sun and moon never hide one.
  context.font = font(11);
  context.fillStyle = '#fff';
  context.strokeStyle = 'rgb(0 0 0 / 55%)';
  context.lineWidth = 3;
  for (let hour = 0; hour < 24; hour += 2) {
    const time = day.start + hour * HOUR_MS;
    const place = sunPlace(point.lat, point.lng, time);
    if (place.altitude < 0) continue;
    const { x, y } = at(place);
    const label = formatHour(localIso(time, day));
    context.strokeText(label, x, y - 10);
    context.fillText(label, x, y - 10);
  }
}

function drawPath(
  context: CanvasRenderingContext2D,
  path: PathPoint[],
  at: (place: PathPoint) => { x: number; y: number },
  look: (altitude: number) => { colour: string; width: number; dash: number[] },
): void {
  context.lineCap = 'round';
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]];
    if (a.altitude < 0 && b.altitude < 0) continue;
    // Cut where the path crosses the horizon.
    const share = (x: PathPoint, y: PathPoint) => x.altitude / (x.altitude - y.altitude);
    const edge = (x: PathPoint, y: PathPoint): PathPoint => {
      const f = share(x, y);
      return {
        time: x.time,
        altitude: 0,
        azimuth: x.azimuth + f * angleBetween(x.azimuth, y.azimuth),
      };
    };
    const from = a.altitude < 0 ? edge(b, a) : a;
    const to = b.altitude < 0 ? edge(a, b) : b;
    const { colour, width, dash } = look(Math.min(from.altitude, to.altitude));
    const p = at(from);
    const q = at(to);
    context.strokeStyle = colour;
    context.lineWidth = width;
    context.setLineDash(dash);
    context.beginPath();
    context.moveTo(p.x, p.y);
    context.lineTo(q.x, q.y);
    context.stroke();
  }
  context.setLineDash([]);
}

/** The shorter way round from one direction to another, degrees. */
function angleBetween(from: number, to: number): number {
  return ((to - from + 540) % 360) - 180;
}

function drawBody(
  context: CanvasRenderingContext2D,
  { x, y }: { x: number; y: number },
  radius: number,
  colour: string,
  altitude: number,
): void {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  if (altitude >= 0) {
    context.fillStyle = colour;
    context.shadowColor = colour;
    context.shadowBlur = 12;
    context.fill();
    context.shadowBlur = 0;
  } else {
    context.strokeStyle = colour;
    context.lineWidth = 2;
    context.setLineDash([2, 3]);
    context.stroke();
    context.setLineDash([]);
  }
}
