/**
 * The front door.
 *
 * A cutaway building with the ten rooms in it, grey until you press one and
 * its lighting comes on. The three floors are the three segments —
 * hospitality on the ground, the workplace above it, homes on top — so the
 * scoping the old page of doors existed for is still there, as architecture
 * rather than as navigation.
 *
 * It replaced that page because it makes the demo's argument before anyone
 * has read a word: press a room and its lights come on. The page of doors
 * explained that in three paragraphs of blurb.
 *
 * What that page did better is still one link away at `/rooms` — a real still
 * off each room's plates, and the rooms that are specified and not yet built.
 */

import type { Metadata } from "next";
import { ScenePicker } from "@/components/picker/ScenePicker";

export const metadata: Metadata = {
  title: "Uniser SmartSpaces — ten rooms, lit",
  description:
    "Press a room and its lighting comes on. Ten path-traced spaces across hospitality, the workplace and the home, each on its own circuits.",
};

export default function Home() {
  return <ScenePicker />;
}
