// "Where is this weather?" — the temperature quiz turned round, in the
// #where card (rules in where-game.ts): the weather right now at a place
// (the sky, temperature, wind, local time, sunrise and sunset, height), and
// you tap the map where you think it is. The local time hints at the
// longitude, the day's length at the latitude (and the hemisphere).
//
// The answer stays hidden until the guess: the map stays where it is (the
// whole world at the start of a round), no weather panel, address, title or
// name, and the place isn't kept in the device's copy of recent weather.
// Map taps drop the guess pin (main.ts hands them over). Loaded on demand.

import L from 'leaflet';
import '../fun.css';
import './where.css';
import { el, iconEl } from '../dom';
import {
  formatClockTime,
  formatCoordinates,
  formatDuration,
  formatElevation,
  formatLocalNow,
  formatTemperature,
  formatWindSpeed,
} from '../format';
import { currentLanguage, LANGUAGE_LOCALES, t } from '../i18n';
import type { PickedPoint } from '../map';
import { currentUnits } from '../units';
import { fetchForecast, type Forecast } from '../weather/api';
import { describeWeather } from '../weather/wmo';
import {
  QuizCard,
  actions,
  button,
  emphasised,
  placeLabel,
  row,
  scoreBox,
  streakTiles,
} from './card';
import {
  MAX_POINTS,
  ROUNDS,
  quizDay,
  quizNumber,
  saveDaily,
  todaysResult,
  untilNextQuiz,
  type QuizRecord,
} from './game';
import { q } from './texts';
import {
  distanceKm,
  formatDistance,
  scoreDistance,
  wherePlaces,
  type DistanceScore,
  type Point,
} from './where-game';
import { w } from './where-texts';

export interface WhereHost {
  dialog: HTMLDialogElement;
  map: L.Map;
  /** Leaves the game and opens the weather of a place. */
  showWeather(point: PickedPoint): void;
  /** The game has been closed. */
  onClose(): void;
  /** A place's name, from main.ts's own place-name lookup. */
  placeName(lat: number, lng: number): Promise<string | undefined>;
  /** Room to pan below the world's edge (map.ts), so the south can come up above the card. */
  setBottomRoom(pixels: number): void;
}

export interface WhereGame {
  /** A tap on the map (or Enter on it): the guess pin goes there. */
  pick(point: PickedPoint): void;
}

interface Round {
  answer: PickedPoint;
  guess: Point;
  scored: DistanceScore;
}

type Mode = 'daily' | 'free';

// Inhabited latitudes, as the map's own starting view.
const WORLD: L.LatLngBoundsExpression = [
  [-60, -180],
  [78, 180],
];
const RECORD = 'where';
const SECONDS_PER_DAY = 86400;

let host: WhereHost | undefined;
let card: QuizCard | undefined;
// The pins and the line between them, on the map only during the game.
let layers: L.LayerGroup | undefined;
// While a round waits for a guess: where the pin is goes here.
let onPick: ((point: Point) => void) | undefined;

const game: WhereGame = {
  pick(point) {
    onPick?.(point);
  },
};

export function openWhere(whereHost: WhereHost): WhereGame {
  host = whereHost;
  const { dialog } = whereHost;
  card ??= new QuizCard(dialog);
  if (!dialog.dataset.ready) {
    dialog.dataset.ready = 'yes';
    dialog.querySelector('.quiz__close')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') dialog.close();
    });
    dialog.addEventListener('close', () => {
      card!.screen++;
      onPick = undefined;
      layers?.remove();
      layers = undefined;
      coverChanged();
      host?.onClose();
    });
    new ResizeObserver(coverChanged).observe(dialog);
    window.addEventListener('resize', coverChanged);
  }
  // Not modal: the map behind it is where the guesses go.
  if (!dialog.open) dialog.show();
  showStart();
  return game;
}

/**
 * The card grew, shrank or closed: the map's controls move clear of it, and
 * on phones the map gets room to pan the south of the world (Australia,
 * South America, Antarctica) up above it, as above the weather sheet.
 */
