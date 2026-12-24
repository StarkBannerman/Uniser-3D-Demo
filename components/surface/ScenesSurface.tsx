"use client";

/**
 * Scenes, as the one thing on screen.
 *
 * This is the surface the demo is driven from, so it is the only one with no
 * second job: no sliders, no device list, no settings. Big targets, drawn
 * icons rather than glyphs, the name under each, and the running scene's line
 * at the bottom so the salesperson has something to say.
 *
 * No borders. A grid of outlined cards reads as a form; the thing a client
 * recognises is a set of buttons, which is a tile and a name. The only edge
 * that appears is the ring on the scene that is actually running, because that
 * is the one piece of state this surface carries.
 *
 * This replaces `components/controls/ScenePad.tsx`, the wide row that used to
 * sit under rooms which do not draw themselves. That pad was a second copy of
 * the scene buttons for half the rooms and absent for the other half; scenes
 * are now in one place in every room, which is the point of the rail. The file
 * is left where it is rather than deleted — it is sixty lines, and the last
 * component this app deleted for being unimported had to be dug back out of
 * git history a year later.
 */

import { useSim } from "@/lib/sim/store";
import { Icon, sceneIcon } from "@/components/keypad/icons";

export function ScenesSurface() {
  const space = useSim((s) => s.space);
  const activeSceneId = useSim((s) => s.activeSceneId);
  const applyScene = useSim((s) => s.applyScene);
  const sequence = useSim((s) => s.sequence);
  const busy = useSim((s) => s.busy);

  if (!space) return null;

  const running = space.scenes.find((s) => s.id === activeSceneId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
        <div className="grid grid-cols-2 gap-1.5">
          {space.scenes.map((scene) => {
            const active = scene.id === activeSceneId;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => applyScene(scene.id)}
                title={scene.blurb}
                aria-pressed={active}
                className="group flex flex-col items-center gap-2 rounded-2xl px-2 py-3.5 transition-colors duration-150 hover:bg-shell-850/70"
              >
                <span
                  className={`flex h-[52px] w-[52px] items-center justify-center rounded-2xl transition-all duration-200 ${
                    active
                      ? "bg-brand-500/20 text-brand-300 shadow-[0_0_0_1.5px_rgba(45,167,224,0.55)]"
                      : "bg-shell-850 text-shell-400 group-hover:text-shell-200"
                  }`}
                >
                  <Icon name={sceneIcon(scene)} size={26} />
                </span>
                <span
                  className={`text-center text-[12.5px] font-medium leading-tight ${
                    active ? "text-brand-300" : "text-shell-300"
                  }`}
                >
                  {scene.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* The line the salesperson reads out, directly under the last
            scene rather than pinned to the bottom of the surface. Pinned, it
            floated three hundred pixels below the grid on a tall screen and
            stopped looking like a caption for anything. Fixed minimum height,
            so pressing a scene never shuffles the grid above it. */}
        <div className="px-1 pb-1 pt-3">
          {sequence ? (
            <p className="text-[12px] leading-snug text-brand-300">
              <span className="font-mono text-[10px] opacity-70">
                {sequence.step}/{sequence.total}
              </span>{" "}
              {sequence.label}
            </p>
          ) : running ? (
            <p className="min-h-[2.4rem] text-[12px] leading-snug text-shell-400">
              <span className="font-medium text-shell-200">{running.name}.</span>{" "}
              {running.blurb}
            </p>
          ) : (
            <p className="min-h-[2.4rem] text-[12px] leading-snug text-shell-500">
              Adjusted by hand — the room no longer matches a scene.
            </p>
          )}
          {busy && (
            <p className="mt-1 text-[10px] uppercase tracking-wider text-shell-500">
              Settling…
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
