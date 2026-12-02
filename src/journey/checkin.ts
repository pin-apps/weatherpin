// "📍 I was here": the check-in card (a modal like the drift game's,
// `#checkin` in index.html; this code and checkin.css load on the first
// press). Three steps:
//   1. Ask: what happens. No location is used before "Find my square".
//   2. Preview: one fresh, accurate position; a small map with the square,
//      the weather there now and the points it would give. Nothing saved.
//   3. Done, after "Record this square": the points, badges, Share (a
//      picture of this check-in, squares-picture.ts) and "Show my squares".
// The weather is the forecast shown when that's within 2 km, else one
// forecast request for the position (cached by api.ts). Only the square
// is saved, on this device (squares-store.ts); nothing is sent.

import './checkin.css';
import L from 'leaflet';
import { el, hiddenText, iconEl } from '../dom';
import { formatTemperature, formatWindSpeed } from '../format';
import { funResult } from '../fun';
import { getCurrentPosition, LocationError } from '../geolocation';
import { t } from '../i18n';
import { normaliseLongitude, OSM_ATTRIBUTION, type PickedPoint } from '../map';
import { fetchForecast, type Forecast } from '../weather/api';
import { describeWeather } from '../weather/wmo';
import { savedJourney } from './award';
import { noteJourney } from './chip';
import { drawSquares } from './squares-layer';
import { squaresTally } from './squares-picture';
import {
  canTopUp,
  distanceKm,
  hereBadges,
  MAX_ACCURACY_M,
  MAX_DISTANCE_KM,
  squareAt,
  squareBounds,
  type WeatherNow,
} from './squares';
import { checkIn, previewSquare, savedSquares, type CheckIn } from './squares-store';
import { counted, HERE_EMOJI, journeyText, type TextName } from './texts';

// A fresh, accurate fix: an older or rough one could be another square.
const POSITION: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 };
const MAP_ZOOM = 14;

export interface Shown {
  point: PickedPoint;
  forecast: Forecast;
}

interface Here {
  lat: number;
  lng: number;
  accuracy: number;
}

const dialog = document.querySelector<HTMLDialogElement>('#checkin')!;
const body = dialog.querySelector<HTMLElement>('.checkin__body')!;
dialog.querySelector('.checkin__close')!.addEventListener('click', () => dialog.close());
let miniMap: L.Map | undefined;
// A newer step (or closing) makes an older one's late answer stale.
let run = 0;
dialog.addEventListener('close', () => {
  run++;
  miniMap?.remove();
  miniMap = undefined;
});

function weatherNow(forecast: Forecast): WeatherNow {
  return {
    code: forecast.current.weather_code,
    temperature: forecast.current.temperature_2m,
    gusts: forecast.current.wind_gusts_10m,
    daylightSeconds: forecast.daily.daylight_duration[0] ?? null,
  };
}

/** "🌧️ 9 °C, slight rain, gusts 12 m/s" in the user's units. */
function weatherText(forecast: Forecast, icon = true): string {
  const current = forecast.current;
  const condition = describeWeather(current.weather_code, current.is_day === 1);
  const parts = [formatTemperature(current.temperature_2m), condition.description.toLowerCase()];
  const gusts = current.wind_gusts_10m;
  if (gusts != null && gusts >= 10)
    parts.push(t('gusts {speed}', { speed: formatWindSpeed(gusts) }));
  return `${icon ? `${condition.icon} ` : ''}${parts.join(', ')}`;
}

function button(text: string, primary = false): HTMLButtonElement {
  const b = el('button', primary ? 'button checkin__primary' : 'button', text);
  b.type = 'button';
  return b;
}

function actions(...buttons: HTMLButtonElement[]): HTMLElement {
  const row = el('div', 'checkin__actions');
  row.append(...buttons);
  return row;
}

const hint = () => el('p', 'checkin__hint', journeyText('layersHint'));

function show(...parts: HTMLElement[]) {
  miniMap?.remove();
  miniMap = undefined;
  body.replaceChildren(...parts);
  // Focus the first thing to read, so a screen reader starts there.
  const lead = body.querySelector<HTMLElement>('.checkin__lead');
  if (lead) {
    lead.tabIndex = -1;
    lead.focus();
  }
}

/** Opens the card at its first step. `shown`: the place and weather in the panel, if any. */
export function openCheckin(shown?: Shown): void {
  if (!dialog.open) dialog.showModal();
  askStep(shown);
}

