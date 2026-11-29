// "📍 I was here" in the weather panel's ⋯ menu, shown with the weather:
// opens the check-in card (journey/checkin.ts, fetched the first time),
// which asks for the phone's own position. The place and weather shown
// are handed over: when the user is there, no new weather request.

import { t } from './i18n';
import type { PickedPoint } from './map';
import { statusLine } from './status-line';
import type { Forecast } from './weather/api';

export interface CheckinButton {
  showFor(point: PickedPoint, forecast: Forecast): void;
  hide(): void;
}

export function setUpCheckinButton(button: HTMLButtonElement, status: HTMLElement): CheckinButton {
  let shown: { point: PickedPoint; forecast: Forecast } | undefined;
  const { say } = statusLine(status);
  button.addEventListener('click', () => {
    const now = shown;
    import('./journey/checkin').then(
      ({ openCheckin }) => openCheckin(now),
      () => say(t("Couldn't open it. Check your connection.")),
    );
  });
  return {
    showFor(point, forecast) {
      shown = { point, forecast };
      button.hidden = false;
    },
    hide() {
      shown = undefined;
      button.hidden = true;
    },
  };
}
