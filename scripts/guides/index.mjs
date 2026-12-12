// Every guide page, in the order the footers list them. Each topic has a
// page per language (`topic` pairs them); `path` is its address.

import { SKI_WAX } from './ski-wax.mjs';
import { WEATHER_ON_A_DATE } from './weather-on-a-date.mjs';

export const GUIDES = [...SKI_WAX, ...WEATHER_ON_A_DATE];
