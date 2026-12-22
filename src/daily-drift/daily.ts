// The daily drift challenge (#daily-drift, or weatherpin.app/drift): one
// place a day for everyone, each round open from 14:15 to 14:00 the next
// day, Helsinki time, the results after (worker/daily-drift.ts). Its screens live in the drift game's own dialog: the lobby (the
// day's place and road, a nickname, Drive), then the game in daily mode
// (drift/drift.ts `openDailyDrift`, each finished run sent to the server,
// which replays it: worker/daily-drift.ts), and the results once closed.
// Loaded only for this address; nothing on the main screen leads here yet.

import './daily.css';
import { el } from '../dom';
import { formatDuration, formatTemperature, formatWindSpeed } from '../format';
import { STANDARD_CAR, carFromCode, carStats } from '../drift/car';
import { makeCourse } from '../drift/course';
import { driftDialog, openDailyDrift, type DailyMode } from '../drift/drift';
import type { SharedRun } from '../drift/link';
import { finished, newWorld, step, windPush, type Steer, type Surface } from '../drift/physics';
import { decodeSteer, encodeSteer } from '../drift/steer-code';
import type { Road } from '../drift/surface';
import { d } from '../drift/texts';
import type { PickedPoint } from '../map';
import { readStored, writeStored } from '../storage';
import { currentUnits } from '../units';
import { timeLimit } from '../weather/api';
import { dd } from './texts';

export const DAILY_HASH = '#daily-drift';
const API = '/api/daily-drift';
const STORAGE_KEY = 'daily-drift';
const NICKNAME = /^[\p{L}\p{N}][\p{L}\p{N} _-]{1,14}[\p{L}\p{N}_-]$/u;

interface DailyRoad {
  surface: Surface;
  temperature?: number;
  windSpeed: number;
  windFrom: number;
  night: boolean;
  fog: boolean;
  power: number;
}

interface Place {
  name: string;
  country: string;
  lat: number;
  lng: number;
}

interface Today {
  date: string;
  status: 'before' | 'open' | 'closed';
  opensAt: string;
  closesAt: string;
  place?: Place;
  road?: DailyRoad;
  drivers?: number;
}

interface Board {
  date: string;
  closesAt: string;
  place?: Place;
  road?: DailyRoad;
  drivers: number;
  top: { place: number; nickname: string; score: number; car: string }[];
  you?: { place: number; score: number; nickname: string };
  winner?: { nickname: string; score: number; car: string; steer: string };
}

/** On this device: a random id for the results, the nickname, today's best. */
interface Saved {
  player: string;
  nickname?: string;
  /** The nickname the server took for this date (it's held all day). */
  nicknameDate?: string;
  bestDate?: string;
  best?: number;
}

function loadSaved(): Saved {
  const stored = readStored(STORAGE_KEY) as Partial<Saved> | undefined;
  const player =
    stored && typeof stored.player === 'string' && /^[A-Za-z0-9_-]{22}$/.test(stored.player)
      ? stored.player
      : newPlayerId();
  const saved: Saved = { player };
  if (typeof stored?.nickname === 'string') saved.nickname = stored.nickname;
  if (typeof stored?.nicknameDate === 'string') saved.nicknameDate = stored.nicknameDate;
  if (typeof stored?.bestDate === 'string' && typeof stored.best === 'number') {
    saved.bestDate = stored.bestDate;
    saved.best = stored.best;
  }
  if (!stored || stored.player !== player) writeStored(STORAGE_KEY, saved);
  return saved;
}

/** 128 random bits, base64url: says which results are yours, nothing more. */
function newPlayerId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { signal: timeLimit(), cache: 'no-store' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as T;
}

const number = (value: number) => new Intl.NumberFormat(currentUnits().dateLocale).format(value);

const clock = (iso: string | number) =>
  new Intl.DateTimeFormat(currentUnits().dateLocale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: currentUnits().hour12,
  }).format(new Date(iso));

/**
 * A moment on Helsinki's clock with its official abbreviation, "14:00 EET"
 * (EEST in summer): the share texts name the closing time for anyone,
 * anywhere.
 */
