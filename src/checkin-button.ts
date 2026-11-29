// "📍 I was here" in the weather panel's ⋯ menu: shown only while the
// panel shows the place the user is at (within 2 km of the blue dot from
// My location), with its weather. The check-in itself (journey/checkin.ts)
// loads on the first press.

import type { PickedPoint } from './map';
import type { Forecast } from './weather/api';

export interface CheckinButton {
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

const NEAR_KM = 2;

function near(a: PickedPoint, b: PickedPoint): boolean {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h))) <= NEAR_KM;
}

export function setUpCheckinButton(
  button: HTMLButtonElement,
  status: HTMLElement,
  userPosition: () => PickedPoint | undefined,
): CheckinButton {
  let shown: { point: PickedPoint; forecast: Forecast } | undefined;
  button.addEventListener('click', () => {
    if (!shown) return;
    const { point, forecast } = shown;
    void import('./journey/checkin').then(
      ({ checkInHere }) => checkInHere(point, forecast, status),
      () => undefined,
    );
  });
  return {
    showFor(point, forecast) {
      const user = userPosition();
      shown = { point, forecast };
      button.hidden = !user || !near(user, point);
    },
    hide() {
      shown = undefined;
      button.hidden = true;
    },
  };
}
