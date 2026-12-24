"use client";

/**
 * The wall keypad.
 *
 * The reason this earns a surface of its own rather than a list of sliders:
 * the panel is what the client buys and what ends up on their wall. Someone
 * who can see the thing that will be beside their bedroom door, with their
 * scenes engraved on it, is being sold hardware. A generic app screen sells
 * nothing.
 *
 * Deleted once, in "Delete eight files nothing imports", after a year of
 * being declared and never rendered. It is back because the rail gave it a
 * door, and it is drawn as glass rather than as painted metal: a sheet with
 * a bevel, gangs that are shifts in the glass rather than boxes with
 * borders, and engraving that is lit whenever the room is on and brighter on
 * the gang that is actually running. That last part is the whole illusion —
 * on the real product you read the panel by its backlight, not its edges.
 *
 * It hangs on a plaster wall rather than floating, because the question the
 * surface answers is what this looks like *in the room*.
 *
 * Two layouts, chosen by the space (`Space.keypad`):
 *
 *   column — scenes down one side, functions down the other, dimmer rocker
 *            below. Right for a room with many scenes and few functions.
 *   grid   — a 4x2 icon plate: scenes on the top row, functions on the bottom.
 *            Right for a room whose scenes fit on four gangs.
 *
 * The finish selector is not decoration either: the requirement document asks
 * for different keypad finishes, and changing it live in front of a client
 * answers "what does it look like in brass" without a sample box.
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
import { Icon, sceneIcon, type IconName } from "./icons";

/** How much one rocker press moves the level, in dimmer points. */
const ROCKER_STEP = 9;

/* ------------------------------------------------------------------ */
/* Finishes                                                            */
/* ------------------------------------------------------------------ */

/**
 * Each finish is a sheet of glass, a gang wash, a hairline, an engraving
 * colour and the colour the engraving lights up in.
 *
 * `sheen` is the plate itself: a raking gradient, because a flat fill reads as
 * plastic and the thing on the wall is glass. `glow` is the backlight, and it
 * is most of what a client is actually looking at — the lit/unlit difference
 * is how a real panel is read across a room.
 */
const FINISHES: Record<
  KeypadFinish,
  {
    label: string;
    plate: string;
    sheen: string;
    button: string;
    edge: string;
    ink: string;
    lit: string;
    glow: string;
  }
> = {
  graphite: {
    label: "Graphite glass",
    plate: "#15181b",
    sheen:
      "linear-gradient(152deg, #2b3136 0%, #191d21 38%, #131619 72%, #1b2024 100%)",
    button: "rgba(255,255,255,0.045)",
    edge: "rgba(255,255,255,0.10)",
    ink: "#848c93",
    lit: "#eef5f9",
    // The backlight is the brand hue, not the warm white the brass panel
    // uses. Every lit edge in this app is now one blue.
    glow: "#2da7e0",
  },
  brass: {
    label: "Bronze glass",
    plate: "#241c14",
    sheen:
      "linear-gradient(152deg, #4b3c28 0%, #2b2219 38%, #1f1811 72%, #2e2419 100%)",
    button: "rgba(255,255,255,0.05)",
    edge: "rgba(231,189,114,0.20)",
    ink: "#a38c66",
    lit: "#fdf1d9",
    glow: "#e7bd72",
  },
  ivory: {
    label: "Ivory glass",
    plate: "#e7e4de",
    sheen:
      "linear-gradient(152deg, #ffffff 0%, #ece9e3 38%, #dedad3 72%, #efece6 100%)",
    button: "rgba(255,255,255,0.5)",
    edge: "rgba(28,27,23,0.10)",
    ink: "#817c72",
    // Dark engraving on a pale sheet: a white-glass panel's icons are printed
    // and lit from behind the glass, so "lit" is a deeper ink plus the LED,
    // not a glow.
    lit: "#2b2924",
    glow: "#2da7e0",
  },
};

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

