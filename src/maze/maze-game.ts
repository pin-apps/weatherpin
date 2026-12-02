// "🌦️ Weather maze" (the ⋯ menu → Games, Beta): a three-minute first-person
// maze for the place shown, its weather from the weather there now (the
// forecast already loaded: no request of its own). Find the way out (a
// glowing sun, a ☀️ pointer shows which way); clouds rain on you, the sun
// blaster clears them (a bonus). Loaded on
// demand with its CSS; the card is the #maze dialog in index.html (modal).
// "Share result" sends a #maze= link (link.ts): the same maze in the same
// weather, with the score to beat.

import './maze.css';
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
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { courseDay, untilNextCourse } from '../drift/course';
import { HEIGHT, WIDTH, drawMaze, makeScene, moveScene, type Scene } from './draw';
import { makeMaze } from './maze';
import {
  airFrame,
  pauseSound,
  playBump,
  playCleared,
  playOut,
  playShot,
  playSoaked,
  playStep,
  playThunder,
  playTick,
  playTimeUp,
  setSound,
  soundAwake,
  soundOn,
  weatherSound,
} from './sound';
import { m } from './texts';
import { isMazeLink, mazeHash, readMazeHash, type SharedMaze } from './link';
import { mazeWeatherFor, mazeWeatherFromLink, type MazeWeather } from './weather';
import {
  cloudsLeft,
  finished,
  newWorld,
  onPatch,
  secondsLeft,
  step,
  type Input,
  type MazeWorld,
} from './world';

// Tiles walked between footsteps.
const STRIDE = 0.6;
// The last seconds tick.
const TICKING = 10;
// A tap right as the run ends shouldn't start the next one.
const RESTART_DELAY_MS = 700;
// Wind worth mentioning, m/s.
const WINDY = 3;
// The cross's middle (a share of its half width) where a thumb asks for nothing.
const DEAD_ZONE = 0.2;
// A thumb this far round from straight up (sin 22.5°) also turns or walks:
// eight ways, the diagonals walking and turning at once.
const DIAGONAL = 0.38;

type Phase = 'ready' | 'running' | 'paused' | 'over';
/** What a key or a touch control does. */
type Key = 'up' | 'down' | 'left' | 'right' | 'fire';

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
  // A friend's link is used up: the address goes back to plain.
  if (isMazeLink(window.location.hash)) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
});

/** Opens the maze for the place shown and its weather now. */
export function openMaze(point: PickedPoint, forecast: Forecast | undefined): void {
  show(point, mazeWeatherFor(forecast), courseDay());
}

/**
 * A friend's run from a #maze= link: that day's maze in the weather they
 * had, their score to beat. False for an odd link.
 */
export function openMazeLink(hash: string): boolean {
  const run = readMazeHash(hash);
  if (!run) return false;
  const point: PickedPoint = {
    lat: run.lat,
    lng: run.lng,
    ...(run.name ? { name: run.name } : {}),
  };
  show(point, mazeWeatherFromLink(run), run.day, run);
  return true;
}

function show(point: PickedPoint, weather: MazeWeather, day: string, challenge?: SharedMaze) {
  game?.stop();
  title.textContent = m('title', { place: placeText(point) });
  game = new Game(point, weather, day, challenge);
  body.replaceChildren(...game.elements);
  if (!dialog.open) dialog.showModal();
  game.start();
}

const placeText = (point: PickedPoint) => point.name ?? formatCoordinates(point.lat, point.lng);

