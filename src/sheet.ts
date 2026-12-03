// Mobile bottom sheet behaviour for the weather panel. The layout itself is
// CSS (a media query); this only sets its height: collapsed (the header),
// half (the default: the map stays in view) or tall (almost the whole
// screen, under the search box, for reading; the owner's idea,
// 2026-12-01). Swipes on the top bar move one height at a time; a tap on
// the grabber opens or collapses, as before. Dragging or pinching the map
// collapses it (2026-12-02), so the map can be used. A new place, or the
// panel closing and opening again, comes back to half, so the map shows
// where it is.

// Matches the CSS breakpoint where the panel becomes a bottom sheet.
const MOBILE_QUERY = window.matchMedia('(max-width: 767px)');

// How far (px) a vertical swipe must travel to count as collapse/expand.
const SWIPE_THRESHOLD = 40;

// How long after a swipe a click still counts as part of that swipe.
const CLICK_AFTER_SWIPE_MS = 300;

export interface Sheet {
  /** Opens a collapsed phone sheet (nothing on desktop). */
  expand(): void;
  /**
   * Back to half height from tall or collapsed (a new place: the map
   * shows it, and so does its weather).
   */
  settle(): void;
  /** Down to the bar while the map is being used (phones only). */
  collapse(): void;
  /** Up to tall, e.g. for a menu with no room on a small phone. */
  raise(): void;
}

type Height = 'collapsed' | 'half' | 'tall';

export function setUpSheet(
  panel: HTMLElement,
  // How much of the screen the sheet covers, each time it changes (map.ts).
  onCover: (pixels: number) => void,
): Sheet {
  const handle = panel.querySelector<HTMLButtonElement>('.panel__handle')!;
  const dragArea = panel.querySelector<HTMLElement>('.panel__top')!;

  let height: Height = 'half';
  function setHeight(next: Height) {
    height = next;
    panel.classList.toggle('panel--collapsed', next === 'collapsed');
    panel.classList.toggle('panel--tall', next === 'tall');
    // The label stays fixed; aria-expanded tells screen readers the state.
    handle.setAttribute('aria-expanded', String(next !== 'collapsed'));
  }

  handle.addEventListener('click', () => {
    setHeight(height === 'collapsed' ? 'half' : 'collapsed');
  });

  // Swipe on the top bar: up one height (collapsed → half → tall), down one
  // (tall → half → collapsed). Taps (e.g. on the close button) move less
  // than the threshold and are left alone.
  let startY: number | undefined;
  // A swipe that ends on a button would also "click" it (toggling the sheet
  // straight back, or closing it), so the click right after a swipe is eaten.
  let swallowNextClick = false;

  dragArea.addEventListener('pointerdown', (event) => {
    startY = event.clientY;
    swallowNextClick = false;
  });
  // On the window: a finger stays with the top bar, but a mouse (a narrow
  // desktop window) may be let go of anywhere.
  window.addEventListener('pointerup', (event) => {
    if (startY === undefined) return;
    const distance = event.clientY - startY;
    startY = undefined;
    if (Math.abs(distance) < SWIPE_THRESHOLD) return;
    const up = distance < 0;
    if (height === 'collapsed') setHeight(up ? 'half' : 'collapsed');
    else if (height === 'half') setHeight(up ? 'tall' : 'collapsed');
    else setHeight(up ? 'tall' : 'half');
    swallowNextClick = true;
    // The browser sends that click immediately; don't eat a later real one.
    window.setTimeout(() => (swallowNextClick = false), CLICK_AFTER_SWIPE_MS);
  });
  window.addEventListener('pointercancel', () => {
    startY = undefined;
  });

  // Capture phase: runs before the buttons' own click handlers.
  dragArea.addEventListener(
    'click',
    (event) => {
      if (!swallowNextClick) return;
      swallowNextClick = false;
      event.stopPropagation();
      event.preventDefault();
    },
    true,
  );

  setHeight('half');
  trackSheetHeight(panel, onCover);
  // Each only from the one height it changes: half stays half.
  const to = (from: Height) => () => {
    if (height === from) setHeight('half');
  };
  return {
    expand: to('collapsed'),
    settle: () => {
      if (height !== 'half') setHeight('half');
    },
    // As the big map apps do: using the map makes room for it; a tap on the
    // bar (or a swipe up) brings the weather back.
    raise: () => {
      if (MOBILE_QUERY.matches && !panel.hidden && height !== 'tall') setHeight('tall');
    },
    collapse: () => {
      if (MOBILE_QUERY.matches && !panel.hidden && height !== 'collapsed') {
        setHeight('collapsed');
      }
    },
  };
}

/**
 * Publishes how much of the screen bottom the sheet covers as the CSS
 * variable --sheet-height, so the map attribution and the location button
 * can sit just above it, and tells `onCover` (the map's room to pan). 0 on
 * desktop (side panel) or when the panel is closed.
 */
function trackSheetHeight(panel: HTMLElement, onCover: (pixels: number) => void) {
  const covered = () => (MOBILE_QUERY.matches && !panel.hidden ? panel.offsetHeight : 0);
  const publish = () => {
    // Set through the style property, which the CSP allows (unlike style="").
    document.documentElement.style.setProperty('--sheet-height', `${covered()}px`);
  };
  const update = () => {
    publish();
    onCover(covered());
  };
  // Fires when the sheet opens, closes, collapses or changes size.
  new ResizeObserver(update).observe(panel);
  MOBILE_QUERY.addEventListener('change', update);
  // Now, before the map exists (it's made after the sheet): nothing covers
  // it yet, so only the CSS variable.
  publish();
}
