// Finland's own lines, full width under the weather now: Fintraffic's road conditions on
// the nearest main road and Syke's lake ice nearby. Loaded only for places
// in Finland (main.ts), so none of it weighs on start-up. Each is extra: a
// failure or nothing near just leaves its line out.

import { fetchRoadConditions } from './roads/digitraffic';
import { roadConditionsLine } from './roads/line';
import { iceLines } from './ice/line';
import { fetchLakeIce, iceSeason } from './ice/syke';

export interface LocalLines {
  /** The lines, drawn afresh (units may have changed). */
  render(): HTMLElement[];
}

export async function localLines(lat: number, lng: number): Promise<LocalLines> {
  const [roads, ice] = await Promise.all([
    fetchRoadConditions(lat, lng).catch(() => null),
    iceSeason() ? fetchLakeIce(lat, lng).catch(() => null) : null,
  ]);
  return {
    render: () => [
      ...(roads && roads.level !== 'normal' ? [roadConditionsLine(roads)] : []),
      ...(ice ? iceLines(ice) : []),
    ],
  };
}
