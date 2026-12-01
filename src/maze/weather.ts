// The weather maze's weather, from the weather now at the place shown (the
// forecast already loaded: no request of its own). The ground comes from
// the drift game's road (the same rules: puddles when it rains, snowdrifts
// with snow, ice when it's freezing after rain or snow); the rest sets the
// look: fog (short sight), night (a torch), falling rain or snow, thunder
// (lightning flashes) and the temperature (the walls' colour).

import { roadFor } from '../drift/surface';
import type { Forecast } from '../weather/api';
import type { SharedMaze } from './link';
import { CALM, windOnShots, type Conditions, type Ground } from './world';

export interface MazeWeather {
  conditions: Conditions;
  /** °C now; undefined without a forecast. */
  temperature?: number;
  /** m/s and where it blows from (degrees). */
  windSpeed: number;
  windFrom: number;
  night: boolean;
  fog: boolean;
  thunder: boolean;
  /** What falls from the sky now. */
  falling: 'none' | 'rain' | 'snow';
}

const THUNDER = [95, 96, 99];
const SNOWING = [71, 73, 75, 77, 85, 86];
const RAINING = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];

const GROUND = { dry: 'dry', rain: 'puddles', snow: 'snow', ice: 'ice', glare: 'ice' } as const;

/** The maze's weather now; calm, dry and daytime without a forecast. */
export function mazeWeatherFor(forecast: Forecast | undefined): MazeWeather {
  const road = roadFor(forecast);
  const code = forecast?.current?.weather_code ?? 0;
  const ground: Ground = GROUND[road.surface];
  return {
    conditions:
      road.temperature === undefined
        ? CALM
        : { ground, wind: windOnShots(road.windSpeed, road.windFrom) },
    temperature: road.temperature,
    windSpeed: road.windSpeed,
    windFrom: road.windFrom,
    night: road.night,
    fog: road.fog,
    thunder: THUNDER.includes(code),
    falling: SNOWING.includes(code) ? 'snow' : RAINING.includes(code) ? 'rain' : 'none',
  };
}

/** A friend's run's weather (from a #maze= link): the same as they had. */
export function mazeWeatherFromLink(run: SharedMaze): MazeWeather {
  return {
    conditions: { ground: run.ground, wind: windOnShots(run.windSpeed, run.windFrom) },
    temperature: run.temperature,
    windSpeed: run.windSpeed,
    windFrom: run.windFrom,
    night: run.night,
    fog: run.fog,
    thunder: run.thunder,
    falling: run.falling,
  };
}
