// Links that open a feature, from the guide pages (public/guide/…):
// #ski-wax and #past-weather open that card for the start place, or for the
// first place picked when there is none (a hint over the map says so);
// #radar turns the rain radar on. main.ts keeps the start place from
// replacing these in the address; this reads them right after start-up,
// with the ⋯ menu's actions (panel-actions.ts), so start-up stays small.

import { t } from './i18n';
import { placeHash } from './place-link';
import { loadStartPlace } from './start-place';

/** The addresses this file answers (main.ts lists them too). */
const FEATURE_LINKS = ['#ski-wax', '#past-weather', '#radar'] as const;
type FeatureLink = (typeof FEATURE_LINKS)[number];

const isFeatureLink = (hash: string): hash is FeatureLink =>
  (FEATURE_LINKS as readonly string[]).includes(hash);

export interface FeatureLinkFollower {
  /** A place's weather is shown (and the ⋯ menu's buttons set for it):
   *  opens the feature waiting for it. */
  weatherShown(): void;
}

interface Buttons {
  skiWax: HTMLButtonElement;
  past: HTMLButtonElement;
  radar: HTMLButtonElement;
  /** The line over the map (also "My location"'s messages). */
  hint: HTMLElement;
}

export function followFeatureLink(buttons: Buttons): FeatureLinkFollower {
  const hash = window.location.hash;
  let waiting: Exclude<FeatureLink, '#radar'> | undefined;

  const say = (text: string) => {
    buttons.hint.textContent = text;
    buttons.hint.hidden = !text;
  };

  if (isFeatureLink(hash)) {
    if (hash === '#radar') {
      // The plain map with the radar on; the address back to the plain map.
      history.replaceState(null, '', location.pathname + location.search);
      buttons.radar.click();
    } else {
      waiting = hash;
      const start = loadStartPlace();
      // main.ts shows a place put in the address (hashchange), as for a link.
      if (start) location.replace(placeHash(start));
      else {
        history.replaceState(null, '', location.pathname + location.search);
        say(
          hash === '#ski-wax'
            ? t('Tap a place with snow on the map for its ski wax.')
            : t('Tap a place on the map for its weather on any day.'),
        );
      }
    }
  }

  return {
    weatherShown() {
      if (!waiting) return;
      const wanted = waiting;
      waiting = undefined;
      say('');
      const button = wanted === '#ski-wax' ? buttons.skiWax : buttons.past;
      // The ski wax button shows only with snow to ski on (ski-wax-button.ts).
      if (button.hidden) {
        say(t('No snow to ski on here now. Try a place with snow.'));
        window.setTimeout(() => say(''), 8000);
        return;
      }
      button.click();
    },
  };
}
