// "⛷️ Ski wax today" in the weather panel, under the glance list, only with
// snow on the ground to ski on: classic (grip and glide) and skate (glide)
// apart, then the next 3 days folded. Rules in wax.ts. Loaded after
// start-up with the ⋯ menu's actions (panel-actions.ts): no start-up size,
// no requests. The panel redraws its weather (a refresh, a unit change),
// so the row puts itself back whenever the glance list is new.

import './ski-wax.css';
import { el } from '../dom';
import { formatTemperature, formatWeekday } from '../format';
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { s } from './texts';
import { SKIING_SNOW_M, waxDays, type Glide, type Grip, type WaxDay } from './wax';

export interface SkiWax {
  showFor(forecast: Forecast): void;
  hide(): void;
}

export function setUpSkiWax(body: HTMLElement): SkiWax {
  let shown: Forecast | undefined;

  const place = () => {
    const glance = body.querySelector<HTMLElement>('.current > .details');
    const old = body.querySelector('.ski-wax');
    if (!shown || !glance || (shown.current.snow_depth ?? 0) < SKIING_SNOW_M) {
      old?.remove();
      return;
    }
    // Already after this glance list: nothing to do (also stops the observer looping).
    if (old && old.previousElementSibling === glance) return;
    old?.remove();
    const days = waxDays(shown);
    if (days.length > 0) glance.after(render(days));
  };
  // A redraw replaces the glance list; put the row back after the new one.
  new MutationObserver(place).observe(body, { childList: true, subtree: true });

  return {
    showFor(forecast) {
      // The row is drawn once per forecast; a new one (a refresh) redraws it.
      if (forecast !== shown) body.querySelector('.ski-wax')?.remove();
      shown = forecast;
      place();
    },
    hide() {
      shown = undefined;
      place();
    },
  };
}

function render([today, ...next]: WaxDay[]): HTMLElement {
  const section = el('section', 'ski-wax');
  const title = el('h3', 'ski-wax__title', `⛷️ ${s('title')}`);
  title.id = 'ski-wax-title';
  section.setAttribute('aria-labelledby', title.id);
  section.append(title, styles(today));
  if (next.length > 0) {
    const more = el('details', 'ski-wax__more');
    more.append(el('summary', 'ski-wax__summary', s('nextDays')));
    for (const day of next) {
      more.append(
        el(
          'p',
          'ski-wax__day',
          s('day', { day: formatWeekday(day.date), temperature: formatTemperature(day.celsius) }),
        ),
        styles(day),
      );
    }
    section.append(more);
  }
  section.append(el('p', 'ski-wax__note', s('note')));
  return section;
}

/** Classic and skate, a row each. */
function styles(day: WaxDay): HTMLElement {
  const list = el('dl', 'ski-wax__styles');
  // Grip and glide each on a line of their own: easier to read on a phone.
  const row = (label: string, ...values: string[]) => {
    const item = el('div', 'ski-wax__row');
    const value = el('dd');
    value.append(...values.map((text) => el('span', 'ski-wax__wax', text)));
    item.append(el('dt', undefined, label), value);
    list.append(item);
  };
  row(s('classic'), gripText(day.grip), glideText(day.glide));
  row(s('skate'), glideText(day.glide));
  return list;
}

function gripText(grip: Grip): string {
  switch (grip) {
    case 'cold':
      return s('gripCold', { limit: degrees(-10) });
    case 'blue':
      return s('gripBlue', { range: range(-2, -10) });
    case 'violet':
      return s('gripViolet', { range: range(0, -2) });
    case 'wet':
      return s('gripWet', { range: range(0, 3) });
    case 'klister':
      return s('gripKlister');
    case 'icy':
      return s('gripIcy');
  }
}

function glideText(glide: Glide): string {
  return s(glide === 'cold' ? 'glideCold' : glide === 'medium' ? 'glideMedium' : 'glideWarm');
}

/** A tin's range in the units shown: "−2…−10 °C", "28…14 °F". */
function range(from: number, to: number): string {
  const [a, unit] = split(from);
  const [b] = split(to);
  return `${a}…${b} ${unit}`;
}

function degrees(celsius: number): string {
  const [value, unit] = split(celsius);
  return `${value} ${unit}`;
}

function split(celsius: number): [string, string] {
  const fahrenheit = currentUnits().temperature === 'fahrenheit';
  const value = Math.round(fahrenheit ? (celsius * 9) / 5 + 32 : celsius);
  return [value > 0 && !fahrenheit ? `+${value}` : String(value), fahrenheit ? '°F' : '°C'];
}
