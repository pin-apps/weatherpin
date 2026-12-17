// "🚗 Drift here" (the ⋯ menu): a 20-second drift game on a small track,
// the road and the wind from the weather now at the place shown (the
// forecast already loaded: no request of its own). Loaded on demand with
// its CSS; the card is the #drift dialog in index.html (modal).

import './drift.css';
import { el, estimateNote } from '../dom';
import { funOverlay, funSound, onButton, shareResult } from '../fun';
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
import {
  CAR_COLOURS,
  PARTS,
  STANDARD_CAR,
  carCode,
  carFromCode,
  carStats,
  enginePower,
  isStandard,
  type Car,
  type PartName,
} from './car';
import { courseDay, makeCourse, untilNextCourse } from './course';
import { driftHash, isDriftLink, readDriftHash, thinPath, type SharedRun } from './link';
import {
  PAINT,
  POP_STEPS,
  draw,
  drawCarPreview,
  makeWeatherParticles,
  readColours,
  type Colours,
  type Pop,
} from './draw';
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
  /** The car each best score was driven with (car.ts `carCode`). */
  bestCar?: Partial<Record<Surface, string>>;
  /** Sound on (off until the player turns it on). */
  sound?: boolean;
  /** The player's build (`carCode`); the standard car when missing. */
  car?: string;
  /** The name on the car's door. */
  door?: string;
}

// The name on the door: short enough to fit on the car.
const DOOR_MAX = 12;

type Phase = 'ready' | 'running' | 'paused' | 'over';

const dialog = document.querySelector<HTMLDialogElement>('#drift')!;
const title = dialog.querySelector<HTMLElement>('.drift__title-text')!;
const emoji = dialog.querySelector<HTMLElement>('.drift__title-emoji')!;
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
    power: run.power,
  };
  show(point, road, run.day, run);
  return true;
}

/**
 * The daily drift challenge (daily-drift/): the day's place and frozen
 * road; each finished run's steering goes to `submit` (the server replays
 * it), and Share and the way back are the challenge's own.
 */
export interface DailyMode {
  title: string;
  /** In place of the 🚗 before the title. */
  emoji: string;
  /** Under the track: what this run is for. */
  note: string;
  backLabel: string;
  /** Shown while a run is on its way. */
  sending: string;
  back(): void;
  /** A finished run; resolves with the line to show. Absent: practice. */
  /** The game's score goes too: the server answers at once and checks the run after. */
  submit?(steer: Steer[], car: string, score: number): Promise<string>;
  shareText(score: number): string;
}

/** Opens the game in the daily challenge (or its practice with a ghost). */
export function openDailyDrift(
  point: PickedPoint,
  road: Road,
  day: string,
  daily: DailyMode,
  ghost?: SharedRun,
): void {
  show(point, road, day, ghost, daily);
}

/** The game's dialog, for the challenge's own screens between runs. */
export function driftDialog(titleEmoji: string): {
  dialog: HTMLDialogElement;
  title: HTMLElement;
  body: HTMLElement;
} {
  game?.stop();
  game = undefined;
  emoji.textContent = titleEmoji;
  return { dialog, title, body };
}

