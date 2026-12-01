// "🌦️ Weather maze" (the ⋯ menu → Games, Beta): a three-minute first-person
// maze for the place shown, its weather from the weather there now (the
// forecast already loaded: no request of its own). Find the way out (a
// glowing sun, a ☀️ pointer shows which way); clouds rain on you, the sun
// blaster clears them (a bonus). Loaded on
// demand with its CSS; the card is the #maze dialog in index.html (modal).

import './maze.css';
import { el } from '../dom';
import {
  formatCoordinates,
  formatDuration,
  formatTemperature,
  formatWindSpeed,
  windFrom,
} from '../format';
import { stepsDue } from '../game-steps';
import type { PickedPoint } from '../map';
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { courseDay, untilNextCourse } from '../drift/course';
import { HEIGHT, WIDTH, drawMaze, makeScene, moveScene, type Scene } from './draw';
import { makeMaze } from './maze';
import { m } from './texts';
import { mazeWeatherFor, type MazeWeather } from './weather';
import {
  cloudsLeft,
  finished,
  newWorld,
  secondsLeft,
  step,
  type Input,
  type MazeWorld,
} from './world';

// A tap right as the run ends shouldn't start the next one.
const RESTART_DELAY_MS = 700;
// Wind worth mentioning, m/s.
const WINDY = 3;
// The left part of the view is the thumb pad; the rest shoots.
const PAD_SHARE = 0.55;
// How far (canvas pixels) a thumb drags for full speed or a full turn.
const PAD_REACH = 28;

type Phase = 'ready' | 'running' | 'paused' | 'over';

const dialog = document.querySelector<HTMLDialogElement>('#maze')!;
const title = dialog.querySelector<HTMLElement>('.maze__title-text')!;
const body = dialog.querySelector<HTMLElement>('.maze__body')!;
dialog.querySelector('.maze__close')!.addEventListener('click', () => dialog.close());

let game: Game | undefined;
// Slow turning stays chosen while the page is open.
let slowTurning = false;
dialog.addEventListener('close', () => {
  game?.stop();
  game = undefined;
});

/** Opens the maze for the place shown and its weather now. */
export function openMaze(point: PickedPoint, forecast: Forecast | undefined): void {
  game?.stop();
  title.textContent = m('title', {
    place: point.name ?? formatCoordinates(point.lat, point.lng),
  });
  game = new Game(mazeWeatherFor(forecast));
  body.replaceChildren(...game.elements);
  if (!dialog.open) dialog.showModal();
  game.start();
}

const clamp1 = (value: number) => Math.max(-1, Math.min(1, value));

class Game {
  readonly elements: HTMLElement[];
  private world: MazeWorld;
  private phase: Phase = 'ready';
  private frame = 0;
  private last = 0;
  private spare = 0;
  private overAt = 0;
  private scene: Scene;
  private readonly keys = new Set<string>();
  /** Fingers or the mouse: the thumb pad's, and those holding the blaster. */
  private padPointer: number | undefined;
  private readonly firing = new Set<number>();
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly canvas = el('canvas', 'maze__canvas');
  private readonly context: CanvasRenderingContext2D;
  private readonly scoreValue = el('span', 'maze__score');
  private readonly cloudsValue = el('span', 'maze__clouds');
  private readonly timeValue = el('span', 'maze__time');
  private readonly overlay = el('p', 'maze__overlay');
  private readonly announce = el('p', 'maze__status');
  private readonly slowButton = el('button', 'button maze__slow', `🐢 ${m('slowTurning')}`);
  private readonly cleanUp = new AbortController();
  private readonly day = courseDay();

  constructor(private readonly weather: MazeWeather) {
    this.world = this.newRun();
    this.scene = makeScene(weather, this.calm ? 15 : 70);
    this.context = this.canvas.getContext('2d')!;

    this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute(
      'aria-label',
      m('canvas', { ground: m(this.weather.conditions.ground) }),
    );
    this.canvas.width = WIDTH;
    this.canvas.height = HEIGHT;
    this.announce.setAttribute('role', 'status');
    this.slowButton.type = 'button';
    this.slowButton.setAttribute('aria-pressed', String(slowTurning));
    this.slowButton.title = m('slowTurningHint');

    const stats = el('p', 'maze__stats');
    stats.append(
      el('span', 'maze__label', `${m('score')} `),
      this.scoreValue,
      ' · ',
      this.cloudsValue,
      ' · ',
      this.timeValue,
    );
    const stage = el('div', 'maze__stage');
    stage.append(this.canvas, this.overlay);

    const wind = this.windText();
    this.elements = [
      el('p', 'maze__weather', this.weatherText()),
      ...(wind ? [el('p', 'maze__wind', wind)] : []),
      stats,
      stage,
      this.slowButton,
      this.announce,
      el('p', 'maze__hint', m('hint')),
      el('p', 'maze__note', m('nextMaze', { time: formatDuration(untilNextCourse() / 1000) })),
      el('p', 'maze__note', m('game')),
    ];
    this.updateStats();
    this.overlay.textContent = m('tapToStart');
    this.listen();
  }

  start() {
    this.fitCanvas();
    this.render();
    this.canvas.focus();
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.cleanUp.abort();
  }

  private newRun(): MazeWorld {
    return newWorld(makeMaze(this.day), this.weather.conditions, slowTurning ? 0.5 : 1);
  }

  // ── Input ──

