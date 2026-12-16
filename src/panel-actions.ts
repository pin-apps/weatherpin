// The weather panel's ⋯ menu actions (Start here and the ⌂ mark, Share
// this place, Share as a picture, the weather excuse, small talk and haiku,
// Ask the frog, Ask the snail,
// Ski wax (with snow), Drift here, Weather maze, Slalom, Weather on a day, the advent
// calendar in December), set up together. Loaded right after start-up, not
// with it (main.ts; start-up size budget): main.ts keeps the place and
// weather shown until then and hands them over.

import { setUpAdventButton } from './advent-button';
import { setUpCheckinButton } from './checkin-button';
import { setUpDriftButton } from './drift-button';
import { setUpFrogButton } from './frog-button';
import { setUpSnailButton } from './snail-button';
import type { PickedPoint } from './map';
import { setUpMazeButton } from './maze-button';
import { followFeatureLink } from './feature-link';
import { newOnPlainMap, tipsSeen } from './first-tips/seen';
import { setUpExplore } from './panel-explore';
import { setUpPastWeatherButton } from './past-weather-button';
import { setUpPostcardButton } from './postcard-button';
import { setUpQuipButtons } from './quip-buttons';
import { setUpShareButton } from './share-button';
import { setUpSkiWaxButton } from './ski-wax-button';
import { setUpSlalomButton } from './slalom-button';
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
  const skiWax = setUpSkiWaxButton(button('.panel__ski-wax'));
  const drift = setUpDriftButton(button('.panel__drift'), status);
  const maze = setUpMazeButton(button('.panel__maze'), status);
  const slalom = setUpSlalomButton(button('.panel__slalom'), status);
  const past = setUpPastWeatherButton(button('.panel__past'), status);
  const checkin = setUpCheckinButton(button('.panel__checkin'), status);
  // These draw from the weather, so they show only once it's there.
  const withWeather = [checkin, postcard, quips, frog, snail, skiWax, drift, maze, slalom, past];
  setUpExplore();
  // First tips for a new visitor on the plain map (first-tips/): before
  // the links below change the address. Their code loads only then.
  const tips = () => import('./first-tips/tips');
  let tipsWaiting = newOnPlainMap();
  if (tipsWaiting)
    void tips().then(
      ({ showMapHint }) => showMapHint(),
      () => undefined,
    );
  let weatherShown = false;
  let tipsAsked = false;
  // Settings → "Show the tips again": also for a returning user.
  window.addEventListener('weatherpin:tips-again', () => {
    tipsAsked = true;
    tipsWaiting = !weatherShown;
    void tips().then(
      ({ showMapHintAgain, showTipsCard }) => (weatherShown ? showTipsCard() : showMapHintAgain()),
      () => undefined,
    );
  });
  // A link to #ski-wax, #past-weather or #radar (feature-link.ts).
  const link = followFeatureLink({
    skiWax: button('.panel__ski-wax'),
    past: button('.panel__past'),
    radar: button('#radar-button'),
    hint: document.querySelector<HTMLElement>('#locate-message')!,
  });

  return {
    show(point, forecast) {
      startPlace.showFor(point);
      share.showFor(point);
      advent.show();
      for (const action of withWeather) {
        if (forecast) action.showFor(point, forecast);
        else action.hide();
      }
      if (forecast) link.weatherShown();
      if (forecast) weatherShown = true;
      if (forecast && tipsWaiting) {
        tipsWaiting = false;
        // A place's weather: the moment for the tips (unless put away meanwhile).
        if (tipsAsked || !tipsSeen())
          void tips().then(
            ({ showTipsCard }) => showTipsCard(),
            () => undefined,
          );
      }
    },
    hide() {
      for (const action of [startPlace, share, advent, ...withWeather]) action.hide();
    },
  };
}