function askStep(shown?: Shown) {
  const find = button(journeyText('findSquare'), true);
  const cancel = button(journeyText('cancel'));
  find.addEventListener('click', () => void locate(shown));
  cancel.addEventListener('click', () => dialog.close());
  show(
    el('p', 'checkin__lead', journeyText('checkinIntro')),
    el('p', 'checkin__count', counted('squaresCount', 'squaresCountOne', savedSquares().size)),
    el('p', 'checkin__note', journeyText('hereHow')),
    actions(find, cancel),
    hint(),
  );
}

function problem(text: string, shown?: Shown, here?: Here) {
  const again = button(t('Try again'), true);
  const cancel = button(journeyText('cancel'));
  again.addEventListener('click', () => void locate(shown));
  cancel.addEventListener('click', () => dialog.close());
  const box = here ? el('div', 'checkin__map') : undefined;
  show(
    el('p', 'checkin__lead checkin__problem', text),
    ...(box ? [box] : []),
    actions(again, cancel),
  );
  if (box && here) drawMap(box, here);
}

async function locate(shown?: Shown) {
  const mine = ++run;
  show(el('p', 'checkin__lead', journeyText('hereLocating')));
  let position;
  try {
    position = await getCurrentPosition(POSITION);
  } catch (error) {
    if (mine !== run) return;
    problem(
      error instanceof LocationError ? error.message : t('Your location could not be determined.'),
      shown,
    );
    return;
  }
  if (mine !== run) return;
  const here: Here = {
    lat: position.lat,
    lng: normaliseLongitude(position.lng),
    accuracy: Math.round(position.accuracy ?? Infinity),
  };
  if (!(here.accuracy <= MAX_ACCURACY_M)) {
    const known = Number.isFinite(here.accuracy);
    problem(
      journeyText('hereTooRough', { metres: known ? here.accuracy : '?' }),
      shown,
      known ? here : undefined,
    );
    return;
  }
  const near =
    shown && distanceKm(here.lat, here.lng, shown.point.lat, shown.point.lng) <= MAX_DISTANCE_KM
      ? shown
      : undefined;
  let forecast = near?.forecast;
  if (!forecast) {
    try {
      forecast = await fetchForecast(here.lat, here.lng);
    } catch {
      if (mine === run) problem(journeyText('weatherFailed'), shown);
      return;
    }
    if (mine !== run) return;
  }
  previewStep(here, forecast, near?.point ?? { lat: here.lat, lng: here.lng });
}

function pointsLine(result: CheckIn, preview: boolean): string {
  if (result.from === 0) {
    const values = { points: result.points, count: result.count, times: result.to };
    if (preview) return journeyText(result.to > 1 ? 'previewNewHarsh' : 'previewNew', values);
    return journeyText(result.to > 1 ? 'hereNewHarsh' : 'hereNew', values);
  }
  if (result.points > 0) {
    const values = { points: result.points, from: result.from, to: result.to };
    return journeyText(preview ? 'previewHarsher' : 'hereHarsher', values);
  }
  return journeyText(canTopUp(result.to) ? 'hereAgain' : 'hereDone');
}

function newBadges(weather: WeatherNow, count: number): string[] {
  const had = new Set(savedJourney().badges);
  return hereBadges(weather, count).filter((id) => !had.has(id));
}

function previewStep(here: Here, forecast: Forecast, place: PickedPoint) {
  const weather = weatherNow(forecast);
  const result = previewSquare(here.lat, here.lng, weather);
  const box = el('div', 'checkin__map');
  const record = button(journeyText('recordSquare'), true);
  const cancel = button(journeyText('cancel'));
  cancel.addEventListener('click', () => dialog.close());
  record.addEventListener('click', () => doneStep(here, forecast, place));
  show(
    el('p', 'checkin__lead checkin__weather', weatherText(forecast)),
    box,
    el('p', 'checkin__points', pointsLine(result, true)),
    ...newBadges(weather, result.count).map((id) =>
      el('p', undefined, journeyText('previewBadge', { badge: journeyText(id as TextName) })),
    ),
    actions(record, cancel),
  );
  drawMap(box, here);
}

