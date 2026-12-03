// The snail's answer, from the forecast already shown (no requests): the
// Finnish children's rhyme "Etana, etana, näytä sarves, huomenna on pouta"
// (snail, snail, show your horns, tomorrow will be fair). Our snail peeks
// at tomorrow's forecast: both horns out for a dry day, one for a maybe,
// none (it stays in its shell) for rain.

import type { Forecast } from '../weather/api';

export type Horns = 'both' | 'one' | 'none';

export interface SnailReading {
  horns: Horns;
  /** Tomorrow's highest chance of rain or snow (%), if known. */
  chance: number | null;
}

// The same limits as the frog's forecast side (frog.ts).
const WET_CHANCE = 60;
const FAIR_CHANCE = 20;

export function readSnail(forecast: Forecast): SnailReading {
  const chance = chanceTomorrow(forecast);
  // With no forecast for tomorrow, the snail doesn't come out.
  if (chance === null) return { horns: 'none', chance };
  const horns = chance <= FAIR_CHANCE ? 'both' : chance >= WET_CHANCE ? 'none' : 'one';
  return { horns, chance };
}

/** Tomorrow in the place's own time zone: the day after the first daily date. */
function chanceTomorrow(forecast: Forecast): number | null {
  const tomorrow = forecast.daily.time[1];
  if (!tomorrow) return null;
  const chances = forecast.hourly.time
    .map((time, i) =>
      time.startsWith(tomorrow) ? forecast.hourly.precipitation_probability[i] : null,
    )
    .filter((value): value is number => typeof value === 'number');
  return chances.length ? Math.max(...chances) : null;
}
