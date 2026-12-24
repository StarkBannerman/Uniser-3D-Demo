/**
 * What an AV source is, read off the name the room gave it.
 *
 * Source names are written for a client to read on a card — "Game
 * console", "Apple TV", "HDMI laptop" — not as identifiers, and every room
 * words them slightly differently. Two places need to know what one *is*:
 * the stage, which paints a picture on the screen, and the automation
 * card, which puts a mark beside the chip. Matching in one place means
 * renaming a source in a room never leaves the two disagreeing about it.
 *
 * Deliberately loose, and deliberately returns null rather than guessing:
 * a source nothing here recognises falls back to the abstract wash on the
 * stage and to no glyph on the card, which are both fine. The cost of a
 * wrong match is a client seeing the wrong brand on their screen.
 */
export type MediaService =
  | "netflix"
  | "console"
  | "youtube"
  | "appletv"
  | "music"
  | "laptop";

export function serviceForSource(source?: string): MediaService | null {
  if (!source) return null;
  const s = source.toLowerCase();
  // Apple is tested before the generic "tv" of anything else, and console
  // before "game", so "Apple TV" and "Game console" each land once.
  if (s.includes("netflix")) return "netflix";
  if (s.includes("youtube")) return "youtube";
  if (s.includes("apple")) return "appletv";
  if (
    s.includes("console") ||
    s.includes("playstation") ||
    s.includes("xbox") ||
    s.includes("gam")
  )
    return "console";
  if (s.includes("music") || s.includes("audio") || s.includes("radio")) return "music";
  if (s.includes("hdmi") || s.includes("laptop") || s.includes("pc")) return "laptop";
  return null;
}

/** The services the stage knows how to paint a screen for. */
export type ScreenService = "netflix" | "console" | "youtube" | "appletv";

/**
 * The same answer, narrowed to what a screen can show.
 *
 * Music has no picture and a laptop input could be anything, so both fall
 * through to whatever the space declared rather than inventing an image
 * for them.
 */
export function screenServiceForSource(source?: string): ScreenService | null {
  const s = serviceForSource(source);
  return s === "music" || s === "laptop" || s === null ? null : s;
}
