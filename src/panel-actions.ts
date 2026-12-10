// The weather panel's ⋯ menu actions (Start here and the ⌂ mark, Share
// this place, Share as a picture, the weather excuse, small talk and haiku,
// Ask the frog, Ask the snail,
// Drift here, Weather maze, Weather on a day, the advent calendar in December) and
// the ski wax row (ski-wax/), set up together. Loaded right after start-up, not
// with it (main.ts; start-up size budget): main.ts keeps the place and
// weather shown until then and hands them over.

import { setUpAdventButton } from './advent-button';
import { setUpCheckinButton } from './checkin-button';
import { setUpDriftButton } from './drift-button';
import { setUpFrogButton } from './frog-button';
import { setUpSnailButton } from './snail-button';
import type { PickedPoint } from './map';
import { setUpMazeButton } from './maze-button';
import { setUpExplore } from './panel-explore';
import { setUpPastWeatherButton } from './past-weather-button';
import { setUpPostcardButton } from './postcard-button';
import { setUpQuipButtons } from './quip-buttons';
import { setUpShareButton } from './share-button';
import { setUpSkiWax } from './ski-wax/ski-wax';
import { setUpStartPlaceButton } from './start-place-button';
import type { Forecast } from './weather/api';

export interface PanelActions {
  /** The place shown, and its weather once it's there. */
  show(point: PickedPoint, forecast?: Forecast): void;
  hide(): void;
}

export function setUpPanelActions(status: HTMLElement): PanelActions {
  const button = (selector: string) => document.querySelector<HTMLButtonElement>(selector)!;
  const startPlace = setUpStartPlaceButton(
    button('.panel__start'),
    document.querySelector<HTMLElement>('.panel__start-mark')!,
    status,
  );
  const share = setUpShareButton(button('.panel__share'), status);
  const advent = setUpAdventButton(button('.panel__advent'), status);
  const postcard = setUpPostcardButton(button('.panel__postcard'), status);
  const quips = setUpQuipButtons(
    button('.panel__excuse'),
    button('.panel__small-talk'),
    button('.panel__haiku'),
    status,
  );
  const frog = setUpFrogButton(button('.panel__frog'));
  const snail = setUpSnailButton(button('.panel__snail'));
  const drift = setUpDriftButton(button('.panel__drift'), status);
  const maze = setUpMazeButton(button('.panel__maze'), status);
  const past = setUpPastWeatherButton(button('.panel__past'), status);
  const checkin = setUpCheckinButton(button('.panel__checkin'), status);
  // These draw from the weather, so they show only once it's there.
  const withWeather = [checkin, postcard, quips, frog, snail, drift, maze, past];
  setUpExplore();
  // "⛷️ Ski wax today" under the glance list, with snow on the ground.
  const skiWax = setUpSkiWax(document.querySelector<HTMLElement>('.panel__body')!);

  return {
    show(point, forecast) {
      startPlace.showFor(point);
      share.showFor(point);
      advent.show();
      for (const action of withWeather) {
        if (forecast) action.showFor(point, forecast);
        else action.hide();
      }
      if (forecast) skiWax.showFor(forecast);
      else skiWax.hide();
    },
    hide() {
      for (const action of [startPlace, share, advent, ...withWeather]) action.hide();
      skiWax.hide();
    },
  };
}
