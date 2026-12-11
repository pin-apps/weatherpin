// "⛷️ Slalom" (the ⋯ menu → Games, Beta; a user's request, 2026-12-11:
// "a skiing game, like drifting"): the day's slalom course, seen from
// above, in the weather now at the place shown (the forecast already
// loaded: no request of its own). Pick a glide wax first: the right one
// for the temperature glides best, as on the ski wax card. Through every
// gate, as fast as you can; a missed gate costs 2 s. Loaded on demand with
// its CSS; the card is the #slalom dialog in index.html (modal).

import './slalom.css';
import { el } from '../dom';
import { funOverlay } from '../fun';
import {
  formatCoordinates,
  formatDuration,
  formatTemperature,
  formatWindSpeed,
  windFrom,
} from '../format';
import { stepsDue } from '../game-steps';
import type { PickedPoint } from '../map';
import { readStored, writeStored } from '../storage';
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { HEIGHT, WIDTH, drawSlalom, makeScene, moveScene, type Scene } from './draw';
import { SNOW_TEXT, WAX_TEXT, l } from './texts';
import { slalomWeatherFor, type SlalomWeather } from './weather';
import {
  GATES,
  MISSED_SECONDS,
  SNOW,
  finished,
  makeCourse,
  newWorld,
  rightWax,
  runTime,
  step,
  type SlalomSnow,
  type SlalomWorld,
  type Wax,
} from './world';

const STORAGE_KEY = 'slalom';
// A tap right as the run ends shouldn't start the next one.
const RESTART_DELAY_MS = 700;
// Wind worth mentioning, m/s.
const WINDY = 3;
const WAXES: Wax[] = ['allRound', 'cold', 'medium', 'warm'];

type Phase = 'ready' | 'running' | 'paused' | 'over';

interface Saved {
  version: 1;
  /** The best time per kind of snow, seconds. */
  best: Partial<Record<SlalomSnow, number>>;
  /** The glide wax last chosen. */
  wax?: Wax;
}

const dialog = document.querySelector<HTMLDialogElement>('#slalom')!;
const title = dialog.querySelector<HTMLElement>('.slalom__title-text')!;
const body = dialog.querySelector<HTMLElement>('.slalom__body')!;
dialog.querySelector('.slalom__close')!.addEventListener('click', () => dialog.close());

let game: Game | undefined;
dialog.addEventListener('close', () => {
  game?.stop();
  game = undefined;
});

/** Opens the slalom for the place shown and its weather now. */
export function openSlalom(point: PickedPoint, forecast: Forecast | undefined): void {
  game?.stop();
  title.textContent = l('title', { place: point.name ?? formatCoordinates(point.lat, point.lng) });
  game = new Game(slalomWeatherFor(forecast));
  body.replaceChildren(...game.elements);
  if (!dialog.open) dialog.showModal();
  game.start();
}

/** Today's course: the UTC date, the same everywhere (as the drift game's). */
function courseDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function untilNextCourse(now = Date.now()): number {
  const day = 24 * 60 * 60 * 1000;
  return day - (now % day);
}

class Game {
  readonly elements: HTMLElement[];
  private world: SlalomWorld;
  private phase: Phase = 'ready';
  private frame = 0;
  private last = 0;
  private spare = 0;
  private overAt = 0;
  private scene: Scene;
  private saved = loadSaved();
  private readonly day = courseDay();
  private readonly keys = new Set<'left' | 'right'>();
  /** Fingers on the slope: which half each holds. */
  private readonly fingers = new Map<number, 'left' | 'right'>();
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly canvas = el('canvas', 'slalom__canvas');
  private readonly context: CanvasRenderingContext2D;
  private readonly timeValue = el('span', 'slalom__time');
  private readonly gatesValue = el('span', 'slalom__gates');
  private readonly overlay = el('p', 'slalom__overlay');
  private readonly announce = el('p', 'slalom__status');
  private readonly waxResult = el('p', 'slalom__wax-result');
  private readonly bestLine = el('p', 'slalom__best');
  private readonly waxButtons = new Map<Wax, HTMLButtonElement>();
  private readonly cleanUp = new AbortController();

  constructor(private readonly weather: SlalomWeather) {
    this.world = this.newRun();
    this.context = this.canvas.getContext('2d')!;
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', l('canvas', { snow: l(SNOW_TEXT[weather.snow]) }));
    this.scene = makeScene(weather, this.canvas, this.calm);
    this.announce.setAttribute('role', 'status');

    const stats = el('p', 'slalom__stats');
    stats.append(
      el('span', 'slalom__label', `${l('time')} `),
      this.timeValue,
      ' · ',
      this.gatesValue,
    );
    const stage = el('div', 'slalom__stage');
    stage.append(this.canvas, this.overlay);

    const wind = this.windText();
    this.elements = [
      el('p', 'slalom__weather', this.weatherText()),
      ...(wind ? [el('p', 'slalom__wind', wind)] : []),
      this.waxPicker(),
      stats,
      stage,
      this.announce,
      this.waxResult,
      this.bestLine,
      el('p', 'slalom__hint', l('hint')),
      // Under the slope: the picker above stays one short row on a small phone.
      el(
        'p',
        'slalom__wax-hint',
        l('waxHint', { cold: formatTemperature(-8), warm: formatTemperature(-1) }),
      ),
      el('p', 'slalom__note', l('nextCourse', { time: formatDuration(untilNextCourse() / 1000) })),
      el('p', 'slalom__note', l('game')),
    ];
    this.waxResult.hidden = true;
    this.showBest();
    this.updateStats();
    this.overlay.textContent = l('tapToStart');
    this.listen();
  }

