"use client";

/**
 * The panel on the wall, as a surface.
 *
 * Thin on purpose — `Keypad` draws the plate, the wall and the finishes. What
 * this adds is the one line that tells a client what they are looking at,
 * because a photograph of a keypad with no caption is just a dark rectangle,
 * and the point being made is that every scene on this plate is engraved, not
 * printed on a screen.
 */

import { useSim } from "@/lib/sim/store";
import { Keypad } from "@/components/keypad/Keypad";

export function PanelSurface() {
  const space = useSim((s) => s.space);
  if (!space) return null;

  const gangs = space.keypad?.scenes?.length ?? space.scenes.length;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-2">
      <p className="px-1 pb-3 text-[11px] leading-snug text-shell-500">
        {space.keypad?.layout === "grid"
          ? `An eight-gang plate beside the door. Four scenes engraved, the rest on the app.`
          : `A ${gangs}-scene plate beside the door, with the room's functions down the second column.`}
      </p>
      <Keypad />
    </div>
  );
}