class Game {
  readonly elements: HTMLElement[];
  private world: MazeWorld;
  private phase: Phase = 'ready';
  private frame = 0;
  private last = 0;
  private spare = 0;
  private overAt = 0;
  private scene: Scene;
  private readonly keys = new Set<Key>();
  /** What the touch controls hold now (the cross and ☀️), as keys. */
  private readonly touch = new Set<Key>();
  private readonly cross = el('div', 'maze__cross');
  private readonly arrows = {
    up: el('button', 'maze__arrow maze__arrow--up', '▲'),
    left: el('button', 'maze__arrow maze__arrow--left', '◀'),
    right: el('button', 'maze__arrow maze__arrow--right', '▶'),
    down: el('button', 'maze__arrow maze__arrow--down', '▼'),
  };
  private readonly fireButton = el('button', 'maze__fire', '☀️');
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly canvas = el('canvas', 'maze__canvas');
  private readonly context: CanvasRenderingContext2D;
  private readonly scoreValue = el('span', 'maze__score');
  private readonly cloudsValue = el('span', 'maze__clouds');
  private readonly timeValue = el('span', 'maze__time');
  private readonly overlay = el('p', 'maze__overlay');
  private readonly announce = el('p', 'maze__status');
  private readonly slowButton = el('button', 'button maze__slow', `🐢 ${m('slowTurning')}`);
  private readonly shareButton = el('button', 'button maze__share', m('shareResult'));
  private readonly soundButton = el('button', 'button maze__sound');
  /** Tiles walked since the last footstep, and where from. */
  private stride = 0;
  private walkedFrom = { x: 0, y: 0 };
  private lastSecond = 0;
  private readonly cleanUp = new AbortController();

  constructor(
    private readonly point: PickedPoint,
    private readonly weather: MazeWeather,
    private readonly day: string,
    private readonly challenge?: SharedMaze,
  ) {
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
    this.shareButton.type = 'button';
    this.soundButton.type = 'button';
    this.showSound();
    weatherSound(weather);
    this.shareButton.disabled = true;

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
    // Touch screens: a cross and a ☀️ button (Game Boy style), fixed in
    // place, so the thumbs learn where they are (CSS hides them without touch).
    for (const [way, label] of [
      ['up', 'walkForward'],
      ['left', 'turnLeft'],
      ['right', 'turnRight'],
      ['down', 'walkBack'],
    ] as const) {
      const arrow = this.arrows[way];
      arrow.type = 'button';
      arrow.tabIndex = -1;
      arrow.setAttribute('aria-label', m(label));
      this.cross.append(arrow);
    }
    this.fireButton.type = 'button';
    this.fireButton.tabIndex = -1;
    this.fireButton.setAttribute('aria-label', m('shoot'));
    const play = el('div', 'maze__play');
    play.append(stage, this.cross, this.fireButton);

    const actions = el('div', 'maze__actions');
    actions.append(this.slowButton, this.shareButton);
    // 🔇 in the title bar beside ×: the row under the view is full on a
    // small phone.
    dialog.querySelector('.maze__sound')?.remove();
    dialog.querySelector('.maze__close')!.before(this.soundButton);
    const wind = this.windText();
    // An old day's maze from a link: no "new maze in" (it's not today's).
    const today = day === courseDay();
    this.elements = [
      el('p', 'maze__weather', this.weatherText()),
      ...(wind ? [el('p', 'maze__wind', wind)] : []),
      stats,
      play,
      actions,
      this.announce,
      el('p', 'maze__hint', m('hint')),
      ...(today
        ? [el('p', 'maze__note', m('nextMaze', { time: formatDuration(untilNextCourse() / 1000) }))]
        : []),
      el('p', 'maze__note', m('game')),
    ];
    this.updateStats();
    this.overlay.textContent = challenge
      ? m('beat', { score: number(challenge.score) })
      : m('tapToStart');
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

  private newRun(): MazeWorld {
    return newWorld(makeMaze(this.day), this.weather.conditions, slowTurning ? 0.5 : 1);
  }

  // ── Input ──

  private listen() {
    const signal = this.cleanUp.signal;
    const stage = this.canvas.parentElement ?? this.canvas;
    // A tap on the view starts, resumes or restarts.
    stage.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        this.begin();
      },
      { signal },
    );