function show(
  point: PickedPoint,
  road: Road,
  day: string,
  challenge?: SharedRun,
  daily?: DailyMode,
) {
  game?.stop();
  title.textContent = daily?.title ?? d('title', { place: point.name ?? placeText(point) });
  emoji.textContent = daily?.emoji ?? '🚗';
  game = new Game(point, road, day, challenge, daily);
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
  private readonly soundButton = funSound(false);
  private pops: Pop[] = [];
  private readonly timeValue = el('span', 'drift__time');
  private readonly overlay = el('p', 'drift__overlay');
  private readonly bestLine = el('p', 'drift__best');
  private readonly announce = el('p', 'drift__status');
  private readonly garageButton = el('button', 'button drift__garage', d('garageButton'));
  private readonly cleanUp = new AbortController();
  private car: Car = loadSaved().car;
  private inGarage = false;
  /** The steering at each step of this run (the daily challenge sends it). */
  private runSteer: Steer[] = [];

  constructor(
    private readonly point: PickedPoint,
    road: Road,
    private readonly day: string,
    private readonly challenge?: SharedRun,
    private readonly daily?: DailyMode,
  ) {
    this.road = road;
    this.hasWeather = this.road.temperature !== undefined;
    this.world = this.newRun();
    this.context = this.canvas.getContext('2d')!;
    this.colours = this.paint();
    this.particles = makeWeatherParticles(this.world, this.reducedMotion ? 12 : 60);

    // Focused on opening, so the arrow keys play at once (not the × button).
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', d('canvas', { surface: d(this.road.surface) }));
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.announce.setAttribute('role', 'status');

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
    // Share is in the "again" box over the track (funOverlay); here the
    // garage, and on a friend's run your own race.
    const actions = el('div', 'drift__actions');
    this.garageButton.type = 'button';
    actions.append(this.garageButton);
    if (daily) {
      const back = el('button', 'button drift__back', daily.backLabel);
      back.type = 'button';
      back.addEventListener('click', () => daily.back());
      actions.prepend(back);
    } else if (challenge) {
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
    } else {
      // The daily challenge's only way in from the app (owner, 2026-12-15):
      // drifters are the ones likely to want it.
      const daily = el('button', 'button drift__daily-link', d('dailyLink'));
      daily.type = 'button';
      daily.addEventListener('click', () => {
        import('../daily-drift/daily').then(
          ({ openDaily }) => openDaily(),
          () => (this.announce.textContent = d('dailyFailed')),
        );
      });
      actions.append(daily);
    }
    // In the title bar beside ×, as in every game (the last game's goes).
    dialog.querySelector('.fun-sound')?.remove();
    dialog.querySelector('.drift__close')!.before(this.soundButton);
    this.showSound();

    // The hints last: on small screens the buttons stay in view first.
    this.elements = [
      el('p', 'drift__road', this.roadText()),
      ...(this.windText() ? [el('p', 'drift__wind', this.windText())] : []),
      stats,
      stage,
      this.bestLine,
      actions,
      this.announce,
      el('p', 'drift__hint', d('hint')),
      // Today's course: when the next one comes (as the daily quiz says).
      ...(daily ? [el('p', 'drift__note drift__daily', daily.note)] : []),
      ...(!daily && day === courseDay()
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
      ? isStandard(challenge.car)
        ? d('beat', { score: number(challenge.score) })
        : d('beatWith', { score: number(challenge.score), car: describeCar(challenge.car) })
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
    this.runSteer = [];
    return newWorld(
      this.road.surface,
      this.road.push,
      makeCourse(this.day),
      carStats(this.car, { temperature: this.road.temperature, power: this.road.power }),
    );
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
        // Share in the "again" box is a button, not the track.
        if (onButton(event)) return;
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
    stage.addEventListener('touchstart', (event) => onButton(event) || event.preventDefault(), {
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
        if (this.inGarage) return;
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
    this.garageButton.addEventListener('click', () => this.openGarage(), { signal });
    this.soundButton.addEventListener(
      'click',
      () => {
        const on = !loadSaved().sound;
        writeStored(STORAGE_KEY, { ...savedForWrite(loadSaved()), sound: on });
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
    this.colours = this.paint();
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
      for (let i = 0; i < due.steps && !finished(this.world); i++) {
        const steer = this.steer();
        this.runSteer.push(steer);
        step(this.world, steer);
      }
      this.happened(due.steps);
      soundFrame(
        speedOf(this.world),
        driftAngle(this.world),
        this.world.drifting,
        true,
        this.car.engine === 'electric',
      );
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
    funSound(loadSaved().sound === true, this.soundButton);
  }

  private end() {
    finish(this.world);
    this.happened(0);
    soundFrame(0, 0, false, false);
    this.phase = 'over';
    this.overAt = performance.now();
    this.held.clear();
    const score = Math.round(this.world.score);
    if (this.daily) {
      this.endDaily(score, this.daily);
      return;
    }
    const on = d(ON[this.road.surface]);
    const saved = loadSaved();
    const best = saved.best[this.road.surface] ?? 0;
    const newBest = score > best;
    if (newBest)
      writeStored(STORAGE_KEY, {
        ...savedForWrite(saved),
        best: { ...saved.best, [this.road.surface]: score },
        bestCar: { ...saved.bestCar, [this.road.surface]: carCode(this.car) },
      });
    this.showBest();
    const result = d('result', { score: number(score), on, laps: this.world.laps });
    if (newBest && score > 0) playFanfare();
    this.announce.textContent = newBest && score > 0 ? `${result} ${d('newBest', { on })}` : result;
    funOverlay(
      this.overlay,
      d('score'),
      number(score),
      d('tapAgain'),
      newBest && score > 0 ? d('bestPill') : undefined,
      () => void this.share(),
    );
    this.overlay.hidden = false;
  }

  /** A daily run: the score at once, then what the server made of it. */
  private endDaily(score: number, daily: DailyMode) {
    const share = () =>
      void shareResult(daily.shareText(score), (said) => {
        this.announce.textContent = said;
      });
    funOverlay(this.overlay, d('score'), number(score), d('tapAgain'), undefined, share);
    this.overlay.hidden = false;
    if (!daily.submit) return;
    const steer = this.runSteer;
    this.announce.textContent = daily.sending;
    void daily.submit(steer, carCode(this.car), score).then((line) => {
      this.announce.textContent = line;
    });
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

  // ── The garage ──

  /** The app's colours, the car in its paint (an edge on white and black). */
  private paint(car: Car = this.car): Colours {
    const colours = readColours(dialog);
    const paint = PAINT[car.colour];
    if (!paint) return colours;
    const edged = car.colour === 'white' || car.colour === 'black';
    return { ...colours, car: paint, ...(edged ? { outline: colours.ink } : {}) };
  }

  /** The garage in the card: parts as toggle rows, a preview, the note. */
  private openGarage() {
    if (this.phase === 'running') this.pause();
    this.inGarage = true;
    let car = { ...this.car };
    let door = loadSaved().door;

    const preview = el('canvas', 'drift__preview');
    preview.setAttribute('role', 'img');
    const previewContext = preview.getContext('2d');
    const summary = el('p', 'drift__car-summary');
    // The engine's power here: follows the engine chosen (air or battery).
    const powerLine = el('p', 'drift__road');
    const redraw = () => {
      powerLine.textContent = this.powerText(car);
      powerLine.hidden = !powerLine.textContent;
      const label = d('carPreview', { car: describeCar(car) });
      preview.setAttribute('aria-label', door ? `${label} · ${door}` : label);
      summary.textContent = label;
      if (!previewContext) return;
      const ratio = window.devicePixelRatio || 1;
      const width = preview.clientWidth || 240;
      const height = Math.round(width * 0.42);
      preview.width = Math.round(width * ratio);
      preview.height = Math.round(height * ratio);
      previewContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      drawCarPreview(previewContext, width, height, this.paint(car), door);
    };

    const rows: HTMLElement[] = [];
    const pressAll: (() => void)[] = [];
    for (const name of Object.keys(PARTS) as PartName[]) {
      const id = `drift-part-${name}`;
      const label = el('p', 'drift__part-name', d(`part_${name}` as TextName));
      label.id = id;
      const options = el('div', 'drift__options');
      options.setAttribute('role', 'group');
      options.setAttribute('aria-labelledby', id);
      const hint = el('p', 'drift__part-hint');
      const buttons = (PARTS[name] as readonly string[]).map((value) => {
        const button = el('button', 'drift__option', d(`${name}_${value}` as TextName));
        button.type = 'button';
        button.addEventListener('click', () => {
          car = { ...car, [name]: value };
          press();
          redraw();
        });
        return button;
      });
      const press = () => {
        buttons.forEach((button, i) =>
          button.setAttribute('aria-pressed', String(PARTS[name][i] === car[name])),
        );
        hint.textContent = d(`hint_${name}_${car[name]}` as TextName, {
          temperature: formatTemperature(7),
        });
      };
      pressAll.push(press);
      press();
      options.append(...buttons);
      const row = el('div', 'drift__part');
      row.append(label, options, hint);
      rows.push(row);
    }

    const colourLabel = el('p', 'drift__part-name', d('part_colour'));
    colourLabel.id = 'drift-part-colour';
    const swatches = el('div', 'drift__options drift__swatches');
    swatches.setAttribute('role', 'group');
    swatches.setAttribute('aria-labelledby', 'drift-part-colour');
    const swatchButtons = CAR_COLOURS.map((colour) => {
      const button = el('button', `drift__swatch drift__swatch--${colour}`);
      button.type = 'button';
      button.setAttribute('aria-label', d(`colour_${colour}` as TextName));
      button.addEventListener('click', () => {
        car = { ...car, colour };
        pressColour();
        redraw();
      });
      return button;
    });
    const pressColour = () =>
      swatchButtons.forEach((button, i) =>
        button.setAttribute('aria-pressed', String(CAR_COLOURS[i] === car.colour)),
      );
    pressColour();
    swatches.append(...swatchButtons);
    const colourRow = el('div', 'drift__part');
    colourRow.append(colourLabel, swatches);

    const doorInput = el('input', 'drift__door');
    doorInput.id = 'drift-door';
    doorInput.type = 'text';
    doorInput.maxLength = DOOR_MAX;
    doorInput.autocomplete = 'off';
    doorInput.value = door;
    doorInput.addEventListener('input', () => {
      door = cleanDoor(doorInput.value);
      redraw();
    });
    const doorLabel = el('label', 'drift__part-name', d('doorName'));
    doorLabel.htmlFor = 'drift-door';
    const doorRow = el('div', 'drift__part');
    doorRow.append(doorLabel, doorInput);

    const reset = el('button', 'button drift__reset', d('resetCar'));
    reset.type = 'button';
    reset.addEventListener('click', () => {
      car = { ...STANDARD_CAR };
      pressAll.forEach((press) => press());
      pressColour();
      redraw();
    });
    const done = el('button', 'button drift__done', d('garageDone'));
    done.type = 'button';
    done.addEventListener('click', () => {
      this.car = car;
      writeStored(STORAGE_KEY, savedForWrite({ ...loadSaved(), car, door }));
      this.closeGarage();
    });
    const actions = el('div', 'drift__actions');
    actions.append(reset, done);

    const heading = el('h3', 'drift__garage-title', d('garage'));
    heading.tabIndex = -1;
    const conditions = [this.roadText(), this.windText()].filter(Boolean);
    body.replaceChildren(
      heading,
      el('p', 'drift__note', d('garageLead')),
      ...conditions.map((text) => el('p', 'drift__road', text)),
      powerLine,
      preview,
      summary,
      ...rows,
      colourRow,
      doorRow,
      actions,
      estimateNote(d('garageNote'), d('garageNoteRest')),
    );
    redraw();
    heading.focus();
  }

  /** Back to the track with the car chosen: a fresh run. */
  private closeGarage() {
    this.inGarage = false;
    this.world = this.newRun();
    this.particles = makeWeatherParticles(this.world, this.reducedMotion ? 12 : 60);
    this.colours = this.paint();
    this.phase = 'ready';
    this.overlay.textContent = d('tapToStart');
    this.overlay.hidden = false;
    this.announce.textContent = '';
    body.replaceChildren(...this.elements);
    this.updateStats();
    this.fitCanvas();
    this.garageButton.focus();
  }

  /**
   * "Air: +4 % engine power", or for an electric car "Battery: −8 % power"
   * (the cold), when it makes a difference.
   */
  private powerText(car: Car): string {
    if (!this.hasWeather) return '';
    const power = enginePower(car, { temperature: this.road.temperature, power: this.road.power });
    const change = Math.round((power - 1) * 100);
    if (change === 0) return '';
    const sign = change > 0 ? '+' : '−';
    const text = car.engine === 'electric' ? 'batteryPower' : 'airPower';
    return d(text, { power: `${sign}${formatPercent(Math.abs(change))}` });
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
    const saved = loadSaved();
    const best = saved.best[this.road.surface];
    const car = carFromCode(saved.bestCar?.[this.road.surface] ?? '');
    const on = d(ON[this.road.surface]);
    this.bestLine.textContent = !best
      ? ''
      : car && !isStandard(car)
        ? d('bestWith', { on, score: number(best), car: describeCar(car) })
        : d('best', { on, score: number(best) });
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
      power: this.road.power,
      car: this.car,
      score: Math.round(this.world.score),
      path: thinPath(this.world.path),
      name: this.point.name,
    });
    const url = `${window.location.origin}${window.location.pathname}${link}`;
    await shareResult(`${text}\n${d('beatMine')}\n${url}`, (said) => {
      this.announce.textContent = said;
    });
  }
}

function number(value: number): string {
  return new Intl.NumberFormat(currentUnits().dateLocale).format(value);
}

/** What's saved, read back and checked (anything odd is left out). */
interface Loaded {
  best: Partial<Record<Surface, number>>;
  bestCar: Partial<Record<Surface, string>>;
  sound: boolean;
  car: Car;
  door: string;
}

function loadSaved(): Loaded {
  const stored = readStored(STORAGE_KEY) as Partial<Saved> | undefined;
  const ok = !!stored && typeof stored === 'object';
  const best: Loaded['best'] = {};
  const bestCar: Loaded['bestCar'] = {};
  if (ok && stored.best && typeof stored.best === 'object') {
    for (const surface of Object.keys(GRIP) as Surface[]) {
      const value = (stored.best as Record<string, unknown>)[surface];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        best[surface] = Math.round(value);
      }
      const code = (stored.bestCar as Record<string, unknown> | undefined)?.[surface];
      if (typeof code === 'string' && carFromCode(code)) bestCar[surface] = code;
    }
  }
  const car = (ok && typeof stored.car === 'string' && carFromCode(stored.car)) || STANDARD_CAR;
  const door = ok && typeof stored.door === 'string' ? cleanDoor(stored.door) : '';
  return { best, bestCar, sound: ok && stored.sound === true, car, door };
}

/** The stored shape: only what differs from a fresh game. */
function savedForWrite(loaded: Loaded): Saved {
  const changed = isStandard(loaded.car) && loaded.car.colour === STANDARD_CAR.colour;
  return {
    version: 1,
    best: loaded.best,
    ...(Object.keys(loaded.bestCar).length ? { bestCar: loaded.bestCar } : {}),
    ...(loaded.sound ? { sound: true } : {}),
    ...(changed ? {} : { car: carCode(loaded.car) }),
    ...(loaded.door ? { door: loaded.door } : {}),
  };
}

function cleanDoor(text: string): string {
  return [
    ...text
      .replace(/\p{Cc}/gu, '')
      .replace(/\s+/g, ' ')
      .trim(),
  ]
    .slice(0, DOOR_MAX)
    .join('')
    .trim();
}

/** "studded winter, all-wheel" (the parts not standard), or "standard car". */
function describeCar(car: Car): string {
  const parts = (Object.keys(PARTS) as PartName[])
    .filter((name) => car[name] !== STANDARD_CAR[name])
    .map((name) => d(`${name}_${car[name]}` as TextName).toLocaleLowerCase());
  return parts.length ? parts.join(', ') : d('standardCar');
}
