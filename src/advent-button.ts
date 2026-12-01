// "🎄 Advent calendar" in the weather panel's ⋯ menu, through December
// (this device's date): opens the calendar (advent/advent.ts, fetched the
// first time). Presses while it loads open it once. Also a link to #advent
// (here, not in main.ts: this loads right after start-up, outside the
// start-up size budget).

import { t } from './i18n';
import { statusLine } from './status-line';

export interface AdventButton {
  /** Shown in December only. */
  show(): void;
  hide(): void;
}

export function setUpAdventButton(button: HTMLButtonElement, status: HTMLElement): AdventButton {
  let loading = false;
  const { say, clear } = statusLine(status);

  button.addEventListener('click', async () => {
    if (loading) return;
    loading = true;
    try {
      const { openAdvent } = await import('./advent/advent');
      openAdvent();
    } catch {
      say(t("Couldn't open it. Check your connection."));
    } finally {
      loading = false;
    }
  });

  // A link to the calendar (#advent; December only: advent.ts).
  const openLink = () => {
    if (window.location.hash !== '#advent') return;
    import('./advent/advent').then(
      ({ openAdventLink }) => openAdventLink(),
      () => undefined,
    );
  };
  openLink();
  window.addEventListener('hashchange', openLink);

  return {
    show() {
      button.hidden = new Date().getMonth() !== 11;
    },
    hide() {
      button.hidden = true;
      clear();
    },
  };
}
