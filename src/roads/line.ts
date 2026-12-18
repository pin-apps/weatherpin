// "🛣️ Poor road conditions: partly icy · Road weather: Fintraffic (Vt 1:
// …)", from Fintraffic's road weather. Loaded only for places in Finland
// (local-lines.ts), not with the app.

import { el, iconEl } from '../dom';
import { t } from '../i18n';
import type { RoadConditions } from './digitraffic';

/**
 * "Road weather: Fintraffic (Vt 4: Oulu - Kemi)", as its licence asks; the
 * link opens Fintraffic's traffic map there with road conditions shown.
 */
function roadCredit(roads: RoadConditions): HTMLElement {
  const credit = el('span', 'road-credit', `${t('Road weather:')} `);
  const link = el('a', undefined, 'Fintraffic');
  link.href = roads.mapLink;
  credit.append(link, ` (${roads.road})`);
  return credit;
}

export function roadConditionsLine(roads: RoadConditions): HTMLElement {
  const label =
    roads.level === 'very-poor' ? t('Very poor road conditions') : t('Poor road conditions');
  const text = roads.reason ? `${label}: ${t(roads.reason)}` : label;
  const line = el('p', 'current__roads current__local');
  line.append(iconEl('🛣️', 'current__wear-icon'), ` ${text} · `, roadCredit(roads));
  return line;
}
