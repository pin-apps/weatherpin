// "⛷️ Slalom" (the ⋯ menu → Games, Beta; a user's request, 2026-12-11:
// "a skiing game, like drifting"): the day's slalom course, seen from
// above, in the weather now at the place shown (the forecast already
// loaded: no request of its own). Pick a glide wax first: the right one
// for the temperature glides best, as on the ski wax card. Through every
// gate, as fast as you can; a missed gate costs 2 s. A ghost skis along:
// your best run today, or a friend's from a #slalom= link (link.ts), in
// the snow and weather they had. Loaded on demand with its CSS; the card
// is the #slalom dialog in index.html (modal).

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
import {
  decodePath,
  encodePath,
  ghostAt,
  isSlalomLink,
  readSlalomHash,
  slalomHash,
  type SharedRun,
} from './link';
import {
  pauseSound,
  playFinish,
  playGate,
  playMissed,
  playOn,
  playThud,
  setSound,
  soundAwake,
  soundFrame,
} from './sound';
import { SNOW_TEXT, WAX_TEXT, l } from './texts';
import { slalomWeatherFor, type SlalomWeather } from './weather';
import {
  GATES,
  MISSED_SECONDS,
  SNOW,
  finished,
  windAcross,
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
// The fence rubs for many steps: one thud per this long.
const FENCE_SOUND_MS = 400;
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
  /** The best run on a day's course in one snow: the ghost to beat. */
  ghost?: SavedGhost;
  /** Sound on (off until the player turns it on). */
  sound?: true;
}

interface SavedGhost {
  day: string;
  snow: SlalomSnow;
  time: number;
  /** link.ts `encodePath`. */
  path: string;
}

/** A ghost to ski with: its path and time. */
interface Ghost {
  path: number[];
  time: number;
  friend: boolean;
}

const dialog = document.querySelector<HTMLDialogElement>('#slalom')!;
const title = dialog.querySelector<HTMLElement>('.slalom__title-text')!;
const body = dialog.querySelector<HTMLElement>('.slalom__body')!;
dialog.querySelector('.slalom__close')!.addEventListener('click', () => dialog.close());

let game: Game | undefined;
dialog.addEventListener('close', () => {
  game?.stop();
  game = undefined;
  // A friend's link is used up: the address goes back to plain.
  if (isSlalomLink(window.location.hash)) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
});

/** Opens the slalom for the place shown and its weather now. */
export function openSlalom(point: PickedPoint, forecast: Forecast | undefined): void {
  show(point, slalomWeatherFor(forecast), courseDay());
}

/**
 * A friend's run from a #slalom= link: that day's course in the snow and
 * weather they had, their run as the ghost to beat. False for an odd link.
 */
export function openSlalomLink(hash: string): boolean {
  const run = readSlalomHash(hash);
  if (!run) return false;
  const point: PickedPoint = {
    lat: run.lat,
    lng: run.lng,
    ...(run.name ? { name: run.name } : {}),
  };
  const weather: SlalomWeather = {
    snow: run.snow,
    temperature: run.temperature,
    windSpeed: run.windSpeed,
    windFrom: run.windFrom,
    wind: windAcross(run.windSpeed, run.windFrom),
    night: run.night,
    fog: run.fog,
    falling: run.falling,
  };
  show(point, weather, run.day, run);
  return true;
}

