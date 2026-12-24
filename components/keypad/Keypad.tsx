"use client";

/**
 * The wall keypad.
 *
 * Drawn against the product photographs the client sent: a square plate, four
 * rocker rows, two gangs to a row, a hairline groove between rows, and a small
 * status LED outboard of each label. Three finishes — white, champagne and
 * graphite.
 *
 * Two things in those photographs are worth stating because the first version
 * of this component got both wrong.
 *
 * **The gangs carry words, not icons.** A keypad is engraved at the factory.
 * Eighteen little drawings are an app's idea of a control; what goes on a wall
 * is the word the client chose, cut into the plate.
 *
 * **The engraving cannot change.** An earlier version relabelled a gang as the
 * room moved — "Blind" became "Blackout", "Fan" became "Fan 2". No plate does
 * that. The words are fixed and the LED carries the state, which is why the
 * LED is there at all.
 *
 * How the state is shown depends on the finish, and that is in the photographs
 * too. On the pale plates the engraving is printed and does not light, so the
 * LED is the whole signal — amber lit, white dark. On the graphite plate the
 * engraving itself is backlit, so the word goes amber and there is no separate
 * LED at all.
 *
 * The amber is the product's, not the brand's. Everything else in this app
 * lights in Uniser blue; this surface is a photograph of hardware the client
 * already sells, and matching their plate matters more here than matching our
 * palette.
 */

import { useEffect, useState } from "react";
import { useSim } from "@/lib/sim/store";
import type {
  ClimateState,
  FanDevice,
  FanState,
  KeypadFinish,
  LightDevice,
  LightState,
  Scene,
  ShadeState,
} from "@/lib/sim/types";
import { clamp } from "@/lib/sim/photometry";

/** How much one rocker press moves the level, in dimmer points. */
const ROCKER_STEP = 9;

/** Gangs on the plate. The product in the photographs is a four-row eight. */
const GANGS = 8;

/* ------------------------------------------------------------------ */
/* Finishes                                                            */
/* ------------------------------------------------------------------ */

type Finish = {
  label: string;
  /** The plate, raked slightly so it reads as a coated sheet and not a fill. */
  sheen: string;
  /** The groove between rows. */
  groove: string;
  /** Highlight under the groove — a moulded rocker catches light on its top edge. */
  lip: string;
  /** Resting engraving colour. */
  ink: string;
  /** Engraving colour on a gang that is on. Only used where `inkLit` is set. */
  lit?: string;
  /** Does the engraving light, or does the LED do the work? */
  backlit: boolean;
  /** The status LED, lit and dark. Absent on a backlit plate. */
  led?: { on: string; off: string };
  /** How hard the surface grain reads. */
  grain: number;
  edge: string;
};

const FINISHES: Record<KeypadFinish, Finish> = {
  ivory: {
    label: "White",
    sheen: "linear-gradient(176deg, #f7f6f4 0%, #efeeeb 55%, #e9e7e4 100%)",
    groove: "rgba(28,27,23,0.42)",
    lip: "rgba(255,255,255,0.85)",
    ink: "#5e5e5c",
    backlit: false,
    led: { on: "#f2a516", off: "#fdfdfc" },
    grain: 0.055,
    edge: "rgba(28,27,23,0.16)",
  },
  brass: {
    label: "Champagne",
    sheen: "linear-gradient(176deg, #bcaf99 0%, #b0a288 55%, #a39477 100%)",
    groove: "rgba(28,22,12,0.55)",
    lip: "rgba(255,250,240,0.42)",
    ink: "#f6f2ea",
    backlit: false,
    led: { on: "#f2a516", off: "#ffffff" },
    grain: 0.07,
    edge: "rgba(28,22,12,0.28)",
  },
  graphite: {
    label: "Graphite",
    sheen: "linear-gradient(176deg, #464648 0%, #3c3c3e 55%, #333335 100%)",
    groove: "rgba(0,0,0,0.78)",
    lip: "rgba(255,255,255,0.10)",
    ink: "#efefee",
    lit: "#e8a33d",
    backlit: true,
    grain: 0.09,
    edge: "rgba(0,0,0,0.5)",
  },
};

