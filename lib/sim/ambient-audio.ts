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
/** The synthesised pad's own level, ducked to nothing when a file plays. */
let synthGain: GainNode | null = null;
/** Whatever file is playing, and its level. */
let fileGain: GainNode | null = null;
let fileNode: AudioBufferSourceNode | null = null;
/** Decoded files, and the ones known to be absent, by URL. */
const buffers = new Map<string, AudioBuffer | null>();
let wanted = "";
/** The bed now playing, or null for the synthesised pad. */
let bed: string | null = null;
let building = false;

/** Whether a gesture has built the context, so state changes can play. */
export function audioReady(): boolean {
  return ctx !== null && ctx.state !== "closed";
}

/**
 * Which file the room is playing, or null for the synthesised pad.
 *
 * Surfaced rather than kept private because a presenter should be able to
 * tell the two apart - "that is the bed I dropped in" against "that is the
 * fallback drone" is the difference between a demo that is working and one
 * that looks like it is.
 */
export function currentBed(): string | null {
  return bed;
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
  out.connect(c.destination);

  // Two sources into one master: the synthesised pad, and whatever file is
  // playing. Only one is ever up, and the swap is a short crossfade rather
  // than a cut, so dropping a file into public/audio/ changes what the room
  // sounds like without changing how it behaves.
  const synth = c.createGain();
  synth.gain.value = 1;
  synth.connect(out);
  const file = c.createGain();
  file.gain.value = 0;
  file.connect(out);

  const filter = c.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  filter.Q.value = 0.6;
  filter.connect(synth);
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
  synthGain = synth;
  fileGain = file;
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

/* ------------------------------------------------------------------ */
/* Real audio files, when there are any                                */
/* ------------------------------------------------------------------ */

/** A source name as a filename: "Launch Set" -> "launch-set". */
export function sourceSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Where a room looks for its music, most specific first.
 *
 * Three rungs rather than one, because the alternative is sourcing sixteen
 * tracks before anything plays. `default.mp3` alone gives every room music;
 * a room file gives that room its own; a source file gives one button its
 * own. Nothing at all leaves the synthesised pad, which is why the demo
 * still works on a laptop with no network and nothing downloaded.
 */
export function audioCandidates(
  spaceId: string,
  source: string,
  files?: Record<string, string>,
): string[] {
  const named = files?.[source];
  return [
    ...(named ? [`/audio/${sourceSlug(named)}.mp3`] : []),
    `/audio/${sourceSlug(source)}.mp3`,
    `/audio/${sourceSlug(spaceId)}.mp3`,
    "/audio/default.mp3",
  ];
}

/**
 * Fetch and decode, once per URL.
 *
 * A miss is cached as null as deliberately as a hit is cached: with no
 * files present this is asked on every scene change, and without the null
 * the room would re-request three 404s each time.
 */
async function load(url: string): Promise<AudioBuffer | null> {
  if (buffers.has(url)) return buffers.get(url) ?? null;
  if (!ctx) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      buffers.set(url, null);
      return null;
    }
    const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
    buffers.set(url, decoded);
    return decoded;
  } catch {
    // A 404 that returns the SPA's HTML shell decodes to nothing, which
    // lands here rather than above. Same answer either way.
    buffers.set(url, null);
    return null;
  }
}

function stopFile(): void {
  if (fileNode) {
    try {
      fileNode.stop();
    } catch {
      /* already stopped */
    }
    fileNode.disconnect();
    fileNode = null;
  }
}

/**
 * Point the room at a bed, by space and source name.
 *
 * Returns what it settled on: the URL that played, or null for the synth.
 * `wanted` guards the race - two scene presses in a second would otherwise
 * have the slower fetch win and leave the wrong track running.
 */
export async function useAmbientSource(
  spaceId: string,
  source: string,
  files?: Record<string, string>,
): Promise<string | null> {
  if (!ctx || !fileGain || !synthGain) return null;
  const key = `${spaceId}/${source}`;
  wanted = key;

  for (const url of audioCandidates(spaceId, source, files)) {
    const buf = await load(url);
    if (wanted !== key) return null;          // a newer request overtook this one
    if (!buf) continue;
    stopFile();
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.loop = true;
    node.connect(fileGain);
    node.start();
    fileNode = node;
    bed = url;
    const t = ctx.currentTime;
    fileGain.gain.cancelScheduledValues(t);
    fileGain.gain.setValueAtTime(fileGain.gain.value, t);
    fileGain.gain.linearRampToValueAtTime(1, t + 0.6);
    synthGain.gain.cancelScheduledValues(t);
    synthGain.gain.setValueAtTime(synthGain.gain.value, t);
    synthGain.gain.linearRampToValueAtTime(0, t + 0.6);
    return url;
  }

  // Nothing on disk for this one: the pad, as before.
  stopFile();
  bed = null;
  const t = ctx.currentTime;
  fileGain.gain.cancelScheduledValues(t);
  fileGain.gain.setValueAtTime(fileGain.gain.value, t);
  fileGain.gain.linearRampToValueAtTime(0, t + 0.4);
  synthGain.gain.cancelScheduledValues(t);
  synthGain.gain.setValueAtTime(synthGain.gain.value, t);
  synthGain.gain.linearRampToValueAtTime(1, t + 0.4);
  return null;
}