function show(point: PickedPoint, weather: SlalomWeather, day: string, challenge?: SharedRun) {
  game?.stop();
  title.textContent = l('title', { place: point.name ?? formatCoordinates(point.lat, point.lng) });
  game = new Game(point, weather, day, challenge);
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
  private ghost: Ghost | undefined;
  /** The last finished run, to share. */
  private lastRun: { time: number; path: number[] } | undefined;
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
  private readonly ghostLine = el('p', 'slalom__ghost');
  private readonly shareButton = el('button', 'button slalom__share', l('share'));
  private readonly soundButton = el('button', 'button slalom__sound');
  private fenceSoundAt = 0;
  private readonly waxButtons = new Map<Wax, HTMLButtonElement>();
  private readonly cleanUp = new AbortController();

  constructor(
    private readonly point: PickedPoint,
    private readonly weather: SlalomWeather,
    private readonly day: string,
    challenge?: SharedRun,
  ) {
    this.ghost = challenge
      ? { path: challenge.path, time: challenge.time, friend: true }
      : this.ownGhost();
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

    const actions = el('div', 'slalom__actions');
    actions.append(this.shareButton, this.soundButton);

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
      this.ghostLine,
      actions,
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
    this.showGhost();
    this.shareButton.type = 'button';
    this.shareButton.disabled = true;
    this.soundButton.type = 'button';
    this.showSound();
    this.updateStats();
    this.overlay.textContent = challenge
      ? l('beat', { time: seconds(challenge.time) })
      : l('tapToStart');
    this.listen();
  }

  start() {
    this.fitCanvas();
    this.canvas.focus({ preventScroll: true });
  }

  stop() {
    pauseSound();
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
        // The Share button in the result box is a button, not the slope.
        if (onButton(event)) return;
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
    stage.addEventListener('touchstart', (event) => onButton(event) || event.preventDefault(), {
      signal,
      passive: false,
    });
    stage.addEventListener('contextmenu', (event) => event.preventDefault(), { signal });
    // An iPhone lets sound start only once the finger is lifted.
    stage.addEventListener('touchend', () => this.wakeSound(), { signal });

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
    this.shareButton.addEventListener('click', () => void this.share(), { signal });
    this.soundButton.addEventListener(
      'click',
      () => {
        const wanted = !this.saved.sound;
        if (wanted) this.saved.sound = true;
        else delete this.saved.sound;
        save(this.saved);
        this.showSound();
        void setSound(wanted).then(() => playOn());
      },
      { signal },
    );
  }

  /** −1 left, 1 right, 0 both or neither. */
  private turn(): number {
    const held = new Set([...this.keys, ...this.fingers.values()]);
    return (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
  }

  /**
   * Sound left on last time: browsers only let it start from a tap or a
   * key, so the one that starts the run starts it.
   */
  private wakeSound() {
    if (this.saved.sound && !soundAwake()) void setSound(true);
  }

  private showSound() {
    const on = this.saved.sound === true;
    // The icon is only a picture: the button's name says it in words.
    const icon = el('span', 'slalom__sound-icon', on ? '🔊' : '🔇');
    icon.setAttribute('aria-hidden', 'true');
    this.soundButton.replaceChildren(icon);
    this.soundButton.setAttribute('aria-pressed', String(on));
    this.soundButton.setAttribute('aria-label', l(on ? 'soundOn' : 'soundOff'));
  }

  /** Starts, resumes or restarts a run on a tap or key; true if it did. */
  private begin(): boolean {
    this.wakeSound();
    if (this.phase === 'running') return false;
    if (this.phase === 'over') {
      if (performance.now() - this.overAt < RESTART_DELAY_MS) return true;
      this.world = this.newRun();
      this.scene.trail = [];
      this.announce.textContent = '';
      this.waxResult.hidden = true;
      this.shareButton.classList.remove('fun-primary');
    }
    this.phase = 'running';
    this.overlay.hidden = true;
    this.overlay.classList.remove('slalom__overlay--result');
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
    pauseSound();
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
      soundFrame(
        this.world.speed,
        Math.abs(this.world.angle - this.world.heading),
        this.weather.snow === 'icy',
        true,
      );
      this.happened();
      this.render();
      this.updateStats();
      if (this.world.done) this.end();
      else this.loop();
    });
  }

  /** Sounds, and words for screen readers (the screen shows the rest). */
  private happened() {
    for (const event of this.world.events) {
      if (event.type === 'gate') playGate(event.index);
      if (event.type === 'missed') {
        this.announce.textContent = l('missed');
        playMissed();
      }
      if (event.type === 'tree') playThud(true);
      if (event.type === 'fence') {
        const now = performance.now();
        if (now - this.fenceSoundAt > FENCE_SOUND_MS) playThud(false);
        this.fenceSoundAt = now;
      }
    }
    this.world.events = [];
  }

  private end() {
    soundFrame(0, 0, false, false);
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
      if (newBest) this.saved.best[snow] = Math.round(time * 10) / 10;
      // Compared with the ghost it raced, before it may become the ghost.
      const versus = this.versusGhost(time);
      const beatGhost = !!this.ghost && time < this.ghost.time;
      this.keepAsGhost(time);
      save(this.saved);
      const result =
        this.world.missed === 0
          ? l('clean', { time: seconds(time) })
          : l('withMissed', {
              time: seconds(time),
              missed: this.world.missed,
              penalty: this.world.missed * MISSED_SECONDS,
            });
      this.announce.textContent = [result, versus].filter(Boolean).join(' ');
      playFinish(newBest || beatGhost);
      this.lastRun = { time, path: this.world.path };
      this.shareButton.disabled = false;
      // A result to send: Share becomes the main button.
      this.shareButton.classList.add('fun-primary');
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
    // On a phone the slope fills the screen and Share is below it: one in
    // the result box too, where the thumb already is.
    this.overlay.classList.toggle('slalom__overlay--result', finished(this.world));
    if (finished(this.world)) {
      const share = el('button', 'button fun-primary slalom__overlay-share', l('share'));
      share.type = 'button';
      share.addEventListener('click', () => void this.share());
      this.overlay.append(share);
    }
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

  /** Against the ghost this run raced: ahead or behind, by how much. */
  private versusGhost(time: number): string {
    const ghost = this.ghost;
    if (!ghost) return '';
    const gap = seconds(Math.abs(ghost.time - time));
    return time < ghost.time ? l('beatBy', { time: gap }) : l('behindBy', { time: gap });
  }

  /** Today's best run in this snow becomes your ghost (not on a friend's course). */
  private keepAsGhost(time: number) {
    if (this.ghost?.friend || this.day !== courseDay()) return;
    const kept = this.saved.ghost;
    const same = kept?.day === this.day && kept.snow === this.weather.snow;
    if (same && kept.time <= time) return;
    const rounded = Math.round(time * 10) / 10;
    this.saved.ghost = {
      day: this.day,
      snow: this.weather.snow,
      time: rounded,
      path: encodePath(this.world.path),
    };
    this.ghost = { path: [...this.world.path], time: rounded, friend: false };
    this.showGhost();
  }

  /** Your best run on this course in this snow, if you've skied it today. */
  private ownGhost(): Ghost | undefined {
    const kept = this.saved.ghost;
    if (!kept || kept.day !== this.day || kept.snow !== this.weather.snow) return undefined;
    const path = decodePath(kept.path);
    return path ? { path, time: kept.time, friend: false } : undefined;
  }

  private showGhost() {
    const ghost = this.ghost;
    this.ghostLine.hidden = !ghost;
    if (ghost) {
      this.ghostLine.textContent = l(ghost.friend ? 'ghostFriend' : 'ghostYours', {
        time: seconds(ghost.time),
      });
    }
  }

  private render() {
    const ghost =
      this.ghost && this.phase !== 'ready' ? ghostAt(this.ghost.path, this.world.steps) : undefined;
    drawSlalom(this.context, this.world, this.weather, this.scene, ghost);
  }

  private async share() {
    const run = this.lastRun;
    if (!run) return;
    const { temperature } = this.weather;
    const place = this.point.name ?? formatCoordinates(this.point.lat, this.point.lng);
    const text = l('shareText', {
      time: seconds(run.time),
      place,
      snow: l(SNOW_TEXT[this.weather.snow]).split(':')[0],
      temperature: temperature === undefined ? '–' : formatTemperature(temperature),
    });
    const link = slalomHash({
      day: this.day,
      lat: this.point.lat,
      lng: this.point.lng,
      snow: this.weather.snow,
      temperature,
      windSpeed: this.weather.windSpeed,
      windFrom: this.weather.windFrom,
      night: this.weather.night,
      fog: this.weather.fog,
      falling: this.weather.falling,
      time: run.time,
      path: run.path,
      name: this.point.name,
    });
    const url = `${window.location.origin}${window.location.pathname}${link}`;
    const message = `${text}\n${l('beatMine')}\n${url}`;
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
      this.announce.textContent = l('copied');
      window.dispatchEvent(new Event('weatherpin:shared'));
    } catch {
      this.announce.textContent = l('copyFailed');
    }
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

function onButton(event: Event): boolean {
  return event.target instanceof Element && !!event.target.closest('button');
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
  const ghost = readGhost(stored?.ghost);
  const sound = stored && typeof stored === 'object' && stored.sound === true;
  return {
    version: 1,
    best,
    ...(wax ? { wax } : {}),
    ...(ghost ? { ghost } : {}),
    ...(sound ? { sound: true } : {}),
  };
}

/** The saved ghost, checked (an import or another device could send anything). */
function readGhost(value: unknown): SavedGhost | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { day, snow, time, path } = value as Record<string, unknown>;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  if (typeof snow !== 'string' || !(snow in SNOW)) return undefined;
  if (typeof time !== 'number' || !Number.isFinite(time) || time <= 0) return undefined;
  if (typeof path !== 'string' || !decodePath(path)) return undefined;
  return { day, snow: snow as SlalomSnow, time, path };
}

function save(saved: Saved) {
  writeStored(STORAGE_KEY, saved);
}
