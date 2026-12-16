// The first tips (owner, 2026-12-16: "a short intro for first-time users",
// done the calm way: no wizard in front of the map). A new visitor on the
// plain map gets one line over it ("Tap anywhere…"); once their first
// place's weather is there, a small card at the top of the panel with
// three tips (☆, ⋯ More, the level button) and "Show me", which points
// at each in turn. Put away once, never again (Settings → App can bring
// it back). Loaded only for those visitors (panel-actions.ts).

import './tips.css';
import { el } from '../dom';
import { markTipsSeen } from './seen';
import { ft, type TextName } from './texts';

let hint: HTMLElement | undefined;
/** Its job done (a place, a search or ×): not again in this visit. */
let hintDone = false;

/** The line over the map, until the first place (or its ×). */
export function showMapHint(): void {
  // The level's own welcome ("Your weather level: 💧 Dewdrop…") shows
  // first, in the same spot, for a few seconds: one message at a time.
  const toast = document.querySelector('.journey-toast');
  if (toast) {
    const gone = new MutationObserver(() => {
      if (toast.isConnected) return;
      gone.disconnect();
      if (!hintDone) showMapHint();
    });
    gone.observe(document.body, { childList: true });
    return;
  }
  const anchor = document.querySelector<HTMLElement>('#locate-message');
  if (!anchor || hint || hintDone) return;
  hint = el('div', 'first-hint');
  hint.setAttribute('role', 'status');
  const close = el('button', 'first-hint__close');
  close.type = 'button';
  close.setAttribute('aria-label', ft('close'));
  close.append(el('span', undefined, '×'));
  close.firstElementChild!.setAttribute('aria-hidden', 'true');
  close.addEventListener('click', hideMapHint);
  hint.append(el('p', 'first-hint__text', ft('mapHint')), close);
  anchor.after(hint);
  // Searching is the other way in: the line has done its job.
  document.querySelector('#search-input')?.addEventListener('input', hideMapHint, { once: true });
}

/** Settings → "Show the tips again", before any place. */
export function showMapHintAgain(): void {
  hintDone = false;
  showMapHint();
}

export function hideMapHint(): void {
  hintDone = true;
  hint?.remove();
  hint = undefined;
}

interface Tip {
  target: string;
  text: TextName;
}

const TIPS: Tip[] = [
  { target: '.panel__favourite', text: 'favourite' },
  { target: '.panel__more', text: 'more' },
  { target: '#level-button', text: 'level' },
];

let card: HTMLElement | undefined;

/** The three tips at the top of the weather, with Show me and Got it. */
export function showTipsCard(): void {
  hideMapHint();
  const content = document.querySelector<HTMLElement>('.panel__content');
  if (!content || card) return;
  card = el('section', 'first-tips');
  card.setAttribute('aria-labelledby', 'first-tips-title');
  const title = el('h3', 'first-tips__title', ft('title'));
  title.id = 'first-tips-title';
  const list = el('ul', 'first-tips__list');
  for (const tip of TIPS) list.append(el('li', 'first-tips__item', ft(tip.text)));
  const show = el('button', 'button first-tips__show', ft('showMe'));
  show.type = 'button';
  const done = el('button', 'button first-tips__done', ft('gotIt'));
  done.type = 'button';
  const actions = el('p', 'first-tips__actions');
  actions.append(show, done);
  // The buttons first: on a phone's half-open sheet the list runs below.
  card.append(title, actions, list);
  content.prepend(card);

  done.addEventListener('click', () => {
    putAway();
    document.querySelector<HTMLElement>('.panel__favourite:not([hidden])')?.focus();
  });
  show.addEventListener('click', () => {
    putAway();
    pointAt(0);
  });
}

function putAway() {
  markTipsSeen();
  card?.remove();
  card = undefined;
}

// ── "Show me": each control in turn, a short line beside it ──

let ending: AbortController | undefined;

function pointAt(index: number): void {
  ending?.abort();
  document.querySelector('.first-spot')?.classList.remove('first-spot');
  document.querySelector('.first-bubble')?.remove();
  // A control not there (☆ before the weather's place): the next.
  const steps = TIPS.filter((tip) => visible(document.querySelector<HTMLElement>(tip.target)));
  const tip = steps[index];
  const target = tip && document.querySelector<HTMLElement>(tip.target);
  if (!tip || !target) return;

  target.classList.add('first-spot');
  const bubble = el('div', 'first-bubble');
  bubble.setAttribute('role', 'dialog');
  bubble.setAttribute('aria-labelledby', 'first-bubble-text');
  const text = el('p', 'first-bubble__text', ft(tip.text));
  text.id = 'first-bubble-text';
  const last = index === steps.length - 1;
  const next = el('button', 'button first-bubble__next', last ? ft('done') : ft('next'));
  next.type = 'button';
  const count = el('span', 'first-bubble__count', `${index + 1}/${steps.length}`);
  count.setAttribute('aria-hidden', 'true');
  const row = el('p', 'first-bubble__row');
  row.append(count, next);
  bubble.append(text, row);
  document.body.append(bubble);
  place(bubble, target);
  next.focus();

  ending = new AbortController();
  const { signal } = ending;
  const end = () => {
    ending?.abort();
    target.classList.remove('first-spot');
    bubble.remove();
  };
  next.addEventListener(
    'click',
    () => {
      if (last) {
        end();
        target.focus();
      } else pointAt(index + 1);
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      end();
      target.focus();
    },
    { signal },
  );
  // A tap elsewhere ends it (the tap still does its own job).
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (!bubble.contains(event.target as Node)) end();
    },
    { signal, capture: true },
  );
  window.addEventListener('resize', () => place(bubble, target), { signal });
}

function visible(element: HTMLElement | null): element is HTMLElement {
  if (!element || element.hidden) return false;
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0;
}

/** Under the control, or over it where there's no room; kept on screen. */
function place(bubble: HTMLElement, target: HTMLElement) {
  const box = target.getBoundingClientRect();
  const gap = 10;
  const margin = 8;
  const width = bubble.offsetWidth;
  const height = bubble.offsetHeight;
  const left = Math.min(
    Math.max(margin, box.left + box.width / 2 - width / 2),
    window.innerWidth - width - margin,
  );
  const below = box.bottom + gap;
  const top =
    below + height <= window.innerHeight - margin
      ? below
      : Math.max(margin, box.top - gap - height);
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top}px`;
}
