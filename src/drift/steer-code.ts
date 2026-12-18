// A run's steering, one value per game step (60 a second), as short runs:
// "N12R40L3" is 12 steps straight, 40 right, 3 left. The daily drift
// challenge sends runs so, and the server replays them (worker/daily-drift.ts).

import { MAX_RUN_STEPS, type Steer } from './physics.ts';

/** Longest run, in steps: 30 s plus bonus seconds, at most 5 minutes. */
export const MAX_STEPS = MAX_RUN_STEPS;
const STEER_RUNS = /^(?:[LNR][1-9]\d{0,3})+$/;

/** "N12R40L3" → 12 × straight, 40 × right, 3 × left; undefined if odd. */
export function decodeSteer(text: string): Steer[] | undefined {
  if (!STEER_RUNS.test(text)) return undefined;
  const steer: Steer[] = [];
  for (const [, key, count] of text.matchAll(/([LNR])(\d+)/g)) {
    const value: Steer = key === 'L' ? -1 : key === 'R' ? 1 : 0;
    for (let i = 0; i < Number(count); i++) steer.push(value);
    if (steer.length > MAX_STEPS) return undefined;
  }
  return steer;
}

/** The steering as runs (the app sends it so): see decodeSteer. */
export function encodeSteer(steer: readonly Steer[]): string {
  let text = '';
  for (let i = 0; i < steer.length;) {
    let j = i;
    while (j < steer.length && steer[j] === steer[i] && j - i < 9999) j++;
    text += `${steer[i] === -1 ? 'L' : steer[i] === 1 ? 'R' : 'N'}${j - i}`;
    i = j;
  }
  return text;
}
