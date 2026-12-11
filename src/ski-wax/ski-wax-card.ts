// "⛷️ Ski wax": a card at the top of the panel, like the frog's (one card
// at a time: it shares the .quip class). Today's temperature range and
// kind of snow, the wax for classic (grip and glide) and skate (glide and
// base structure) on rows of their own and a tip, then the next 3 days
// folded and a note that it's a rule of thumb. Rules in wax.ts. Loaded on
// demand (ski-wax-button.ts), its CSS too; no requests. Owner, 2026-12-10:
// not in the main weather view, in the ⋯ menu.

import './ski-wax.css';
import { el, iconEl } from '../dom';
import { formatWeekday } from '../format';
import { t } from '../i18n';
import { currentUnits } from '../units';
import type { Forecast } from '../weather/api';
import { s, type TextName } from './texts';
import { waxDays, type Grip, type Snow, type Structure, type WaxDay } from './wax';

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
  const parts: HTMLElement[] = [...day(today, s('today'))];
  if (next.length > 0) {
    const more = el('details', 'ski-wax__more');
    more.append(el('summary', 'ski-wax__summary', s('nextDays')));
    for (const each of next) more.append(...day(each, formatWeekday(each.date)));
    parts.push(more);
  }
  parts.push(el('p', 'ski-wax__note', s('note')));
  return parts;
}

/** "Today · daytime −7…−3 °C · New snow", the wax, and a tip or two. */
function day(waxDay: WaxDay, name: string): HTMLElement[] {
  const line = el(
    'p',
    'ski-wax__day',
    s('day', {
      day: name,
      temperature: range(waxDay.low, waxDay.high),
      snow: s(SNOW[waxDay.snow]),
    }),
  );
  const tips = [TIP[waxDay.snow], waxDay.crossesZero ? 'tipCrossesZero' : null]
    .filter((tip): tip is TextName => tip !== null)
    .map((tip) => el('p', 'ski-wax__tip', s(tip)));
  return [line, styles(waxDay), ...tips];
}

const SNOW: Record<Snow, TextName> = {
  new: 'snowNew',
  noNew: 'snowNoNew',
  old: 'snowOld',
  icy: 'snowIcy',
  wet: 'snowWet',
  zero: 'snowZero',
  cold: 'snowCold',
};

const TIP: Record<Snow, TextName | null> = {
  new: 'tipNew',
  noNew: null,
  old: 'tipOld',
  icy: 'tipIcy',
  wet: 'tipWet',
  zero: 'tipZero',
  cold: 'tipCold',
};

const GRIP: Record<Grip, TextName> = {
  green: 'gripGreen',
  blue: 'gripBlue',
  violet: 'gripViolet',
  red: 'gripRed',
  wetKlister: 'gripWetKlister',
  icyKlister: 'gripIcyKlister',
  zero: 'gripZero',
};

const STRUCTURE: Record<Structure, TextName> = {
  fine: 'structureFine',
  medium: 'structureMedium',
  coarse: 'structureCoarse',
};

/** Classic and skate, a row each. */
function styles(waxDay: WaxDay): HTMLElement {
  const list = el('dl', 'ski-wax__styles');
  // Each wax on a line of its own: easier to read on a phone.
  const row = (label: string, ...values: string[]) => {
    const item = el('div', 'ski-wax__row');
    const value = el('dd');
    value.append(...values.map((text) => el('span', 'ski-wax__wax', text)));
    item.append(el('dt', undefined, label), value);
    list.append(item);
  };
  const tin = range(waxDay.low, waxDay.high);
  const glide = s('glide', { range: tin });
  row(s('classic'), s(GRIP[waxDay.grip], { range: tin }), glide);
  row(s('skate'), glide, s(STRUCTURE[waxDay.structure]));
  return list;
}

/** The day's range in the units shown, cold end first: "−7…−3 °C", "−5 °C". */
function range(low: number, high: number): string {
  const [a, unit] = split(low);
  const [b] = split(high);
  return a === b ? `${a} ${unit}` : `${a}…${b} ${unit}`;
}

function split(celsius: number): [string, string] {
  const fahrenheit = currentUnits().temperature === 'fahrenheit';
  const value = Math.round(fahrenheit ? (celsius * 9) / 5 + 32 : celsius);
  return [value > 0 && !fahrenheit ? `+${value}` : String(value), fahrenheit ? '°F' : '°C'];
}
