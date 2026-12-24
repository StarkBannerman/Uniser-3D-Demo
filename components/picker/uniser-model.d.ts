/**
 * Types for `uniser-model.js`, which is left as JavaScript on purpose.
 *
 * It is twenty kilobytes of dense three.js that describes a building —
 * furniture coordinates, material colours, a camera rig — and it was generated
 * rather than written. Typing it line by line would buy nothing and would make
 * the next regenerated version a merge instead of a copy. So the module keeps
 * its own shape and this file states the half-dozen things the app calls.
 */

export interface UniserModel {
  /** Re-read the container's size and redraw. Call from a ResizeObserver. */
  size(): void;
  /** Light one room and fade the last one down. `now` skips the fade. */
  light(id: string, now?: boolean): void;
  /** Lean the camera. Both arguments are -1..1 across the viewport. */
  lean(nx: number, ny: number): void;
  /** Each room's box at rest, as [left, top, width, height] in percent. */
  rects(): Record<string, [number, number, number, number]>;
  /** Which room is under a pointer, for use without the overlay buttons. */
  roomAt(clientX: number, clientY: number): string | null;
  /** Drop the GPU context and every geometry, material and texture. */
  dispose(): void;
}

export function createUniserModel(
  container: HTMLElement,
  options?: {
    font?: string;
    /** Room names to cut into the floor slabs, by id. */
    names?: Record<string, string>;
    /**
     * Leave every room in colour rather than grey, so selection shows as the
     * lamp over the chosen room instead of as the only lit room on screen.
     */
    allLit?: boolean;
  },
): UniserModel;
