"use client";

/**
 * The panel on the wall.
 *
 * Two screens behind one icon, which is how the product works: the plate
 * recalls scenes, and its last gang is engraved "Controls" and opens the list
 * of fixtures. That list is `RoomControls` — the same component the phone's
 * middle tab shows, not a second copy of it.
 *
 * The plate is where it returns to. A wall panel that stays on a fixture list
 * after somebody has finished with a fixture is a wall panel showing the wrong
 * thing to the next person who walks past, so Controls has a way back and the
 * plate is the resting state.
 */

import { useEffect, useState } from "react";
import { useSim } from "@/lib/sim/store";
import { Keypad } from "@/components/keypad/Keypad";
import { RoomControls } from "@/components/mobile/AppPanel";

export function PanelSurface() {
  const space = useSim((s) => s.space);
  const [mode, setMode] = useState<"plate" | "controls">("plate");

  // Changing room puts the panel back on its plate. The fixtures listed under
  // Controls belong to the room you left.
  const spaceId = space?.id;
  useEffect(() => setMode("plate"), [spaceId]);

  if (!space) return null;

  if (mode === "controls") {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <button
          type="button"
          onClick={() => setMode("plate")}
          className="mb-2 flex shrink-0 items-center gap-1.5 self-start rounded-lg px-1.5 py-1 text-[11px] font-medium text-shell-400 transition-colors hover:bg-shell-850 hover:text-shell-200"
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
            <path d="M14 6l-6 6 6 6" />
          </svg>
          Plate
        </button>
        <div className="u-scroll min-h-0 flex-1 overflow-y-auto px-1 pb-2">
          <RoomControls />
        </div>
      </div>
    );
  }

  return (
    <div className="u-scroll min-h-0 flex-1 overflow-y-auto px-1 pb-2">
      <p className="px-1 pb-3 text-[11px] leading-snug text-shell-500">
        The plate beside the door: eight gangs, engraved at the factory. The
        words never change — the LED carries the state, which is how you read a
        keypad from across a room.
      </p>
      <Keypad onControls={() => setMode("controls")} />
    </div>
  );
}
