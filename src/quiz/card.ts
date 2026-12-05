// What both quiz cards share (the temperature quiz, quiz.ts, and "Where is
// this weather?", where.ts): the card's screens, its buttons, the score box,
// the streak tiles, sharing a result, and keeping the map's controls clear
// of the card. The look is `.quiz` in style.css.

import { cardForControls } from '../card-cover';
import { el } from '../dom';
import { formatCoordinates } from '../format';
import { funResult, funTile, funTiles } from '../fun';
import { t } from '../i18n';
import type { CoveredArea, PickedPoint } from '../map';
import { statusLine } from '../status-line';
import type { QuizRecord } from './game';
import { q } from './texts';

// About a question's height. During a game the card keeps one height (the
// tallest round screen so far, at least this), so the map, aimed above the
// card, isn't covered by a card that grows: nothing moves afterwards.
const QUESTION_HEIGHT_PX = 300;

/** A quiz dialog's content, one screen at a time. */
export class QuizCard {
  /**
   * Bumped on every new screen and on close: a slow answer for an old
   * screen checks it and is ignored.
   */
  screen = 0;
  private roundHeight = QUESTION_HEIGHT_PX;

  constructor(readonly dialog: HTMLDialogElement) {}

  body(): HTMLElement {
    return this.dialog.querySelector<HTMLElement>('.quiz__body')!;
  }

  /** Replaces the content; focus goes to `focus` (or the first button). */
  show(nodes: Node[], focus?: HTMLElement): void {
    this.screen++;
    const body = this.body();
    body.style.minHeight = '';
    body.replaceChildren(...nodes);
    (focus ?? body.querySelector<HTMLElement>('button, input'))?.focus();
  }

  /** A new game: the card's height starts again from a question's. */
  startGame(): void {
    this.roundHeight = QUESTION_HEIGHT_PX;
    this.show([el('p', 'quiz__lead', t('Loading…'))]);
  }

  /** Keeps the card at the game's height (grows only). */
  keepRoundHeight(): void {
    const body = this.body();
    this.roundHeight = Math.max(this.roundHeight, body.offsetHeight);
    body.style.minHeight = `${this.roundHeight}px`;
  }

  /** "Loading…" in a card of the game's height. */
  showLoading(): void {
    this.show([el('p', 'quiz__lead', t('Loading…'))]);
    this.keepRoundHeight();
  }

  showProblem(retry: () => void): void {
    this.show([
      el('p', 'quiz__lead', q('problem')),
      button(t('Try again'), retry, 'quiz__primary'),
    ]);
  }

  /**
   * How much of the map the card hides: along the bottom on phones; in a
   * corner on wide screens, clear of the map's middle.
   */
  covered(): CoveredArea {
    const rect = this.dialog.getBoundingClientRect();
    // Closed, or in the left corner of a wide screen: the map's middle is free.
    if (rect.height === 0 || rect.right < window.innerWidth / 2) return { right: 0, bottom: 0 };
    // On the right (a phone on its side): the map shows to its left.
    if (rect.left > window.innerWidth / 2) {
      return { right: window.innerWidth - rect.left, bottom: 0 };
    }
    // Along the bottom (phones): the map shows above it.
    return { right: 0, bottom: window.innerHeight - rect.top };
  }

  /**
   * What the card covers, as CSS variables for the map's credits and round
   * buttons (style.css): 0 when closed or in a wide screen's free corner.
   */
  publishCoveredArea(): void {
    const { right, bottom, left } = cardForControls(this.dialog, this.covered());
    const root = document.documentElement.style;
    // Through the style property, which the CSP allows (unlike style="").
    root.setProperty('--quiz-right', `${right}px`);
    root.setProperty('--quiz-bottom', `${bottom}px`);
    root.setProperty('--quiz-left', `${left}px`);
  }

  /** "Share" (the share sheet, else copied), solid: a result's main action. */
  shareButton(text: string): HTMLButtonElement {
    return button(
      t('Share'),
      async () => {
        const { say } = statusLine(this.dialog.querySelector<HTMLElement>('.quiz__status')!);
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
      },
      'quiz__primary',
    );
  }
}

/** A paragraph with the text's *marked* words in bold (as text, not HTML). */
export function emphasised(className: string, text: string): HTMLElement {
  const paragraph = el('p', className);
  text.split(/\*([^*]+)\*/).forEach((part, index) => {
    if (part) paragraph.append(index % 2 ? el('strong', undefined, part) : part);
  });
  return paragraph;
}

/** Share and play again, side by side (wrapping on narrow phones). */
export function actions(...children: HTMLElement[]): HTMLElement {
  const element = row(...children);
  element.classList.add('quiz__actions');
  return element;
}

/** Side by side: the guess and its button (a compact card leaves more map). */
export function row(...children: HTMLElement[]): HTMLElement {
  const element = el('div', 'quiz__row');
  element.append(...children);
  return element;
}

export function button(text: string, onClick: () => void, extra = ''): HTMLButtonElement {
  const element = el('button', `button quiz__button ${extra}`.trim(), text);
  element.type = 'button';
  element.addEventListener('click', onClick);
  return element;
}

/** The score big, the coloured boxes (kept large) and any lines under them. */
export function scoreBox(score: string, boxes: string, ...lines: HTMLElement[]): HTMLElement {
  const box = funResult(el('p', 'quiz__score', score), ...lines);
  box.firstElementChild!.after(el('p', 'quiz__boxes', boxes));
  return box;
}

/** The streak and the best as tiles, like the levels card: the number big. */
export function streakTiles(record: QuizRecord): HTMLElement {
  return funTiles(
    funTile(
      `🔥 ${q(record.streak === 1 ? 'streakOne' : 'streak', { days: record.streak })}`,
      record.streak,
      'quiz__streak',
    ),
    funTile(q('best', { score: record.best }), record.best ?? 0, 'quiz__best'),
  );
}

/**
 * "Beijing, China", or "Somewhere in China" when only the country has a
 * readable name (places/reverse.ts), or the coordinates.
 */
export function placeLabel(point: PickedPoint): string {
  if (!point.name) return formatCoordinates(point.lat, point.lng);
  return point.name.includes(',') ? point.name : q('somewhereIn', { country: point.name });
}