function doneStep(here: Here, forecast: Forecast, place: PickedPoint) {
  const first = savedSquares().size === 0;
  const weather = weatherNow(forecast);
  const result = checkIn(here.lat, here.lng, weather);
  if (!result.saved) {
    problem(journeyText('hereNotSaved'));
    return;
  }
  const badges = newBadges(weather, result.count);
  // The totals under the points, once they're saved: the level counts more
  // than squares, so a big total isn't read as this check-in's.
  const tally = el('p', 'checkin__tally');
  const saving =
    result.points > 0 || badges.length > 0
      ? noteJourney({ kind: 'checkin', points: result.points, badges })
      : Promise.resolve();
  void saving.then(() => {
    const { squares, total } = squaresTally();
    tally.textContent = `${squares} · ${total}`;
  });

  const share = button(`📸 ${t('Share')}`);
  const squares = button(journeyText('showSquares'), true);
  const close = button(t('Close'));
  const status = el('p', 'checkin__status');
  status.setAttribute('role', 'status');
  // A picture of this check-in: the square on the map, the weather, the points.
  share.addEventListener('click', () => {
    const name = place.name?.split(',')[0];
    const heading = name
      ? `📍 ${journeyText('hereTitle')} · ${name}`
      : `📍 ${journeyText('hereTitle')}`;
    void import('./squares-picture').then(
      ({ shareSquares }) =>
        shareSquares((text) => (status.textContent = text), forecast, {
          lat: here.lat,
          lng: here.lng,
          heading,
          summary: pointsLine(result, false),
          line: weatherText(forecast),
        }),
      () => (status.textContent = journeyText('pictureFailed')),
    );
  });
  squares.addEventListener('click', () => {
    dialog.close();
    const layer = document.querySelector<HTMLButtonElement>('#squares-button');
    if (layer?.getAttribute('aria-pressed') !== 'true') layer?.click();
  });
  close.addEventListener('click', () => dialog.close());
  // Points won: the number big, the sentence under it (a fun screen's
  // result, like a game's). No points: just the sentence.
  const line = el('p', 'checkin__lead checkin__points', pointsLine(result, false));
  const earned = el('ul', 'fun-badges checkin__badges');
  for (const id of badges) {
    const item = el('li', 'fun-badge is-earned');
    item.append(
      iconEl(HERE_EMOJI[id], 'fun-badge__icon'),
      el(
        'span',
        'fun-badge__name',
        journeyText('hereBadge', { badge: journeyText(id as TextName) }),
      ),
    );
    earned.append(item);
  }
  show(
    result.points > 0 ? pointsBox(result.points, line) : line,
    ...(badges.length > 0 ? [earned] : []),
    tally,
    ...(first ? [el('p', 'checkin__note', journeyText('hereHonour'))] : []),
    actions(squares, share, close),
    status,
    hint(),
  );
}

/**
 * "+6" big, then the rest of the sentence ("points: your square no. 1,
 * weather ×2"), so the number isn't said twice. The whole sentence stays
 * for screen readers (the number is only drawn big).
 */
function pointsBox(points: number, line: HTMLElement): HTMLElement {
  const shown = `+${points}`;
  const text = line.textContent ?? '';
  const value = el('p', undefined, shown);
  value.setAttribute('aria-hidden', 'true');
  if (text.startsWith(shown)) {
    const rest = el('span', undefined, text.slice(shown.length).trim());
    rest.setAttribute('aria-hidden', 'true');
    line.replaceChildren(hiddenText(`${shown} `), rest);
  }
  return funResult(value, line);
}

/** A small, still map: the square outlined, earlier squares coloured, you and the accuracy circle. */
function drawMap(box: HTMLElement, here: Here) {
  const map = L.map(box, {
    zoomControl: false,
    dragging: false,
    touchZoom: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
    attributionControl: false,
    // No animations: the map can be removed at any moment (Cancel, Escape).
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
  }).setView([here.lat, here.lng], MAP_ZOOM);
  miniMap = map;
  L.control.attribution({ prefix: false }).addAttribution(OSM_ATTRIBUTION).addTo(map);
  // OSM tile usage policy: standard URL, attribution, max zoom 19.
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
  // A rough fix: zoomed out so the whole circle shows.
  if (here.accuracy > 300)
    map.fitBounds(L.latLng(here.lat, here.lng).toBounds(here.accuracy * 2.2));
  const renderer = L.canvas({ padding: 0.2 });
  drawSquares(L.layerGroup().addTo(map), renderer, map.getBounds().pad(0.5));
  const b = squareBounds(squareAt(here.lat, here.lng));
  if (b)
    L.rectangle(
      [
        [b.south, b.west],
        [b.north, b.east],
      ],
      { renderer, interactive: false, weight: 3, color: '#d6336c', fill: false, dashArray: '6 4' },
    ).addTo(map);
  L.circle([here.lat, here.lng], {
    renderer,
    interactive: false,
    radius: here.accuracy,
    weight: 1,
    color: '#1a73e8',
    fillOpacity: 0.12,
  }).addTo(map);
  L.circleMarker([here.lat, here.lng], {
    renderer,
    interactive: false,
    radius: 7,
    weight: 3,
    color: '#ffffff',
    fillColor: '#1a73e8',
    fillOpacity: 1,
  }).addTo(map);
  // The dialog may still be laying out.
  requestAnimationFrame(() => {
    if (miniMap === map) map.invalidateSize();
  });
}
