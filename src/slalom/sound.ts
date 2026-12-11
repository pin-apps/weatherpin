// The slalom's sounds, made in the browser (Web Audio, no files): the skis'
// swish rising with speed, a scrape while they skid (harder on ice), a
// click through a gate and a low note for a missed one, a thud on a tree
// or the fence, and a few notes at the finish. Off until the player turns
// it on (saved); on an iPhone it then plays even with the silent switch
// on, as the drift game's does: the player chose it.

import { noise, wakeAudio } from '../game-audio';

interface Voices {
  context: AudioContext;
  master: GainNode;
  swish: BiquadFilterNode;
  swishGain: GainNode;
  scrape: BiquadFilterNode;
  scrapeGain: GainNode;
}

let voices: Voices | undefined;
let on = false;

function setUp(): Voices {
  if (voices) return voices;
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = 0.6;
  master.connect(context.destination);

  // One loop of noise, filtered two ways: a soft swish and a scrape.
  const hiss = context.createBufferSource();
  hiss.buffer = noise(context, 2);
  hiss.loop = true;

  const swish = context.createBiquadFilter();
  swish.type = 'bandpass';
  swish.frequency.value = 600;
  swish.Q.value = 0.8;
  const swishGain = context.createGain();
  swishGain.gain.value = 0;
  hiss.connect(swish).connect(swishGain).connect(master);

  const scrape = context.createBiquadFilter();
  scrape.type = 'bandpass';
  scrape.frequency.value = 2200;
  scrape.Q.value = 3;
  const scrapeGain = context.createGain();
  scrapeGain.gain.value = 0;
  hiss.connect(scrape).connect(scrapeGain).connect(master);
  hiss.start();

  voices = { context, master, swish, swishGain, scrape, scrapeGain };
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
) {
  const oscillator = v.context.createOscillator();
  const gain = v.context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(v.master);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
}

/** Turns sound on (call from the tap that asks for it) or off. */
export async function setSound(wanted: boolean): Promise<void> {
  on = wanted;
  if (!wanted) {
    if (voices) {
      quiet(voices);
      await voices.context.suspend().catch(() => undefined);
    }
    return;
  }
  try {
    await wakeAudio(() => setUp().context);
  } catch {
    // No Web Audio: the game plays silent.
  }
}

/**
 * The skis for this frame: speed in px a step (~0–3.5), skid in radians
 * between where the skis point and where the skier goes.
 */
export function soundFrame(speed: number, skid: number, icy: boolean, running: boolean) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  const pace = Math.min(1, speed / 3.5);
  v.swishGain.gain.setTargetAtTime(running ? 0.03 + pace * 0.12 : 0, t, 0.08);
  v.swish.frequency.setTargetAtTime(400 + pace * 900, t, 0.1);
  const scrape = running ? Math.min(1, skid / 0.4) * pace * (icy ? 0.16 : 0.09) : 0;
  v.scrapeGain.gain.setTargetAtTime(scrape, t, 0.04);
  v.scrape.frequency.setTargetAtTime(icy ? 3200 : 2200, t, 0.1);
}

/** Through a gate: a short click, a little higher for each gate. */
export function playGate(index: number) {
  const v = live();
  if (v) tone(v, 660 + (index % 6) * 55, v.context.currentTime, 0.1, 'triangle', 0.14);
}

export function playMissed() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  tone(v, 220, t, 0.18, 'square', 0.06);
  tone(v, 165, t + 0.12, 0.22, 'square', 0.06);
}

/** A tree (hard) or the fence (softer). */
export function playThud(hard: boolean) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  const source = v.context.createBufferSource();
  source.buffer = noise(v.context, 0.25);
  const low = v.context.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = hard ? 260 : 450;
  const gain = v.context.createGain();
  gain.gain.setValueAtTime(hard ? 0.6 : 0.25, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + (hard ? 0.22 : 0.12));
  source.connect(low).connect(gain).connect(v.master);
  source.start(t);
}

/** The finish: a fanfare for a new best or a beaten ghost, else two notes. */
export function playFinish(great: boolean) {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  const notes = great ? [523, 659, 784, 1047] : [523, 784];
  notes.forEach((f, i) => tone(v, f, t + i * 0.09, 0.25, 'triangle', 0.15));
}

/** A chime as sound turns on, so the player hears it works. */
export function playOn() {
  const v = live();
  if (!v) return;
  const t = v.context.currentTime;
  tone(v, 880, t, 0.15, 'sine', 0.18);
  tone(v, 1175, t + 0.07, 0.2, 'sine', 0.18);
}

/** Closing the card, pausing or leaving the page: silence. */
export function pauseSound() {
  if (voices) quiet(voices);
}

function quiet(v: Voices) {
  v.swishGain.gain.value = 0;
  v.scrapeGain.gain.value = 0;
}

/** Sound is on and the browser lets it play (an iPhone needs a tap first). */
export const soundAwake = () => on && voices?.context.state === 'running';
