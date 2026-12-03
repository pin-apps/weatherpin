// Where the app opens (Settings → Opens to): Quick view (quick-view/, the
// start place's weather on one calm screen) or the map. Automatic: Quick
// view from the home screen icon, the map in a browser. Start-up code:
// keep it tiny (the view itself loads on demand).

import { runsInstalled } from './install-prompt';
import { readStored, writeStored } from './storage';

export type OpensTo = 'auto' | 'quick' | 'map';

/** The address that opens Quick view (the same in every language). */
export const QUICK_VIEW_HASH = '#homescreen';

const STORAGE_KEY = 'opens-to';

export function opensTo(): OpensTo {
  const value = (readStored(STORAGE_KEY) as { value?: unknown } | undefined)?.value;
  return value === 'quick' || value === 'map' ? value : 'auto';
}

export function setOpensTo(value: OpensTo): boolean {
  return writeStored(STORAGE_KEY, { version: 1, value });
}

/** Whether opening the app (no address of its own) starts in Quick view. */
export function startsInQuickView(): boolean {
  const choice = opensTo();
  return choice === 'quick' || (choice === 'auto' && runsInstalled());
}
