// "⛷️ Ski wax" in the weather panel's ⋯ menu (and More to explore), only
// with snow on the ground to ski on: opens a card (ski-wax/). Its code is
// fetched only when pressed: start-up stays small.

import type { PickedPoint } from './map';
import type { Forecast } from './weather/api';

/** From this much snow on the ground (m) there's skiing to wax for. */
const SKIING_SNOW_M = 0.05;

export interface SkiWaxButton {
  /** The weather now in the panel: the button appears with enough snow. */
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

export function setUpSkiWaxButton(button: HTMLButtonElement): SkiWaxButton {
  let shown: Forecast | undefined;
  button.addEventListener('click', () => {
    if (!shown) return;
    const forecast = shown;
    // The card's title is the button's own (already translated).
    const title = button.lastElementChild?.textContent ?? '';
    // If the code can't load (offline), the button does nothing this time.
    import('./ski-wax/ski-wax-card').then(
      ({ showSkiWax }) => showSkiWax(title, forecast),
      () => undefined,
    );
  });
  return {
    showFor(_point, forecast) {
      shown = forecast;
      button.hidden = (forecast.current.snow_depth ?? 0) < SKIING_SNOW_M;
    },
    hide() {
      shown = undefined;
      button.hidden = true;
    },
  };
}
