// "🚗 Drift here" (the ⋯ menu): a 20-second drift game on a small track,
// the road and the wind from the weather now at the place shown (the
// forecast already loaded: no request of its own). Loaded on demand with
// its CSS; the card is the #drift dialog in index.html (modal).

import './drift.css';
import { el } from '../dom';
import {
  formatCoordinates,
  formatDuration,
  formatPercent,
  formatTemperature,
  formatWindSpeed,
  windFrom,
} from '../format';
import type { PickedPoint } from '../map';
import { readStored, writeStored } from '../storage';
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { placeHash } from '../place-link';
import { courseDay, makeCourse, untilNextCourse } from './course';
import { driftHash, isDriftLink, readDriftHash, thinPath, type SharedRun } from './link';
import { POP_STEPS, draw, makeWeatherParticles, readColours, type Colours, type Pop } from './draw';
import {
  GRIP,
  HEIGHT,
  WIDTH,
  driftAngle,
  finish,
  finished,
  newWorld,
  secondsLeft,
  speedOf,
  step,
  stepsDue,
  windPush,
  type Steer,
  type Surface,
  type World,
} from './physics';
import { roadFor, type Road } from './surface';
import {
  pauseSound,
  playBanked,
  playChime,
  playCombo,
  playFanfare,
  playThud,
  setSound,
  soundAwake,
  soundFrame,
} from './sound';
import { d, type TextName } from './texts';

const STORAGE_KEY = 'drift';
// A tap right as the run ends shouldn't start the next one.
const RESTART_DELAY_MS = 700;
// Wind worth mentioning, m/s.
const WINDY = 3;

const ON: Record<Surface, TextName> = {
  dry: 'onDry',
  rain: 'onRain',
  snow: 'onSnow',
  ice: 'onIce',
  glare: 'onGlare',
};

interface Saved {
  version: 1;
  best: Partial<Record<Surface, number>>;
  /** Sound on (off until the player turns it on). */
  sound?: boolean;
}

type Phase = 'ready' | 'running' | 'paused' | 'over';

const dialog = document.querySelector<HTMLDialogElement>('#drift')!;
const title = dialog.querySelector<HTMLElement>('.drift__title-text')!;
const body = dialog.querySelector<HTMLElement>('.drift__body')!;
dialog.querySelector('.drift__close')!.addEventListener('click', () => dialog.close());

let game: Game | undefined;
dialog.addEventListener('close', () => {
  game?.stop();
  game = undefined;
  // A friend's link is used up: the address goes back to plain.
  if (isDriftLink(window.location.hash)) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
});

/** Opens the game for the place shown and its weather now. */
export function openDrift(point: PickedPoint, forecast: Forecast | undefined): void {
  show(point, roadFor(forecast), courseDay());
}

/**
 * A friend's run from a #drift= link: the same day's course and the weather
 * they had, their run as the ghost to beat. False for an odd link.
 */
export function openDriftLink(hash: string): boolean {
  const run = readDriftHash(hash);
  if (!run) return false;
  const point: PickedPoint = {
    lat: run.lat,
    lng: run.lng,
    ...(run.name ? { name: run.name } : {}),
  };
  const road: Road = {
    surface: run.surface,
    temperature: run.temperature,
    windSpeed: run.windSpeed,
    windFrom: run.windFrom,
    push: windPush(run.windSpeed, run.windFrom),
    night: run.night,
    fog: run.fog,
  };
  show(point, road, run.day, run);
  return true;
}

function show(point: PickedPoint, road: Road, day: string, challenge?: SharedRun) {
  game?.stop();
  title.textContent = d('title', { place: point.name ?? placeText(point) });
  game = new Game(point, road, day, challenge);
  body.replaceChildren(...game.elements);
  if (!dialog.open) dialog.showModal();
  game.start();
}

function placeText(point: PickedPoint): string {
  return formatCoordinates(point.lat, point.lng);
}

class Game {
  readonly elements: HTMLElement[];
  private readonly road: Road;
  private readonly hasWeather: boolean;
  private world: World;
  private phase: Phase = 'ready';
  private frame = 0;
  private last = 0;
  private spare = 0;
  private overAt = 0;
  private readonly held = new Map<number | string, Steer>();
  private colours: Colours;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private particles: ReturnType<typeof makeWeatherParticles>;
  private readonly canvas = el('canvas', 'drift__canvas');
  private readonly context: CanvasRenderingContext2D;
  private readonly scoreValue = el('span', 'drift__score');
  private readonly lapValue = el('span', 'drift__lap');
  private readonly soundButton = el('button', 'button drift__sound');
  private pops: Pop[] = [];
  private readonly timeValue = el('span', 'drift__time');
  private readonly overlay = el('p', 'drift__overlay');
  private readonly bestLine = el('p', 'drift__best');
  private readonly announce = el('p', 'drift__status');
  private readonly shareButton = el('button', 'button drift__share', d('shareResult'));
  private readonly cleanUp = new AbortController();

