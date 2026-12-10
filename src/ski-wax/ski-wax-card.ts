// "⛷️ Ski wax": a card at the top of the panel, like the frog's (one card
// at a time: it shares the .quip class). Today's wax, classic (grip and
// glide) and skate (glide) on rows of their own, then the next 3 days
// folded and a note that it's a rule of thumb. Rules in wax.ts. Loaded on
// demand (ski-wax-button.ts), its CSS too; no requests. Owner, 2026-12-10:
// not in the main weather view, in the ⋯ menu.

import './ski-wax.css';
import { el, iconEl } from '../dom';
import { formatTemperature, formatWeekday } from '../format';
import { t } from '../i18n';
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { s } from './texts';
import { waxDays, type Glide, type Grip, type WaxDay } from './wax';

export function showSkiWax(title: string, forecast: Forecast): void {
  const body = document.querySelector<HTMLElement>('.panel__body');
  if (!body) return;
  body.querySelector('.quip')?.remove();

  const card = el('section', 'quip ski-wax');
  card.setAttribute('aria-labelledby', 'ski-wax-title');
  const heading = el('h3', 'quip__title');
  heading.id = 'ski-wax-title';
  heading.append(iconEl('⛷️', 'quip__icon'), ` ${title}`);
  const close = el('button', 'quip__close');
  close.type = 'button';
  close.setAttribute('aria-label', t('Close'));
  close.append(iconEl('×', 'quip__close-icon'));
  const header = el('div', 'quip__header');
  header.append(heading, close);
  card.append(header, ...render(waxDays(forecast)));

  // Below any warnings: they matter more.
  const warnings = body.querySelector(':scope > .warnings');
  if (warnings) warnings.after(card);
  else body.prepend(card);
  close.focus();

  close.addEventListener('click', () => {
    card.remove();
    document.querySelector<HTMLButtonElement>('.panel__more')?.focus();
  });
}

function render([today, ...next]: WaxDay[]): HTMLElement[] {
  if (!today) return [el('p', 'ski-wax__note', s('note'))];
  const parts: HTMLElement[] = [dayLine(today, s('today')), styles(today)];
  if (next.length > 0) {
    const more = el('details', 'ski-wax__more');
    more.append(el('summary', 'ski-wax__summary', s('nextDays')));
    for (const day of next) more.append(dayLine(day, formatWeekday(day.date)), styles(day));
    parts.push(more);
  }
  parts.push(el('p', 'ski-wax__note', s('note')));
  return parts;
}

function dayLine(day: WaxDay, name: string): HTMLElement {
  return el(
    'p',
    'ski-wax__day',
    s('day', { day: name, temperature: formatTemperature(day.celsius) }),
  );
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
