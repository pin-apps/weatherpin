// Every guide page, in the order the footers list them. Each topic has a
// page per language (`topic` pairs them); `path` is its address.

import { NORTHERN_LIGHTS } from './northern-lights.mjs';
import { RAIN_RADAR } from './rain-radar.mjs';
import { SKI_WAX } from './ski-wax.mjs';
import { WEATHER_GAMES } from './weather-games.mjs';
import { WEATHER_ON_A_DATE } from './weather-on-a-date.mjs';

export const GUIDES = [
  ...SKI_WAX,
  ...WEATHER_ON_A_DATE,
  ...RAIN_RADAR,
  ...NORTHERN_LIGHTS,
  ...WEATHER_GAMES,
];