/**
 * Fine surface grain, as a filter rather than an image file.
 *
 * Every plate in the photographs is a powder-coated sheet, and a flat CSS
 * gradient reads as plastic next to one. This is two kilobytes of turbulence
 * laid over the gradient at a few percent — enough to break the banding, not
 * enough to be seen as texture.
 */
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";

/* ------------------------------------------------------------------ */
/* One gang                                                            */
/* ------------------------------------------------------------------ */

type Gang = {
  key: string;
  label: string;
  on: boolean;
  press: () => void;
  title?: string;
  /** Dim up and down do not latch, so they never light. */
  momentary?: boolean;
};

function GangButton({
  gang,
  finish,
  side,
}: {
  gang: Gang;
  finish: KeypadFinish;
  side: "left" | "right";
}) {
  const f = FINISHES[finish];
  const lit = gang.on && !gang.momentary;

  const led = (
    <span
      aria-hidden
      className="h-[12px] w-[3px] shrink-0 rounded-full transition-all duration-200"
      style={
        f.led
          ? {
              background: lit ? f.led.on : f.led.off,
              boxShadow: lit
                ? `0 0 7px ${f.led.on}, 0 0 2px ${f.led.on}`
                : `inset 0 0 0 0.5px ${f.edge}`,
              opacity: gang.momentary ? 0.35 : 1,
            }
          : undefined
      }
    />
  );

  return (
    <button
      type="button"
      onClick={gang.press}
      title={gang.title}
      aria-pressed={gang.momentary ? undefined : gang.on}
      className="flex h-[64px] items-center justify-center gap-2 px-2 transition-[filter] duration-150 hover:brightness-[1.04] active:brightness-[0.96]"
    >
      {side === "left" && led}
      {/* Wraps rather than truncates. A gang too narrow for its name is a
          real constraint — "Party / Celebration" does not fit on one line at
          this width — but an engraver's answer is a second line, not an
          ellipsis, which on a plate reads as a fault. */}
      <span
        className="text-center text-[12.5px] leading-[1.15] transition-colors duration-200"
        style={{
          color: f.backlit && lit ? f.lit : f.ink,
          textShadow: f.backlit && lit ? `0 0 10px ${f.lit}80` : undefined,
        }}
      >
        {gang.label}
      </span>
      {side === "right" && led}
    </button>
  );
}

/* ------------------------------------------------------------------ */

