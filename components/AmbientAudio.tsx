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
  // The room's music system: an `av` device that is neither a television
  // nor the conference camera, which has a volume only to record whether
  // it is live.
  const device = space?.devices.find(
    (d): d is AvDevice =>
      d.kind === "av" && !d.id.endsWith("-tv") && d.id !== space.avPanel?.cameraId,
  );
  const st = device ? (states[device.id] as AvState | undefined) : undefined;
  const on = Boolean(st?.on);
  const volume = st?.volume ?? 0;

  // Re-render once the context exists, so the effect below can act on it.
  const [, setArmed] = useState(false);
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
  }, [on, volume]);

  return null;
}
