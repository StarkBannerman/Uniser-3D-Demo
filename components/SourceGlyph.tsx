import { serviceForSource, type MediaService } from "@/lib/media";

/**
 * A mark beside a source chip.
 *
 * Eleven pixels square, which rules out anything with a letterform in it —
 * what reads at that size is a colour and an outline, so that is all these
 * are. Netflix is its red, YouTube is a red lozenge with an arrow, a
 * console is a pad, music is a note and a laptop input is a screen.
 *
 * Drawn from primitives rather than shipped as artwork, like the pictures
 * on the stage. A source nothing recognises gets no mark at all, which is
 * why the caller keeps the text label beside it — the glyph is there to
 * make a known service findable in a wrapped row of six, not to replace
 * the word.
 */
function SourceGlyph({
  source,
  fallback,
}: {
  source: string;
  fallback?: MediaService;
}) {
  /**
   * `fallback` is for a device whose sources are all one thing and none of
   * them say so. Every speaker zone in the building names its sources after
   * the playlist -- "Den Ambient", "Jazz Trio", "Club Set" -- so matching on
   * the word finds nothing, and thirty-one of the building's forty-two
   * sources came up bare. The note is the right mark for all of them; the
   * card knows it is an audio device even though the string does not.
   */
  const kind = serviceForSource(source) ?? fallback ?? null;
  if (!kind) return null;
  const box = "inline-block shrink-0 relative";
  const size = { width: 11, height: 11 } as const;

  if (kind === "netflix")
    return (
      <span className={box} style={{ ...size }} aria-hidden>
        <span
          className="absolute"
          style={{ left: 1, top: 0, width: 2.5, height: 11, background: "#e50914" }}
        />
        <span
          className="absolute"
          style={{ right: 1, top: 0, width: 2.5, height: 11, background: "#e50914" }}
        />
        <span
          className="absolute inset-0"
          style={{
            background: "#e50914",
            clipPath: "polygon(9% 0, 32% 0, 100% 100%, 77% 100%)",
          }}
        />
      </span>
    );

  if (kind === "youtube")
    return (
      <span
        className={`${box} flex items-center justify-center`}
        style={{ ...size, borderRadius: 3, background: "#ff0033" }}
        aria-hidden
      >
        <span
          style={{
            width: 4,
            height: 5,
            background: "#fff",
            clipPath: "polygon(0 0, 100% 50%, 0 100%)",
          }}
        />
      </span>
    );

  if (kind === "appletv")
    return (
      <span
        className={box}
        style={{
          ...size,
          borderRadius: "50%",
          background: "linear-gradient(145deg, #f2f4f7, #8d939c)",
        }}
        aria-hidden
      />
    );

  if (kind === "console")
    return (
      <span
        className={box}
        style={{
          ...size,
          borderRadius: "40% 40% 32% 32%",
          boxShadow: "inset 0 0 0 1.4px currentColor",
        }}
        aria-hidden
      >
        {/* Two thumbsticks, which is what makes a rounded blob a pad. */}
        <span
          className="absolute rounded-full"
          style={{ left: 2, top: 4, width: 2, height: 2, background: "currentColor" }}
        />
        <span
          className="absolute rounded-full"
          style={{ right: 2, top: 4, width: 2, height: 2, background: "currentColor" }}
        />
      </span>
    );

  if (kind === "music")
    return (
      <span className={box} style={{ ...size }} aria-hidden>
        <span
          className="absolute rounded-full"
          style={{ left: 0, bottom: 0, width: 5, height: 4, background: "currentColor" }}
        />
        <span
          className="absolute"
          style={{ left: 4, top: 0, width: 1.4, height: 9, background: "currentColor" }}
        />
        <span
          className="absolute"
          style={{ left: 4, top: 0, width: 6, height: 2, background: "currentColor" }}
        />
      </span>
    );

  // laptop
  return (
    <span className={box} style={{ ...size }} aria-hidden>
      <span
        className="absolute"
        style={{
          left: 1,
          top: 1,
          width: 9,
          height: 6.5,
          borderRadius: 1,
          boxShadow: "inset 0 0 0 1.3px currentColor",
        }}
      />
      <span
        className="absolute"
        style={{ left: 0, bottom: 1, width: 11, height: 1.4, background: "currentColor" }}
      />
    </span>
  );
}

export default SourceGlyph;
