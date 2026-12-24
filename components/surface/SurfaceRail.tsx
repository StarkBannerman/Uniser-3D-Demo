"use client";

/**
 * The rail: four icons down the right edge, and nothing else, ever.
 *
 * What it replaces is a three-tab strip welded to a 368px column that was
 * always open. That column cost the room a third of the screen whether or not
 * anyone was using it, and the tabs inside it said "Scenes / Controls /
 * Automation" — three names for one app, which is not the same shape as the
 * thing being sold. A client buys a room, a phone, a panel on the wall, and
 * somebody's settings. So those are the four icons, and the room gets the
 * whole screen until one of them is pressed.
 *
 * Order matters and is not alphabetical: Scenes sits at the top because it is
 * the control the demo is driven from, Settings sits at the bottom because it
 * is the one the client never touches.
 *
 * The icons are drawn here rather than pulled from `components/keypad/icons`.
 * Those eighteen are the drawings that go *on* a keypad — scenes, fans,
 * curtains. These four name surfaces, which is a different job: each one is a
 * picture of the thing it opens, so the plate icon is a plate and the phone
 * icon is a phone.
 */

import type { ReactNode } from "react";

export type SurfaceId = "scenes" | "phone" | "panel" | "settings";

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-[21px] w-[21px]"
      aria-hidden
    >
      {children}
    </svg>
  );
}

const GLYPH: Record<SurfaceId, ReactNode> = {
  /** Four presets. The universal mark for a set of saved things. */
  scenes: (
    <Glyph>
      <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" />
      <rect x="13" y="3.5" width="7.5" height="7.5" rx="2" />
      <rect x="3.5" y="13" width="7.5" height="7.5" rx="2" />
      <rect x="13" y="13" width="7.5" height="7.5" rx="2" />
    </Glyph>
  ),
  /** A handset, portrait. */
  phone: (
    <Glyph>
      <rect x="7" y="2.5" width="10" height="19" rx="2.6" />
      <path d="M10.6 5.4h2.8" />
      <path d="M10.4 18.4h3.2" />
    </Glyph>
  ),
  /** A wall plate, landscape, with two gangs in it. */
  panel: (
    <Glyph>
      <rect x="2.5" y="5" width="19" height="14" rx="2.4" />
      <path d="M6.2 9.6h5M6.2 14.4h5" />
      <circle cx="17.2" cy="12" r="1.15" />
    </Glyph>
  ),
  /** Sliders. The settings mark that is not a cog. */
  settings: (
    <Glyph>
      <path d="M3.5 7.5h11M18.5 7.5h2M3.5 16.5h3M10.5 16.5h10" />
      <circle cx="16.4" cy="7.5" r="2.1" />
      <circle cx="8.4" cy="16.5" r="2.1" />
    </Glyph>
  ),
};

export const SURFACES: { id: SurfaceId; label: string; hint: string }[] = [
  { id: "scenes", label: "Scenes", hint: "Scene recall — the room in one press" },
  { id: "phone", label: "Phone", hint: "The app: scenes, every fixture, automation" },
  { id: "panel", label: "Panel", hint: "The keypad on the wall, in its finish" },
  { id: "settings", label: "Setup", hint: "Time of day, reset, other rooms" },
];

export function SurfaceRail({
  open,
  onToggle,
}: {
  open: SurfaceId | null;
  onToggle: (id: SurfaceId) => void;
}) {
  return (
    <nav
      aria-label="Surfaces"
      className="flex w-[58px] shrink-0 flex-col items-center gap-1 border-l border-shell-800 bg-shell-900/70 py-2 backdrop-blur-md"
    >
      {SURFACES.map((s) => {
        const active = open === s.id;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onToggle(s.id)}
            title={s.hint}
            aria-pressed={active}
            aria-expanded={active}
            className={`group relative flex w-[46px] flex-col items-center gap-1 rounded-xl py-2 transition-colors duration-150 ${
              active
                ? "bg-brand-500/15 text-brand-700"
                : "text-shell-400 hover:bg-shell-850 hover:text-shell-200"
            }`}
          >
            {/* The indicator points at the surface, which is to the left of
                the rail — so it sits on the left edge, not the right. */}
            <span
              aria-hidden
              className={`absolute -left-[1px] top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-brand-500 transition-opacity duration-150 ${
                active ? "opacity-100" : "opacity-0"
              }`}
            />
            {GLYPH[s.id]}
            <span className="text-[8.5px] font-medium uppercase leading-none tracking-[0.07em]">
              {s.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
