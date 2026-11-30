// The balloon's sounds, made in the browser (Web Audio, no files): a
// burner's whoosh at launch, wind that grows with the balloon's speed, rain
// hissing and thunder rumbling when the flight's weather below has them,
// and the ending (a soft bump on landing, a rumble when a storm brings it
// down, a pop when the wind tears it). Off until the player turns it on
// (saved with the balloon); on an iPhone it then plays even with the silent
// switch on, as in the drift game.

import { noise, wakeAudio } from '../game-audio';
import type { Ending } from './flight';

interface Voices {
  context: AudioContext;
  master: GainNode;
  windGain: GainNode;
  windFilter: BiquadFilterNode;
  rainGain: GainNode;
}

const TEARING_WIND = 60; // m/s, as in flight.ts: the loudest wind
const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);
const HEAVY_RAIN_CODES = new Set([65, 67, 82]);
const THUNDER_FROM = 95;
// Thunder below rumbles now and then, not every frame.
const THUNDER_GAP_S = 2.5;

let voices: Voices | undefined;
let on = false;
let lastThunder = -Infinity;

function setUp(): Voices {
  if (voices) return voices;
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.6;
  master.connect(context.destination);

  // Wind: low-passed noise, brighter and louder the faster the balloon goes.
  const wind = context.createBufferSource();
  wind.buffer = noise(context, 3);
  wind.loop = true;
  const windFilter = context.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 300;
  windFilter.Q.value = 1.5;
  const windGain = context.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter).connect(windGain).connect(master);
  wind.start();

  // Rain far below: a quiet high hiss.
  const rain = context.createBufferSource();
  rain.buffer = noise(context, 2);
  rain.loop = true;
  const hiss = context.createBiquadFilter();
  hiss.type = 'highpass';
  hiss.frequency.value = 4000;
  const rainGain = context.createGain();
  rainGain.gain.value = 0;
  rain.connect(hiss).connect(rainGain).connect(master);
  rain.start();

  voices = { context, master, windGain, windFilter, rainGain };
  return voices;
}

const live = () => (on && voices?.context.state === 'running' ? voices : undefined);

/** Turns sound on (call from the tap that asks for it) or off. */
export async function setSound(wanted: boolean): Promise<void> {
  on = wanted;
  if (!wanted) {
    quiet();
    await voices?.context.suspend().catch(() => undefined);
    return;
  }
  try {
    await wakeAudio(() => setUp().context);
  } catch {
    // No Web Audio: the balloon flies silent.
  }
}

/** Sound is on and the browser lets it play (an iPhone needs a tap first). */
export const soundAwake = () => on && voices?.context.state === 'running';

/** The wind and the weather below for this moment of the flight. */
export function flightFrame(windSpeed: number | undefined, groundCode: number | undefined) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  const strength = Math.min(windSpeed ?? 0, TEARING_WIND) / TEARING_WIND;
  // A slow swell, so steady wind still sounds like wind.
  const swell = 0.8 + 0.2 * Math.sin(t * 1.3) * Math.sin(t * 0.37);
  const gain = windSpeed === undefined ? 0 : (0.04 + strength * 0.26) * swell;
  v.windGain.gain.setTargetAtTime(gain, t, 0.15);
  v.windFilter.frequency.setTargetAtTime(250 + strength * 1500, t, 0.2);
  const code = groundCode ?? 0;
  const rain = HEAVY_RAIN_CODES.has(code) ? 0.07 : RAIN_CODES.has(code) ? 0.04 : 0;
  v.rainGain.gain.setTargetAtTime(rain, t, 0.3);
  if (code >= THUNDER_FROM && t - lastThunder > THUNDER_GAP_S) {
    lastThunder = t;
    rumble(v, 0.3);
  }
}

/** Paused, finished or closed: the wind and rain stop. */
export function quiet() {
  if (!voices) return;
  const t = voices.context.currentTime;
  voices.windGain.gain.setTargetAtTime(0, t, 0.1);
  voices.rainGain.gain.setTargetAtTime(0, t, 0.1);
}

/** The burner: a roaring whoosh as the balloon lifts off (shorter as a test puff). */
export function playBurner(seconds = 1.4) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  const source = v.context.createBufferSource();
  source.buffer = noise(v.context, seconds + 0.1);
  const roar = v.context.createBiquadFilter();
  roar.type = 'bandpass';
  roar.frequency.setValueAtTime(500, t);
  roar.frequency.linearRampToValueAtTime(800, t + seconds);
  roar.Q.value = 0.8;
  const gain = v.context.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.5, t + 0.08);
  gain.gain.setValueAtTime(0.5, t + seconds * 0.7);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  source.connect(roar).connect(gain).connect(v.master);
  source.start(t);
}

/** How the flight ended, as a sound. */
export function playEnding(ending: Ending) {
  const v = live();
  if (!v) return;
  if (ending === 'torn') pop(v);
  else if (ending === 'storm') rumble(v, 0.55);
  else bump(v);
}

function rumble(v: Voices, volume: number) {
  const t = v.context.currentTime;
  const source = v.context.createBufferSource();
  source.buffer = noise(v.context, 2.6);
  const low = v.context.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 140;
  const gain = v.context.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.12);
  gain.gain.exponentialRampToValueAtTime(volume * 0.4, t + 0.6);
  gain.gain.exponentialRampToValueAtTime(volume * 0.7, t + 0.9);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
  source.connect(low).connect(gain).connect(v.master);
  source.start(t);
}

/** The basket touching down on soft ground. */
function bump(v: Voices) {
  const t = v.context.currentTime;
  const source = v.context.createBufferSource();
  source.buffer = noise(v.context, 0.3);
  const low = v.context.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 220;
  const gain = v.context.createGain();
  gain.gain.setValueAtTime(0.6, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  source.connect(low).connect(gain).connect(v.master);
  source.start(t);
}

/** The envelope bursting: a sharp crack, then the air going out. */
function pop(v: Voices) {
  const t = v.context.currentTime;
  const crack = v.context.createBufferSource();
  crack.buffer = noise(v.context, 0.1);
  const bright = v.context.createBiquadFilter();
  bright.type = 'highpass';
  bright.frequency.value = 1200;
  const crackGain = v.context.createGain();
  crackGain.gain.setValueAtTime(0.7, t);
  crackGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  crack.connect(bright).connect(crackGain).connect(v.master);
  crack.start(t);

  const fall = v.context.createOscillator();
  fall.type = 'sine';
  fall.frequency.setValueAtTime(500, t + 0.05);
  fall.frequency.exponentialRampToValueAtTime(70, t + 0.7);
  const fallGain = v.context.createGain();
  fallGain.gain.setValueAtTime(0.0001, t);
  fallGain.gain.exponentialRampToValueAtTime(0.15, t + 0.08);
  fallGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
  fall.connect(fallGain).connect(v.master);
  fall.start(t);
  fall.stop(t + 0.8);
}