  start() {
    this.fitCanvas();
    this.canvas.focus({ preventScroll: true });
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.cleanUp.abort();
  }

  private newRun(): SlalomWorld {
    return newWorld(makeCourse(this.day), {
      snow: this.weather.snow,
      temperature: this.weather.temperature,
      wax: this.saved.wax ?? 'allRound',
      wind: this.weather.wind,
    });
  }

  /** The glide wax: a row of toggle buttons, kept for next time. */
  private waxPicker(): HTMLElement {
    const group = el('div', 'slalom__wax');
    const heading = el('p', 'slalom__wax-heading', l('waxHeading'));
    heading.id = 'slalom-wax-heading';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', heading.id);
    const row = el('div', 'slalom__wax-row');
    for (const wax of WAXES) {
      const button = el('button', 'button slalom__wax-button', l(WAX_TEXT[wax]));
      button.type = 'button';
      button.addEventListener('click', () => {
        if (this.phase === 'running') return;
        this.saved.wax = wax;
        save(this.saved);
        this.world.conditions.wax = wax;
        this.showWax();
      });
      this.waxButtons.set(wax, button);
      row.append(button);
    }
    group.append(heading, row);
    this.showWax();
    return group;
  }

  private showWax() {
    const chosen = this.saved.wax ?? 'allRound';
    for (const [wax, button] of this.waxButtons) {
      button.setAttribute('aria-pressed', String(wax === chosen));
    }
  }

  // ── Input ──

