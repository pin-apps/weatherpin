// "🐌 Ask the snail": a card at the top of the panel, like the frog's (one
// card at a time: it shares the .quip class). A snail in its shell and the
// rhyme; "Say the rhyme" makes it answer for tomorrow (snail.ts): its horns
// come out, or don't. Loaded on demand (snail-button.ts), its CSS too.

import './snail.css';
import { el, iconEl } from '../dom';
import { funResult } from '../fun';
import { formatPercent } from '../format';
import { t } from '../i18n';
import type { Forecast } from '../weather/api';
import { readSnail, type Horns } from './snail';
import { s, type TextName } from './texts';

const WHAT_IT_DID: Record<Horns, TextName> = {
  both: 'snailBoth',
  one: 'snailOne',
  none: 'snailNone',
};

export function showSnail(title: string, forecast: Forecast): void {
  const body = document.querySelector<HTMLElement>('.panel__body');
  if (!body) return;
  body.querySelector('.quip')?.remove();
  const reading = readSnail(forecast);

  const card = el('section', 'quip snail');
  card.setAttribute('aria-labelledby', 'snail-title');
  const heading = el('h3', 'quip__title');
  heading.id = 'snail-title';
  heading.append(iconEl('🐌', 'quip__icon'), ` ${title}`);
  const close = el('button', 'quip__close');
  close.type = 'button';
  close.setAttribute('aria-label', t('Close'));
  close.append(iconEl('×', 'quip__close-icon'));
  const header = el('div', 'quip__header');
  header.append(heading, close);

  const art = snail();
  const say = el('button', 'button fun-primary snail__say', s('say'));
  say.type = 'button';
  const ask = el('div', 'snail__ask');
  ask.append(el('p', 'snail__rhyme', s('rhyme')), say);
  const top = el('div', 'snail__top');
  top.append(art, ask);
  card.append(header, top, el('p', 'snail__lore', s('lore')));

  say.addEventListener('click', () => {
    art.classList.add(`snail__art--${reading.horns}`);
    const headline = el(
      'p',
      'snail__headline',
      s(reading.chance === null ? 'unknown' : reading.horns),
    );
    // Focus moves here, so the answer is read out first.
    headline.tabIndex = -1;
    const what = el('span', 'snail__what', s(WHAT_IT_DID[reading.horns]));
    const forecastLine = el(
      'p',
      'snail__forecast',
      reading.chance === null
        ? s('noForecast')
        : s('forecastChance', { chance: formatPercent(reading.chance) }),
    );
    ask.replaceChildren(el('p', 'snail__rhyme', s('rhyme')), funResult(headline, what));
    top.after(forecastLine);
    headline.focus();
  });

  // Below any warnings: they matter more.
  const warnings = body.querySelector(':scope > .warnings');
  if (warnings) warnings.after(card);
  else body.prepend(card);
  say.focus();

  close.addEventListener('click', () => {
    card.remove();
    document.querySelector<HTMLButtonElement>('.panel__more')?.focus();
  });
}

/** The snail, drawn in CSS: a shell on a body, two horns hidden until it answers. */
function snail(): HTMLElement {
  const art = el('div', 'snail__art');
  art.setAttribute('aria-hidden', 'true');
  art.append(
    el('span', 'snail__body'),
    el('span', 'snail__horn snail__horn--back'),
    el('span', 'snail__horn snail__horn--front'),
    el('span', 'snail__shell'),
  );
  return art;
}
