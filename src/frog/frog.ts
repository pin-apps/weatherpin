// The weather frog's reading, from the forecast already shown (no
// requests): old weather lore had a frog in a jar with a little ladder,
// up the ladder for fair weather, down at the bottom croaking for rain.
// Our frog "feels" what a real one would, the air pressure's trend and
// the damp, and is then held up against the real forecast.

import { currentHourIndex, type Forecast } from '../weather/api';
import { pressureTrend, type PressureTrend } from '../weather/pressure';

export type Outlook = 'fair' | 'changeable' | 'wet';

export interface FrogReading {
  /** Where the frog sits: top of the ladder, halfway, or the bottom. */
  frog: Outlook;
  pressure: PressureTrend | null;
  humidity: number;
  air: 'damp' | 'dry' | 'normal';
  /** The forecast's highest chance of rain or snow in the next 12 hours (%), if known. */
  chance: number | null;
  /** The same chance, as one of the frog's three answers. */
  forecast: Outlook | null;
}

const DAMP = 85;
const DRY = 60;
const HOURS_AHEAD = 12;
const WET_CHANCE = 60;
const FAIR_CHANCE = 20;

export function readFrog(forecast: Forecast): FrogReading {
  const pressure = pressureTrend(forecast);
  const humidity = forecast.current.relative_humidity_2m;
  const air = humidity >= DAMP ? 'damp' : humidity <= DRY ? 'dry' : 'normal';
  // A falling barometer counts most, as it did for the lore's frog.
  const score =
    (pressure === 'falling' ? 2 : pressure === 'rising' ? -2 : 0) +
    (air === 'damp' ? 1 : air === 'dry' ? -1 : 0);
  const frog = score >= 2 ? 'wet' : score <= -1 ? 'fair' : 'changeable';

  const chance = chanceAhead(forecast);
  return {
    frog,
    pressure,
    humidity,
    air,
    chance,
    forecast: chance === null ? null : outlookOf(chance),
  };
}

function chanceAhead(forecast: Forecast): number | null {
  const now = currentHourIndex(forecast);
  if (now < 0) return null;
  const chances = forecast.hourly.precipitation_probability
    .slice(now, now + HOURS_AHEAD)
    .filter((value): value is number => typeof value === 'number');
  return chances.length ? Math.max(...chances) : null;
}

function outlookOf(chance: number): Outlook {
  if (chance >= WET_CHANCE) return 'wet';
  if (chance <= FAIR_CHANCE) return 'fair';
  return 'changeable';
}