  private listen() {
    const signal = this.cleanUp.signal;
    const stage = this.canvas.parentElement ?? this.canvas;
    const side = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      return event.clientX < box.left + box.width / 2 ? 'left' : 'right';
    };
    stage.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        if (this.begin()) return;
        stage.setPointerCapture?.(event.pointerId);
        this.fingers.set(event.pointerId, side(event));
      },
      { signal },
    );
    stage.addEventListener(
      'pointermove',
      (event) => {
        if (this.fingers.has(event.pointerId)) this.fingers.set(event.pointerId, side(event));
      },
      { signal },
    );
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stage.addEventListener(type, (event) => this.fingers.delete(event.pointerId), { signal });
    }
    // iPhone Safari: a held finger would select text, zoom or open a callout.
    stage.addEventListener('touchstart', (event) => event.preventDefault(), {
      signal,
      passive: false,
    });
    stage.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });

    dialog.addEventListener(
      'keydown',
      (event) => {
        const key = keyName(event.key);
        if (!key) return;
        // Space and Enter on a button press it, as always (unless skiing).
        if (event.target instanceof HTMLButtonElement && this.phase !== 'running') return;
        event.preventDefault();
        if (this.begin()) return;
        if (key !== 'start') this.keys.add(key);
      },
      { signal },
    );
    dialog.addEventListener(
      'keyup',
      (event) => {
        const key = keyName(event.key);
        if (key === 'left' || key === 'right') this.keys.delete(key);
      },
      { signal },
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden && this.phase === 'running') this.pause();
      },
      { signal },
    );
    window.addEventListener('resize', () => this.fitCanvas(), { signal });
  }

  /** −1 left, 1 right, 0 both or neither. */
  private turn(): number {
    const held = new Set([...this.keys, ...this.fingers.values()]);
    return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  }

  /** Starts, resumes or restarts a run on a tap or key; true if it did. */
  private begin(): boolean {
    if (this.phase === 'running') return false;
    if (this.phase === 'over') {
      if (performance.now() - this.overAt < RESTART_DELAY_MS) return true;
      this.world = this.newRun();
      this.scene.trail = [];
      this.announce.textContent = '';
      this.waxResult.hidden = true;
    }
    this.phase = 'running';
    this.overlay.hidden = true;
    for (const button of this.waxButtons.values()) button.disabled = true;
    this.keys.clear();
    this.fingers.clear();
    this.last = performance.now();
    this.spare = 0;
    this.loop();
    // The same press also turns.
    return false;
  }

  private pause() {
    this.phase = 'paused';
    cancelAnimationFrame(this.frame);
    this.keys.clear();
    this.fingers.clear();
    this.overlay.textContent = l('paused');
    this.overlay.hidden = false;
  }

  // ── The run ──

  private loop() {
    this.frame = requestAnimationFrame((now) => {
      if (this.phase !== 'running') return;
      // Fixed steps: the same run on 60 Hz and 120 Hz screens.
      const due = stepsDue(this.spare, now - this.last);
      this.spare = due.spare;
      this.last = now;
      const input = { turn: this.turn() };
      for (let i = 0; i < due.steps && !this.world.done; i++) step(this.world, input);
      moveScene(this.scene, this.world, this.weather, due.steps);
      this.happened();
      this.render();
      this.updateStats();
      if (this.world.done) this.end();
      else this.loop();
    });
  }

  /** Words for screen readers (the screen shows the rest). */
  private happened() {
    for (const event of this.world.events) {
      if (event.type === 'missed') this.announce.textContent = l('missed');
    }
    this.world.events = [];
  }

  private end() {
    this.phase = 'over';
    this.overAt = performance.now();
    this.keys.clear();
    this.fingers.clear();
    for (const button of this.waxButtons.values()) button.disabled = false;
    const time = runTime(this.world);
    const { snow } = this.weather;
    let newBest = false;
    if (finished(this.world)) {
      const best = this.saved.best[snow];
      newBest = best === undefined || time < best;
      if (newBest) {
        this.saved.best[snow] = Math.round(time * 10) / 10;
        save(this.saved);
      }
      this.announce.textContent =
        this.world.missed === 0
          ? l('clean', { time: seconds(time) })
          : l('withMissed', {
              time: seconds(time),
              missed: this.world.missed,
              penalty: this.world.missed * MISSED_SECONDS,
            });
    } else {
      this.announce.textContent = l('outOfTime');
    }
    this.showWaxResult();
    this.showBest();
    funOverlay(
      this.overlay,
      l('time'),
      finished(this.world) ? seconds(time) : '–',
      l('again'),
      newBest && finished(this.world) ? l('newBest') : undefined,
    );
    this.overlay.hidden = false;
    this.render();
  }

  /** After a run: was the wax right for the temperature? */
  private showWaxResult() {
    const { temperature } = this.weather;
    if (temperature === undefined) return;
    const right = rightWax(temperature);
    const yours = this.world.conditions.wax;
    const values = { temperature: formatTemperature(temperature), wax: l(WAX_TEXT[right]) };
    this.waxResult.textContent =
      yours === right
        ? l('waxRight', values)
        : l('waxWrong', { ...values, yours: l(WAX_TEXT[yours]) });
    this.waxResult.hidden = false;
  }

  private showBest() {
    const best = this.saved.best[this.weather.snow];
    this.bestLine.textContent = best === undefined ? '' : l('best', { time: seconds(best) });
    this.bestLine.hidden = best === undefined;
  }

  private render() {
    drawSlalom(this.context, this.world, this.weather, this.scene);
  }

  private updateStats() {
    const time = seconds(runTime(this.world));
    if (this.timeValue.textContent !== time) this.timeValue.textContent = time;
    const gates = l('gates', { passed: this.world.passed, total: GATES });
    if (this.gatesValue.textContent !== gates) this.gatesValue.textContent = gates;
  }

  private fitCanvas() {
    const shownWidth = this.canvas.clientWidth || WIDTH;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(shownWidth * ratio);
    if (this.canvas.width !== width) {
      this.canvas.width = width;
      this.canvas.height = Math.round((width * HEIGHT) / WIDTH);
    }
    this.context.setTransform(width / WIDTH, 0, 0, width / WIDTH, 0, 0);
    this.render();
  }

  private weatherText(): string {
    const { temperature } = this.weather;
    if (temperature === undefined) return l('noWeather');
    const extras = [this.weather.night ? l('night') : '', this.weather.fog ? l('fog') : ''];
    return [
      l('weather', {
        snow: l(SNOW_TEXT[this.weather.snow]),
        temperature: formatTemperature(temperature),
      }),
      ...extras.filter(Boolean),
    ].join(' · ');
  }

  private windText(): string {
    if (this.weather.temperature === undefined || this.weather.windSpeed < WINDY) return '';
    return l('wind', {
      speed: formatWindSpeed(this.weather.windSpeed),
      from: windFrom(this.weather.windFrom),
    });
  }
}

/** The keys the slalom listens to. */
function keyName(key: string): 'left' | 'right' | 'start' | undefined {
  switch (key) {
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return 'left';
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 'right';
    case ' ':
    case 'Enter':
    case 'ArrowDown':
      return 'start';
    default:
      return undefined;
  }
}

/** "42.3 s" in the app's language. */
function seconds(value: number): string {
  const number = new Intl.NumberFormat(currentUnits().dateLocale, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
  return `${number} s`;
}

function loadSaved(): Saved {
  const stored = readStored(STORAGE_KEY) as Partial<Saved> | undefined;
  const best: Saved['best'] = {};
  if (stored && typeof stored === 'object' && stored.best && typeof stored.best === 'object') {
    for (const snow of Object.keys(SNOW) as SlalomSnow[]) {
      const value = (stored.best as Record<string, unknown>)[snow];
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) best[snow] = value;
    }
  }
  const wax =
    stored && typeof stored === 'object' && WAXES.includes(stored.wax as Wax)
      ? (stored.wax as Wax)
      : undefined;
  return { version: 1, best, ...(wax ? { wax } : {}) };
}

function save(saved: Saved) {
  writeStored(STORAGE_KEY, saved);
}
