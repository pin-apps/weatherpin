// "🎄 Advent calendar" (the ⋯ menu, in December): 24 doors, one more
// opening each day of December by this device's date. Behind each a winter
// weather fact from somewhere on Earth with "📍 Show me" (the place on the
// map, its weather in the panel) and a dad joke, the answer on a tap.
// Missed doors can be opened later; doors ahead stay shut. Which doors are
// open is saved (`nordic-weather:advent`, this year's only; in About's
// privacy text and the backup). Loaded on demand with its CSS; the card is
// the #advent dialog in index.html (modal).

import './advent.css';
import { el } from '../dom';
import { formatLongDay } from '../format';
import { placeHash } from '../place-link';
import { readStored, writeStored } from '../storage';
import { currentLanguage } from '../i18n';
import { DOORS, JOKES } from './doors';
import { a } from './texts';

const STORAGE_KEY = 'advent';
const VERSION = 1;
// The doors' places on the calendar: mixed up, as on a paper one.
const ORDER = [
  7, 15, 2, 21, 11, 4, 18, 24, 9, 1, 13, 20, 5, 16, 23, 3, 10, 19, 8, 14, 6, 22, 12, 17,
];

const dialog = document.querySelector<HTMLDialogElement>('#advent')!;
const body = dialog.querySelector<HTMLElement>('.advent__body')!;
dialog.querySelector('.advent__close')!.addEventListener('click', () => dialog.close());

/** The day of December on this device (1…31), else 0: the calendar's day. */
export function adventDay(now = new Date()): number {
  return now.getMonth() === 11 ? now.getDate() : 0;
}

interface Saved {
  version: number;
  year: number;
  opened: number[];
}

/** The doors opened this year (another year's are forgotten). */
export function openedDoors(year = new Date().getFullYear()): Set<number> {
  const stored = readStored(STORAGE_KEY) as Partial<Saved> | null;
  if (!stored || stored.version !== VERSION || stored.year !== year) return new Set();
  if (!Array.isArray(stored.opened)) return new Set();
  return new Set(
    stored.opened.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 24),
  );
}

function saveOpened(opened: Set<number>, year: number) {
  const saved: Saved = { version: VERSION, year, opened: [...opened].sort((x, y) => x - y) };
  writeStored(STORAGE_KEY, saved);
}

/** "Saturday 5 Dec" in the app's language: that day this December. */
function decemberDate(day: number): string {
  return formatLongDay(`${new Date().getFullYear()}-12-${String(day).padStart(2, '0')}`);
}

/** Opens the calendar on its doors. */
export function openAdvent(): void {
  showDoors();
  if (!dialog.open) dialog.showModal();
}

function showDoors(focusDoor?: number) {
  const now = new Date();
  const today = adventDay(now);
  const opened = openedDoors(now.getFullYear());
  const grid = el('ol', 'advent__doors');
  for (const n of ORDER) {
    const door = el('button', 'advent__door');
    door.type = 'button';
    const isOpen = opened.has(n);
    if (n > today) {
      door.disabled = true;
      door.setAttribute('aria-label', a('doorLater', { n, date: decemberDate(n) }));
      door.append(el('span', 'advent__number', String(n)));
    } else {
      door.classList.add(isOpen ? 'advent__door--open' : 'advent__door--ready');
      door.setAttribute('aria-label', a(isOpen ? 'doorOpened' : 'door', { n }));
      door.append(
        isOpen
          ? el('span', 'advent__emoji', DOORS[n - 1].emoji)
          : el('span', 'advent__number', String(n)),
      );
      door.addEventListener('click', () => {
        opened.add(n);
        saveOpened(opened, now.getFullYear());
        showDoor(n);
      });
    }
    door.dataset.door = String(n);
    const item = el('li', 'advent__item');
    item.append(door);
    grid.append(item);
  }
  body.replaceChildren(el('p', 'advent__intro', a('intro')), grid);
  if (focusDoor) body.querySelector<HTMLElement>(`[data-door="${focusDoor}"]`)?.focus();
}

function showDoor(n: number) {
  const door = DOORS[n - 1];
  const [question, answer] = JOKES[currentLanguage()][n - 1];
  const language = currentLanguage();

  const back = el('button', 'button advent__back', `‹ ${a('back')}`);
  back.type = 'button';
  back.addEventListener('click', () => showDoors(n));

  const heading = el('h3', 'advent__day', `${door.emoji} ${decemberDate(n)}`);
  heading.tabIndex = -1;

  const showMe = el(
    'button',
    'button advent__show',
    `📍 ${a('showMe', { place: door.place.name })}`,
  );
  showMe.type = 'button';
  showMe.addEventListener('click', () => {
    dialog.close();
    // The place opens as from a link: the map goes there, its weather shows.
    window.location.hash = placeHash(door.place);
  });

  const punchline = el('p', 'advent__answer', answer);
  punchline.hidden = true;
  punchline.setAttribute('aria-live', 'polite');
  const reveal = el('button', 'button advent__reveal', a('answer'));
  reveal.type = 'button';
  reveal.addEventListener('click', () => {
    punchline.hidden = false;
    reveal.hidden = true;
    punchline.tabIndex = -1;
    punchline.focus();
  });

  const joke = el('div', 'advent__joke');
  joke.append(
    el('h4', 'advent__joke-title', `😄 ${a('joke')}`),
    el('p', 'advent__question', question),
    reveal,
    punchline,
  );

  // The fact and the joke: one above the other, side by side when held sideways.
  const story = el('div', 'advent__story');
  story.append(heading, el('p', 'advent__fact', door.fact[language]), showMe);
  const open = el('div', 'advent__open');
  open.append(story, joke);
  body.replaceChildren(back, open);
  heading.focus();
}
