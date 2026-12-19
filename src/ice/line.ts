// "🧊 Lake ice 23 cm · Näsijärvi, Tampere, 12 km away, measured 14 Dec ·
// Ice: Syke", and under it, always, a short warning: one spot says nothing
// about the rest of the lake; the full advice folded under "More about ice
// safety". Full width under the weather now, with the road conditions
// (local-lines.ts).

import { el, estimateNote, iconEl } from '../dom';
import { formatSnowDepth } from '../format';
import { currentLanguage } from '../i18n';
import { currentUnits } from '../units';
import type { LakeIce } from './syke';
import { s } from './texts';

// Syke's ice situation page (in Finnish: there is no English one).
const SYKE_ICE_PAGE = 'https://www.vesi.fi/jaatilanne/';

function distance(km: number): string {
  if (currentUnits().precipitation === 'inch') return `${Math.max(1, Math.round(km / 1.609))} mi`;
  return `${Math.max(1, Math.round(km))} km`;
}

/** "14 Dec" (or "Dec 14", Finnish "14.12."): a calendar date, so in UTC. */
function day(date: string): string {
  const [year, month, dayOfMonth] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(currentUnits().dateLocale, {
    day: 'numeric',
    month: currentLanguage() === 'fi' ? 'numeric' : 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, dayOfMonth)));
}

export function iceLines(lake: LakeIce): HTMLElement[] {
  const ice =
    lake.ice === 'weak' ? s('weak') : lake.ice === 0 ? s('none') : formatSnowDepth(lake.ice / 100);
  const line = el('p', 'current__ice current__local');
  const credit = el('span', 'road-credit', `${s('credit')} `);
  const link = el('a', undefined, 'Syke');
  link.href = SYKE_ICE_PAGE;
  credit.append(link);
  line.append(
    iconEl('🧊', 'current__wear-icon'),
    ` ${s('line', { ice, site: lake.site, distance: distance(lake.km), date: day(lake.date) })} · `,
    credit,
  );
  // Always, and hard to miss: people use ice thickness to decide whether
  // to walk on the ice. The short line always shows (on weak ice the
  // "stay off" sentence); the full advice opens under it.
  const lead = estimateNote(s('warningLead'), lake.ice === 'weak' ? s('weakWarning') : s('short'));
  const more = el('details', 'current__ice-more');
  more.append(el('summary', undefined, s('more')), el('p', undefined, s('warning')));
  const warning = el('div', 'current__ice-note current__local');
  warning.append(lead, more);
  return [line, warning];
}
