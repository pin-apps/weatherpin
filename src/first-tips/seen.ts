// Whether this visitor should get the first tips (first-tips/tips.ts):
// only someone new, who opened the plain address (a link visit came for
// one thing: a place, a guide page's feature, a game), and only until the
// tips are put away once. Small, so panel-actions.ts can ask before
// loading the tips' code.

import { readStored, writeStored } from '../storage';

export const TIPS_KEY = 'tips';

/** Someone who used the app before: favourites, a start place, a second day. */
function returning(): boolean {
  if (readStored('start-place')) return true;
  const favourites = readStored('favourites') as { places?: unknown } | undefined;
  if (Array.isArray(favourites?.places) && favourites.places.length > 0) return true;
  const journey = readStored('journey') as { daysUsed?: unknown } | undefined;
  return typeof journey?.daysUsed === 'number' && journey.daysUsed >= 2;
}

export const tipsSeen = () => !!readStored(TIPS_KEY) || returning();

export const markTipsSeen = () => writeStored(TIPS_KEY, { seen: true });

/** At start-up: a new visitor on the plain map. */
export function newOnPlainMap(): boolean {
  const hash = window.location.hash;
  return (hash === '' || hash === '#') && !tipsSeen();
}