    // The cross: one touch area; where the thumb is from its middle says
    // which way (sliding round it changes way without lifting, as on a
    // Game Boy). Captured, so a thumb slipping off still counts.
    let crossPointer: number | undefined;
    const aim = (event: PointerEvent) => {
      const box = this.cross.getBoundingClientRect();
      const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
      const dy = (event.clientY - (box.top + box.height / 2)) / (box.height / 2);
      const length = Math.hypot(dx, dy);
      const ways = {
        up: length > DEAD_ZONE && dy / length < -DIAGONAL,
        down: length > DEAD_ZONE && dy / length > DIAGONAL,
        left: length > DEAD_ZONE && dx / length < -DIAGONAL,
        right: length > DEAD_ZONE && dx / length > DIAGONAL,
      };
      this.holdCross(ways);
    };
    this.cross.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        if (this.begin()) return;
        crossPointer = event.pointerId;
        this.cross.setPointerCapture?.(event.pointerId);
        aim(event);
      },
      { signal },
    );
    this.cross.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId === crossPointer) aim(event);
      },
      { signal },
    );
    const liftCross = (event: PointerEvent) => {
      if (event.pointerId !== crossPointer) return;
      crossPointer = undefined;
      this.holdCross({});
    };
    this.fireButton.addEventListener(
      'pointerdown',
      (event) => {
        event.preventDefault();
        if (this.begin()) return;
        this.fireButton.setPointerCapture?.(event.pointerId);
        this.touch.add('fire');
        this.fireButton.dataset.held = '';
      },
      { signal },
    );
    const liftFire = () => {
      this.touch.delete('fire');
      delete this.fireButton.dataset.held;
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      this.cross.addEventListener(type, liftCross, { signal });
      this.fireButton.addEventListener(type, liftFire, { signal });
    }
    // iPhone Safari: a held touch would select text, zoom or open a callout.
    for (const area of [stage, this.cross, this.fireButton]) {
      // Sound left on, but the iPhone put it to sleep: only a finished tap
      // may wake it.
      area.addEventListener('touchend', () => this.wakeSound(), { signal });
      area.addEventListener('touchstart', (event) => event.preventDefault(), {
        signal,
        passive: false,
      });
      area.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
    }

    dialog.addEventListener(
      'keydown',
      (event) => {
        const key = keyName(event.key);
        if (!key) return;
        // Space and Enter on a button press it, as always (unless playing).
        if (event.target instanceof HTMLButtonElement && this.phase !== 'running') return;
        event.preventDefault();
        this.wakeSound();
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
    this.shareButton.addEventListener('click', () => void this.share(), { signal });
    this.soundButton.addEventListener(
      'click',
      () => {
        const wanted = !soundOn();
        // A chime to say it's on (once the browser lets it play).
        void setSound(wanted).then(() => playCleared());
        this.showSound();
      },
      { signal },
    );
  }

  private wakeSound() {
    if (soundOn() && !soundAwake()) void setSound(true);
  }

  private showSound() {
    const on = soundOn();
    this.soundButton.textContent = on ? '🔊' : '🔇';
    this.soundButton.setAttribute('aria-pressed', String(on));
    this.soundButton.setAttribute('aria-label', m('sound'));
  }

  /** The cross's ways held now (none: lifted), shown pressed. */
  private holdCross(ways: Partial<Record<'up' | 'down' | 'left' | 'right', boolean>>) {
    for (const way of ['up', 'down', 'left', 'right'] as const) {
      if (ways[way]) {
        this.touch.add(way);
        this.arrows[way].dataset.held = '';
      } else {
        this.touch.delete(way);
        delete this.arrows[way].dataset.held;
      }
    }
  }

  /** Lets go of everything held: keys and the touch controls. */
  private letGo() {
    this.keys.clear();
    this.holdCross({});
    this.touch.delete('fire');
    delete this.fireButton.dataset.held;
  }

  /** What the keys and the touch controls ask for now. */
  private input(): Input {
    const held = (key: Key) => (this.keys.has(key) || this.touch.has(key) ? 1 : 0);
    return {
      move: held('up') - held('down'),
      turn: held('right') - held('left'),
      strafe: 0,
      fire: held('fire') === 1,
    };
  }

  /** Starts, resumes or restarts a run on a tap or key; true if it did. */
  private begin(): boolean {
    if (this.phase === 'running') return false;
    if (this.phase === 'over') {
      if (performance.now() - this.overAt < RESTART_DELAY_MS) return true;
      this.world = this.newRun();
      this.announce.textContent = '';
      this.shareButton.disabled = true;
      this.shareButton.classList.remove('fun-primary');
    }
    this.phase = 'running';
    this.overlay.hidden = true;
    this.letGo();
    this.wakeSound();
    this.walkedFrom = { x: this.world.x, y: this.world.y };
    this.lastSecond = secondsLeft(this.world);
    this.last = performance.now();
    this.spare = 0;
    this.loop();
    // The same press also walks, turns or shoots.
    return false;
  }

  private pause() {
    this.phase = 'paused';
    cancelAnimationFrame(this.frame);
    this.letGo();
    airFrame(false);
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
      const flash = this.scene.flash;
      moveScene(this.scene, this.weather, due.steps, this.calm);
      if (this.scene.flash > flash + 0.1) playThunder();
      this.sounds();
      this.happened();
      this.render();
      this.updateStats();
      if (finished(this.world)) this.end();
      else this.loop();
    });
  }

  /** Footsteps, the weather and the last seconds' ticks this frame. */
  private sounds() {
    const { world } = this;
    airFrame(!finished(world));
    this.stride += Math.hypot(world.x - this.walkedFrom.x, world.y - this.walkedFrom.y);
    this.walkedFrom = { x: world.x, y: world.y };
    if (this.stride >= STRIDE) {
      this.stride = 0;
      playStep(world.conditions.ground, onPatch(world));
    }
    const second = secondsLeft(world);
    if (second !== this.lastSecond && second > 0 && second <= TICKING && !world.out) playTick();
    this.lastSecond = second;
  }

  /** The steps' events: sounds, and words for screen readers (the screen shows them). */
  private happened() {
    for (const event of this.world.events) {
      if (event.type === 'bump') playBump();
      if (event.type === 'shot') playShot();
      if (event.type === 'cleared') playCleared();
      if (event.type === 'soaked') playSoaked();
      if (event.type === 'cleared') this.announce.textContent = m('cleared', { left: event.left });
      if (event.type === 'soaked') this.announce.textContent = m('soaked');
    }
    this.world.events = [];
  }

  private end() {
    this.phase = 'over';
    this.overAt = performance.now();
    this.letGo();
    airFrame(false);
    if (this.world.out) playOut();
    else playTimeUp();
    const values = {
      score: number(this.world.score),
      cleared: this.world.clouds.length - cloudsLeft(this.world),
    };
    const result = m(this.world.out ? 'out' : 'timeUp', values);
    const challenge = this.challenge;
    this.announce.textContent = challenge
      ? `${result} ${m(this.world.score > challenge.score ? 'beaten' : 'notBeaten', { score: number(challenge.score) })}`
      : result;
    this.shareButton.disabled = false;
    // A result to send: Share becomes the main button.
    this.shareButton.classList.add('fun-primary');
    funOverlay(
      this.overlay,
      m('score'),
      number(this.world.score),
      m('again'),
      challenge && this.world.score > challenge.score ? m('beatPill') : undefined,
    );
    this.overlay.hidden = false;
    this.render();
  }

  /** The result and a link to the same maze in the same weather. */
  private async share() {
    const { temperature } = this.weather;
    const text = m('shareText', {
      score: number(this.world.score),
      place: placeText(this.point),
      temperature: temperature === undefined ? '–' : formatTemperature(temperature),
    });
    const link = mazeHash({
      day: this.day,
      lat: this.point.lat,
      lng: this.point.lng,
      ground: this.weather.conditions.ground,
      temperature,
      windSpeed: this.weather.windSpeed,
      windFrom: this.weather.windFrom,
      night: this.weather.night,
      fog: this.weather.fog,
      thunder: this.weather.thunder,
      falling: this.weather.falling,
      score: this.world.score,
      name: this.point.name,
    });
    const url = `${window.location.origin}${window.location.pathname}${link}`;
    const message = `${text}\n${m('beatMine')}\n${url}`;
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
      this.announce.textContent = m('copied');
      window.dispatchEvent(new Event('weatherpin:shared'));
    } catch {
      this.announce.textContent = m('copyFailed');
    }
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
function keyName(key: string): Key | undefined {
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
