// The advent calendar's sounds, made in the browser (Web Audio, no files,
// like the games'): a soft winter wind with sleigh bells now and then while
// the calendar is open; a door's creak, a puff of snow and "Jingle Bells"
// on a music box (James Lord Pierpont, 1857: public domain) when it opens
// (the whole chorus on the 24th); a "ba-dum-tss" for a daily joke's answer.
// Off until turned on; on an iPhone it then plays even with the silent
// switch on, as a video would: the player chose it.

import { noise, wakeAudio } from '../game-audio';

interface Voices {
  context: AudioContext;
  master: GainNode;
  windGain: GainNode;
  windFilter: BiquadFilterNode;
  burst: AudioBuffer;
}

let voices: Voices | undefined;
let on = false;
let bells: number | undefined;

function setUp(): Voices {
  if (voices) return voices;
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.6;
  master.connect(context.destination);

  // The wind: looped noise through a low filter that drifts up and down.
  const wind = context.createBufferSource();
  wind.buffer = noise(context, 3);
  wind.loop = true;
  const windFilter = context.createBiquadFilter();
  windFilter.type = 'lowpass';
  windFilter.frequency.value = 400;
  const sway = context.createOscillator();
  sway.frequency.value = 0.15;
  const swayDepth = context.createGain();
  swayDepth.gain.value = 180;
  sway.connect(swayDepth).connect(windFilter.frequency);
  const windGain = context.createGain();
  windGain.gain.value = 0;
  wind.connect(windFilter).connect(windGain).connect(master);
  wind.start();
  sway.start();

  voices = { context, master, windGain, windFilter, burst: noise(context, 1.5) };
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
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(v.master);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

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

/** One sleigh bell: bright, metallic partials ringing out fast. */
function bell(v: Voices, start: number, volume: number) {
  const base = 2600 + Math.random() * 500;
  for (const [ratio, share] of [
    [1, 1],
    [1.48, 0.6],
    [2.1, 0.35],
  ]) {
    tone(v, base * ratio, start, 0.18, 'triangle', volume * share);
  }
}

/** A shake of sleigh bells: a quick run of rings. */
function sleighBells(v: Voices, start: number) {
  for (let i = 0; i < 8; i++) bell(v, start + i * 0.07 + Math.random() * 0.02, 0.03);
}

/** Turns sound on (call from the tap that asks for it) or off. */
export async function setSound(wanted: boolean): Promise<void> {
  on = wanted;
  if (!wanted) {
    if (voices) {
      voices.windGain.gain.value = 0;
      await voices.context.suspend().catch(() => undefined);
    }
    return;
  }
  try {
    await wakeAudio(() => setUp().context);
  } catch {
    // No Web Audio: the calendar stays silent.
  }
}

export const soundAwake = () => on && voices?.context.state === 'running';

/** The winter outside, while the calendar is open: wind, and bells now and then. */
export function winter(open: boolean) {
  window.clearInterval(bells);
  bells = undefined;
  const v = live();
  if (!v) return;
  v.windGain.gain.setTargetAtTime(open ? 0.05 : 0, v.context.currentTime, 0.6);
  if (!open) return;
  bells = window.setInterval(() => {
    const now = live();
    if (now && Math.random() < 0.5) sleighBells(now, now.context.currentTime);
  }, 6000);
}

/** Silence (the calendar closed). */
export function quiet() {
  window.clearInterval(bells);
  bells = undefined;
  if (voices) voices.windGain.gain.value = 0;
}

// "Jingle Bells", the chorus, as [note, beats] (E5 = 76; 0 a rest).
const FIRST_LINE: [number, number][] = [
  [76, 1],
  [76, 1],
  [76, 2],
  [76, 1],
  [76, 1],
  [76, 2],
  [76, 1],
  [79, 1],
  [72, 1.5],
  [74, 0.5],
  [76, 4],
];
const CHORUS: [number, number][] = [
  ...FIRST_LINE,
  [77, 1],
  [77, 1],
  [77, 1.5],
  [77, 0.5],
  [77, 1],
  [76, 1],
  [76, 1],
  [76, 0.5],
  [76, 0.5],
  [79, 1],
  [79, 1],
  [77, 1],
  [74, 1],
  [72, 4],
];

/** A music box: a bright bell-like note with a soft octave above. */
function musicBox(v: Voices, tune: [number, number][], start: number, beat = 0.24) {
  let at = start;
  for (const [note, beats] of tune) {
    if (note > 0) {
      const frequency = 440 * 2 ** ((note - 69) / 12);
      tone(v, frequency, at, 0.9, 'sine', 0.12);
      tone(v, frequency * 2, at, 0.4, 'sine', 0.04);
    }
    at += beats * beat;
  }
}

/** A door opens: a creak, a puff of snow, then the music box. */
export function playDoor(christmasEve: boolean) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  tone(v, 180, t, 0.35, 'sawtooth', 0.03, 120);
  hush(v, t + 0.25, 0.5, 'highpass', 2500, 0.15);
  sleighBells(v, t + 0.3);
  musicBox(v, christmasEve ? CHORUS : FIRST_LINE, t + 0.6);
}

/** Sound just turned on: the first line, so you know. */
export function playHello() {
  const v = live();
  if (v) musicBox(v, FIRST_LINE.slice(0, 6), v.context.currentTime + 0.05);
}

/** A daily joke's answer: ba-dum-tss. */
export function playRimshot() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  tone(v, 200, t, 0.15, 'sine', 0.35, 110);
  tone(v, 160, t + 0.15, 0.2, 'sine', 0.35, 90);
  hush(v, t + 0.32, 0.6, 'highpass', 6000, 0.25);
}

/** "📍 Show me": a gust of wind off to the place. */
export function playWhoosh() {
  const v = live();
  if (v) hush(v, v.context.currentTime, 0.5, 'bandpass', 900, 0.3);
}