  private listen() {
    const signal = this.cleanUp.signal;
    const stage = this.canvas.parentElement ?? this.canvas;
    /** A pointer's place on the canvas, in its own 320 × 240 pixels. */
    const at = (event: PointerEvent) => {
      const box = this.canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - box.left) / box.width) * WIDTH,
        y: ((event.clientY - box.top) / box.height) * HEIGHT,
      };
    };
    stage.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        if (this.begin()) return;
        stage.setPointerCapture?.(event.pointerId);
        const p = at(event);
        if (p.x < WIDTH * PAD_SHARE && this.padPointer === undefined) {
          this.padPointer = event.pointerId;
          this.scene.pad = { x: p.x, y: p.y, atX: p.x, atY: p.y };
        } else {
          this.firing.add(event.pointerId);
        }
      },
      { signal },
    );
    stage.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== this.padPointer || !this.scene.pad) return;
        const p = at(event);
        this.scene.pad.atX = p.x;
        this.scene.pad.atY = p.y;
      },
      { signal },
    );
    const lift = (event: PointerEvent) => {
      this.firing.delete(event.pointerId);
      if (event.pointerId === this.padPointer) {
        this.padPointer = undefined;
        this.scene.pad = undefined;
      }
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stage.addEventListener(type, lift, { signal });
    }
    // iPhone Safari: a held touch would select text or open a callout.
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
        // Space and Enter on a button press it, as always (unless playing).
        if (event.target instanceof HTMLButtonElement && this.phase !== 'running') return;
        event.preventDefault();
        if (this.begin()) return;
        this.keys.add(key);
      },
      { signal },
    );
    dialog.addEventListener(
      'keyup',
      (event) => {
        const key = keyName(event.key);
        if (key) this.keys.delete(key);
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
    this.slowButton.addEventListener(
      'click',
      () => {
        slowTurning = !slowTurning;
        this.slowButton.setAttribute('aria-pressed', String(slowTurning));
        this.world.turnPace = slowTurning ? 0.5 : 1;
      },
      { signal },
    );
  }

  /** What the keys, the thumb pad and the blaster ask for now. */
  private input(): Input {
    const held = (key: string) => (this.keys.has(key) ? 1 : 0);
    let move = held('up') - held('down');
    let turn = held('right') - held('left');
    const pad = this.scene.pad;
    if (pad) {
      move += clamp1((pad.y - pad.atY) / PAD_REACH);
      turn += clamp1((pad.atX - pad.x) / PAD_REACH);
    }
    return {
      move: clamp1(move),
      turn: clamp1(turn),
      strafe: 0,
      fire: this.keys.has('fire') || this.firing.size > 0,
    };
  }

  /** Starts, resumes or restarts a run on a tap or key; true if it did. */
  private begin(): boolean {
    if (this.phase === 'running') return false;
    if (this.phase === 'over') {
      if (performance.now() - this.overAt < RESTART_DELAY_MS) return true;
      this.world = this.newRun();
      this.announce.textContent = '';
    }
    this.phase = 'running';
    this.overlay.hidden = true;
    this.keys.clear();
    this.firing.clear();
    this.padPointer = undefined;
    this.scene.pad = undefined;
    this.last = performance.now();
    this.spare = 0;
    this.loop();
    // The same press also walks, turns or shoots.
    return false;
  }

  private pause() {
    this.phase = 'paused';
    cancelAnimationFrame(this.frame);
    this.keys.clear();
    this.overlay.textContent = m('paused');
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
      const input = this.input();
      for (let i = 0; i < due.steps; i++) step(this.world, input);
      moveScene(this.scene, this.weather, due.steps, this.calm);
      this.happened();
      this.render();
      this.updateStats();
      if (finished(this.world)) this.end();
      else this.loop();
    });
  }

  /** The steps' events, said for screen readers (the screen shows them). */
  private happened() {
    for (const event of this.world.events) {
      if (event.type === 'cleared') this.announce.textContent = m('cleared', { left: event.left });
      if (event.type === 'soaked') this.announce.textContent = m('soaked');
    }
    this.world.events = [];
  }

  private end() {
    this.phase = 'over';
    this.overAt = performance.now();
    this.keys.clear();
    this.firing.clear();
    this.scene.pad = undefined;
    const values = {
      score: number(this.world.score),
      cleared: this.world.clouds.length - cloudsLeft(this.world),
    };
    this.announce.textContent = m(this.world.out ? 'out' : 'timeUp', values);
    this.overlay.textContent = m('again');
    this.overlay.hidden = false;
    this.render();
  }

  private render() {
    drawMaze(this.context, this.world, this.weather, this.scene);
  }

  private updateStats() {
    const score = number(this.world.score);
    if (this.scoreValue.textContent !== score) this.scoreValue.textContent = score;
    const clouds = m('clouds', { left: cloudsLeft(this.world) });
    if (this.cloudsValue.textContent !== clouds) this.cloudsValue.textContent = clouds;
    const time = m('time', { seconds: secondsLeft(this.world) });
    if (this.timeValue.textContent !== time) this.timeValue.textContent = time;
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
    if (temperature === undefined) return m('noWeather');
    const extras = [
      this.weather.night ? m('night') : '',
      this.weather.fog ? m('fog') : '',
      this.weather.thunder ? m('thunder') : '',
    ].filter(Boolean);
    return [
      m('weather', {
        ground: m(this.weather.conditions.ground),
        temperature: formatTemperature(temperature),
      }),
      ...extras,
    ].join(' · ');
  }

  private windText(): string {
    if (this.weather.temperature === undefined || this.weather.windSpeed < WINDY) return '';
    return m('wind', {
      speed: formatWindSpeed(this.weather.windSpeed),
      from: windFrom(this.weather.windFrom),
    });
  }
}

/** The keys the maze listens to, by what they do. */
function keyName(key: string): 'up' | 'down' | 'left' | 'right' | 'fire' | undefined {
  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      return 'up';
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'down';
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
      return 'fire';
    default:
      return undefined;
  }
}

function number(value: number): string {
  return new Intl.NumberFormat(currentUnits().dateLocale).format(value);
}
