/**
 * The room's music, as one thing that outlives the panel showing it.
 *
 * This used to live inside the Automation tab's Music card: the card owned
 * the AudioContext, built it on its own Play button, and closed it again in
 * an unmount cleanup. Two things fell out of that, and both of them are
 * "the audio is not playing".
 *
 * Leaving the tab killed it. `AppPanel` renders one tab at a time, so
 * walking from Automation to Controls unmounted the card and ran
 * `ctx.close()` — permanently, because a closed AudioContext cannot be
 * resumed. Sound stopped and never came back.
 *
 * And nothing else could start it. The Controls tab's audio row, the
 * scenes, the keypad: all of them set `on` on the device, which is the
 * right thing to set, and none of them could reach the pad to make a
 * sound. A scene said the music was on, the ceiling drew rings over the
 * speaker, and the room was silent.
 *
 * So the context is a module singleton, built once on the first gesture and
 * never closed. Whoever turns the device on — a card, a row, a scene, a
 * keypad — only has to change device state; `AmbientAudio` watches that and
 * this plays it.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let building = false;

/** Whether a gesture has built the context, so state changes can play. */
export function audioReady(): boolean {
  return ctx !== null && ctx.state !== "closed";
}

/**
 * The pad itself: three detuned sine partials through a low-pass with a slow
 * tremolo, which is about as close to "hotel lobby" as sixty lines of
 * WebAudio gets. `public/audio/` has never existed — an earlier comment here
 * claimed an mp3 was tried first, and no code ever did.
 *
 * Built at zero gain and left running for the life of the page. Starting and
 * stopping is a gain ramp, not a teardown: oscillators cannot be restarted
 * once stopped, and a ramp is what makes a scene change sound like a room
 * rather than a switch.
 */
function build(): boolean {
  if (ctx) return true;
  if (building) return false;
  building = true;
  const AC =
    typeof window === "undefined"
      ? undefined
      : window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
  building = false;
  if (!AC) return false;

  const c = new AC();
  const out = c.createGain();
  out.gain.value = 0;
  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  filter.connect(out);
  out.connect(c.destination);
  for (const hz of [110, 164.81, 220.5]) {
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = hz;
    const g = c.createGain();
    g.gain.value = 0.22;
    osc.connect(g).connect(filter);
    osc.start();
  }
  // A slow breath across the whole pad, so it is not a held organ chord.
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = c.createGain();
  lfoGain.gain.value = 180;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  ctx = c;
  master = out;
  return true;
}

/**
 * Build the context from inside a user gesture.
 *
 * An AudioContext created without one starts suspended, and `resume()` is
 * only honoured from a gesture, so this is the one moment it can be done.
 * Safe to call on every gesture: it builds once and resumes thereafter.
 */
export async function unlockAudio(): Promise<boolean> {
  if (!build() || !ctx) return false;
  if (ctx.state === "suspended") {
    await ctx.resume().catch(() => {});
  }
  return ctx.state === "running";
}

/** The device's 0-100 volume as a gain. 100 lands at 0.25, not 1. */
const toGain = (volume: number) => Math.min(Math.max(volume, 0), 100) / 400;

export function playAmbient(volume: number, seconds = 2): void {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
  master.gain.linearRampToValueAtTime(toGain(volume), ctx.currentTime + seconds);
}

export function stopAmbient(seconds = 0.4): void {
  if (!ctx || !master) return;
  master.gain.cancelScheduledValues(ctx.currentTime);
  master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
  master.gain.linearRampToValueAtTime(0, ctx.currentTime + seconds);
}

export function setAmbientVolume(volume: number): void {
  playAmbient(volume, 0.2);
}