  constructor(
    private readonly point: PickedPoint,
    road: Road,
    private readonly day: string,
    private readonly challenge?: SharedRun,
  ) {
    this.road = road;
    this.hasWeather = this.road.temperature !== undefined;
    this.world = this.newRun();
    this.context = this.canvas.getContext('2d')!;
    this.colours = readColours(dialog);
    this.particles = makeWeatherParticles(this.world, this.reducedMotion ? 12 : 60);

    // Focused on opening, so the arrow keys play at once (not the × button).
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', d('canvas', { surface: d(this.road.surface) }));
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.announce.setAttribute('role', 'status');
    this.shareButton.type = 'button';
    this.shareButton.disabled = true;

    const stats = el('p', 'drift__stats');
    stats.append(
      el('span', 'drift__label', `${d('score')} `),
      this.scoreValue,
      ' · ',
      this.lapValue,
      ' · ',
      this.timeValue,
    );
    const stage = el('div', 'drift__stage');
    stage.append(this.canvas, this.overlay);
    // The best score and the sound switch, then the actions side by side.
    const footer = el('div', 'drift__footer');
    footer.append(this.bestLine, this.soundButton);
    const actions = el('div', 'drift__actions');
    actions.append(this.shareButton);
    if (challenge) {
      // A friend's run keeps their weather (fair); this is your own race,
      // in the weather there today: the place opens, then the game.
      const today = el('button', 'button drift__today', d('today'));
      today.type = 'button';
      today.addEventListener('click', () => {
        window.dispatchEvent(new CustomEvent('weatherpin:drift-here', { detail: this.point }));
        dialog.close();
        window.location.hash = placeHash(this.point);
      });
      actions.append(today);
    }
    this.soundButton.type = 'button';
    this.showSound();

    // The hints last: on small screens the buttons stay in view first.
    this.elements = [
      el('p', 'drift__road', this.roadText()),
      ...(this.windText() ? [el('p', 'drift__wind', this.windText())] : []),
      stats,
      stage,
      footer,
      actions,
      this.announce,
      el('p', 'drift__hint', d('hint')),
      // Today's course: when the next one comes (as the daily quiz says).
      ...(day === courseDay()
        ? [
            el(
              'p',
              'drift__note drift__next',
              d('nextCourse', { time: formatDuration(untilNextCourse() / 1000) }),
            ),
          ]
        : []),
      el('p', 'drift__note', d('game')),
    ];
    this.showBest();
    this.updateStats();
    this.overlay.textContent = challenge
      ? d('beat', { score: number(challenge.score) })
      : d('tapToStart');
    this.listen();
  }

  start() {
    this.fitCanvas();
    this.render();
    this.canvas.focus();
  }

  stop() {
    pauseSound();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.cleanUp.abort();
  }

  private newRun(): World {
    this.pops = [];
    return newWorld(this.road.surface, this.road.push, makeCourse(this.day));
  }

  // ── Input ──

