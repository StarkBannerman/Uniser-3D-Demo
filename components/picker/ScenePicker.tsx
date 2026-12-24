"use client";

/**
 * The front door, as a building.
 *
 * Ten rooms on three floors, grey until you press one and its lights come on.
 * The floors are the segments — hospitality on the ground, the workplace
 * above it, homes on top — which is what lets this stand in for the page of
 * doors without losing what those doors were for. A hospitality visit still
 * never has the executive cabin competing for attention; it is simply two
 * storeys up rather than behind a different door.
 *
 * The argument it makes is the one the whole demo makes, in the first second
 * and without a word: press a room, its lighting comes on, press it again and
 * you are inside it.
 *
 * The canvas is `aria-hidden` and cannot be reached with Tab, so the rooms get
 * real buttons and links laid over it, positioned from boxes the model
 * measures. Below 760px the model keeps its lean but the picker is a `<select>`
 * — dragging a finger across a 3D building to find a room is not a control.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ROOMS } from "./rooms";
import type { UniserModel } from "./uniser-model";
import styles from "./ScenePicker.module.css";

type Rects = Record<string, [number, number, number, number]>;

export function ScenePicker({
  initialRoom = "living",
  basePath = "/demo",
}: {
  initialRoom?: string;
  basePath?: string;
}) {
  const stage = useRef<HTMLDivElement | null>(null);
  const model = useRef<UniserModel | null>(null);
  const [on, setOn] = useState(initialRoom);
  const [rects, setRects] = useState<Rects | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const onRef = useRef(on);

  useEffect(() => {
    let gone = false;
    let watch: ResizeObserver | undefined;
    (async () => {
      // three.js is a browser-only import and a large one. Loading it here
      // rather than at the top keeps it off every other page's bundle and
      // out of the server render entirely.
      const { createUniserModel } = await import("./uniser-model");
      const host = stage.current;
      if (!host || gone) return;
      const font = getComputedStyle(host).fontFamily;
      // The room names are drawn into textures, so the font has to be ready
      // before the model builds or they bake in a fallback. Two seconds is
      // the limit — a slow font is not a reason to show nothing.
      await Promise.race([
        document.fonts.load(`600 40px ${font}`).catch(() => {}),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
      if (gone || !stage.current) return;
      const m = (model.current = createUniserModel(host, {
        font,
        // The names on the building come from `spaces`, like the headline.
        names: Object.fromEntries(ROOMS.map((r) => [r.id, r.title])),
        // Every room finished, not one lit among nine blanks.
        allLit: true,
      }));
      m.light(onRef.current, true);
      watch = new ResizeObserver(() => {
        m.size();
        setRects(m.rects());
      });
      watch.observe(host);
    })().catch((err) => {
      // A device with no WebGL gets the heading, the line and the room
      // picker, which is enough to reach every room.
      console.error("Scene picker: the 3D building could not start", err);
    });
    return () => {
      gone = true;
      watch?.disconnect();
      model.current?.dispose();
      model.current = null;
    };
  }, []);

  const pick = (id: string) => {
    onRef.current = id;
    setOn(id);
    model.current?.light(id);
  };

  const now = ROOMS.find((r) => r.id === on) ?? ROOMS[0];

  const box = (id: string) => {
    const r = rects?.[id];
    if (!r) return undefined;
    const [left, top, width, height] = r.map((n) => `${n}%`);
    return { left, top, width, height };
  };

  return (
    <div
      className={styles.page}
      onMouseMove={(e) =>
        model.current?.lean(
          (e.clientX / window.innerWidth) * 2 - 1,
          (e.clientY / window.innerHeight) * 2 - 1,
        )
      }
    >
      <div ref={stage} className={styles.stage}>
        {rects &&
          ROOMS.map((r) =>
            /* The lit room is a link in, every other room is a button that
               lights it. Two taps to enter, and the first one is the demo.

               The way in is a chip standing in the room itself rather than a
               button in the corner of the page. Pressing a room and then
               reaching across the screen to a control that names it is two
               places for one idea; the chip is where the thing it acts on
               is. The whole room stays clickable — the chip is the label on
               a target the size of a room, not the target. */
            r.id === on ? (
              <Link
                key={r.id}
                href={`${basePath}/${r.id}`}
                aria-label={`Enter ${r.title}`}
                className={styles.room}
                style={box(r.id)}
              >
                <span className={styles.chip}>Enter</span>
              </Link>
            ) : (
              /* The room lights it; the chip standing in it enters it. The
                 chip is there on hover so the way in is one movement rather
                 than press-then-reach across the page. The lit room keeps
                 its chip whether or not a pointer is near it, because a
                 touch screen has no hover and the way in must not need one. */
              <button
                key={r.id}
                type="button"
                aria-label={`Light ${r.title}`}
                className={styles.room}
                style={box(r.id)}
                onClick={() => pick(r.id)}
                onMouseEnter={() => setHover(r.id)}
                onMouseLeave={() => setHover((h) => (h === r.id ? null : h))}
                onFocus={() => setHover(r.id)}
                onBlur={() => setHover((h) => (h === r.id ? null : h))}
              >
                <Link
                  href={`${basePath}/${r.id}`}
                  aria-label={`Enter ${r.title}`}
                  tabIndex={-1}
                  className={`${styles.chip} ${styles.onHover} ${hover === r.id ? styles.chipShown : ""}`}
                  onClick={(e) => e.stopPropagation()}
                >
                  Enter
                </Link>
              </button>
            ),
          )}
      </div>

      <header className={styles.head}>
        {/* The dark-ground lockup. The light one puts its strapline in a
            grey that disappears on this backdrop, which is the thing a second
            lockup exists to avoid. */}
        <img
          src="/brand/uniser-smartspaces-dark.svg"
          alt="Uniser SmartSpaces"
          className={styles.logo}
        />
        {/* Not "switch on its lights" any more: every room is lit from the
            start, so the instruction has to be about going in. */}
        <p className={styles.hint}>Pick a room to go inside</p>
      </header>

      <div className={styles.copy}>
        <div aria-live="polite">
          <h1 className={styles.name}>{now.title}</h1>
          <p className={styles.line}>{now.line}</p>
        </div>
        {/* Kept for small screens, where the building is 360px wide and a
            chip inside a room is not a target anybody can hit. Hidden above
            that — see the stylesheet. */}
        <Link href={`${basePath}/${on}`} className={styles.enter}>
          Enter
        </Link>
        <label className={styles.pick}>
          Room
          <select value={on} onChange={(e) => pick(e.target.value)}>
            {ROOMS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
