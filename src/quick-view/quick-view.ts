// Quick view: your places' weather on one calm screen each, for a quick
// look when the app is opened from the home screen icon (or always, by
// Settings → Opens to; or at #homescreen). It opens at the start place;
// swiping sideways (or ‹ ›) goes on to the favourites, in their order.
// A full-screen <dialog> over the normal app, which loads the start place
// underneath as usual (main.ts hands its weather over); a favourite's
// weather is loaded only when its page is shown (and, once you've
// swiped, the next page's). "Open the map" opens the page's place. See
// CLAUDE.md here.

import './quick-view.css';
import { el, hiddenText, iconEl } from '../dom';
import {
  formatClockTime,
  formatCoordinates,
  formatDayTimeIn,
  formatTemperature,
  formatTimeHere,
  formatWeekday,
  orDash,
} from '../format';
import { t } from '../i18n';
import type { PickedPoint } from '../map';
import { samePlace } from '../places/same-place';
import type { hourStrip } from '../render/hourly';
import type { renderWarnings, WarningsState } from '../render/warnings';
import type { fillAirQualityGlance } from '../render/air-quality';
import type { uvBadge } from '../render/current';
import type { AirQuality, fetchAirQuality } from '../weather/air-quality';
import type { sunProtectionWindow, todaysUvPeak, uvLevel } from '../weather/uv';
import { currentHourIndex, type fetchForecast, type Forecast } from '../weather/api';
import type { nowcast } from '../weather/nowcast';
import type { fetchWarnings } from '../warnings/warnings';
import type { getCurrentPosition } from '../geolocation';
import { describeWeather } from '../weather/wmo';
import { onUnitsChange } from '../units';
import { s } from './texts';

// A whole day, as in the panel: the strip scrolls sideways.
const HOURS = 24;
const DAYS = 3;
/** More pages than this: "3 / 15" instead of dots. */
const MAX_DOTS = 10;
/** A favourite's weather is reused this long (as the panel refreshes). */
const FRESH_MS = 15 * 60 * 1000;

/**
 * The panel's own pieces and the app's requests, handed over by main.ts
 * (they're in its start-up code: importing them here would split them into
 * a chunk of their own, which costs start-up size).
 */
export interface PanelPieces {
  hourStrip: typeof hourStrip;
  renderWarnings: typeof renderWarnings;
  nowcast: typeof nowcast;
  airQualityGlance: typeof fillAirQualityGlance;
  uv: {
    uvLevel: typeof uvLevel;
    todaysUvPeak: typeof todaysUvPeak;
    sunProtectionWindow: typeof sunProtectionWindow;
    uvBadge: typeof uvBadge;
  };
  load: {
    forecast: typeof fetchForecast;
    airQuality: typeof fetchAirQuality;
    warnings: typeof fetchWarnings;
    /** The browser's position (asks for permission): only on a press. */
    position: typeof getCurrentPosition;
  };
}

type Kind = 'here' | 'start' | 'favourite';
/** The 📍 page is first (left), the start place next: it opens there. */
const HERE = 0;
const START = 1;

/** A favourite's page: the place and what the app calls it. */
export interface OtherPlace {
  point: PickedPoint;
  name: string;
}

export interface QuickView {
  /** The start place's weather (other places' are ignored). */
  showForecast(point: PickedPoint, forecast: Forecast): void;
  showWarnings(point: PickedPoint, state: WarningsState): void;
  /** Undefined: it couldn't be loaded (a dash). */
  showAirQuality(point: PickedPoint, airQuality: AirQuality | undefined): void;
  close(): void;
}

interface Page {
  element: HTMLElement;
  heading: HTMLElement;
  name: string;
  showForecast(forecast: Forecast): void;
  showWarnings(state: WarningsState): void;
  showAirQuality(airQuality: AirQuality | undefined): void;
  showError(): void;
  /** The 📍 page: finding the location, or why it couldn't be found. */
  showLocating(): void;
  showLocationError(message: string): void;
  /** The place's name, once known (the 📍 page). */
  rename(name: string): void;
  /** The same weather again (new units). */
  redraw(): void;
}

