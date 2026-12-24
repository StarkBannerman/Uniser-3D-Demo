"use client";

/**
 * The demo screen.
 *
 * Laid out for a tablet held in landscape at a client's table. One rule: the
 * room is the product, so the room gets the screen, and every control is a
 * surface that slides in beside it and goes away again.
 *
 * What this replaced was a 368px column pinned open all day with a three-tab
 * strip at the top of it — Scenes, Controls, Automation. Three names for one
 * app, costing a third of the stage whether or not anybody was reading them.
 * The four icons on the rail are the four things a client is actually being
 * sold: the scenes in their room, the app on their phone, the panel on their
 * wall, and the setup behind it. Press one and it opens; press it again and
 * the room has the screen back.
 *
 * Scenes opens on first load. An empty room with four unlabelled icons beside
 * it is a puzzle, and the first ten seconds of a pitch is the wrong place for
 * one — so the demo starts on the surface it is driven from, and closing it is
 * the thing you learn by doing it once.
 */

import Link from "next/link";
import { useLayoutEffect, useState } from "react";
import { useSim } from "@/lib/sim/store";
import { useTicker } from "@/lib/sim/useTicker";
import { getSpace } from "@/lib/spaces";
import { SpaceCanvas } from "@/components/stage/SpaceCanvas";
import { AmbientAudio } from "@/components/AmbientAudio";
import { AppPanel } from "@/components/mobile/AppPanel";
import { SurfaceRail, SURFACES, type SurfaceId } from "@/components/surface/SurfaceRail";
import { ScenesSurface } from "@/components/surface/ScenesSurface";
import { PanelSurface } from "@/components/surface/PanelSurface";
import { SettingsSurface } from "@/components/surface/SettingsSurface";

/**
 * Inside the phone, the two depths of one job: a visitor who wants the
 * experience presses a scene, one who wants the depth opens Controls. Both
 * drive the same state, so a slider move drops the scene highlight and a scene
 * press moves every slider.
 */
const PHONE_TABS = [
  { id: "scenes", label: "Scenes" },
  { id: "controls", label: "Controls" },
  { id: "automation", label: "Automation" },
] as const;

type PhoneTab = (typeof PHONE_TABS)[number]["id"];

/** The phone wants its designed width; the other three read better narrower. */
const WIDTH: Record<SurfaceId, string> = {
  scenes: "lg:w-[320px]",
  phone: "lg:w-[368px]",
  panel: "lg:w-[320px]",
  settings: "lg:w-[320px]",
};

export function DemoStage({ spaceId }: { spaceId: string }) {
  const loadSpace = useSim((s) => s.loadSpace);
  const loadedId = useSim((s) => s.space?.id);
  const [surface, setSurface] = useState<SurfaceId | null>("scenes");
  const [phoneTab, setPhoneTab] = useState<PhoneTab>("scenes");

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
  const activeSceneId = useSim((s) => s.activeSceneId);

  // The store loads in an effect, so the first paint has no space yet.
  if (!space || loadedId !== spaceId) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-shell-500">
        Preparing {spaceId.replace(/-/g, " ")}…
      </div>
    );
  }

  const open = SURFACES.find((s) => s.id === surface) ?? null;
  const runningScene = space.scenes.find((s) => s.id === activeSceneId);

  /**
   * The canvas dims its own markers while Controls is open, so it has to know.
   * It is one tab inside one surface now rather than one of three tabs that
   * were always on screen.
   */
  const controlsOpen = surface === "phone" && phoneTab === "controls";

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="flex shrink-0 items-center gap-x-4 gap-y-2 border-b border-shell-800 bg-shell-900/80 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-3">
          {/* A link again, now that home is a chooser rather than a redirect
              back to this page. It was a dead mark for as long as clicking it
              would have torn down and rebuilt the WebGL scene only to land you
              where you already were — which mid-pitch looks like a crash. */}
          <Link href="/" className="group block shrink-0" aria-label="Uniser SmartSpaces — home">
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
          <div className="h-5 w-px shrink-0 bg-shell-700" />
          <div className="min-w-0">
            <div className="truncate text-sm font-medium leading-tight text-shell-100">
              {space.name}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-shell-500">
              {space.category}
            </div>
          </div>
        </div>

        {/* The one piece of state that stays on screen with every surface
            closed. Scenes can be shut now, and a room with no readout of what
            it is doing is a room the presenter has to remember for. */}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <span
            aria-hidden
            className={`h-1.5 w-1.5 rounded-full ${
              runningScene ? "bg-brand-500" : "bg-shell-600"
            }`}
          />
          <span className="text-[11px] font-medium text-shell-300">
            {runningScene ? runningScene.name : "Manual"}
          </span>
        </div>
      </header>

      {/* `min-h-0` on every rung of this ladder is what lets the room grow. A
          flex child defaults to min-height:auto, which refuses to shrink below
          its content and quietly caps the stage's height. */}
      <main className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:flex-row lg:overflow-hidden">
          {/* `justify-center`: the canvas holds the room's aspect ratio, so
              on a wide screen it is shorter than the space it is given. Left
              at the top it stranded 200px of empty chrome underneath, which
              reads as a page that failed to finish loading. */}
          <div className="flex min-h-0 min-w-0 shrink-0 flex-col justify-center lg:flex-1">
            <SpaceCanvas controlsOpen={controlsOpen} />
          </div>

          {open && (
            <aside
              className={`flex w-full shrink-0 flex-col rounded-2xl bg-shell-900/60 p-2 backdrop-blur-md lg:min-h-0 ${WIDTH[open.id]}`}
            >
              <div className="flex shrink-0 items-center justify-between px-1.5 pb-2 pt-1">
                <h2 className="text-[11px] font-medium uppercase tracking-[0.12em] text-shell-400">
                  {open.label}
                </h2>
                <button
                  type="button"
                  onClick={() => setSurface(null)}
                  aria-label={`Close ${open.label}`}
                  title="Close — give the room the screen"
                  className="-mr-1 flex h-7 w-7 items-center justify-center rounded-lg text-shell-500 transition-colors hover:bg-shell-850 hover:text-shell-200"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    className="h-[15px] w-[15px]"
                    aria-hidden
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {open.id === "scenes" && <ScenesSurface />}
              {open.id === "panel" && <PanelSurface />}
              {open.id === "settings" && <SettingsSurface />}
              {open.id === "phone" && (
                <>
                  <div className="mb-2 flex shrink-0 gap-1 rounded-lg bg-shell-850 p-1">
                    {PHONE_TABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setPhoneTab(t.id)}
                        aria-pressed={phoneTab === t.id}
                        className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                          phoneTab === t.id
                            ? "bg-shell-700 text-shell-100"
                            : "text-shell-400 hover:text-shell-200"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  {/* From `lg` the surface hands its height to the phone, which
                      scrolls its own content. Below that the phone is a fixed
                      height and the page scrolls past it — an `overflow-y-auto`
                      on an auto-height flex child there collapses to nothing. */}
                  <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-hidden">
                    <AppPanel view={phoneTab} />
                  </div>
                </>
              )}
            </aside>
          )}
        </div>

        <SurfaceRail
          open={surface}
          onToggle={(id) => setSurface((cur) => (cur === id ? null : id))}
        />
      </main>
      {/* Renders nothing. Mounted here rather than in a surface so the music
          survives the surface being closed - see AmbientAudio. */}
      <AmbientAudio />
    </div>
  );
}
