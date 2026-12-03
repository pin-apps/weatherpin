// "🐌 Ask the snail" in the weather panel's ⋯ menu: a children's rhyme for
// fun (snail/). Its code is fetched only when pressed: start-up stays small.

import type { PickedPoint } from './map';
import type { Forecast } from './weather/api';

export interface SnailButton {
  /** The weather now in the panel: the button appears with it. */
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

export function setUpSnailButton(button: HTMLButtonElement): SnailButton {
  let shown: Forecast | undefined;
  button.addEventListener('click', () => {
    if (!shown) return;
    const forecast = shown;
    // The card's title is the button's own (already translated).
    const title = button.lastElementChild?.textContent ?? '';
    // If the code can't load (offline), the button does nothing this time.
    import('./snail/snail-card').then(
      ({ showSnail }) => showSnail(title, forecast),
      () => undefined,
    );
  });
  return {
    showFor(_point, forecast) {
      shown = forecast;
      button.hidden = false;
    },
    hide() {
      shown = undefined;
      button.hidden = true;
    },
  };
}
