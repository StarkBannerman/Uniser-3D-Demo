/**
 * What the picker says about each room.
 *
 * The names come from `spaces`, not from here. There is already one place that
 * knows a room is called "Hotel Restaurant" and the in-demo switcher reads it;
 * a second copy is how the cabin once ended up reachable from the chooser and
 * nowhere else.
 *
 * What does live here is the line under the name — a sentence of sales copy
 * that has no business in a space definition. A room with nothing written for
 * it falls back to its segment's line rather than disappearing, so a new room
 * joins the picker by being finished, exactly as it joins the chooser.
 *
 * The ids are the ids: they index the rooms in `uniser-model.js` and they are
 * the `/demo/<id>` route. All ten currently match.
 */

import { spaces } from "@/lib/spaces";
import type { Segment } from "@/lib/sim/types";

const BY_SEGMENT: Record<Segment, string> = {
  hospitality: "Every lighting layer on its own circuit.",
  commercial: "Lighting, shading, climate and AV, working as one.",
  residential: "One press, and the room does what you would expect.",
};

const LINES: Record<string, string> = {
  cabin: "Lit like hospitality, not like an office.",
  bedroom: "One press, and it puts itself to bed.",
  living: "One press, and it becomes a cinema.",
};

export interface PickerRoom {
  id: string;
  title: string;
  line: string;
  segment: Segment;
}

/**
 * In the order the building stacks them: hospitality on the ground, the
 * workplace above it, homes on top. That ordering is not decoration — the
 * three floors of the model are the three segments, which is what lets this
 * replace a page of doors without losing the scoping those doors were for.
 */
const FLOORS: Segment[] = ["hospitality", "commercial", "residential"];

export const ROOMS: PickerRoom[] = FLOORS.flatMap((segment) =>
  spaces
    .filter((s) => s.segment === segment)
    .map((s) => ({
      id: s.id,
      title: s.name,
      line: LINES[s.id] ?? BY_SEGMENT[s.segment],
      segment: s.segment,
    })),
);
