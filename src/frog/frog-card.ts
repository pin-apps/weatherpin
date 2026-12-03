// "🐸 Ask the frog": a card at the top of the panel, like the weather
// haiku's (one card at a time: it shares the .quip class, so either
// replaces the other). A jar with a ladder and the frog on the rung of
// its reading (frog.ts), what it felt, and the real forecast beside it.
// Loaded on demand (frog-button.ts), its CSS too.

import './frog.css';
import { el, iconEl } from '../dom';
import { funResult } from '../fun';
import { formatPercent, formatTemperature } from '../format';
import { t } from '../i18n';
import type { Forecast } from '../weather/api';
import { readFrog, type Outlook } from './frog';
import { f, type TextName } from './texts';

// Below this the lore's joke about the cold is added (°C).
const COLD = -10;

const HEADLINE: Record<Outlook, TextName> = {
  wet: 'wet',
  fair: 'fair',
  changeable: 'changeable',
};
const WHERE: Record<Outlook, TextName> = {
  wet: 'frogWet',
  fair: 'frogFair',
  changeable: 'frogChangeable',
};

export function showFrog(title: string, forecast: Forecast): void {
  const body = document.querySelector<HTMLElement>('.panel__body');
  if (!body) return;
  body.querySelector('.quip')?.remove();
  const reading = readFrog(forecast);

  const card = el('section', 'quip frog');
  card.setAttribute('aria-labelledby', 'frog-title');
  const heading = el('h3', 'quip__title');
  heading.id = 'frog-title';
  heading.append(iconEl('🐸', 'quip__icon'), ` ${title}`);
  const close = el('button', 'quip__close');
  close.type = 'button';
  close.setAttribute('aria-label', t('Close'));
  close.append(iconEl('×', 'quip__close-icon'));
  const header = el('div', 'quip__header');
  header.append(heading, close);

  const headline = el('p', 'frog__headline', f(HEADLINE[reading.frog]));
  // Focus lands here when the card opens, so the answer is read out first.
  headline.tabIndex = -1;
  const felt = [f(WHERE[reading.frog])];
  if (reading.pressure) felt.push(f(reading.pressure));
  if (reading.air !== 'normal') {
    felt.push(f(reading.air, { humidity: formatPercent(reading.humidity) }));
  }
  if (forecast.current.temperature_2m <= COLD) {
    felt.push(f('cold', { temp: formatTemperature(forecast.current.temperature_2m) }));
  }
  const result = funResult(headline, el('span', 'frog__felt', felt.join(' ')));

  const lines = el('div', 'frog__forecast');
  if (reading.chance !== null && reading.forecast) {
    lines.append(
      el('p', '', f('forecastChance', { chance: formatPercent(reading.chance) })),
      el('p', 'frog__verdict', f(reading.forecast === reading.frog ? 'agrees' : 'disagrees')),
    );
  }

  const top = el('div', 'frog__top');
  top.append(jar(reading.frog), result);
  card.append(header, top, lines, el('p', 'frog__lore', f('lore')));

  // Below any warnings: they matter more.
  const warnings = body.querySelector(':scope > .warnings');
  if (warnings) warnings.after(card);
  else body.prepend(card);
  headline.focus();

  close.addEventListener('click', () => {
    card.remove();
    document.querySelector<HTMLButtonElement>('.panel__more')?.focus();
  });
}

/** The jar: a ladder of three rungs, the frog hopping to its own. */
function jar(outlook: Outlook): HTMLElement {
  const glass = el('div', 'frog__jar');
  glass.setAttribute('aria-hidden', 'true');
  glass.append(el('span', 'frog__lid'), el('span', 'frog__ladder'), el('span', 'frog__water'));
  const frog = el('span', 'frog__frog', '🐸');
  glass.append(frog);
  // Starts at the bottom, then hops to its rung (CSS: none with reduced motion).
  requestAnimationFrame(() =>
    requestAnimationFrame(() => frog.classList.add(`frog__frog--${outlook}`)),
  );
  return glass;
}