  private listen() {
    const signal = this.cleanUp.signal;
    const side = (event: PointerEvent): Steer => {
      const box = this.canvas.getBoundingClientRect();
      return event.clientX < box.left + box.width / 2 ? -1 : 1;
    };
    const stage = this.canvas.parentElement ?? this.canvas;
    stage.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        if (this.begin()) return;
        stage.setPointerCapture?.(event.pointerId);
        this.held.set(event.pointerId, side(event));
      },
      { signal },
    );
    stage.addEventListener(
      'pointermove',
      (event) => {
        if (this.held.has(event.pointerId)) this.held.set(event.pointerId, side(event));
      },
      { signal },
    );
    // iPhone Safari: a held touch would select text or open a callout.
    stage.addEventListener('touchstart', (event) => event.preventDefault(), {
      signal,
      passive: false,
    });
    stage.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
    stage.addEventListener('touchend', () => this.wakeSound(), { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stage.addEventListener(type, (event) => this.held.delete(event.pointerId), { signal });
    }

    dialog.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        // Only while playing or about to: arrows elsewhere stay normal.
        if (event.target instanceof HTMLButtonElement && this.phase !== 'running') return;
        event.preventDefault();
        if (this.begin()) return;
        this.held.set(event.key, event.key === 'ArrowLeft' ? -1 : 1);
      },
      { signal },
    );
    dialog.addEventListener(
      'keyup',
      (event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') this.held.delete(event.key);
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
    this.shareButton.addEventListener('click', () => void this.share(), { signal });
    this.soundButton.addEventListener(
      'click',
      () => {
        const on = !loadSaved().sound;
        writeStored(STORAGE_KEY, { ...loadSaved(), sound: on });
        this.showSound();
        void setSound(on).then(() => playChime(false));
      },
      { signal },
    );
  }

  /**
   * Sound left on last time: browsers only let it start from a tap or a
   * key, so the tap that starts the run starts it (an iPhone also wants
   * the finger lifted: called on touchend too).
   */
  private wakeSound() {
    if (loadSaved().sound === true && !soundAwake()) void setSound(true);
  }

  /** Starts, resumes or restarts a run on a tap or key; true if it did. */
  private begin(): boolean {
    this.wakeSound();
    if (this.phase === 'running') return false;
    if (this.phase === 'over') {
      if (performance.now() - this.overAt < RESTART_DELAY_MS) return true;
      this.world = this.newRun();
      this.particles = makeWeatherParticles(this.world, this.reducedMotion ? 12 : 60);
      this.announce.textContent = '';
    }
    this.phase = 'running';
    this.overlay.hidden = true;
    this.held.clear();
    this.last = performance.now();
    this.spare = 0;
    this.colours = readColours(dialog);
    this.loop();
    return false;
  }

  private steer(): Steer {
    let total = 0;
    for (const value of this.held.values()) total += value;
    return Math.sign(total) as Steer;
  }

  private pause() {
    pauseSound();
    this.phase = 'paused';
    cancelAnimationFrame(this.frame);
    this.held.clear();
    this.overlay.textContent = d('paused');
    this.overlay.hidden = false;
  }

  // ── The run ──

  private loop() {
    this.frame = requestAnimationFrame((now) => {
      if (this.phase !== 'running') return;
      // Fixed steps: the same game on 60 Hz and 120 Hz screens.
      const due = stepsDue(this.spare, now - this.last);
      this.spare = due.spare;
      this.last = now;
      for (let i = 0; i < due.steps; i++) step(this.world, this.steer());
      this.happened(due.steps);
      soundFrame(speedOf(this.world), driftAngle(this.world), this.world.drifting, true);
      this.render();
      this.updateStats();
      if (finished(this.world)) this.end();
      else this.loop();
    });
  }

  /** The steps' events as words over the car and sounds; older words fade. */
  private happened(steps: number) {
    for (const pop of this.pops) pop.age += steps;
    this.pops = this.pops.filter((pop) => pop.age < POP_STEPS);
    const at = { x: this.world.x, y: this.world.y - 18, age: 0 };
    const say = (text: string, kind: Pop['kind']) => this.pops.push({ ...at, text, kind });
    for (const event of this.world.events) {
      switch (event.type) {
        case 'gate':
          say(
            d(event.drifting ? 'popDriftGate' : 'popGate', { points: event.points }),
            event.drifting ? 'great' : 'good',
          );
          playChime(event.drifting);
          break;
        case 'lap':
          if (event.clean) {
            say(d('popCleanLap', { points: event.points }), 'great');
            playFanfare();
          } else say(d('popLap', { laps: this.world.laps }), 'good');
          break;
        case 'cone':
        case 'wall':
          say(d('popHit'), 'bad');
          playThud();
          break;
        case 'wiped':
          say(d('popWiped', { points: event.points }), 'bad');
          break;
        case 'banked': {
          const name = event.points < 150 ? 'popNice' : event.points < 500 ? 'popBig' : 'popHuge';
          const text = d(name, { points: event.points });
          say(event.long ? d('plusSecond', { text }) : text, event.points < 150 ? 'good' : 'great');
          playBanked(event.points);
          break;
        }
        case 'combo':
          playCombo(event.level);
          break;
      }
    }
    this.world.events = [];
  }

  private showSound() {
    const on = loadSaved().sound === true;
    // The icon is only a picture: the button's name says it in words.
    const icon = el('span', 'drift__sound-icon', on ? '🔊' : '🔇');
    icon.setAttribute('aria-hidden', 'true');
    this.soundButton.replaceChildren(icon);
    this.soundButton.setAttribute('aria-pressed', String(on));
    this.soundButton.setAttribute('aria-label', d(on ? 'soundOn' : 'soundOff'));
  }

  private end() {
    finish(this.world);
    this.happened(0);
    soundFrame(0, 0, false, false);
    this.phase = 'over';
    this.overAt = performance.now();
    this.held.clear();
    const score = Math.round(this.world.score);
    const on = d(ON[this.road.surface]);
    const saved = loadSaved();
    const best = saved.best[this.road.surface] ?? 0;
    const newBest = score > best;
    if (newBest)
      writeStored(STORAGE_KEY, { ...saved, best: { ...saved.best, [this.road.surface]: score } });
    this.showBest();
    const result = d('result', { score: number(score), on, laps: this.world.laps });
    if (newBest && score > 0) playFanfare();
    this.announce.textContent = newBest && score > 0 ? `${result} ${d('newBest', { on })}` : result;
    this.overlay.textContent = d('tapAgain');
    this.overlay.hidden = false;
    this.shareButton.disabled = false;
  }

  private render() {
    draw(
      this.context,
      this.world,
      this.colours,
      this.phase === 'running' ? this.particles : [],
      !this.reducedMotion,
      this.pops,
      this.world.pending > 0
        ? d('counter', { points: Math.round(this.world.pending), combo: this.world.combo })
        : '',
      this.ghost(),
      {
        night: this.road.night,
        fog: this.road.fog,
        windSpeed: this.road.windSpeed,
        windFrom: this.road.windFrom,
      },
    );
  }

  /** The friend's car at this moment of the run, between two path points. */
  private ghost(): { x: number; y: number; heading: number } | undefined {
    const path = this.challenge?.path;
    if (!path || this.phase === 'ready' || path.length < 3) return undefined;
    const at = this.world.steps / (this.challenge?.pathEvery ?? 30);
    const i = Math.min(Math.floor(at), path.length / 3 - 1);
    const j = Math.min(i + 1, path.length / 3 - 1);
    const k = Math.min(1, at - i);
    const mix = (a: number, b: number) => a + (b - a) * k;
    return {
      x: mix(path[i * 3], path[j * 3]),
      y: mix(path[i * 3 + 1], path[j * 3 + 1]),
      heading: mix(path[i * 3 + 2], path[j * 3 + 2]) / 100,
    };
  }

  private updateStats() {
    const score = number(Math.round(this.world.score));
    if (this.scoreValue.textContent !== score) this.scoreValue.textContent = score;
    const lap = d('lap', {
      lap: this.world.laps + 1,
      gate: this.world.gate + 1,
      gates: this.world.course.gates.length,
    });
    if (this.lapValue.textContent !== lap) this.lapValue.textContent = lap;
    const time = d('time', { seconds: secondsLeft(this.world) });
    if (this.timeValue.textContent !== time) this.timeValue.textContent = time;
  }

  /** Sharp on high-density screens: the bitmap follows the shown size. */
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

  // ── Words ──

  private roadText(): string {
    if (!this.hasWeather) return d('noWeather');
    const extras = [this.road.night ? d('night') : '', this.road.fog ? d('fog') : ''].filter(
      Boolean,
    );
    return [
      d('road', {
        surface: d(this.road.surface),
        temperature: formatTemperature(this.road.temperature!),
        grip: formatPercent((GRIP[this.road.surface] / GRIP.dry) * 100),
      }),
      ...extras,
    ].join(' · ');
  }

  private windText(): string {
    if (!this.hasWeather || this.road.windSpeed < WINDY) return '';
    return d('wind', {
      speed: formatWindSpeed(this.road.windSpeed),
      from: windFrom(this.road.windFrom),
    });
  }

  private showBest() {
    const best = loadSaved().best[this.road.surface];
    this.bestLine.textContent = best
      ? d('best', { on: d(ON[this.road.surface]), score: number(best) })
      : '';
  }

  private async share() {
    const place = this.point.name ?? placeText(this.point);
    const text = d('shareText', {
      score: number(Math.round(this.world.score)),
      on: d(ON[this.road.surface]),
      place,
      temperature: this.hasWeather ? formatTemperature(this.road.temperature!) : '–',
    });
    const link = driftHash({
      day: this.day,
      lat: this.point.lat,
      lng: this.point.lng,
      surface: this.road.surface,
      temperature: this.road.temperature,
      windSpeed: this.road.windSpeed,
      windFrom: this.road.windFrom,
      night: this.road.night,
      fog: this.road.fog,
      score: Math.round(this.world.score),
      path: thinPath(this.world.path),
      name: this.point.name,
    });
    const url = `${window.location.origin}${window.location.pathname}${link}`;
    const message = `${text}\n${d('beatMine')}\n${url}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: message });
        window.dispatchEvent(new Event('weatherpin:shared'));
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(message);
      this.announce.textContent = d('copied');
      window.dispatchEvent(new Event('weatherpin:shared'));
    } catch {
      this.announce.textContent = d('copyFailed');
    }
  }
}

function number(value: number): string {
  return new Intl.NumberFormat(currentUnits().dateLocale).format(value);
}

function loadSaved(): Saved {
  const stored = readStored(STORAGE_KEY) as Partial<Saved> | undefined;
  const best: Saved['best'] = {};
  if (stored && typeof stored === 'object' && stored.best && typeof stored.best === 'object') {
    for (const surface of Object.keys(GRIP) as Surface[]) {
      const value = (stored.best as Record<string, unknown>)[surface];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        best[surface] = Math.round(value);
      }
    }
  }
  const sound = stored && typeof stored === 'object' && stored.sound === true;
  return sound ? { version: 1, best, sound } : { version: 1, best };
}
