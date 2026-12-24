"use client";

/**
 * The demo screen.
 *
 * Laid out for a tablet held in landscape at a client's table: the room takes
 * every pixel the rest of the layout is not using, and the two interfaces that
 * drive it share a rail that never pushes it off screen.
 *
 * Scenes and Controls are tabs rather than a split because they are two depths
 * of one job, not two jobs. Pressing either moves the room, because there is one
 * state rather than two copies of it.
 *
 * The wall keypad was built once — `components/keypad/Keypad.tsx`, with its
 * layouts and finishes — and was removed before handover after a year of
 * never being imported. `Space.keypad` still carries the layout, the finish
 * and the four scenes each room would put on it, so the component comes back
 * from git history against a declaration that never went away. It is worth
 * rebuilding when the panel itself is what is being sold.
 */

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { useSim } from "@/lib/sim/store";
import { useTicker } from "@/lib/sim/useTicker";
import { getSpace } from "@/lib/spaces";
import { SpaceCanvas } from "@/components/stage/SpaceCanvas";
import { ScenePad, SceneCue } from "@/components/controls/ScenePad";
import { ClockScrubber } from "@/components/presenter/ClockScrubber";
import { AmbientAudio } from "@/components/AmbientAudio";
import { AppPanel } from "@/components/mobile/AppPanel";
import { RoomSwitch } from "@/components/presenter/RoomSwitch";

/**
 * Pick a scene, or reach past it to a single fixture.
 *
 * That is the two-level split the requirement document asks for: a visitor who
 * wants the experience presses a scene, and one who wants the depth opens
 * Controls. Both drive the same state, so a slider move drops the scene
 * highlight and a scene press moves every slider.
 */
const TABS = [
  { id: "scenes", label: "Scenes" },
  { id: "controls", label: "Controls" },
  { id: "automation", label: "Automation" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function DemoStage({ spaceId }: { spaceId: string }) {
  const loadSpace = useSim((s) => s.loadSpace);
  const loadedId = useSim((s) => s.space?.id);
  const [tab, setTab] = useState<TabId>("scenes");

  useTicker();

  /**
   * Layout effect, not a plain effect: this runs after render but before the
   * browser paints, so the "Preparing…" state never actually reaches the
   * screen. With `useEffect` the placeholder gets one painted frame, which is a
   * visible flicker every time a salesperson opens a space in front of a
   * client — cheap to avoid, and the sort of thing that reads as unfinished.
   */
  useLayoutEffect(() => {
    const space = getSpace(spaceId);
    if (space) loadSpace(space);
  }, [spaceId, loadSpace]);

  const space = useSim((s) => s.space);
  /**
   * Rooms that draw themselves and hand their scene control to the phone.
   *
   * Both the live 3D stage and the plates compositor put a picture of the
   * actual room in the panel, and the phone beside it is where their scenes
   * live. The illustrated and photo paths do not, and still need the wide
   * scene pad underneath. Testing `=== "3d"` here was right until the
   * restaurant moved to plates, at which point the room grew a second copy
   * of its own scene buttons.
   */
  const roomDrawsItself =
    space?.renderer === "3d" || space?.renderer === "plates";

  // The store loads in an effect, so the first paint has no space yet.
  if (!space || loadedId !== spaceId) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-shell-500">
        Preparing {spaceId.replace(/-/g, " ")}…
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-shell-800 bg-shell-900/80 px-3 py-2.5">
        <div className="flex items-center gap-3">
          {/* A link again, now that home is a chooser rather than a redirect
              back to this page. It was a dead mark for as long as clicking it
              would have torn down and rebuilt the WebGL scene only to land you
              where you already were — which mid-pitch looks like a crash. */}
          <Link href="/" className="group block" aria-label="Uniser SmartSpaces — home">
            {/* The lockup, not the word. It carries the tagline and the
                strapline at this size, which a 11px letterspaced caption
                never could, and it is the one piece of the screen a client
                already recognises. */}
            {/* The compact lockup, not the full one. At 28 px the tagline
                and the strapline are two bands of illegible grey, which is
                worse than not setting them: the full lockup belongs on the
                chooser, where there is room to read it. */}
            <img
              src="/brand/uniser-smartspaces-compact-light.svg"
              alt="Uniser SmartSpaces"
              width={997}
              height={325}
              className="h-7 w-auto opacity-90 transition-opacity group-hover:opacity-100"
            />
          </Link>
          <div className="h-5 w-px bg-shell-700" />
          <div>
            <div className="text-sm font-medium leading-tight text-shell-100">
              {space.name}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-shell-500">
              {space.category}
            </div>
          </div>
        </div>
        <ClockScrubber />
        <RoomSwitch currentId={space.id} segment={space.segment} />
      </header>

      {/* `min-h-0` on every rung of this ladder is what lets the room grow. A
          flex child defaults to min-height:auto, which refuses to shrink below
          its content and quietly caps the stage's height. */}
      <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:overflow-hidden">
        <div className="flex shrink-0 flex-col gap-3 lg:min-h-0 lg:min-w-0 lg:flex-1">
          {/* A 3D room gets the whole panel. Its scenes live on the phone, so
              there is nothing to sit beside it; a space without a 3D room still
              needs the wide scene pad underneath. */}
          <SpaceCanvas controlsOpen={tab === "controls"} />
          {!roomDrawsItself && (
            <div className="shrink-0 space-y-2">
              <ScenePad />
              <SceneCue />
            </div>
          )}
        </div>

        <aside className="flex w-full shrink-0 flex-col lg:w-[368px]">
          <div className="mb-2 flex shrink-0 gap-1 rounded-lg bg-shell-850 p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-pressed={tab === t.id}
                className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? "bg-shell-700 text-shell-100"
                    : "text-shell-400 hover:text-shell-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {/* From `lg` the rail hands its height to the phone, which scrolls
              its own content. Below that the phone is a fixed height and the
              page scrolls past it — an `overflow-y-auto` on an auto-height flex
              child there collapses to nothing. */}
          <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden">
            <AppPanel view={tab} />
          </div>
        </aside>
      </main>
      {/* Renders nothing. Mounted here rather than in a panel so the music
          survives a tab change - see AmbientAudio. */}
      <AmbientAudio />
    </div>
  );
}