function coverChanged() {
  card!.publishCoveredArea();
  host?.setBottomRoom(card!.covered().bottom);
}

const miles = () => currentUnits().temperature === 'fahrenheit';

function distanceText(km: number): string {
  const language = currentLanguage();
  return formatDistance(km, miles(), language === 'en' ? 'en' : LANGUAGE_LOCALES[language]);
}

// ── Start ──────────────────────────────────────────────────────────────────

function showStart() {
  clearMap();
  const day = quizDay();
  const done = todaysResult(day, RECORD);
  if (done) return showDone(day, done);
  card!.show([
    el('p', 'quiz__lead', w('intro', { number: quizNumber(day) })),
    button(w('playDaily'), () => play('daily'), 'quiz__primary'),
    el('p', 'quiz__hint', w('freeIntro')),
    button(q('free'), () => play('free')),
  ]);
}

function showDone(day: string, record: QuizRecord) {
  card!.show([
    el('p', 'quiz__lead', w('played', { number: quizNumber(day) })),
    scoreBox(`${record.score} / ${MAX_POINTS}`, record.boxes ?? ''),
    actions(
      card!.shareButton(shareText('daily', record.score ?? 0, record.boxes ?? '', day)),
      button(q('free'), () => play('free')),
    ),
    streakTiles(record),
    el('p', 'quiz__hint', w('nextGame', { time: formatDuration(untilNextQuiz() / 1000) })),
  ]);
}

// ── Rounds ─────────────────────────────────────────────────────────────────

function play(mode: Mode) {
  const day = quizDay();
  card!.startGame();
  const places = wherePlaces(day, mode === 'free' ? Math.random : undefined);
  const rounds: Round[] = [];
  const next = (index: number): void => {
    if (index < ROUNDS) void playRound(mode, places[index], index, rounds, next);
    else showResults(mode, day, rounds);
  };
  next(0);
}

async function playRound(
  mode: Mode,
  at: Point,
  index: number,
  rounds: Round[],
  next: (index: number) => void,
) {
  card!.showLoading();
  clearMap();
  showWorld();
  const mine = card!.screen;
  let forecast: Forecast;
  // Looked up now, shown only after the guess.
  const name = host!.placeName(at.lat, at.lng).catch(() => undefined);
  try {
    // Not kept in the device's copy of recent weather: that would show it.
    forecast = await fetchForecast(at.lat, at.lng, undefined, { keep: false });
  } catch {
    if (mine === card!.screen) {
      card!.showProblem(() => void playRound(mode, at, index, rounds, next));
    }
    return;
  }
  if (mine !== card!.screen) return;

  let guess: Point | undefined;
  const pinLine = el('p', 'where__pin', w('noPin'));
  pinLine.setAttribute('aria-live', 'polite');
  const guessButton = button(
    q('guess'),
    () => {
      if (!guess) return;
      onPick = undefined;
      const answer: PickedPoint = { lat: at.lat, lng: at.lng };
      const round = { answer, guess, scored: scoreDistance(distanceKm(guess, at)) };
      rounds.push(round);
      void showReveal(round, name, index, next);
    },
    'quiz__primary',
  );
  guessButton.disabled = true;
  onPick = (point) => {
    guess = { lat: point.lat, lng: point.lng };
    showGuessPin(guess);
    pinLine.textContent = w('pin', { place: formatCoordinates(guess.lat, guess.lng) });
    guessButton.disabled = false;
  };

  // Focus on the question (Guess waits for a pin): the map is what to use.
  const question = emphasised('quiz__question', w('ask'));
  question.tabIndex = -1;
  card!.show(
    [
      el('p', 'quiz__round', q('round', { number: index + 1, total: ROUNDS })),
      ...clues(forecast),
      question,
      el('p', 'visually-hidden', w('keyboard')),
      row(pinLine, guessButton),
    ],
    question,
  );
  card!.keepRoundHeight();
}