function Button({
  icon,
  label,
  active,
  onPress,
  title,
  finish,
  compact = false,
  roomOn = false,
}: {
  icon?: IconName;
  label: string;
  active: boolean;
  onPress: () => void;
  title?: string;
  finish: KeypadFinish;
  compact?: boolean;
  /** Is anything in the room lit? Drives the resting backlight. */
  roomOn?: boolean;
}) {
  const f = FINISHES[finish];
  return (
    <button
      type="button"
      onClick={onPress}
      title={title}
      aria-pressed={active}
      className={`relative flex flex-col items-center justify-center gap-1 rounded-[7px] transition-all duration-200 active:scale-[0.97] ${
        compact ? "h-[58px] px-1" : "h-[52px]"
      }`}
      style={{
        // A gang is a shift in the glass, not a box drawn on it: the only
        // edge is a hairline inset, and the lit gang gets its ring from the
        // backlight rather than from a border colour.
        background: active ? `${f.glow}1f` : f.button,
        color: active ? f.lit : roomOn ? f.ink : `${f.ink}80`,
        boxShadow: active
          ? `inset 0 0 0 1px ${f.glow}55, 0 0 20px -7px ${f.glow}`
          : `inset 0 0 0 1px ${f.edge}`,
        textShadow: active ? `0 0 12px ${f.glow}70` : undefined,
      }}
    >
      {icon && <Icon name={icon} />}
      <span
        className={`font-medium tracking-wide ${
          compact ? "text-[9px] uppercase tracking-[0.08em]" : "text-[13px]"
        }`}
      >
        {label}
      </span>
      {/* Status LED, as on the real panel: off with the room, a pinprick when
          the room is lit, and full with a halo on the gang that is running. */}
      <span
        className="absolute right-1.5 top-1.5 h-[3px] w-[3px] rounded-full transition-all duration-200"
        style={{
          background: active ? f.glow : roomOn ? `${f.glow}66` : f.edge,
          boxShadow: active ? `0 0 7px ${f.glow}` : undefined,
        }}
      />
    </button>
  );
}

