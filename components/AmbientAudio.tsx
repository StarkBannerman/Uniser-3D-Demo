"use client";

import { useEffect, useRef, useState } from "react";
import { useSim } from "@/lib/sim/store";
import type { AvDevice, AvState } from "@/lib/sim/types";
import {
  audioReady,
  playAmbient,
  setAmbientVolume,
  stopAmbient,
  unlockAudio,
  useAmbientSource,
} from "@/lib/sim/ambient-audio";

/**
 * Makes the room's music audible, from wherever it was turned on.
 *
 * Renders nothing and is mounted once beside the stage, which is the whole
 * point: the panel that shows the music changes tab, and the sound must
 * not. Everything that can start music — a scene, the keypad, the Controls
 * tab's audio row, the Automation tab's card — sets `on` on the device, and
 * this is the single place that hears about it.
 *
 * The first gesture anywhere on the page builds the AudioContext. Browsers
 * will not let one start without one, and a demo opening on a scene with
 * music on cannot make a sound until somebody touches something — so rather
 * than demand a dedicated Play press, the first click a presenter makes on
 * anything at all is the one that arms it. If that click was the thing that
 * turned the music on, the effect below plays it on the very next render.
 */
export function AmbientAudio() {
  const space = useSim((s) => s.space);
  const states = useSim((s) => s.states);
  /**
   * The room's music system, and only that.
   *
   * By id, because "an av device that is not a television" is too wide and
   * it showed: it caught the boardroom's AV system and the den's media
   * player, whose sources are inputs rather than beds. Pressing Video
   * Conference would start a synthesised lounge drone over the call,
   * because no laptop-hdmi.mp3 exists and the loader fell through to the
   * pad. A presentation system makes sound, but not OUR sound.
   *
   * The speakers marker is a separate question and still rings for those
   * rooms - something is coming out of them, it is just not ours to play.
   */
  const device = space?.devices.find(
    (d): d is AvDevice => d.kind === "av" && d.id.endsWith("-music"),
  );
  const st = device ? (states[device.id] as AvState | undefined) : undefined;
  const on = Boolean(st?.on);
  const volume = st?.volume ?? 0;
  const source = st?.source ?? "";
  const spaceId = space?.id ?? "";
  /**
   * Which bed each source names, where the name is not the filename.
   *
   * Stringified for the dependency array: the map is a fresh object on
   * every render, so passing it straight in re-runs the effect on every
   * store tick and restarts the loop from its head several times a second.
   */
  const sourceFilesKey = device?.sourceFiles ? JSON.stringify(device.sourceFiles) : "";

  /**
   * Whether the context exists yet, as STATE and in the effects' deps.
   *
   * Not a ref, and not discarded. Arming happens long after mount - a
   * presenter's first click - and the device state usually has not moved
   * since, so an effect keyed only on `on` and `volume` never re-runs and
   * the room stays silent with a context sitting there ready. That is
   * exactly the bug this component was written to fix, reintroduced one
   * layer down.
   */
  const [armed, setArmed] = useState(false);
  const playing = useRef(false);

  useEffect(() => {
    if (audioReady()) return;
    const arm = () => {
      void unlockAudio().then((ok) => {
        if (ok) setArmed(true);
      });
    };
    // `pointerdown` rather than `click`: a press on a slider or a scene
    // button is a gesture Safari accepts, and some of those never produce
    // a click. `once` is wrong here - a first press can be refused - so it
    // unbinds itself only when the context is actually running.
    const handler = () => {
      arm();
      if (audioReady()) window.removeEventListener("pointerdown", handler);
    };
    window.addEventListener("pointerdown", handler);
    window.addEventListener("keydown", handler);
    return () => {
      window.removeEventListener("pointerdown", handler);
      window.removeEventListener("keydown", handler);
    };
  }, []);

  // Which bed is playing. Re-asked whenever the source changes, which is
  // what makes a scene's choice of "Launch Set" mean something once there
  // are files to choose between.
  useEffect(() => {
    if (!audioReady() || !on || !spaceId || !source) return;
    void useAmbientSource(
      spaceId,
      source,
      sourceFilesKey ? (JSON.parse(sourceFilesKey) as Record<string, string>) : undefined,
    );
  }, [armed, on, spaceId, source, sourceFilesKey]);

  useEffect(() => {
    if (!audioReady()) return;
    if (on && volume > 0) {
      // A fade in on arrival, a trim while it is already running: a scene
      // nudging the level should not re-swell the pad.
      if (playing.current) setAmbientVolume(volume);
      else playAmbient(volume);
      playing.current = true;
    } else if (playing.current) {
      stopAmbient();
      playing.current = false;
    }
  }, [armed, on, volume]);

  return null;
}
