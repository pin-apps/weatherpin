// "🚗 Drift here" in the weather panel's ⋯ menu: opens the drift game
// (drift/drift.ts, fetched the first time) on the weather now at the place
// shown. Presses while it loads open it once.

import { t } from './i18n';
import type { PickedPoint } from './map';
import { samePlace } from './places/same-place';
import { statusLine } from './status-line';
import type { Forecast } from './weather/api';

export interface DriftButton {
  /** The weather now in the panel: the button appears with it. */
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

export function setUpDriftButton(button: HTMLButtonElement, status: HTMLElement): DriftButton {
  let shown: { point: PickedPoint; forecast: Forecast } | undefined;
  let loading = false;
  const { say, clear } = statusLine(status);
  // "Drive here with today's weather" from a friend's run: the game opens
  // once that place's weather is here.
  let wanted: PickedPoint | undefined;
  window.addEventListener('weatherpin:drift-here', (event) => {
    wanted = (event as CustomEvent<PickedPoint>).detail;
  });

  button.addEventListener('click', async () => {
    if (!shown || loading) return;
    const { point, forecast } = shown;
    loading = true;
    try {
      const { openDrift } = await import('./drift/drift');
      openDrift(point, forecast);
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
      if (wanted && samePlace(wanted, point)) {
        wanted = undefined;
        button.click();
      }
    },
    hide() {
      shown = undefined;
      button.hidden = true;
      clear();
    },
  };
}
