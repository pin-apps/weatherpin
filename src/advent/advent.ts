// "🎄 Advent calendar" (the ⋯ menu, in December): 24 doors, one more
// opening each day of December by this device's date. Behind each a winter
// weather fact from somewhere on Earth with "📍 Show me" (the place on the
// map, its weather in the panel) and a daily joke, the answer on a tap.
// Missed doors can be opened later; doors ahead stay shut. Which doors are
// open is saved (`nordic-weather:advent`, this year's only; in About's
// privacy text and the backup), with the sound choice. Snow falls in the
// card; sounds and a music box (sound.ts) once turned on. A link to
// #advent opens it (December only). Loaded on demand with its CSS; the
// card is the #advent dialog in index.html (modal).

import './advent.css';
import { el } from '../dom';
import { formatLongDay } from '../format';
import { placeHash } from '../place-link';
import { readStored, writeStored } from '../storage';
import { currentLanguage } from '../i18n';
import { DOORS, JOKES } from './doors';
import {
  playDoor,
  playHello,
  playRimshot,
  playWhoosh,
  quiet,
  setSound,
  soundAwake,
  winter,
} from './sound';
import { a } from './texts';

const STORAGE_KEY = 'advent';
const VERSION = 1;
// The doors' places on the calendar: mixed up, as on a paper one.
const ORDER = [
  7, 15, 2, 21, 11, 4, 18, 24, 9, 1, 13, 20, 5, 16, 23, 3, 10, 19, 8, 14, 6, 22, 12, 17,
];

// Snowflakes falling in the card (still ones for reduced motion).
const FLAKES = 14;

const dialog = document.querySelector<HTMLDialogElement>('#advent')!;
const body = dialog.querySelector<HTMLElement>('.advent__body')!;
const close = dialog.querySelector<HTMLElement>('.advent__close')!;
close.addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  quiet();
  // A link's address goes back to plain once the calendar is closed.
  if (window.location.hash === '#advent') {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }
});

// 🔇 / 🔊 in the title bar, beside ×.
const soundButton = el('button', 'button advent__sound');
soundButton.type = 'button';
soundButton.setAttribute('aria-label', a('sound'));
close.before(soundButton);
soundButton.addEventListener('click', () => {
  const wanted = !loadSaved().sound;
  save({ sound: wanted });
  showSound();
  void setSound(wanted).then(() => {
    if (!wanted) return;
    playHello();
    winter(true);
  });
});
// Sound chosen before, but the browser wants a tap first (an iPhone).
dialog.addEventListener('click', () => {
  if (loadSaved().sound && !soundAwake()) void setSound(true).then(() => winter(true));
});

function showSound() {
  const sound = loadSaved().sound;
  soundButton.textContent = sound ? '🔊' : '🔇';
  soundButton.setAttribute('aria-pressed', String(sound));
}

const snow = el('div', 'advent__snow');
snow.setAttribute('aria-hidden', 'true');
for (let i = 0; i < FLAKES; i++) {
  const flake = el('span', 'advent__flake', '❄');
  // Spread across and down, each at its own pace (CSS variables: the CSP
  // allows styles set from code, not style="" in markup).
  flake.style.setProperty('--x', `${(i * 71) % 100}%`);
  flake.style.setProperty('--y', `${(i * 37) % 100}%`);
  flake.style.setProperty('--fall', `${9 + ((i * 5) % 8)}s`);
  flake.style.setProperty('--delay', `${-((i * 3) % 11)}s`);
  flake.style.setProperty('--size', `${0.7 + ((i * 7) % 5) / 10}rem`);
  snow.append(flake);
}
dialog.prepend(snow);

/** The day of December on this device (1…31), else 0: the calendar's day. */
export function adventDay(now = new Date()): number {
  return now.getMonth() === 11 ? now.getDate() : 0;
}

interface Saved {
  version: number;
  year: number;
  opened: number[];
  /** Sounds on (off until chosen). */
  sound?: boolean;
}

/** What's saved: this year's opened doors (another year's are forgotten) and the sound. */
function loadSaved(year = new Date().getFullYear()): { opened: Set<number>; sound: boolean } {
  const stored = readStored(STORAGE_KEY) as Partial<Saved> | null;
  if (!stored || stored.version !== VERSION) return { opened: new Set(), sound: false };
  const sound = stored.sound === true;
  if (stored.year !== year || !Array.isArray(stored.opened)) return { opened: new Set(), sound };
  const opened = stored.opened.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 24);
  return { opened: new Set(opened), sound };
}

function save(change: { opened?: Set<number>; sound?: boolean }) {
  const year = new Date().getFullYear();
  const now = loadSaved(year);
  const opened = change.opened ?? now.opened;
  const sound = change.sound ?? now.sound;
  const saved: Saved = {
    version: VERSION,
    year,
    opened: [...opened].sort((x, y) => x - y),
    ...(sound ? { sound: true } : {}),
  };
  writeStored(STORAGE_KEY, saved);
}

/** "Saturday 5 Dec" in the app's language: that day this December. */
function decemberDate(day: number): string {
  return formatLongDay(`${new Date().getFullYear()}-12-${String(day).padStart(2, '0')}`);
}

/** Opens the calendar on its doors. */
export function openAdvent(): void {
  showDoors();
  showSound();
  if (!dialog.open) dialog.showModal();
  winter(true);
}

/** A link to #advent: the calendar in December; otherwise the plain app. */
export function openAdventLink(): void {
  if (adventDay() > 0) openAdvent();
  else history.replaceState(null, '', window.location.pathname + window.location.search);
}

function showDoors(focusDoor?: number) {
  const now = new Date();
  const today = adventDay(now);
  const { opened } = loadSaved(now.getFullYear());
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
        save({ opened });
        playDoor(n === 24);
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
    playWhoosh();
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
    playRimshot();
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
