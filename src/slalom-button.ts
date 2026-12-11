// "⛷️ Slalom" in the weather panel's ⋯ menu (Games): opens the slalom
// (slalom/slalom.ts, fetched the first time) in the weather now at the
// place shown. Presses while it loads open it once. Also opens #slalom=
// links (a friend's run, slalom/link.ts).

import { t } from './i18n';
import type { PickedPoint } from './map';
import { statusLine } from './status-line';
import type { Forecast } from './weather/api';

export interface SlalomButton {
  /** The weather now in the panel: the button appears with it. */
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

export function setUpSlalomButton(button: HTMLButtonElement, status: HTMLElement): SlalomButton {
  let shown: { point: PickedPoint; forecast: Forecast } | undefined;
  let loading = false;
  const { say, clear } = statusLine(status);

  // A friend's run from a #slalom= link: race their ghost. Here, not in
  // main.ts: this loads right after start-up, outside its size budget.
  const openLink = () => {
    const hash = window.location.hash;
    if (!hash.startsWith('#slalom=')) return;
    import('./slalom/slalom').then(
      ({ openSlalomLink }) => {
        if (!openSlalomLink(hash)) history.replaceState(null, '', window.location.pathname);
      },
      () => undefined,
    );
  };
  openLink();
  window.addEventListener('hashchange', openLink);

  button.addEventListener('click', async () => {
    if (!shown || loading) return;
    const { point, forecast } = shown;
    loading = true;
    try {
      const { openSlalom } = await import('./slalom/slalom');
      openSlalom(point, forecast);
    } catch {
      say(t("Couldn't open it. Check your connection."));
    } finally {
      loading = false;
    }
  });

  return {
    showFor(point, forecast) {
      shown = { point, forecast };
      button.hidden = false;
    },
    hide() {
      shown = undefined;
      button.hidden = true;
      clear();
    },
  };
}
