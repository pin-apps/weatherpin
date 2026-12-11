// Builders for the fun screens' shared look (fun.css): the big result box
// and number tiles. Loaded with the fun screens (levels, quiz, games,
// I was here), never at start-up.

import { el } from './dom';
import { t } from './i18n';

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
  share?: () => void,
): void {
  const score = el('span', 'fun-result__value', value);
  if (pill) score.append(el('span', 'fun-pill', pill));
  overlay.replaceChildren(
    el('span', 'fun-result__label', `${label} `),
    score,
    el('span', 'fun-overlay__next', next),
  );
  if (share) {
    // In the box, where the thumb already is: on a phone the view fills
    // the screen and swiping on it steers, so a button below it is out of
    // reach (owner, 2026-12-11).
    const button = el('button', 'button fun-primary fun-overlay__share', t('Share result'));
    button.type = 'button';
    button.addEventListener('click', share);
    overlay.append(button);
  }
}

/**
 * A game's view takes taps to play: those on a button in it (Share in the
 * "again" box) are the button's.
 */
export function onButton(event: Event): boolean {
  return event.target instanceof Element && !!event.target.closest('button');
}

/**
 * Sends a game's result: the share sheet where there is one, else copied.
 * `say` shows how it went ("Copied"); closing the sheet says nothing.
 */
export async function shareResult(text: string, say: (message: string) => void): Promise<void> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ text });
      window.dispatchEvent(new Event('weatherpin:shared'));
      return;
    } catch (error) {
      // Closing the share sheet is a choice, not a failure.
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    say(t('Copied'));
    window.dispatchEvent(new Event('weatherpin:shared'));
  } catch {
    say(t("Couldn't copy it: select the text to copy it."));
  }
}

/**
 * The games' sound switch, in the title bar beside ×: 🔇/🔊 as a picture,
 * "Sound" in words, pressed when on.
 */
export function funSound(on: boolean, button = el('button', 'fun-sound')): HTMLButtonElement {
  button.type = 'button';
  const icon = el('span', undefined, on ? '🔊' : '🔇');
  icon.setAttribute('aria-hidden', 'true');
  button.replaceChildren(icon);
  button.setAttribute('aria-pressed', String(on));
  button.setAttribute('aria-label', t('Sound'));
  return button;
}