// What a favourite's page loaded, kept while the app is open.
const loaded = new Map<string, { at: number; forecast: Forecast }>();
// Where the user was found (📍), kept while the app is open: Quick view
// opened again soon shows it without asking again. Never saved.
let found: { point: PickedPoint; name?: string; at: number } | undefined;
const keyOf = (point: PickedPoint) => `${point.lat.toFixed(2)},${point.lng.toFixed(2)}`;

/** Opens Quick view at `place`; `onClose` runs once it's closed (any way). */
export function openQuickView(
  place: PickedPoint,
  {
    pieces,
    favourites,
    onClose,
    onSettings,
    onOpenMap,
  }: {
    pieces: PanelPieces;
    /** The favourites in their order (the start place left out). */
    favourites: OtherPlace[];
    onClose(): void;
    onSettings(): void;
    /** "Open the map" on a favourite's page: show it on the map. */
    onOpenMap(point: PickedPoint): void;
  },
): QuickView {
  const others = favourites.filter((favourite) => !samePlace(favourite.point, place));
  const recent = found && Date.now() - found.at < FRESH_MS ? found : undefined;
  const places: OtherPlace[] = [
    { point: recent?.point ?? place, name: recent?.name ?? s('here') },
    { point: place, name: place.name ?? formatCoordinates(place.lat, place.lng) },
    ...others,
  ];
  const kinds: Kind[] = ['here', 'start', ...others.map((): Kind => 'favourite')];
  let located = recent !== undefined;
  const dialog = el('dialog', 'quick-view');
  // While the strip slides (‹ ›) or is set to a page: that page, decided.
  let sliding: number | undefined;
  let slidingTimer = 0;
  /** The strip is on its way to page `index`: scrolling meanwhile isn't a swipe. */
  function waitFor(index: number) {
    sliding = index;
    clearTimeout(slidingTimer);
    // Never stuck waiting (an interrupted slide): a second at most.
    slidingTimer = window.setTimeout(() => (sliding = undefined), 1000);
  }
  const pages = places.map((other, index) =>
    buildPage(other, index, pieces, kinds[index], () => void locate(), !located),
  );
  let current = START;
  let swiped = false;
  const controller = new AbortController();

  // ‹ · · · › and ⚙: arrows and dots only with more than one place.
  const previous = navButton('previous', 'quick-view__previous');
  const next = navButton('next', 'quick-view__next');
  const dots = el('p', 'quick-view__dots');
  dots.setAttribute('aria-hidden', 'true');
  const settings = el('button', 'button quick-view__settings');
  settings.type = 'button';
  settings.setAttribute('aria-label', s('settings'));
  settings.append(mapIcon('settings-button', 'quick-view__settings-icon'));
  settings.addEventListener('click', onSettings);
  const nav = el('nav', 'quick-view__nav');
  nav.setAttribute('aria-label', s('places'));
  // The map screen's My location (its crosshair): the weather where you
  // are, on the first page.
  const here = el('button', 'button quick-view__arrow quick-view__here');
  here.type = 'button';
  here.setAttribute('aria-label', s('hereButton'));
  here.append(locateIcon());
  here.addEventListener('click', () => {
    goTo(HERE);
    void locate();
  });
  nav.append(previous, dots, next, here, settings);

  const strip = el('div', 'quick-view__pages');
  strip.append(...pages.map((page) => page.element));

  const openMap = el('button', 'button quick-view__map', s('openMap'));
  openMap.type = 'button';
  openMap.addEventListener('click', () => {
    if (current !== START && (current !== HERE || located)) onOpenMap(places[current].point);
    dialog.close();
  });

  const body = el('div', 'quick-view__body');
  body.append(nav, strip, openMap);
  dialog.append(body);
  document.body.append(dialog);
  // Escape closes it too: to the map, like the button.
  dialog.addEventListener('close', () => {
    controller.abort();
    document.removeEventListener('keydown', onKey);
    stopFollowingUnits();
    dialog.remove();
    onClose();
  });
  dialog.showModal();
  // At the start place, without sliding there. Safari may lay the strip
  // out (and snap it back to the first page) after this: set again on the
  // next frame, and while it gets there the scroll handler waits.
  const align = () => {
    const left = current * strip.clientWidth;
    if (Math.abs(strip.scrollLeft - left) < 2) return;
    waitFor(current);
    strip.scrollLeft = left;
  };
  showPage(START);
  align();
  requestAnimationFrame(align);
  // Turned on its side (a new width): stay on the same page.
  new ResizeObserver(align).observe(strip);
  // The heading, not ⚙: a screen reader starts at the place's name.
  pages[START].heading.focus();

  previous.addEventListener('click', () => goTo(current - 1));
  next.addEventListener('click', () => goTo(current + 1));
  // ← and → as well (not in the hour strip, which scrolls with them).
  // On the whole page: focus can leave the dialog when an arrow is
  // disabled under it.
  function onKey(event: KeyboardEvent) {
    if ((event.target as Element | null)?.closest?.('.hourly, input')) return;
    if (event.key === 'ArrowLeft') goTo(current - 1);
    else if (event.key === 'ArrowRight') goTo(current + 1);
  }
  document.addEventListener('keydown', onKey);
  // A swipe: the strip snaps to a page; which one is where it rests.
  // While ‹ or › slide it, the page is already decided: wait for arrival.
  let settling = 0;
  strip.addEventListener('scroll', () => {
    cancelAnimationFrame(settling);
    settling = requestAnimationFrame(() => {
      const index = Math.round(strip.scrollLeft / Math.max(strip.clientWidth, 1));
      if (sliding !== undefined) {
        if (index === sliding && strip.scrollLeft % strip.clientWidth < 2) sliding = undefined;
        return;
      }
      if (index !== current) {
        swiped = true;
        showPage(index);
      }
    });
  });

  function goTo(index: number) {
    if (index < 0 || index >= pages.length) return;
    swiped = true;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const left = index * strip.clientWidth;
    if (Math.abs(strip.scrollLeft - left) >= 2) waitFor(index);
    strip.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
    showPage(index);
  }

  /** Marks page `index` as the one shown; loads it (and the next, once swiped). */
  function showPage(index: number) {
    current = Math.min(Math.max(index, 0), pages.length - 1);
    pages.forEach((page, i) => {
      // Only the page shown can be read or focused.
      page.element.inert = i !== current;
    });
    dialog.setAttribute('aria-labelledby', pages[current].heading.id);
    const focused = document.activeElement;
    previous.disabled = current === 0;
    next.disabled = current === pages.length - 1;
    // The arrow pressed last is now disabled: focus on the other one.
    if (focused === previous && previous.disabled) next.focus();
    if (focused === next && next.disabled) previous.focus();
    previous.setAttribute(
      'aria-label',
      current > 0 ? s('previous', { place: pages[current - 1].name }) : s('previousNone'),
    );
    next.setAttribute(
      'aria-label',
      current < pages.length - 1 ? s('next', { place: pages[current + 1].name }) : s('nextNone'),
    );
    if (pages.length > MAX_DOTS) {
      dots.textContent = `${current + 1} / ${pages.length}`;
    } else {
      dots.replaceChildren(
        ...pages.map((_, i) =>
          el(
            'span',
            `quick-view__dot${i === HERE ? ' quick-view__dot--here' : ''}${i === current ? ' quick-view__dot--on' : ''}`,
          ),
        ),
      );
    }
    loadPage(current);
    if (swiped) loadPage(current + 1);
  }

  /** A favourite's weather: from this visit's copy, else the services. */
  function loadPage(index: number) {
    if (index < 0 || index >= pages.length || index === START) return;
    if (index === HERE && !located) return;
    const page = pages[index];
    const point = places[index].point;
    const key = keyOf(point);
    if (page.element.dataset.loading) return;
    page.element.dataset.loading = 'yes';
    const kept = loaded.get(key);
    const forecastRequest =
      kept && Date.now() - kept.at < FRESH_MS
        ? Promise.resolve(kept.forecast)
        : pieces.load.forecast(point.lat, point.lng, controller.signal).then((forecast) => {
            loaded.set(key, { at: Date.now(), forecast });
            return forecast;
          });
    void forecastRequest.then(
      (forecast) => {
        page.showForecast(forecast);
        pieces.load.airQuality(point.lat, point.lng, controller.signal).then(
          (airQuality) => page.showAirQuality(airQuality),
          () => !controller.signal.aborted && page.showAirQuality(undefined),
        );
        pieces.load.warnings(point.lat, point.lng, forecast.timezone, controller.signal).then(
          (warnings) => page.showWarnings(warnings ?? 'not-covered'),
          () => !controller.signal.aborted && page.showWarnings('failed'),
        );
      },
      () => {
        if (controller.signal.aborted) return;
        page.showError();
        // Tried again when the page is shown again.
        delete page.element.dataset.loading;
      },
    );
  }

  // °C/°F (or wind units) changed, e.g. in Settings opened from ⚙: the
  // same weather again in the new units, as the panel does.
  const stopFollowingUnits = onUnitsChange(() => pages.forEach((page) => page.redraw()));

  /**
   * 📍: asks the browser where the user is (it may ask for permission),
   * then loads the weather there into the first page. Only on a press.
   */
  let locating = false;
  async function locate() {
    if (locating) return;
    locating = true;
    const page = pages[HERE];
    page.showLocating();
    try {
      const position = await pieces.load.position();
      if (controller.signal.aborted) return;
      // Rounded to about 1 km, like every place the app shows.
      const point: PickedPoint = {
        lat: Math.round(position.lat * 100) / 100,
        lng: Math.round(position.lng * 100) / 100,
      };
      places[HERE] = { point, name: s('here') };
      found = { point, at: Date.now() };
      located = true;
      delete page.element.dataset.loading;
      loadPage(HERE);
      // Its name, from the same service as the map's (one request).
      void import('../places/reverse')
        .then(({ placeNameAt }) => placeNameAt(point.lat, point.lng, controller.signal))
        .then((name) => {
          if (!name || controller.signal.aborted) return;
          places[HERE].name = name;
          found = { point, name, at: found!.at };
          page.rename(name);
          showPage(current);
        })
        .catch(() => undefined);
    } catch (error) {
      if (!controller.signal.aborted) {
        page.showLocationError(
          error instanceof Error ? error.message : t('Your location could not be determined.'),
        );
      }
    } finally {
      locating = false;
    }
  }

  const start = pages[START];
  const view: QuickView = {
    showForecast(point, forecast) {
      if (samePlace(point, place)) start.showForecast(forecast);
    },
    showWarnings(point, state) {
      if (samePlace(point, place)) start.showWarnings(state);
    },
    showAirQuality(point, airQuality) {
      if (samePlace(point, place)) start.showAirQuality(airQuality);
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
  return view;
}

/** The map screen's own icon (index.html's `#locate-button`, `#settings-button`),
 * copied so the two screens always match. */
function mapIcon(buttonId: string, className: string): SVGSVGElement {
  const source = document.querySelector<SVGSVGElement>(`#${buttonId} svg`);
  const svg = (source?.cloneNode(true) ??
    document.createElementNS('http://www.w3.org/2000/svg', 'svg')) as SVGSVGElement;
  svg.setAttribute('class', className);
  return svg;
}

function locateIcon(): SVGSVGElement {
  return mapIcon('locate-button', 'quick-view__locate-icon');
}

function navButton(direction: 'previous' | 'next', className: string): HTMLButtonElement {
  const button = el('button', `button quick-view__arrow ${className}`);
  button.type = 'button';
  button.append(chevron(direction));
  return button;
}

/** ‹ or › drawn, not typed: a character sits where its font puts it (low and
 * to one side on iPhone), a drawing sits in the middle of the circle. */
function chevron(direction: 'previous' | 'next'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'quick-view__arrow-icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', direction === 'previous' ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6');
  svg.append(path);
  return svg;
}

/** One place's page: its name, the weather now, air and UV, warnings, hours, days. */
function buildPage(
  place: OtherPlace,
  index: number,
  pieces: PanelPieces,
  pageKind: Kind,
  onLocate: () => void,
  /** The 📍 page before the location is known: the button first. */
  asks: boolean,
): Page {
  const { hourStrip, renderWarnings, nowcast, airQualityGlance, uv } = pieces;
  const id = (part: string) => `quick-view-${index}-${part}`;
  const kind = s(
    pageKind === 'here' ? 'hereKind' : pageKind === 'start' ? 'startPlace' : 'favourite',
  );

  const name = el('h2', 'quick-view__place', place.name);
  name.id = id('place');
  name.tabIndex = -1;
  const status = el('p', 'quick-view__status', kind);
  const top = el('header', 'quick-view__top');
  top.append(name, status);

  // Filled when the weather (and then the warnings) arrive.
  const now = el('section', 'quick-view__now');
  now.setAttribute('aria-label', t('Current weather'));
  // The 📍 page, until a press: what it does, and the button.
  const prompt = el('div', 'quick-view__prompt');
  const locateButton = el('button', 'button quick-view__locate');
  locateButton.type = 'button';
  locateButton.append(locateIcon(), el('span', undefined, s('showHere')));
  locateButton.addEventListener('click', onLocate);
  const promptMessage = el('p', 'quick-view__prompt-message', s('hereNote'));
  promptMessage.setAttribute('role', 'status');
  prompt.append(locateButton, promptMessage);
  now.append(pageKind === 'here' && asks ? prompt : el('p', 'quick-view__loading', t('Loading…')));
  // Air quality and UV, side by side; shown with the weather.
  const airValue = el('p', 'quick-view__fact-value', t('Loading…'));
  const uvValue = el('div', 'quick-view__fact-value');
  const facts = el('div', 'quick-view__extras');
  facts.hidden = true;
  facts.append(fact(t('Air quality'), airValue, id('air')), fact(s('uvToday'), uvValue, id('uv')));
  const warnings = el('div', 'quick-view__warnings');
  const nowcastLine = el('p', 'quick-view__nowcast');
  nowcastLine.hidden = true;
  const hours = el('section', 'quick-view__hours');
  const days = el('section', 'quick-view__days');

  // The page scrolls up and down only where it doesn't fit (a small phone,
  // or one on its side); the strip of pages sideways.
  const element = el('section', 'quick-view__page');
  element.setAttribute('aria-labelledby', name.id);
  element.append(top, now, facts, warnings, nowcastLine, hours, days);

  let forecastShown: Forecast | undefined;
  let warningsShown: WarningsState | undefined;

  function drawWarnings() {
    if (!forecastShown || warningsShown === undefined) return;
    warnings.replaceChildren(renderWarnings(warningsShown, forecastShown));
  }

  const page: Page = {
    element,
    heading: name,
    name: place.name,
    showForecast(forecast) {
      forecastShown = forecast;
      status.textContent = `${kind} · ${updated(forecast)}`;
      now.replaceChildren(...currentWeather(forecast));
      const text = nowcast(forecast);
      nowcastLine.textContent = text ?? '';
      nowcastLine.hidden = !text;
      hours.replaceChildren(...nextHours(forecast, hourStrip, id('hours')));
      days.replaceChildren(...nextDays(forecast, id('days')));
      uvValue.replaceChildren(...uvToday(forecast, uv));
      facts.hidden = false;
      drawWarnings();
    },
    showWarnings(state) {
      warningsShown = state;
      drawWarnings();
    },
    showAirQuality(airQuality) {
      airQualityGlance(airValue, airQuality);
    },
    showError() {
      now.replaceChildren(
        el('p', 'quick-view__loading', t('Something went wrong loading the weather.')),
      );
    },
    redraw() {
      if (forecastShown) page.showForecast(forecastShown);
    },
    showLocating() {
      locateButton.setAttribute('aria-disabled', 'true');
      promptMessage.textContent = t('Finding your location…');
      if (!prompt.isConnected) now.replaceChildren(prompt);
    },
    showLocationError(message) {
      locateButton.removeAttribute('aria-disabled');
      promptMessage.textContent = message;
      if (!prompt.isConnected) now.replaceChildren(prompt);
    },
    rename(newName) {
      name.textContent = newName;
      page.name = newName;
    },
  };
  return page;
}

/** A small box: a grey title over a value. */
function fact(title: string, value: HTMLElement, id: string): HTMLElement {
  const box = el('section', 'quick-view__fact');
  const heading = el('h3', 'quick-view__title', title);
  heading.id = id;
  box.setAttribute('aria-labelledby', heading.id);
  box.append(heading, value);
  return box;
}

/**
 * Today's highest UV as the panel's badge ("5 Moderate"), and the hours
 * that need sun protection when there are any; the rest of the day low.
 */
function uvToday(forecast: Forecast, uv: PanelPieces['uv']): (HTMLElement | string)[] {
  const peak = uv.todaysUvPeak(forecast)?.uvIndex ?? forecast.current.uv_index;
  if (peak == null) return ['–'];
  const level = uv.uvLevel(peak);
  const parts: (HTMLElement | string)[] = [
    uv.uvBadge(level.value, level.level, `${level.value} ${t(level.label)}`),
  ];
  const protection = uv.sunProtectionWindow(forecast);
  if (protection) {
    const from = formatClockTime(protection.from);
    const hours =
      protection.from === protection.to
        ? t('around {time}', { time: from })
        : `${from}–${formatClockTime(protection.to)}`;
    parts.push(el('span', 'quick-view__protection', t('Sun protection {hours}', { hours })));
  }
  return parts;
}

/** "Updated 20:15", or the saved copy's time without a connection. */
function updated(forecast: Forecast): string {
  const fetched = new Date(forecast.fetchedAt);
  if (!forecast.offline) return t('Updated {time}', { time: formatTimeHere(fetched) });
  const sameDay = fetched.toDateString() === new Date().toDateString();
  const time = sameDay
    ? formatTimeHere(fetched)
    : formatDayTimeIn(fetched, Intl.DateTimeFormat().resolvedOptions().timeZone);
  return t('No connection · weather from {time}', { time });
}

function currentWeather(forecast: Forecast): HTMLElement[] {
  const current = forecast.current;
  const condition = describeWeather(current.weather_code, current.is_day === 1);
  const daily = forecast.daily;
  const facts = el('div', 'quick-view__facts');
  facts.append(
    el('p', 'quick-view__temp', formatTemperature(current.temperature_2m)),
    el('p', 'quick-view__description', condition.description),
    el(
      'p',
      'quick-view__feels',
      `${t('Feels like {temp}', { temp: formatTemperature(current.apparent_temperature) })} · ${s(
        'highLow',
        {
          high: orDash(daily.temperature_2m_max[0], formatTemperature),
          low: orDash(daily.temperature_2m_min[0], formatTemperature),
        },
      )}`,
    ),
  );
  return [iconEl(condition.icon, 'quick-view__icon'), facts];
}

function nextHours(forecast: Forecast, strip: typeof hourStrip, id: string): HTMLElement[] {
  const start = Math.max(currentHourIndex(forecast), 0);
  const end = Math.min(start + HOURS, forecast.hourly.time.length);
  const title = el('h3', 'quick-view__title', t('Next 24 hours'));
  title.id = id;
  return [title, strip(forecast, start, end, { labelledBy: title.id, firstIsNow: true })];
}

function nextDays(forecast: Forecast, id: string): HTMLElement[] {
  const daily = forecast.daily;
  const title = el('h3', 'quick-view__title', s('nextDays'));
  title.id = id;
  const list = el('ul', 'quick-view__day-list');
  list.setAttribute('aria-labelledby', title.id);
  // Tomorrow on: today is in the big numbers above.
  for (let i = 1; i <= DAYS && i < daily.time.length; i++) {
    const condition = describeWeather(daily.weather_code[i] ?? -1);
    const row = el('li', 'quick-view__day');
    const high = el('span', 'quick-view__high');
    high.append(
      hiddenText(`${t('temperature|high')} `),
      orDash(daily.temperature_2m_max[i], formatTemperature),
    );
    const low = el('span', 'quick-view__low');
    low.append(
      hiddenText(`, ${t('temperature|Low')} `),
      orDash(daily.temperature_2m_min[i], formatTemperature),
    );
    const temps = el('span', 'quick-view__temps');
    temps.append(high, ' ', low);
    row.append(
      el('span', 'quick-view__weekday', formatWeekday(daily.time[i])),
      iconEl(condition.icon, 'quick-view__day-icon'),
      // Said, not shown: three days side by side leave no room for it.
      hiddenText(condition.description),
      temps,
    );
    list.append(row);
  }
  return [title, list];
}