/** What the weather there says: the sky, the air, the clock and the sun. */
function clues(forecast: Forecast): HTMLElement[] {
  const { current, daily } = forecast;
  const isDay = current.is_day === 1;
  const condition = describeWeather(current.weather_code, isDay);
  const weather = el('p', 'where__weather');
  weather.append(
    iconEl(condition.icon, 'where__icon'),
    ` ${condition.description} · ${formatTemperature(current.temperature_2m)}`,
  );
  const air = el(
    'p',
    'quiz__hint',
    w('feelsWind', {
      temp: formatTemperature(current.apparent_temperature),
      wind: formatWindSpeed(current.wind_speed_10m),
    }),
  );
  return [weather, air, localLine(forecast, isDay), sunLine(daily)];
}

/** "☀️ Local time 09:15 · ⛰️ 23 m", as in the temperature quiz. */
function localLine(forecast: Forecast, isDay: boolean): HTMLElement {
  const time = formatLocalNow(forecast.timezone, forecast.utc_offset_seconds);
  const line = el('p', 'quiz__local', `${isDay ? '☀️' : '🌙'} ${q('localTime', { time })}`);
  const { elevation } = forecast;
  if (elevation !== undefined && Number.isFinite(elevation)) {
    line.append(
      ' · ⛰️ ',
      el('span', 'visually-hidden', `${t('Elevation')} `),
      formatElevation(elevation),
    );
  }
  return line;
}

/** "🌅 Sunrise 08:45 · sunset 15:30 · day 6 h 45 min", or polar night/day. */
function sunLine(daily: Forecast['daily']): HTMLElement {
  const length = daily.daylight_duration[0];
  let text: string;
  if (length != null && length <= 0) text = w('polarNight');
  else if (length != null && length >= SECONDS_PER_DAY - 60) text = w('midnightSun');
  else {
    text = w('sun', {
      rise: formatClockTime(daily.sunrise[0]),
      set: formatClockTime(daily.sunset[0]),
      length: length == null ? '–' : formatDuration(length),
    });
  }
  return el('p', 'quiz__local where__sun', `🌅 ${text}`);
}

async function showReveal(
  round: Round,
  name: Promise<string | undefined>,
  index: number,
  next: (index: number) => void,
) {
  const mine = card!.screen;
  showAnswer(round);
  // The name usually arrived during the round; never wait long for it.
  round.answer.name = await Promise.race([
    name,
    new Promise<undefined>((resolve) => window.setTimeout(resolve, 1500)),
  ]);
  if (mine !== card!.screen) return;
  const last = index + 1 >= ROUNDS;
  card!.show([
    el('p', 'quiz__round', q('round', { number: index + 1, total: ROUNDS })),
    el('p', 'quiz__place', w('answer', { place: placeLabel(round.answer) })),
    el(
      'p',
      'quiz__verdict',
      `${round.scored.box} ${w('away', {
        distance: distanceText(round.scored.km),
        points: round.scored.points,
      })}`,
    ),
    button(last ? q('seeResults') : q('nextPlace'), () => next(index + 1), 'quiz__primary'),
  ]);
  card!.keepRoundHeight();
}

// ── The map ────────────────────────────────────────────────────────────────

function mapLayers(): L.LayerGroup {
  layers ??= L.layerGroup().addTo(host!.map);
  return layers;
}

function clearMap() {
  layers?.clearLayers();
}

// Room around the pins when the map shows them: the search box along the
// top and the map's credits and round buttons just above the card.
const TOP_ROOM_PX = 96;
const BOTTOM_ROOM_PX = 72;

/** Space for the card and the map's controls, as padding for fitting. */
function padding(): Pick<L.FitBoundsOptions, 'paddingTopLeft' | 'paddingBottomRight'> {
  const covered = card!.covered();
  // A wide screen's card in the bottom-left corner leaves the map's middle
  // free, but a pin could still land under it: keep to its right.
  const rect = card!.dialog.getBoundingClientRect();
  const corner = rect.height > 0 && covered.right === 0 && covered.bottom === 0;
  return {
    paddingTopLeft: [corner ? rect.right + 24 : 24, TOP_ROOM_PX],
    paddingBottomRight: [covered.right + 24, covered.bottom + BOTTOM_ROOM_PX],
  };
}