function helsinkiClock(ms: number): string {
  const time = new Intl.DateTimeFormat(currentUnits().dateLocale, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: currentUnits().hour12,
    timeZone: 'Europe/Helsinki',
  }).format(ms);
  const offset = new Intl.DateTimeFormat('en', {
    timeZone: 'Europe/Helsinki',
    timeZoneName: 'shortOffset',
  })
    .formatToParts(ms)
    .find((part) => part.type === 'timeZoneName')?.value;
  return `${time} ${offset === 'GMT+3' ? 'EEST' : 'EET'}`;
}

const placeName = (place: Place) => `${place.name}, ${place.country}`;

function roadOf(road: DailyRoad): Road {
  return { ...road, push: windPush(road.windSpeed, road.windFrom) };
}

function pointOf(place: Place): PickedPoint {
  return { lat: place.lat, lng: place.lng, name: place.name };
}

// ── The screens ──

let shown: { dialog: HTMLDialogElement; title: HTMLElement; body: HTMLElement } | undefined;
let ticker = 0;

/** Opens the challenge: the lobby for today, or the results. */
export function openDaily(): void {
  shown = driftDialog('🏁');
  if (!shown.dialog.open) shown.dialog.showModal();
  shown.dialog.addEventListener('close', leave, { once: true });
  void lobby();
}

function leave() {
  window.clearInterval(ticker);
  if (window.location.hash === DAILY_HASH) {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
}

function render(title: string, ...children: (HTMLElement | undefined)[]) {
  if (!shown) return;
  window.clearInterval(ticker);
  shown.title.textContent = title;
  shown.body.replaceChildren(...children.filter((child): child is HTMLElement => !!child));
}

async function lobby() {
  render(dd('title'), el('p', 'daily-drift__loading', '…'));
  let today: Today;
  try {
    today = await getJson<Today>(`${API}/today`);
  } catch {
    const retry = el('button', 'button', dd('tryAgain'));
    retry.type = 'button';
    retry.addEventListener('click', () => void lobby());
    render(dd('title'), el('p', 'daily-drift__error', dd('loadFailed')), retry);
    return;
  }
  if (today.status === 'before') return before(today);
  if (today.status === 'open' && today.place && today.road)
    return open(today, today.place, today.road);
  return results(today.date, true);
}

/** A countdown line that keeps itself up to date while shown. */
function countdown(until: number, text: (time: string) => string, done: () => void): HTMLElement {
  const line = el('p', 'daily-drift__countdown');
  // A device clock that's off (the server's decides): no countdown, and
  // no reloading the lobby over and over.
  if (until <= Date.now()) return line;
  const update = () => {
    const left = (until - Date.now()) / 1000;
    if (left <= 0) {
      window.clearInterval(ticker);
      done();
      return;
    }
    // The 15 minutes between rounds read "10 min", not "0 h 10 min".
    line.textContent = text(
      left < 3600 ? `${Math.max(1, Math.round(left / 60))} min` : formatDuration(left),
    );
  };
  update();
  // Set after render() cleared the last one (the caller renders first).
  queueMicrotask(() => {
    window.clearInterval(ticker);
    ticker = window.setInterval(update, 15_000);
  });
  return line;
}

/** The device's time zone, as people read it ("America/New York"). */
function timeZone(): string {
  return (Intl.DateTimeFormat().resolvedOptions().timeZone ?? '').replace(/_/g, ' ');
}

/** When rounds start and end, in the player's own time zone, named. */
function hoursLine(today: { opensAt: string; closesAt: string }) {
  return el(
    'p',
    'daily-drift__hours',
    dd('hours', {
      opens: clock(today.opensAt),
      closes: clock(today.closesAt),
      zone: timeZone() || 'UTC',
    }),
  );
}

/** The last round's results, under the lobby (a bonus: silent if they fail). */
function lastResults(): HTMLElement {
  const box = el('div', 'daily-drift__yesterday');
  getJson<Board>(`${API}/board?player=${loadSaved().player}`)
    .then((board) =>
      box.replaceChildren(
        ...boardElements(board, dd('yesterday', { place: board.place?.name ?? '–' })),
      ),
    )
    .catch(() => undefined);
  return box;
}

function before(today: Today) {
  render(
    dd('title'),
    el('p', 'daily-drift__intro', dd('intro')),
    hoursLine(today),
    countdown(
      Date.parse(today.opensAt),
      (time) => dd('opensIn', { time }),
      () => void lobby(),
    ),
    lastResults(),
  );
}

function roadLines(road: DailyRoad): HTMLElement[] {
  const lines = [
    el(
      'p',
      'daily-drift__road',
      dd('road', {
        road: d(road.surface),
        temperature: road.temperature === undefined ? '–' : formatTemperature(road.temperature),
        wind: formatWindSpeed(road.windSpeed),
      }),
    ),
  ];
  if (road.night) lines.push(el('p', 'daily-drift__note', dd('night')));
  if (road.fog) lines.push(el('p', 'daily-drift__note', dd('fog')));
  lines.push(el('p', 'daily-drift__note', dd('frozen')));
  return lines;
}

function open(today: Today, place: Place, road: DailyRoad) {
  const saved = loadSaved();
  const heldName = saved.nicknameDate === today.date ? saved.nickname : undefined;
  const best = saved.bestDate === today.date ? saved.best : undefined;

  const field = el('input', 'daily-drift__nickname') as HTMLInputElement;
  field.id = 'daily-nickname';
  field.maxLength = 16;
  field.autocomplete = 'off';
  field.value = saved.nickname ?? '';
  const label = el('label', 'daily-drift__label', dd('nickname'));
  label.htmlFor = field.id;
  const hint = el('p', 'daily-drift__hint', dd('nicknameHint'));
  hint.id = 'daily-nickname-hint';
  field.setAttribute('aria-describedby', hint.id);
  const problem = el('p', 'daily-drift__problem');
  problem.setAttribute('role', 'alert');

  const drive = el('button', 'button fun-primary daily-drift__drive', dd('drive'));
  drive.type = 'button';
  drive.addEventListener('click', () => {
    const nickname = heldName ?? field.value.normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!NICKNAME.test(nickname)) {
      problem.textContent = dd('nicknameBad');
      field.focus();
      return;
    }
    writeStored(STORAGE_KEY, { ...loadSaved(), nickname });
    play(today, place, road, nickname);
  });

  render(
    dd('titlePlace', { place: place.name }),
    el('p', 'fun-heading daily-drift__place', placeName(place)),
    ...roadLines(road),
    el(
      'p',
      'daily-drift__drivers',
      today.drivers === 1 ? dd('oneDriver') : dd('drivers', { count: number(today.drivers ?? 0) }),
    ),
    best === undefined
      ? undefined
      : el('p', 'daily-drift__best', dd('yourBest', { score: number(best) })),
    hoursLine(today),
    countdown(
      Date.parse(today.closesAt),
      (time) => dd('closesIn', { time }),
      () => void lobby(),
    ),
    ...(heldName
      ? [el('p', 'daily-drift__you', dd('youAre', { name: heldName }))]
      : [label, field, hint]),
    problem,
    drive,
    el('p', 'daily-drift__intro', dd('intro')),
    standings(today),
    lastRoundButton(today.date),
  );
}

