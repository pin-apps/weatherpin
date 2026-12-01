// The weather maze's sounds, made in the browser (Web Audio, no files, as
// the drift game's are): the weather around you (rain hissing, snow's hush,
// the wind), footsteps by the ground (a tap, a splash in a puddle, a crunch
// in a snowdrift, a click on ice), the sun blaster, a happy chime when a
// cloud turns to sunshine, a shower when one rains on you, a soft bump at
// walls, thunder after lightning, ticks in the last 10 s, a fanfare out.
// Off until the player turns it on (kept while the page is open); on an
// iPhone it then plays even with the silent switch on, as a video would:
// the player chose it.

import { noise, wakeAudio } from '../game-audio';
import type { Ground } from './world';
import type { MazeWeather } from './weather';

interface Voices {
  context: AudioContext;
  master: GainNode;
  /** The weather around you: looped noise, filtered by the weather. */
  airFilter: BiquadFilterNode;
  airGain: GainNode;
  /** Short noise, reused for steps, bumps and showers. */
  burst: AudioBuffer;
}

let voices: Voices | undefined;
let on = false;
// The weather's sound while a run plays (set by `weatherSound`).
let air = { volume: 0, type: 'lowpass' as BiquadFilterType, frequency: 400 };
// A wall pressed against bumps every step: one bump sound at a time.
let lastBump = 0;

function setUp(): Voices {
  if (voices) return voices;
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.6;
  master.connect(context.destination);

  const hiss = context.createBufferSource();
  hiss.buffer = noise(context, 2);
  hiss.loop = true;
  const airFilter = context.createBiquadFilter();
  const airGain = context.createGain();
  airGain.gain.value = 0;
  hiss.connect(airFilter).connect(airGain).connect(master);
  hiss.start();

  voices = { context, master, airFilter, airGain, burst: noise(context, 1.5) };
  return voices;
}

const live = () => (on && voices?.context.state === 'running' ? voices : undefined);

function tone(
  v: Voices,
  frequency: number,
  start: number,
  length: number,
  type: OscillatorType,
  volume: number,
  slideTo?: number,
) {
  const oscillator = v.context.createOscillator();
  const gain = v.context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(v.master);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

/** A burst of filtered noise: steps, bumps, showers, thunder. */
function hush(
  v: Voices,
  start: number,
  length: number,
  type: BiquadFilterType,
  frequency: number,
  volume: number,
) {
  const source = v.context.createBufferSource();
  source.buffer = v.burst;
  const filter = v.context.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  const gain = v.context.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(v.master);
  source.start(start, Math.random() * 0.5, length + 0.05);
}

/** Turns sound on (call from the tap that asks for it) or off. */
export async function setSound(wanted: boolean): Promise<void> {
  on = wanted;
  if (!wanted) {
    if (voices) {
      voices.airGain.gain.value = 0;
      await voices.context.suspend().catch(() => undefined);
    }
    return;
  }
  try {
    await wakeAudio(() => setUp().context);
  } catch {
    // No Web Audio: the maze plays silent.
  }
}

/** Sound is on and the browser lets it play (an iPhone needs a tap first). */
export const soundAwake = () => on && voices?.context.state === 'running';
export const soundOn = () => on;

/** The weather's own sound for this maze: rain, snow's hush or the wind. */
export function weatherSound(weather: MazeWeather) {
  const wind = Math.min(1, weather.windSpeed / 15);
  air =
    weather.falling === 'rain'
      ? { volume: 0.05, type: 'highpass', frequency: 2500 }
      : weather.falling === 'snow'
        ? { volume: 0.025, type: 'bandpass', frequency: 900 }
        : { volume: 0.06 * wind, type: 'lowpass', frequency: 300 + 300 * wind };
}

/** The weather's sound on while a run plays, off while it doesn't. */
export function airFrame(running: boolean) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  if (v.airFilter.type !== air.type) v.airFilter.type = air.type;
  v.airFilter.frequency.setTargetAtTime(air.frequency, t, 0.1);
  v.airGain.gain.setTargetAtTime(running ? air.volume : 0, t, 0.2);
}

/** A footstep on this ground (`patch`: in a puddle or a snowdrift). */
export function playStep(ground: Ground, patch: boolean) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  if (ground === 'puddles' && patch) hush(v, t, 0.16, 'bandpass', 1400, 0.25);
  else if (ground === 'snow') hush(v, t, 0.09, 'highpass', 2500, patch ? 0.22 : 0.12);
  else if (ground === 'ice') tone(v, 2200, t, 0.04, 'sine', 0.04);
  else hush(v, t, 0.05, 'lowpass', 700, 0.18);
}

export function playBump() {
  const v = live();
  if (!v || v.context.currentTime - lastBump < 0.35) return;
  lastBump = v.context.currentTime;
  hush(v, lastBump, 0.15, 'lowpass', 220, 0.4);
}

/** The sun blaster: a quick rising "fwip". */
export function playShot() {
  const v = live();
  if (v) tone(v, 500, v.context.currentTime, 0.12, 'sine', 0.08, 1400);
}

/** A cloud turned to sunshine: a happy chime going up. */
export function playCleared() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  [784, 988, 1175].forEach((f, i) => tone(v, f, t + i * 0.07, 0.2, 'sine', 0.14));
}

/** Rained on: a shower and a sad little slide down. */
export function playSoaked() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  hush(v, t, 0.7, 'highpass', 3000, 0.25);
  tone(v, 440, t, 0.35, 'triangle', 0.1, 260);
}

/** Thunder a moment after the flash: a low rumble. */
export function playThunder() {
  const v = live();
  if (v) hush(v, v.context.currentTime + 0.3, 1.4, 'lowpass', 140, 0.6);
}

/** A soft tick each second at the end. */
export function playTick() {
  const v = live();
  if (v) tone(v, 1000, v.context.currentTime, 0.05, 'square', 0.03);
}

/** Out: a fanfare. */
export function playOut() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => tone(v, f, t + i * 0.09, 0.25, 'triangle', 0.15));
}

/** Time up: three notes going down. */
export function playTimeUp() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  [523, 440, 349].forEach((f, i) => tone(v, f, t + i * 0.15, 0.3, 'triangle', 0.12));
}

/** Closing the card or a pause: the weather goes quiet. */
export function pauseSound() {
  if (voices) voices.airGain.gain.value = 0;
}
