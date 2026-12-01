// What the games' pure worlds share (drift, the weather maze): a seeded
// random number generator for the day's course or maze, and a fixed 60
// steps a second whatever the screen, so a 120 Hz phone plays as a 60 Hz
// one does.

export const STEPS_PER_SECOND = 60;
const STEP_MS = 1000 / STEPS_PER_SECOND;
// After a hitch (a slow frame, a tab coming back), catch up at most this many.
const MAX_STEPS_PER_FRAME = 5;

/** A small seeded random number generator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A text as a seed (FNV-1a): "maze:2026-12-01". */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (const c of text) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * How many fixed steps a frame `elapsedMs` after the last one runs, and the
 * time left over for the next frame: 60 steps a second whatever the screen.
 */
export function stepsDue(spare: number, elapsedMs: number): { steps: number; spare: number } {
  const time = spare + Math.max(0, elapsedMs);
  const steps = Math.floor(time / STEP_MS + 1e-9);
  if (steps >= MAX_STEPS_PER_FRAME) return { steps: MAX_STEPS_PER_FRAME, spare: 0 };
  return { steps, spare: Math.max(0, time - steps * STEP_MS) };
}
