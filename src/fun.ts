// Builders for the fun screens' shared look (fun.css): the big result box
// and number tiles. Loaded with the fun screens (levels, quiz, games,
// I was here), never at start-up.

import { el } from './dom';

/**
 * A number as a tile: "4" big over "🔥 days in a row". The tile is made
 * from the whole sentence, split at its number (every language here puts
 * the number first or after a label), so no extra texts are needed;
 * a colon left at the end ("Your best:") goes.
 */
export function funTile(text: string, value: number | string, className = ''): HTMLLIElement {
  const shown = String(value);
  const at = text.indexOf(shown);
  const label = at < 0 ? text : `${text.slice(0, at)}${text.slice(at + shown.length)}`;
  const item = el('li', `fun-tile ${className}`.trim());
  item.append(
    el('span', 'fun-tile__value', shown),
    ' ',
    el(
      'span',
      'fun-tile__label',
      label
        .replace(/\s+/g, ' ')
        .replace(/[\s:]+$/, '')
        .trim(),
    ),
  );
  return item;
}

/** Tiles in a row (wrapping), as a list. */
export function funTiles(...tiles: HTMLElement[]): HTMLUListElement {
  const list = el('ul', 'fun-tiles');
  list.append(...tiles);
  return list;
}

/**
 * The big result: an optional label above, the value (the score, the
 * distance) in large accent type, and lines under it. Returns the parts so
 * callers can keep their own classes on them (tests look for those).
 */
export function funResult(value: HTMLElement, ...lines: HTMLElement[]): HTMLDivElement {
  const box = el('div', 'fun-result');
  value.classList.add('fun-result__value');
  for (const line of lines) line.classList.add('fun-result__line');
  box.append(value, ...lines);
  return box;
}

/**
 * A game's "again" box over the view, with the result in it: the label,
 * the score big, a pill ("New best!") and what to do next. The result
 * sits where the player is already looking, so nothing below moves.
 */
export function funOverlay(
  overlay: HTMLElement,
  label: string,
  value: string,
  next: string,
  pill?: string,
): void {
  const score = el('span', 'fun-result__value', value);
  if (pill) score.append(el('span', 'fun-pill', pill));
  overlay.replaceChildren(
    el('span', 'fun-result__label', `${label} `),
    score,
    el('span', 'fun-overlay__next', next),
  );
}
