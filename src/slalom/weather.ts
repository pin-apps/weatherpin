// The slalom's weather, from the weather now at the place shown (the
// forecast already loaded: no request of its own). The snow comes from the
// ski wax card's rules (ski-wax/wax.ts: new, old, icy, wet…); with under
// 5 cm on the ground the slope is machine-made snow, so the game works
// anywhere. Fog, night and falling snow or rain set the look.

import type { Forecast } from '../weather/api';
import { waxDays } from '../ski-wax/wax';
import { windAcross, type SlalomSnow } from './world';

export interface SlalomWeather {
  snow: SlalomSnow;
  /** °C now; undefined without a forecast. */
  temperature?: number;
  /** m/s and where it blows from (degrees). */
  windSpeed: number;
  windFrom: number;
  /** The wind's push across the slope (world.ts). */
  wind: number;
  night: boolean;
  fog: boolean;
  falling: 'none' | 'rain' | 'snow';
}

/** Natural snow to ski on, metres (as the ski wax card). */
const SKIABLE_M = 0.05;
const FOG = [45, 48];
const SNOWING = [71, 73, 75, 77, 85, 86];
const RAINING = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];

export function slalomWeatherFor(forecast: Forecast | undefined): SlalomWeather {
  const now = forecast?.current;
  if (!forecast || !now) {
    return {
      snow: 'machine',
      windSpeed: 0,
      windFrom: 0,
      wind: 0,
      night: false,
      fog: false,
      falling: 'none',
    };
  }
  const code = now.weather_code;
  const natural = (now.snow_depth ?? 0) >= SKIABLE_M;
  return {
    snow: natural ? (waxDays(forecast, 0)[0]?.snow ?? 'noNew') : 'machine',
    temperature: now.temperature_2m,
    windSpeed: now.wind_speed_10m,
    windFrom: now.wind_direction_10m,
    wind: windAcross(now.wind_speed_10m, now.wind_direction_10m),
    night: now.is_day === 0,
    fog: FOG.includes(code),
    falling: SNOWING.includes(code) ? 'snow' : RAINING.includes(code) ? 'rain' : 'none',
  };
}
