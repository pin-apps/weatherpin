// "📍 I was here" (⋯ menu, checkin-button.ts; loaded on the first press):
// asks the phone's position once, accurately, checks that it's the place
// shown, then saves the 1 km square with the weather now (squares.ts) and
// shows a card with the points. The weather is the forecast already
// shown: no request. Nothing is sent anywhere.

import { el, iconEl } from '../dom';
import { formatTemperature, formatWindSpeed } from '../format';
import { getCurrentPosition, LocationError } from '../geolocation';
import { t } from '../i18n';
import type { PickedPoint } from '../map';
import { placeUrl } from '../place-link';
import { statusLine } from '../status-line';
import type { Forecast } from '../weather/api';
import { describeWeather } from '../weather/wmo';
import { savedJourney } from './award';
import { noteJourney } from './chip';
import {
  canTopUp,
  distanceKm,
  hereBadges,
  MAX_ACCURACY_M,
  MAX_DISTANCE_KM,
  type WeatherNow,
} from './squares';
import { checkIn, savedSquares } from './squares-store';
import { journeyText, type TextName } from './texts';

// A fresh, accurate fix: the one from My location may be rough or old.
const POSITION: PositionOptions = { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 };

function weatherNow(forecast: Forecast): WeatherNow {
  return {
    code: forecast.current.weather_code,
    temperature: forecast.current.temperature_2m,
    gusts: forecast.current.wind_gusts_10m,
    daylightSeconds: forecast.daily.daylight_duration[0] ?? null,
  };
}

/** "9 °C, rain, gusts 12 m/s" in the user's units. */
function weatherText(forecast: Forecast): string {
  const current = forecast.current;
  const parts = [
    formatTemperature(current.temperature_2m),
    describeWeather(current.weather_code, current.is_day === 1).description.toLowerCase(),
  ];
  const gusts = current.wind_gusts_10m;
  if (gusts != null && gusts >= 10)
    parts.push(t('gusts {speed}', { speed: formatWindSpeed(gusts) }));
  return parts.join(', ');
}

export async function checkInHere(
  point: PickedPoint,
  forecast: Forecast,
  status: HTMLElement,
): Promise<void> {
  const { say } = statusLine(status);
  say(journeyText('hereLocating'), true);
  let position;
  try {
    position = await getCurrentPosition(POSITION);
  } catch (error) {
    say(
      error instanceof LocationError ? error.message : t('Your location could not be determined.'),
    );
    return;
  }
  const accuracy = Math.round(position.accuracy ?? Infinity);
  if (!(accuracy <= MAX_ACCURACY_M)) {
    say(journeyText('hereTooRough', { metres: Number.isFinite(accuracy) ? accuracy : '?' }));
    return;
  }
  if (distanceKm(position.lat, position.lng, point.lat, point.lng) > MAX_DISTANCE_KM) {
    say(journeyText('hereMoved'));
    return;
  }
  const first = savedSquares().size === 0;
  const weather = weatherNow(forecast);
  const result = checkIn(position.lat, position.lng, weather);
  if (!result.saved) {
    say(journeyText('hereNotSaved'));
    return;
  }
  statusLine(status).clear();
  const had = new Set(savedJourney().badges);
  const badges = hereBadges(weather, result.count).filter((id) => !had.has(id));
  if (result.points > 0 || badges.length > 0)
    noteJourney({ kind: 'checkin', points: result.points, badges });

  const lines: string[] = [journeyText('hereOut', { weather: weatherText(forecast) })];
  if (result.from === 0)
    lines.push(
      result.to > 1
        ? journeyText('hereNewHarsh', {
            points: result.points,
            count: result.count,
            times: result.to,
          })
        : journeyText('hereNew', { points: result.points, count: result.count }),
    );
  else if (result.points > 0)
    lines.push(
      journeyText('hereHarsher', { points: result.points, from: result.from, to: result.to }),
    );
  else lines.push(journeyText(canTopUp(result.to) ? 'hereAgain' : 'hereDone'));
  for (const id of badges)
    lines.push(journeyText('hereBadge', { badge: journeyText(id as TextName) }));
  showCard(lines, first, point, forecast, status);
}

/** The card at the top of the panel (the excuse card's look, quips/card.ts). */
function showCard(
  lines: string[],
  first: boolean,
  point: PickedPoint,
  forecast: Forecast,
  status: HTMLElement,
) {
  const body = document.querySelector<HTMLElement>('.panel__body');
  if (!body) return;
  body.querySelector('.quip')?.remove();

  const card = el('section', 'quip checkin');
  card.setAttribute('aria-labelledby', 'quip-title');
  const heading = el('h3', 'quip__title');
  heading.id = 'quip-title';
  heading.append(iconEl('📍', 'quip__icon'), ` ${journeyText('hereTitle')}`);
  const close = el('button', 'quip__close');
  close.type = 'button';
  close.setAttribute('aria-label', t('Close'));
  close.append(iconEl('×', 'quip__close-icon'));
  const header = el('div', 'quip__header');
  header.append(heading, close);

  const text = el('div', 'quip__text checkin__lines');
  text.tabIndex = -1;
  for (const line of lines) text.append(el('p', undefined, line));
  if (first) text.append(el('p', 'checkin__honour', journeyText('hereHonour')));

  const share = el('button', 'button quip__share');
  share.type = 'button';
  share.append(iconEl('↗', 'quip__icon'), ` ${t('Share')}`);
  const actions = el('div', 'quip__actions');
  actions.append(share);
  card.append(header, text, actions);

  const warnings = body.querySelector(':scope > .warnings');
  if (warnings) warnings.after(card);
  else body.prepend(card);
  text.focus();

  const { say } = statusLine(status);
  share.addEventListener('click', async () => {
    const place = point.name?.split(',')[0] ?? journeyText('hereTitle');
    const message = `${journeyText('hereShare', { place, weather: weatherText(forecast) })}\n${placeUrl(point)}`;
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
      say(t('Copied'));
      window.dispatchEvent(new Event('weatherpin:shared'));
    } catch {
      say(t("Couldn't copy it: select the text to copy it."));
    }
  });
  close.addEventListener('click', () => {
    card.remove();
    document.querySelector<HTMLButtonElement>('.panel__more')?.focus();
  });
}
