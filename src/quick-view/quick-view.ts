// Quick view: the start place's weather on one calm screen, for a quick
// look when the app is opened from the home screen icon (or always, by
// Settings → Opens to; or at #homescreen). A full-screen <dialog> over the
// normal app, which loads the start place underneath as usual: the same
// requests, refreshes and saved copy (main.ts hands the weather over), so
// "Open the map" just closes it. See CLAUDE.md here.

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
import type { AirQuality } from '../weather/air-quality';
import type { sunProtectionWindow, todaysUvPeak, uvLevel } from '../weather/uv';
import { currentHourIndex, type Forecast } from '../weather/api';
import type { nowcast } from '../weather/nowcast';
import { describeWeather } from '../weather/wmo';
import { onUnitsChange } from '../units';
import { s } from './texts';

// A whole day, as in the panel: the strip scrolls sideways.
const HOURS = 24;
const DAYS = 3;

/**
 * The panel's own pieces, handed over by main.ts (they're in its start-up
 * code: importing them here would split them into a chunk of their own,
 * which costs start-up size).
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
}

export interface QuickView {
  /** The place's weather (other places' are ignored). */
  showForecast(point: PickedPoint, forecast: Forecast): void;
  showWarnings(point: PickedPoint, state: WarningsState): void;
  /** Undefined: it couldn't be loaded (a dash). */
  showAirQuality(point: PickedPoint, airQuality: AirQuality | undefined): void;
  close(): void;
}

/** Opens Quick view for `place`; `onClose` runs once it's closed (any way). */
export function openQuickView(
  place: PickedPoint,
  { pieces, onClose, onSettings }: { pieces: PanelPieces; onClose(): void; onSettings(): void },
): QuickView {
  const { hourStrip, renderWarnings, nowcast, airQualityGlance, uv } = pieces;
  const dialog = el('dialog', 'quick-view');
  dialog.setAttribute('aria-labelledby', 'quick-view-place');

  const name = el('h2', 'quick-view__place', place.name ?? formatCoordinates(place.lat, place.lng));
  name.id = 'quick-view-place';
  const status = el('p', 'quick-view__status', s('startPlace'));
  const heading = el('div', 'quick-view__heading');
  heading.append(name, status);
  const settings = el('button', 'button quick-view__settings');
  settings.type = 'button';
  settings.setAttribute('aria-label', s('settings'));
  settings.append(iconEl('⚙', 'quick-view__settings-icon'));
  settings.addEventListener('click', onSettings);
  const top = el('header', 'quick-view__top');
  top.append(heading, settings);

  // Filled when the weather (and then the warnings) arrive.
  const now = el('section', 'quick-view__now');
  now.setAttribute('aria-label', t('Current weather'));
  now.append(el('p', 'quick-view__loading', t('Loading…')));
  // Air quality and UV, side by side; shown with the weather.
  const airValue = el('p', 'quick-view__fact-value', t('Loading…'));
  const uvValue = el('div', 'quick-view__fact-value');
  const facts = el('div', 'quick-view__extras');
  facts.hidden = true;
  facts.append(fact(t('Air quality'), airValue), fact(s('uvToday'), uvValue));
  const warnings = el('div', 'quick-view__warnings');
  const nowcastLine = el('p', 'quick-view__nowcast');
  nowcastLine.hidden = true;
  const hours = el('section', 'quick-view__hours');
  const days = el('section', 'quick-view__days');

  const openMap = el('button', 'button quick-view__map', s('openMap'));
  openMap.type = 'button';
  openMap.addEventListener('click', () => dialog.close());

  const body = el('div', 'quick-view__body');
  // The place and the map button stay put; only this part scrolls, and
  // only where it doesn't fit (a small phone, or one on its side).
  const middle = el('div', 'quick-view__middle');
  middle.append(now, facts, warnings, nowcastLine, hours, days);
  body.append(top, middle, openMap);
  dialog.append(body);
  document.body.append(dialog);
  // Escape closes it too: to the map, like the button.
  dialog.addEventListener('close', () => {
    stopFollowingUnits();
    dialog.remove();
    onClose();
  });
  dialog.showModal();
  // The heading, not ⚙: a screen reader starts at the place's name.
  name.tabIndex = -1;
  name.focus();

  let forecastShown: Forecast | undefined;
  let warningsShown: WarningsState | undefined;

  // °C/°F (or wind units) changed, e.g. in Settings opened from ⚙: the
  // same weather again in the new units, as the panel does.
  const stopFollowingUnits = onUnitsChange(() => {
    if (forecastShown) view.showForecast(place, forecastShown);
  });

  function drawWarnings() {
    if (!forecastShown || warningsShown === undefined) return;
    warnings.replaceChildren(renderWarnings(warningsShown, forecastShown));
  }

  const view: QuickView = {
    showForecast(point, forecast) {
      if (!samePlace(point, place)) return;
      forecastShown = forecast;
      status.textContent = `${s('startPlace')} · ${updated(forecast)}`;
      now.replaceChildren(...currentWeather(forecast));
      const text = nowcast(forecast);
      nowcastLine.textContent = text ?? '';
      nowcastLine.hidden = !text;
      hours.replaceChildren(...nextHours(forecast, hourStrip));
      days.replaceChildren(...nextDays(forecast));
      uvValue.replaceChildren(...uvToday(forecast, uv));
      facts.hidden = false;
      drawWarnings();
    },
    showWarnings(point, state) {
      if (!samePlace(point, place)) return;
      warningsShown = state;
      drawWarnings();
    },
    showAirQuality(point, airQuality) {
      if (!samePlace(point, place)) return;
      airQualityGlance(airValue, airQuality);
    },
    close() {
      if (dialog.open) dialog.close();
    },
  };
  return view;
}

/** A small box: a grey title over a value. */
function fact(title: string, value: HTMLElement): HTMLElement {
  const box = el('section', 'quick-view__fact');
  const heading = el('h3', 'quick-view__title', title);
  heading.id = `quick-view-${title.replace(/\W+/g, '-').toLowerCase()}`;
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

function nextHours(forecast: Forecast, strip: typeof hourStrip): HTMLElement[] {
  const start = Math.max(currentHourIndex(forecast), 0);
  const end = Math.min(start + HOURS, forecast.hourly.time.length);
  const title = el('h3', 'quick-view__title', t('Next 24 hours'));
  title.id = 'quick-view-hours';
  return [title, strip(forecast, start, end, { labelledBy: title.id, firstIsNow: true })];
}

function nextDays(forecast: Forecast): HTMLElement[] {
  const daily = forecast.daily;
  const title = el('h3', 'quick-view__title', s('nextDays'));
  title.id = 'quick-view-days';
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