function Rocker({
  finish,
  onStep,
  roomOn = false,
}: {
  finish: KeypadFinish;
  onStep: (direction: 1 | -1) => void;
  roomOn?: boolean;
}) {
  const f = FINISHES[finish];
  return (
    <div
      className="flex h-[52px] overflow-hidden rounded-[7px]"
      style={{
        background: f.button,
        color: roomOn ? f.ink : `${f.ink}80`,
        boxShadow: `inset 0 0 0 1px ${f.edge}`,
      }}
    >
      <button
        type="button"
        onClick={() => onStep(-1)}
        aria-label="Dim down"
        className="flex flex-1 items-center justify-center transition-colors active:scale-[0.97]"
        style={{ color: "inherit" }}
      >
        <Icon name="down" />
      </button>
      <span className="my-3 w-px" style={{ background: f.edge }} />
      <button
        type="button"
        onClick={() => onStep(1)}
        aria-label="Dim up"
        className="flex flex-1 items-center justify-center transition-colors active:scale-[0.97]"
        style={{ color: "inherit" }}
      >
        <Icon name="up" />
      </button>
    </div>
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

  const layout = space.keypad?.layout ?? "column";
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

  const scenesOnPlate: Scene[] = space.keypad?.scenes
    ? space.keypad.scenes
        .map((id) => space.scenes.find((sc) => sc.id === id))
        .filter((sc): sc is Scene => Boolean(sc))
    : space.scenes;

  const onPlate = new Set(scenesOnPlate.slice(0, 4).map((sc) => sc.id));
  const offPlate = space.scenes.filter((sc) => !onPlate.has(sc.id));

  /** Any room light on? Drives the Lights button's state and what it does. */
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
   * One button, three positions: open → sheer → blackout → open.
   *
   * A real two-gang curtain keypad has separate buttons per layer, which the
   * column layout keeps. On an eight-gang plate the layers have to share a
   * gang, and cycling is how the physical product does it.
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

  /**
   * The sheet, and the wall it is screwed to.
   *
   * Three layers, because that is what makes it read as glass rather than as
   * a dark rectangle: a plaster wall with the plate's shadow on it, a hairline
   * bevel the thickness of the glass edge, and the raking `sheen` inside it.
   */
  const plate = (children: React.ReactNode) => (
    <div className="flex flex-col">
      <div className="rounded-2xl bg-[linear-gradient(177deg,#edeae4_0%,#e2ded7_62%,#d8d4cc_100%)] px-5 py-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]">
        <div
          className="mx-auto w-full rounded-[13px] p-[1.25px]"
          style={{
            background: `linear-gradient(160deg, ${f.edge}, transparent 55%, ${f.edge})`,
            boxShadow:
              "0 14px 26px -14px rgba(20,22,18,0.65), 0 2px 5px -2px rgba(20,22,18,0.35)",
          }}
        >
          <div
            className="rounded-[12px] p-2.5"
            style={{
              background: f.sheen,
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12)",
            }}
          >
            {children}
          </div>
        </div>
        {/* Engraved under the plate, as the installer's label would be. */}
        <p
          className="mt-2.5 text-center text-[9px] uppercase tracking-[0.18em] text-shell-500"
        >
          {space.name}
        </p>
      </div>

      <div className="flex items-center justify-between px-1 pt-3">
        <FinishPicker finish={finish} onChange={setFinish} />
        <span className="text-[10px] text-shell-500">{f.label}</span>
      </div>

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

  if (layout === "grid") {
    return plate(
      <div className="grid grid-cols-4 gap-1.5">
        {scenesOnPlate.slice(0, 4).map((scene) => (
          <Button
            key={scene.id}
            compact
            icon={sceneIcon(scene)}
            label={scene.name}
            active={scene.id === activeSceneId}
            onPress={() => applyScene(scene.id)}
            title={scene.blurb}
            finish={finish}
            roomOn={anyLightOn}
          />
        ))}

        <Button
          compact
          icon="bulb"
          label="Lights"
          active={anyLightOn}
          onPress={toggleLights}
          title="All room lighting on or off"
          finish={finish}
          roomOn={anyLightOn}
        />
        {shade && shadeState ? (
          <Button
            compact
            icon="curtain"
            label={blackoutOn ? "Blackout" : sheerOnly ? "Sheer" : "Open"}
            active={(shadeState.sheer ?? 0) > 50 || blackoutOn}
            onPress={cycleCurtain}
            title="Cycle open, sheer, blackout"
            finish={finish}
            roomOn={anyLightOn}
          />
        ) : (
          <span />
        )}
        {climate && climateState ? (
          <Button
            compact
            icon="snow"
            label="AC"
            active={climateState.on}
            onPress={() => patch(climate.id, { on: !climateState.on })}
            title="Toggle air conditioning"
            finish={finish}
            roomOn={anyLightOn}
          />
        ) : (
          <span />
        )}
        {fan && fanState ? (
          <Button
            compact
            icon="fan"
            label={fanState.on ? `Fan ${fanState.speed}` : "Fan"}
            active={fanState.on}
            onPress={cycleFan}
            title="Step the fan speed, then off"
            finish={finish}
            roomOn={anyLightOn}
          />
        ) : (
          <span />
        )}

        <div className="col-span-4">
          <Rocker finish={finish} onStep={rock} roomOn={anyLightOn} />
        </div>

        {/* Scenes that did not fit on the plate. Saying so is more honest than
            hiding them, and it is the natural cue for the app. */}
        {offPlate.length > 0 && (
          <p className="col-span-4 text-[9px] leading-snug" style={{ color: f.ink }}>
            {offPlate.map((s) => s.name).join(", ")} on the app
          </p>
        )}
      </div>,
    );
  }

  return plate(
    <div className="grid grid-cols-2 gap-2">
      <div className="grid gap-2">
        {scenesOnPlate.map((scene) => (
          <Button
            key={scene.id}
            label={scene.name}
            active={scene.id === activeSceneId}
            onPress={() => applyScene(scene.id)}
            title={scene.blurb}
            finish={finish}
            roomOn={anyLightOn}
          />
        ))}
      </div>

      <div className="grid gap-2">
        {shade && shadeState && (
          <>
            {/* Buttons come from the device's actual layers. A room with a
                single roman blind should not offer a Sheer button that does
                nothing — the keypad is meant to be the panel that ships. */}
            {shade.kind === "shade" && shade.layers.includes("sheer") && (
              <Button
                label="Sheer"
                active={sheerOnly}
                title="Draw the sheer layer, open the blackout"
                onPress={() => patch(shade.id, { sheer: 100, blackout: 0 })}
                finish={finish}
                roomOn={anyLightOn}
              />
            )}
            <Button
              label={
                shade.kind === "shade" && shade.layers.length > 1 ? "Blackout" : "Blind"
              }
              active={blackoutOn}
              title={
                shade.kind === "shade" && shade.layers.length > 1
                  ? "Draw the blackout layer"
                  : "Lower the blind"
              }
              onPress={() =>
                patch(shade.id, {
                  ...(shade.kind === "shade" && shade.layers.includes("sheer")
                    ? { sheer: 100 }
                    : {}),
                  blackout: blackoutOn ? 0 : 100,
                })
              }
              finish={finish}
              roomOn={anyLightOn}
            />
          </>
        )}
        {climate && climateState && (
          <Button
            label="Ac"
            active={climateState.on}
            title="Toggle air conditioning"
            onPress={() => patch(climate.id, { on: !climateState.on })}
            finish={finish}
            roomOn={anyLightOn}
          />
        )}
        {fan && fanState && (
          <Button
            label={fanState.on ? `Fan ${fanState.speed}` : "Fan"}
            active={fanState.on}
            title="Step the fan speed, then off"
            onPress={cycleFan}
            finish={finish}
            roomOn={anyLightOn}
          />
        )}

        <Rocker finish={finish} onStep={rock} roomOn={anyLightOn} />
      </div>
    </div>,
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
      {(Object.keys(FINISHES) as KeypadFinish[]).map((id) => {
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
                : `0 0 0 1px ${f.edge}, inset 0 1px 0 rgba(255,255,255,0.2)`,
            }}
          />
        );
      })}
    </div>
  );
}
