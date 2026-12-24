"use client";

/**
 * Setup: the presenter's drawer.
 *
 * Everything here used to live in the header, where it sat in front of a
 * client all afternoon. The time of day is the demo's best single argument,
 * but it is a thing the salesperson drags, not a thing the client reads, and
 * the same is true of Reset and of the other rooms. Behind an icon they are
 * one press away and nowhere near the room.
 */

import { useSim } from "@/lib/sim/store";
import { ClockScrubber } from "@/components/presenter/ClockScrubber";
import { RoomSwitch } from "@/components/presenter/RoomSwitch";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="px-1 py-3">
      <h3 className="pb-2 text-[10px] font-medium uppercase tracking-[0.12em] text-shell-500">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function SettingsSurface() {
  const space = useSim((s) => s.space);
  if (!space) return null;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <Section title="Time of day">
        <ClockScrubber />
      </Section>

      <div className="mx-1 h-px bg-shell-850" />

      <Section title="Rooms">
        <RoomSwitch currentId={space.id} segment={space.segment} />
      </Section>

      <div className="mx-1 h-px bg-shell-850" />

      <Section title="This space">
        <dl className="space-y-1.5 text-[12px]">
          <div className="flex justify-between gap-3">
            <dt className="text-shell-500">Room</dt>
            <dd className="text-right text-shell-200">{space.name}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-shell-500">Type</dt>
            <dd className="text-right text-shell-200">{space.category}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-shell-500">Circuits</dt>
            <dd className="text-right text-shell-200">
              {space.devices.filter((d) => d.kind === "light").length}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-shell-500">Scenes</dt>
            <dd className="text-right text-shell-200">{space.scenes.length}</dd>
          </div>
        </dl>
      </Section>
    </div>
  );
}
