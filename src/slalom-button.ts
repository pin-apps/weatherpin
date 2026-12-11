// "⛷️ Slalom" in the weather panel's ⋯ menu (Games): opens the slalom
// (slalom/slalom.ts, fetched the first time) in the weather now at the
// place shown. Presses while it loads open it once.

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
