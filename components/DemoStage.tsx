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
 * Which screen the phone is on.
 *
 * The two depths of one job: a visitor who wants the experience presses a
 * scene, one who wants the depth opens Controls. Both drive the same state, so
 * a slider move drops the scene highlight and a scene press moves every
 * slider.
 *
 * Held here rather than inside `AppPanel` only because `SpaceCanvas` needs to
 * know when Controls is open.
 */
type PhoneTab = "scenes" | "controls" | "automation";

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
    // The phone goes back to its home screen with the room. Controls lists
    // the fixtures of the room you just left, and Automation its schedule.
    setPhoneTab("scenes");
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

  /*
   * `w-screen max-w-full` on the root, `min-w-0` on main.
   *
   * At phone widths something inside the stage reports a min-content width
   * wider than the viewport, and without a hard clip here the overflow pushes
   * the right-hand edge off screen — taking the rail and Exit with it, which
   * are the two controls a person needs most.
   */
  return (
    <div className="flex h-screen w-screen max-w-full flex-col overflow-hidden">
      {/* `flex-wrap`: without it the lockup, the room name, the scene readout
          and Exit cannot fit on a 430px header, so the row forces the document
          wider than the viewport and the rail — the last thing in the row
          below — is quietly clipped off the right-hand edge. */}
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-shell-800 bg-shell-900/80 px-3 py-2.5">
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
        <div className="ml-auto flex shrink-0 items-center gap-3">
          {/* Hidden on a phone, where the lockup, the room name, the scene
              and Exit together are about sixty pixels wider than the header,
              and Exit is the one of the four that has to be reachable. */}
          <div className="hidden items-center gap-2 sm:flex">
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

          {/* The way out, opposite the way in.
              You enter from a chip standing in the room on the front page, so
              leaving is a control in the room you are standing in rather than
              a mark in the corner that happens to be a link. The lockup is
              still a link home, as a lockup is anywhere; this is the one that
              says what it does. */}
          <Link
            href="/"
            title="Leave this space"
            className="flex items-center gap-1.5 rounded-lg border border-shell-800 px-2.5 py-1.5 text-[11px] font-medium text-shell-400 transition-colors hover:border-brand-700 hover:text-shell-200"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-[13px] w-[13px]"
              aria-hidden
            >
              <path d="M14 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h8" />
              <path d="M17 15l3-3-3-3M20 12H10" />
            </svg>
            Exit
          </Link>
        </div>
      </header>

      {/* `min-h-0` on every rung of this ladder is what lets the room grow. A
          flex child defaults to min-height:auto, which refuses to shrink below
          its content and quietly caps the stage's height. */}
      {/* `min-h-0` on every rung of this ladder is what lets the room grow. A
          flex child defaults to min-height:auto, which refuses to shrink below
          its content and quietly caps the stage's height. */}
      <main className="flex min-h-0 w-full min-w-0 flex-1 overflow-hidden">
        {/* The surface floats over the room rather than beside it.
            Beside it, a 16:9 room in a 1.24:1 stage lost a quarter of its
            width to the panel and then could not use the height it had left —
            250px of flat empty page above and below a floating card, which is
            most of what made this screen look unfinished. Over it, the room
            keeps the whole stage and the panel is a sheet of glass on top of
            it, which is also how the panel in the client's video behaves. */}
        <div className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-3 lg:overflow-hidden">
          {/* Pinned to the top below `lg`, where the surface is a sheet across
              the bottom: centred there would slide the room down behind it. */}
          <div className="flex h-full min-h-0 flex-col justify-start lg:justify-center">
            <SpaceCanvas controlsOpen={controlsOpen} />
          </div>

          {open && (
            <aside
              /* A sheet from the bottom on a phone and a panel at the side from
                 `lg`. Full height at phone width would put the whole surface
                 over the whole room, which is the one thing a control for a
                 room must not do. */
              className={`absolute inset-x-3 bottom-3 flex h-[62%] flex-col rounded-2xl bg-shell-900/80 p-2 shadow-[0_18px_50px_-20px_rgba(10,26,38,0.45)] ring-1 ring-shell-800/70 backdrop-blur-xl lg:inset-y-3 lg:left-auto lg:right-3 lg:h-auto ${WIDTH[open.id]}`}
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
                /* No tab strip over the device. The phone carries its own
                   navigation now — Scenes is its home screen and the other
                   two are pushed on top of it with a chevron back — so the
                   surface hands it the whole panel and stays out of it.

                   The state still lives here rather than inside `AppPanel`,
                   because the canvas has to know when Controls is open: it
                   dims its own markers so a fixture being adjusted is the
                   thing lit in the room. */
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                  <AppPanel view={phoneTab} onNavigate={setPhoneTab} />
                </div>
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