export function Keypad() {
  const space = useSim((s) => s.space);
  const states = useSim((s) => s.states);
  const activeSceneId = useSim((s) => s.activeSceneId);
  const sequence = useSim((s) => s.sequence);
  const applyScene = useSim((s) => s.applyScene);
  const patch = useSim((s) => s.patch);

  const configured = space?.keypad?.finish ?? "graphite";
  const [finish, setFinish] = useState<KeypadFinish>(configured);
  // Follow the space when the presenter changes room, but leave their own
  // choice alone while they stay in one.
  useEffect(() => setFinish(configured), [configured]);

  if (!space) return null;

  const f = FINISHES[finish];

  const shade = space.devices.find((d) => d.kind === "shade");
  const climate = space.devices.find((d) => d.kind === "climate");
  const fan = space.devices.find((d): d is FanDevice => d.kind === "fan");
  const shadeState = shade ? (states[shade.id] as ShadeState | undefined) : undefined;
  const climateState = climate
    ? (states[climate.id] as ClimateState | undefined)
    : undefined;
  const fanState = fan ? (states[fan.id] as FanState | undefined) : undefined;

  const lights = space.devices.filter((d): d is LightDevice => d.kind === "light");

  /**
   * Dim every fixture the current scene has lit, proportionally.
   *
   * Fixtures that are off stay off — a rocker that switched things back on would
   * be a different control. Accents and path lighting are excluded because they
   * are architectural and hold their level through every scene.
   */
  const rock = (direction: 1 | -1) => {
    for (const device of lights) {
      if (device.id.endsWith("-accent") || device.id.endsWith("-night")) continue;
      const state = states[device.id] as LightState | undefined;
      if (!state?.on) continue;
      const level = clamp(state.level + direction * ROCKER_STEP, 1, 100);
      patch(device.id, { level }, 320);
    }
  };

  const sheerOnly = (shadeState?.sheer ?? 0) > 50 && (shadeState?.blackout ?? 0) <= 50;
  const blackoutOn = (shadeState?.blackout ?? 0) > 50;

  /** Any room light on? Drives the Lights gang and what it does. */
  const anyLightOn = lights.some(
    (d) => !d.id.endsWith("-night") && (states[d.id] as LightState | undefined)?.on,
  );

  const toggleLights = () => {
    for (const device of lights) {
      if (device.id.endsWith("-night")) continue;
      patch(device.id, { on: !anyLightOn }, 900);
    }
  };

  /**
   * One gang, three positions: open → sheer → blackout → open.
   *
   * A real two-gang curtain keypad has a button per layer. On an eight-gang
   * plate the layers share a gang, and cycling is how the physical product
   * does it — the engraving says "Curtains" either way.
   */
  const cycleCurtain = () => {
    if (!shade || shade.kind !== "shade") return;
    const hasSheer = shade.layers.includes("sheer");
    if (blackoutOn) {
      patch(shade.id, hasSheer ? { sheer: 0, blackout: 0 } : { blackout: 0 });
    } else if (sheerOnly || !hasSheer) {
      patch(shade.id, hasSheer ? { sheer: 100, blackout: 100 } : { blackout: 100 });
    } else {
      patch(shade.id, { sheer: 100, blackout: 0 });
    }
  };

  /** Off → 1 → … → max → off, as a pull-cord regulator behaves. */
  const cycleFan = () => {
    if (!fan || !fanState) return;
    if (!fanState.on) {
      patch(fan.id, { on: true, speed: fanState.speed });
    } else if (fanState.speed >= fan.speeds) {
      patch(fan.id, { on: false });
    } else {
      patch(fan.id, { speed: fanState.speed + 1 });
    }
  };

  /* ---- what gets engraved ---------------------------------------- */

  const sceneGang = (scene: Scene): Gang => ({
    key: `scene:${scene.id}`,
    label: scene.name,
    on: scene.id === activeSceneId,
    press: () => applyScene(scene.id),
    title: scene.blurb,
  });

  const declared: Scene[] = space.keypad?.scenes
    ? space.keypad.scenes
        .map((id) => space.scenes.find((sc) => sc.id === id))
        .filter((sc): sc is Scene => Boolean(sc))
    : space.scenes;

  const gangs: Gang[] = declared.slice(0, 4).map(sceneGang);

  gangs.push({
    key: "lights",
    label: "Lights",
    on: anyLightOn,
    press: toggleLights,
    title: "All room lighting on or off",
  });
  if (shade && shadeState) {
    gangs.push({
      key: "curtains",
      label:
        shade.kind === "shade" && shade.layers.includes("sheer") ? "Curtains" : "Blinds",
      on: sheerOnly || blackoutOn,
      press: cycleCurtain,
      title: "Cycle open, sheer, blackout",
    });
  }
  if (climate && climateState) {
    gangs.push({
      key: "ac",
      label: "Climate",
      on: climateState.on,
      press: () => patch(climate.id, { on: !climateState.on }),
      title: "Toggle air conditioning",
    });
  }
  if (fan && fanState) {
    gangs.push({
      key: "fan",
      label: "Fan",
      on: fanState.on,
      press: cycleFan,
      title: "Step the fan speed, then off",
    });
  }

  /**
   * Filling the plate.
   *
   * The dimmer is a pair or it is nothing — a lone "Dimmer" with no "Brighter"
   * beside it is not a product. Where two gangs are free it takes them; where
   * one is, a fifth scene goes on instead, which is the better use of a gang
   * anyway.
   */
  const free = GANGS - gangs.length;
  if (free >= 2) {
    gangs.push(
      {
        key: "dim-down",
        label: "Dimmer",
        on: false,
        momentary: true,
        press: () => rock(-1),
        title: "Dim everything the scene has lit",
      },
      {
        key: "dim-up",
        label: "Brighter",
        on: false,
        momentary: true,
        press: () => rock(1),
        title: "Raise everything the scene has lit",
      },
    );
  }
  if (gangs.length < GANGS) {
    const onPlate = new Set(
      gangs.filter((g) => g.key.startsWith("scene:")).map((g) => g.key.slice(6)),
    );
    for (const sc of space.scenes) {
      if (gangs.length >= GANGS) break;
      if (!onPlate.has(sc.id)) {
        gangs.push(sceneGang(sc));
        onPlate.add(sc.id);
      }
    }
  }

  const plate = gangs.slice(0, GANGS);
  const engraved = new Set(
    plate.filter((g) => g.key.startsWith("scene:")).map((g) => g.key.slice(6)),
  );
  const offPlate = space.scenes.filter((sc) => !engraved.has(sc.id));

  const rows: Gang[][] = [];
  for (let i = 0; i < plate.length; i += 2) rows.push(plate.slice(i, i + 2));

  return (
    <div className="flex flex-col">
      {/* The wall. The question this surface answers is what the plate looks
          like in the room, so it is screwed to something. */}
      <div className="rounded-2xl bg-[linear-gradient(177deg,#edeae4_0%,#e2ded7_62%,#d8d4cc_100%)] px-4 py-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
        <div
          className="mx-auto overflow-hidden rounded-[7px]"
          style={{
            boxShadow: `0 14px 24px -14px rgba(20,22,18,0.6), 0 2px 5px -2px rgba(20,22,18,0.35), 0 0 0 1px ${f.edge}`,
          }}
        >
          <div className="relative" style={{ background: f.sheen }}>
            {/* Grain, over the gradient and under the engraving. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 mix-blend-overlay"
              style={{ backgroundImage: GRAIN, opacity: f.grain }}
            />
            {rows.map((row, i) => (
              <div
                key={i}
                className="relative grid grid-cols-2"
                style={
                  i > 0
                    ? {
                        borderTop: `1px solid ${f.groove}`,
                        boxShadow: `inset 0 1px 0 ${f.lip}`,
                      }
                    : undefined
                }
              >
                {row.map((gang, j) => (
                  <GangButton
                    key={gang.key}
                    gang={gang}
                    finish={finish}
                    side={j === 0 ? "left" : "right"}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        {/* Engraved under the plate, as the installer's label would be. */}
        <p className="mt-3 text-center text-[9px] uppercase tracking-[0.18em] text-shell-500">
          {space.name}
        </p>
      </div>

      <div className="flex items-center justify-between px-1 pt-3">
        <FinishPicker finish={finish} onChange={setFinish} />
        <span className="text-[10px] text-shell-500">{f.label}</span>
      </div>

      {/* Scenes that did not fit on the plate. Saying so is more honest than
          hiding them, and it is the natural cue for the app. */}
      {offPlate.length > 0 && (
        <p className="px-1 pt-2 text-[10px] leading-snug text-shell-500">
          {offPlate.map((s) => s.name).join(", ")} on the app
        </p>
      )}

      {/* While a staged scene is running, the plate says which stage it is on.
          A sequence that takes fifteen seconds needs to narrate itself, or the
          presenter has to talk over silence. */}
      {sequence && (
        <div className="mt-2 rounded-lg bg-brand-500/10 px-2.5 py-2 text-[11px] leading-tight text-brand-700">
          <span className="font-mono opacity-70">
            {sequence.step}/{sequence.total}
          </span>{" "}
          {sequence.label}
        </div>
      )}
    </div>
  );
}

function FinishPicker({
  finish,
  onChange,
}: {
  finish: KeypadFinish;
  onChange: (f: KeypadFinish) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      {(["ivory", "brass", "graphite"] as KeypadFinish[]).map((id) => {
        const f = FINISHES[id];
        const on = finish === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            title={`${f.label} finish`}
            aria-label={`${f.label} finish`}
            aria-pressed={on}
            className="h-5 w-5 rounded-full transition-transform duration-150 hover:scale-110"
            style={{
              background: f.sheen,
              boxShadow: on
                ? `0 0 0 1.5px var(--color-brand-500), inset 0 1px 0 rgba(255,255,255,0.3)`
                : `0 0 0 1px ${f.edge}, inset 0 1px 0 rgba(255,255,255,0.25)`,
            }}
          />
        );
      })}
    </div>
  );
}
