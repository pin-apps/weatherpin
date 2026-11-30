// What the games' sounds (drift, balloon) share: Web Audio made in the
// browser, no files. Loaded with a game, never at start-up.

/** A buffer of white noise: wind, tyres, rain and thuds are filtered from it. */
export function noise(context: AudioContext, seconds: number): AudioBuffer {
  const buffer = context.createBuffer(
    1,
    Math.ceil(context.sampleRate * seconds),
    context.sampleRate,
  );
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * Call from the tap that turns sound on: on an iPhone it then plays even
 * with the silent switch on, as a video would (the player chose it), and
 * the context is unlocked with the usual silent sound inside the tap.
 */
export async function wakeAudio(setUp: () => AudioContext): Promise<void> {
  try {
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
  } catch {
    // Older Safari: follows the silent switch.
  }
  // The context is made after the session type is set.
  const context = setUp();
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 1, 22050);
  source.connect(context.destination);
  source.start(0);
  await context.resume();
}
