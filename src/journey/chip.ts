// Weather levels (🌬️ Breeze → 💎 Diamond dust): the chip next to ⚙ with
// the level's emoji and a ring filling up to the next level. Only this is
// start-up code; the points are worked out in award.ts and the card and
// texts load on demand. Everything stays on the device.

import type { PickedPoint } from '../map';
import type { Forecast } from '../weather/api';
import { onStoredChange } from '../storage';
import { LEVELS, levelIndex, progressToNext, savedTotals, type JourneyEvent } from './levels';

export type { JourneyEvent };

let refresh = () => {};

/** Counts something towards the level (award.ts, on demand), then redraws; resolves once saved. */
export function noteJourney(event: JourneyEvent): Promise<void> {
  return import('./award')
    .then(({ award }) => {
      const news = award(event);
      refresh();
      if (news.length > 0)
        void import('./card').then(
          ({ toast }) => toast(news),
          () => undefined,
        );
    })
    .catch(() => undefined);
}

/** The place shown now and its weather, for the level picture. */
export type ShownWeather = () => { point: PickedPoint; forecast: Forecast } | undefined;

export function setUpLevelChip(button: HTMLButtonElement, shownWeather: ShownWeather): void {
  const emoji = button.querySelector<HTMLElement>('.level-chip__emoji')!;
  refresh = () => {
    const totals = savedTotals();
    const index = levelIndex(totals);
    const level = LEVELS[index];
    const next = LEVELS[index + 1] as (typeof LEVELS)[number] | undefined;
    emoji.textContent = level.emoji;
    emoji.dataset.icon = level.emoji;
    const progress = progressToNext(totals);
    // Through the style property, which the CSP allows (unlike style="").
    button.style.setProperty('--level-progress', String(progress));
    // The level's name in words for screen readers, once the texts are in.
    // (Offline before it loaded: the plain "Your level" label stays.)
    void import('./texts')
      .then(({ chipLabel }) => {
        // Points enough but badges missing (the top level): no "of".
        const label = chipLabel(
          level.id,
          totals.points,
          next && next.points > totals.points ? next.points : undefined,
        );
        button.setAttribute('aria-label', label);
        button.title = label;
      })
      .catch(() => undefined);
  };
  button.addEventListener('click', () => {
    void import('./card').then(
      ({ openJourney }) => openJourney(shownWeather),
      () => undefined,
    );
  });
  // The level changed elsewhere: sync from another device, or another tab.
  onStoredChange('journey', () => refresh());
  refresh();
}