/** The whole world, so the map doesn't hint where the place is. */
function showWorld() {
  // The room below the world first, or the fit stops short of the south.
  coverChanged();
  host!.map.fitBounds(WORLD, padding());
}

/** The copy of a longitude (the world repeats sideways) nearest `near`. */
function nearestCopy(lng: number, near: number): number {
  return lng + 360 * Math.round((near - lng) / 360);
}

// The pins look like the app's place marker (style.css): the guess in the
// accent colour, the answer as a target.
const guessIcon = L.divIcon({
  className: 'pick-marker',
  html: '<span class="pick-marker__dot"></span>',
  iconSize: [24, 24],
  iconAnchor: [12, 29],
});
const answerIcon = L.divIcon({
  className: 'where-answer',
  html: '<span class="where-answer__mark">🎯</span>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

let guessPin: L.Marker | undefined;

function showGuessPin(guess: Point) {
  const at = L.latLng(guess.lat, nearestCopy(guess.lng, host!.map.getCenter().lng));
  if (guessPin && mapLayers().hasLayer(guessPin)) guessPin.setLatLng(at);
  else {
    guessPin = L.marker(at, { icon: guessIcon, keyboard: false, interactive: false });
    mapLayers().addLayer(guessPin);
  }
}

/** The answer's target, a line from the guess, both in view beside the card. */
function showAnswer(round: Round) {
  const from = guessPin?.getLatLng() ?? L.latLng(round.guess.lat, round.guess.lng);
  const to = L.latLng(round.answer.lat, nearestCopy(round.answer.lng, from.lng));
  mapLayers().addLayer(
    L.marker(to, { icon: answerIcon, keyboard: false, interactive: false, zIndexOffset: 500 }),
  );
  mapLayers().addLayer(
    L.polyline([from, to], { className: 'where-line', interactive: false, dashArray: '6 6' }),
  );
  host!.map.fitBounds(L.latLngBounds(from, to), { ...padding(), maxZoom: 6 });
}

// ── Results ────────────────────────────────────────────────────────────────

function showResults(mode: Mode, day: string, rounds: Round[]) {
  clearMap();
  const total = rounds.reduce((sum, round) => sum + round.scored.points, 0);
  const boxes = rounds.map((round) => round.scored.box).join('');
  const record = mode === 'daily' ? saveDaily(day, total, boxes, RECORD) : undefined;
  // A daily game counts towards the weather level like the temperature
  // quiz's (once a day for either, main.ts).
  if (record) window.dispatchEvent(new CustomEvent('weatherpin:quiz', { detail: day }));

  const list = el('ol', 'quiz__places');
  for (const round of rounds) {
    const item = el('li', 'quiz__places-item');
    item.append(
      el('span', 'quiz__places-name', `${round.scored.box} ${placeLabel(round.answer)}`),
      el('span', 'quiz__places-answer', distanceText(round.scored.km)),
      button(
        q('showWeather'),
        () => {
          host?.dialog.close();
          host?.showWeather(round.answer);
        },
        'quiz__link',
      ),
    );
    list.append(item);
  }

  card!.show([
    scoreBox(`${total} / ${MAX_POINTS}`, boxes, el('p', 'quiz__lead', verdict(total))),
    actions(
      card!.shareButton(shareText(mode, total, boxes, day)),
      button(mode === 'daily' ? q('free') : q('playAgain'), () => play('free')),
    ),
    ...(record ? [streakTiles(record)] : []),
    list,
  ]);
}

function verdict(total: number): string {
  if (total >= 400) return w('verdictTop');
  if (total >= 250) return w('verdictGood');
  if (total >= 120) return w('verdictMid');
  return w('verdictLow');
}

/** "Weatherpin · Where is this weather? #35 · 312/500 🌍", boxes, a link. */
function shareText(mode: Mode, total: number, boxes: string, day: string): string {
  const title =
    mode === 'daily'
      ? w('shareDaily', { number: quizNumber(day), score: total, max: MAX_POINTS })
      : w('shareFree', { score: total, max: MAX_POINTS });
  return `${title} 🌍\n${boxes}\n${window.location.origin}/#where`;
}