/** This round's standings so far (owner: always visible; final at 14:00). */
function standings(today: Today): HTMLElement {
  const box = el('div', 'daily-drift__standings');
  getJson<Board>(`${API}/board?date=${today.date}&player=${loadSaved().player}`)
    .then((board) => {
      const parts = board.top.length
        ? boardElements(board, dd('standings'))
        : [
            el('h3', 'fun-heading daily-drift__results', dd('standings')),
            el('p', 'daily-drift__note', dd('noDriversYet')),
          ];
      box.replaceChildren(
        ...parts,
        el('p', 'daily-drift__note', dd('finalAt', { time: clock(today.closesAt) })),
      );
    })
    .catch(() => undefined);
  return box;
}

/**
 * The last round's winner, raced from here (a ghost, not sent) without
 * opening its results first; and the results. Both all round long.
 */
function lastRoundButton(date: string): HTMLElement {
  const last = previousDay(date);
  const box = el('div', 'daily-drift__last');
  const button = el('button', 'button daily-drift__last-results', dd('lastRound'));
  button.type = 'button';
  button.addEventListener('click', () => void results(last, false));
  box.append(button);
  getJson<Board>(`${API}/board?date=${last}&player=${loadSaved().player}`)
    .then((board) => {
      const winner = board.winner;
      if (!winner || !board.place || !board.road) return;
      const place = board.place;
      const road = board.road;
      const race = el('button', 'button fun-primary daily-drift__race', dd('raceWinner'));
      race.type = 'button';
      race.addEventListener('click', () =>
        practice(last, false, Date.parse(board.closesAt) + 24 * 3600 * 1000, place, road, winner),
      );
      box.replaceChildren(
        el(
          'p',
          'daily-drift__winner',
          dd('lastWinner', {
            name: winner.nickname,
            score: number(winner.score),
            place: place.name,
          }),
        ),
        race,
        button,
      );
    })
    .catch(() => undefined);
  return box;
}

/** "2026-12-16" → "2026-12-15". */
function previousDay(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! - 1)).toISOString().slice(0, 10);
}

function play(today: Today, place: Place, road: DailyRoad, nickname: string) {
  const mode: DailyMode = {
    title: dd('titlePlace', { place: place.name }),
    emoji: '🏁',
    note: dd('frozen'),
    backLabel: dd('back'),
    sending: dd('sending'),
    back: () => void lobby(),
    submit: (steer, car, score) => send(today, nickname, steer, car, score),
    shareText: (score) =>
      `${dd('shareOpen', { score: number(score), place: place.name, time: helsinkiClock(Date.parse(today.closesAt)) })}\n${location.origin}/drift`,
  };
  openDailyDrift(pointOf(place), roadOf(road), today.date, mode);
}

async function send(
  today: Today,
  nickname: string,
  steer: Steer[],
  car: string,
  score: number,
): Promise<string> {
  const saved = loadSaved();
  let response: Response;
  try {
    response = await fetch(`${API}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // The score too: the server answers at once and replays the run in
      // short slices after (a long run in one go took too much CPU there).
      body: JSON.stringify({
        player: saved.player,
        nickname,
        car,
        steer: encodeSteer(steer),
        score,
      }),
      signal: timeLimit(),
    });
  } catch {
    return dd('notSent');
  }
  if (response.ok) {
    const result = (await response.json()) as {
      score: number;
      best: number;
      nickname: string;
      triesLeft: number;
    };
    writeStored(STORAGE_KEY, {
      ...loadSaved(),
      nickname: result.nickname,
      nicknameDate: today.date,
      bestDate: today.date,
      best: result.best,
    });
    const line = dd('sent', { score: number(result.score), best: number(result.best) });
    return result.triesLeft > 0
      ? line
      : `${line} ${dd('noMoreRuns', { time: clock(today.closesAt) })}`;
  }
  if (response.status === 409) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (body.error === 'Nickname taken') {
      writeStored(STORAGE_KEY, { ...loadSaved(), nickname: undefined });
      return dd('nicknameTaken');
    }
    return dd('closedNow');
  }
  if (response.status === 422) {
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (body.error === 'Nickname not allowed') {
      writeStored(STORAGE_KEY, { ...loadSaved(), nickname: undefined });
      return dd('nicknameBad');
    }
    return dd('notSent');
  }
  if (response.status === 429) return dd('noMoreRuns', { time: clock(today.closesAt) });
  return dd('notSent');
}

// ── The results ──

const MEDALS = ['🥇', '🥈', '🥉'];

function boardElements(board: Board, heading: string): HTMLElement[] {
  if (!Array.isArray(board.top)) throw new Error('Not a board');
  const parts: HTMLElement[] = [el('h3', 'fun-heading daily-drift__results', heading)];
  if (board.road) parts.push(...roadLines(board.road).slice(0, 1));
  if (!board.top.length) {
    parts.push(el('p', 'daily-drift__note', dd('noDrivers')));
    return parts;
  }
  const list = el('ol', 'daily-drift__board');
  list.setAttribute('aria-label', dd('boardLabel'));
  for (const row of board.top) {
    const item = el('li', 'daily-drift__row');
    if (board.you && row.place === board.you.place) item.classList.add('daily-drift__row--you');
    item.append(
      el('span', 'daily-drift__rank', MEDALS[row.place - 1] ?? `${row.place}.`),
      el('span', 'daily-drift__name', row.nickname),
      el('span', 'daily-drift__score', number(row.score)),
    );
    list.append(item);
  }
  parts.push(list);
  if (board.you) {
    parts.push(
      el(
        'p',
        'daily-drift__you',
        dd('yourPlace', {
          place: board.you.place,
          count: number(board.drivers),
          score: number(board.you.score),
        }),
      ),
    );
  }
  return parts;
}

/** A round's final results; `isToday`: the one that just closed (no back). */
async function results(date: string, isToday: boolean) {
  const saved = loadSaved();
  let board: Board;
  try {
    board = await getJson<Board>(`${API}/board?date=${date}&player=${saved.player}`);
  } catch {
    const retry = el('button', 'button', dd('tryAgain'));
    retry.type = 'button';
    retry.addEventListener('click', () => void lobby());
    render(dd('title'), el('p', 'daily-drift__error', dd('loadFailed')), retry);
    return;
  }
  const where = board.place?.name ?? '–';
  const actions = el('div', 'daily-drift__actions');
  if (!isToday) {
    const back = el('button', 'button daily-drift__back', dd('back'));
    back.type = 'button';
    back.addEventListener('click', () => void lobby());
    actions.append(back);
  }
  const winner = board.winner;
  if (winner && board.place && board.road) {
    const race = el('button', 'button fun-primary daily-drift__race', dd('raceWinner'));
    race.type = 'button';
    const place = board.place;
    const road = board.road;
    // Shared from practice: beat it in the round open now, closing a day later.
    const nextClose = Date.parse(board.closesAt) + 24 * 3600 * 1000;
    race.addEventListener('click', () =>
      practice(board.date, isToday, nextClose, place, road, winner),
    );
    actions.append(race);
  }
  if (board.you) {
    const you = board.you;
    const share = el('button', 'button daily-drift__share', dd('share'));
    share.type = 'button';
    share.addEventListener('click', () => {
      const text = `${dd('sharePlace', { place: you.place, count: number(board.drivers), where })}\n${location.origin}/drift`;
      void import('../fun').then(({ shareResult }) =>
        shareResult(text, (said) => {
          status.textContent = said;
        }),
      );
    });
    actions.append(share);
  }
  const status = el('p', 'daily-drift__status');
  status.setAttribute('role', 'status');
  // The next round opens 15 minutes after this one closed.
  const next = Date.parse(board.closesAt) + 15 * 60 * 1000;
  render(
    dd('titlePlace', { place: where }),
    ...boardElements(board, dd('results', { place: board.place ? placeName(board.place) : where })),
    actions,
    status,
    isToday ? el('p', 'daily-drift__note', dd('nextOpens', { time: clock(next) })) : undefined,
  );
}

/** After the results: drive the day again against the winner's ghost (not sent). */
function practice(
  date: string,
  isToday: boolean,
  nextClose: number,
  place: Place,
  road: DailyRoad,
  winner: NonNullable<Board['winner']>,
) {
  const mode: DailyMode = {
    title: dd('titlePlace', { place: place.name }),
    emoji: '🏁',
    note: dd('practice'),
    backLabel: dd('back'),
    sending: '',
    back: () => void results(date, isToday),
    shareText: (score) =>
      `${dd('shareOpen', { score: number(score), place: place.name, time: helsinkiClock(nextClose) })}\n${location.origin}/drift`,
  };
  openDailyDrift(pointOf(place), roadOf(road), date, mode, ghostOf(date, place, road, winner));
}

const GHOST_EVERY = 2;

/** The winner's run replayed here, as a ghost to race. */
function ghostOf(
  date: string,
  place: Place,
  road: DailyRoad,
  winner: NonNullable<Board['winner']>,
): SharedRun | undefined {
  const steer = decodeSteer(winner.steer);
  const car = carFromCode(winner.car) ?? STANDARD_CAR;
  if (!steer) return undefined;
  const world = newWorld(
    road.surface,
    windPush(road.windSpeed, road.windFrom),
    makeCourse(date),
    carStats(car, { temperature: road.temperature, power: road.power }),
  );
  const path: number[] = [];
  for (let i = 0; i < steer.length && !finished(world); i++) {
    if (i % GHOST_EVERY === 0) path.push(world.x, world.y, Math.round(world.heading * 100));
    step(world, steer[i]!);
  }
  return {
    day: date,
    lat: place.lat,
    lng: place.lng,
    surface: road.surface,
    temperature: road.temperature,
    windSpeed: road.windSpeed,
    windFrom: road.windFrom,
    night: road.night,
    fog: road.fog,
    power: road.power,
    car,
    score: winner.score,
    path,
    pathEvery: GHOST_EVERY,
    name: winner.nickname,
  };
}
