"use client";

/**
 * The plates stage.
 *
 * Fills whatever box it is given and owns one canvas. Everything live about
 * the room arrives through `useSim.subscribe` and leaves as one uniform per
 * layer — there is deliberately no React state in the hot path, because a
 * store ticking at sixty hertz through a component tree is the one way to
 * make a renderer this cheap expensive again.
 *
 * Four things are worth knowing before changing anything here:
 *
 *  1. **The layer list comes from the manifest.** Not from a constant in this
 *     repo. The set is re-rendered more often than this code changes, and the
 *     last reissue moved the camera, rebuilt the room and added `sky_day`.
 *  2. **It draws on change, not on a clock.** A fade redraws every frame; an
 *     idle room redraws never.
 *  3. **Clock-driven layers are eased here; circuits are not.** The scene
 *     engine already tweens levels and colour temperature over each scene's
 *     `fadeMs`, so those arrive smooth. What it does *not* tween is the
 *     clock: `applyScene` sets `clockMin` outright, so pressing Day used to
 *     fade the lights over two seconds while the window cut from night to
 *     morning in one frame. See `easeClockLayers`.
 *  4. **It is interactive before it is complete.** The layers the opening
 *     scene uses load first and the still covers the gap.
 */

import { useEffect, useRef, useState } from "react";
import { useSim } from "@/lib/sim/store";
import type {
  AvState,
  ClimateState,
  FanState,
  LightState,
  ShadeState,
  Space,
} from "@/lib/sim/types";
import { curtainWindows } from "./window";
import { classifyRenderer, detectRenderPath, rendererString } from "@/lib/device";
import {
  DAY_ORDER,
  deviceIdOf,
  layerRole,
  layersOf,
  plateUrl,
  rectNamed,
  stillUrl,
  type Hotspot,
  type HotspotFile,
  type PlateManifest,
  type PlateTier,
} from "./manifest";
import { PlateRenderer, type ToneCurve } from "./PlateRenderer";
import {
  fanFrame,
  fanRect,
  fanTaps,
  fanSeqDir,
  loadFanSeq,
  newFanMotion,
  stepFan,
  type FanSeq,
} from "./fanseq";
import { CLOCK_EASE_MS } from "./profile";
import { profileFor } from "./profiles";
import { screenServiceForSource, type ScreenService } from "@/lib/media";
import {
  computeWeights,
  dayness,
  emptyWeights,
  isClockDriven,
} from "./weights";

function param(name: string): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get(name);
}

/**
 * HD or SD.
 *
 * Narrow viewports take SD because the plate that matches the box is both
 * sharper and cheaper than the plate that matches the badge on the lid, and
 * a dense-pixel touch device takes it because four times the fill on a
 * phone GPU buys nothing a phone screen can show. A software rasteriser
 * takes it unconditionally.
 *
 * `sets` is how many plate sets this room holds, which is three for a room
 * with curtains — open, sheer across, blackout shut. Sixteen HD layers is
 * about 175 MB of texture with mipmaps, so forty-eight is 530, and that is
 * the figure the tier has to answer for.
 *
 * Measured on Apple silicon, 530 MB loads and a travelling curtain holds
 * 58 fps with three accumulate passes, so a GPU we can name as capable
 * gets HD. Anything in the low tier does not — it is the Intel integrated
 * part `lib/device.ts` was written for, sharing system RAM, and half a
 * gigabyte of plates is not a reasonable thing to ask of it. Nor does a
 * renderer string we cannot place at all: at two sets an unknown GPU was
 * worth the benefit of the doubt, and at three it is not.
 */
function pickTier(sets = 1): PlateTier {
  const forced = param("tier");
  if (forced === "hd" || forced === "sd") return forced;
  if (detectRenderPath() === "software") return "sd";
  if (window.innerWidth < 1200) return "sd";
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  if (coarse && (window.devicePixelRatio || 1) > 2) return "sd";
  if (sets > 1) {
    const gpu = classifyRenderer(rendererString());
    if (gpu === "low") return "sd";
    if (gpu === null && sets > 2) return "sd";
  }
  return "hd";
}

function toneCurve(): ToneCurve {
  return param("tone") === "aces" ? "aces" : "agx";
}

/** Keep a marker off the frame edge, where half the button would be clipped. */
const clampEdge = (v: number) => Math.min(Math.max(v, 0.03), 0.97);

/**
 * Every marker the room can draw: the render's own points, plus any alias
 * that carries its own position.
 *
 * An alias used to be able only to RENAME a point the renderer had already
 * projected - the loop walked `hotspots.points`, so an alias whose key was
 * not in that file never rendered, `at` or no `at`. That is backwards for
 * the case aliases exist to serve: a fitting the renderer could not place
 * is exactly a fitting with no point, and the showroom's pendants only
 * worked because the renderer did emit `sr-deco`, badly, rather than not
 * at all. A ceiling speaker has no emitter and no light object, so the
 * render will never give it a point however many times the room is built.
 *
 * `at` carries `visible: true` with it, which is what saying where
 * something is means.
 */
function markerPoints(
  file: HotspotFile,
  space: Space,
): Record<string, Hotspot> {
  const extra: Record<string, Hotspot> = {};
  for (const [key, alias] of Object.entries(space.plates?.hotspotAliases ?? {})) {
    if (alias.at && !file.points[key]) {
      extra[key] = { ...alias.at, visible: true };
    }
  }
  return Object.keys(extra).length > 0 ? { ...file.points, ...extra } : file.points;
}

/**
 * Speakers that are playing, drawn as sound coming off them.
 *
 * Rings, not bars. A bar chart is what a mixer shows you and it reads as a
 * readout; what belongs on a grille in a ceiling is the sound leaving it.
 * It also fits the object: the grille is a circle seen from below, so
 * rings spreading from its centre sit in the ceiling, where four upright
 * bars stand on it like a sticker.
 *
 * The rings are ELLIPSES, 5:2, because that is the foreshortening the
 * grille itself renders at from this camera - a round ripple over a
 * flattened grille is the tell that would make it read as an overlay.
 *
 * Deliberately not a real spectrum, for the same reason as before: the pad
 * is synthesised in a panel that may not be mounted, browsers refuse to
 * make a sound until someone has clicked, and a presenter on a muted
 * laptop still needs the room to say the music is on. The volume the scene
 * commanded sets how far they travel instead.
 */
function SoundWaves({ volume }: { volume: number }) {
  // Quiet still has to carry. 20 is what most scenes command.
  const reach = 0.5 + 0.5 * Math.min(Math.max(volume, 0), 100) / 100;
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0 -translate-x-1/2 -translate-y-1/2"
    >
      {[0, -1.1, -2.2].map((delay, i) => (
        <span
          key={i}
          className="animate-ripple absolute left-1/2 top-1/2 ml-[-11px] mt-[-4.5px] h-[9px] w-[22px] rounded-[50%] border border-brand-300"
          style={{ animationDelay: `${delay}s`, ["--reach" as string]: reach }}
        />
      ))}
    </span>
  );
}

/**
 * The brand on the call bar, as one constant.
 *
 * The client asked for the Zoom icon specifically, so that is what the
 * screen carries: the mark's own blue and the camera glyph's shape, drawn
 * small on a meeting-room screen the way it appears on a real one. It is
 * one object in one room of a sales demo and it is here because a client
 * named it — if anybody would rather this stage carried no third-party
 * mark at all, change `CALL_BRAND` to a neutral slate and the camera glyph
 * stops reading as any particular product. Nothing else moves.
 */
const CALL_BRAND = "#2d8cff";

/**
 * A meeting-room screen mid-call.
 *
 * Not photometry, and the only thing on this stage that is not: the plates
 * light the glass, and this says what is on it. The brief is "when the TV
 * is switched on, show the call", and the hard constraint is size — the
 * screen is about a hundred pixels wide at the far end of the room, so
 * nothing here can be read. What has to survive at that size is a dark
 * panel, a grid of lit tiles, one of them outlined, and a blue mark. Any
 * more detail is pixels spent on something nobody can resolve.
 *
 * The outline moves between two tiles on a six-second cycle. A ring that
 * never moves is a screenshot and a ring that hops faster than that reads
 * as a fault rather than as two people talking.
 */
function VideoCallScreen() {
  // Four participants, two columns. Each tile gets its own grey so the
  // grid reads as separate cameras rather than as one lit rectangle.
  const tiles = ["#53585f", "#454a51", "#4b5057", "#3e434a"];
  return (
    <span aria-hidden className="absolute inset-0" style={{ background: "#14171b" }}>
      {tiles.map((shade, i) => (
        <span
          key={i}
          className="absolute"
          style={{
            left: `${3 + (i % 2) * 48.5}%`,
            top: `${4 + Math.floor(i / 2) * 40}%`,
            width: "45.5%",
            height: "37%",
            borderRadius: "6%",
            background: `linear-gradient(150deg, ${shade}, #24282e 85%)`,
          }}
        >
          {/* A head and shoulders, at the only fidelity this size allows. */}
          <span
            className="absolute left-1/2 -translate-x-1/2 rounded-full"
            style={{ top: "22%", width: "26%", height: "34%", background: "#8d9299" }}
          />
          <span
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              bottom: "0%",
              width: "46%",
              height: "28%",
              borderRadius: "40% 40% 0 0",
              background: "#7b8087",
            }}
          />
        </span>
      ))}

      {/* The speaking outline, alternating between the two left-hand tiles. */}
      {[0, 2].map((i) => (
        <span
          key={`ring-${i}`}
          className="absolute"
          style={{
            left: "3%",
            top: `${4 + (i / 2) * 40}%`,
            width: "45.5%",
            height: "37%",
            borderRadius: "6%",
            boxShadow: `inset 0 0 0 1.5px ${CALL_BRAND}`,
            animation: `${i === 0 ? "call-speaking" : "call-speaking-alt"} 6s ease-in-out infinite`,
          }}
        />
      ))}

      {/* The call bar, and the mark on it. */}
      <span
        className="absolute inset-x-0 bottom-0"
        style={{ height: "16%", background: "#0c0e11" }}
      >
        <span
          className="absolute left-[4%] top-1/2 -translate-y-1/2"
          style={{
            width: "13%",
            height: "62%",
            borderRadius: "28%",
            background: CALL_BRAND,
          }}
        >
          {/* The camera glyph: a rounded body and the lens tab beside it.
              Both sized in per cent and the tab clipped rather than drawn
              as a border triangle — a border in `em` is a glyph that
              changes shape with the page's font size, on an object that
              is a dozen pixels wide to begin with. */}
          <span
            className="absolute"
            style={{
              left: "17%",
              top: "33%",
              width: "40%",
              height: "34%",
              borderRadius: "26%",
              background: "#ffffff",
            }}
          />
          <span
            className="absolute"
            style={{
              left: "60%",
              top: "35%",
              width: "22%",
              height: "30%",
              background: "#ffffff",
              clipPath: "polygon(100% 0, 100% 100%, 0 62%, 0 38%)",
            }}
          />
        </span>
        {/* Mute, video, end — three dots, which is all that resolves. */}
        {[62, 74, 86].map((x, i) => (
          <span
            key={x}
            className="absolute top-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: `${x}%`,
              width: "7%",
              height: "46%",
              background: i === 2 ? "#d7483f" : "#30353c",
            }}
          />
        ))}
      </span>
    </span>
  );
}

/**
 * What a source looks like from across a room.
 *
 * The same constraint as the call above, and the same answer. The screen is
 * about a hundred pixels wide on a laptop and half that on a phone, so none
 * of this can be read — what survives is a colour and one shape. A red mark
 * on near-black is Netflix to anybody who has ever opened it; a red lozenge
 * with a white arrow in it is YouTube; four geometric buttons are a games
 * console. Somebody who owns the thing recognises it instantly, and
 * somebody who does not sees a television that is on, which is the job.
 *
 * Drawn from primitives, not shipped as artwork: an impression of a service
 * at the size the room renders it, rather than anybody's logo file.
 */
function ServiceScreen({ variant }: { variant: ScreenService }) {
  if (variant === "netflix") {
    const red = "#e50914";
    return (
      <span aria-hidden className="absolute inset-0" style={{ background: "#0b0b0f" }}>
        {/* The spill the mark throws on its own black, which is most of
            what reads at this size — the shape is only a dozen pixels. */}
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{
            width: "70%",
            height: "80%",
            background:
              "radial-gradient(ellipse at center, rgba(229,9,20,0.38), transparent 70%)",
            filter: "blur(6px)",
          }}
        />
        {/* Two uprights and the stroke between them. */}
        <span className="absolute" style={{ left: "38%", top: "26%", width: "24%", height: "48%" }}>
          <span className="absolute" style={{ left: 0, top: 0, width: "26%", height: "100%", background: red }} />
          <span className="absolute" style={{ right: 0, top: 0, width: "26%", height: "100%", background: red }} />
          <span
            className="absolute inset-0"
            style={{ background: red, clipPath: "polygon(0 0, 26% 0, 100% 100%, 74% 100%)" }}
          />
        </span>
      </span>
    );
  }

  if (variant === "youtube") {
    return (
      <span aria-hidden className="absolute inset-0" style={{ background: "#131316" }}>
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ width: "34%", height: "24%", borderRadius: "22%", background: "#ff0033" }}
        >
          <span
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{
              width: "30%",
              height: "46%",
              background: "#ffffff",
              clipPath: "polygon(0 0, 100% 50%, 0 100%)",
            }}
          />
        </span>
      </span>
    );
  }

  if (variant === "console") {
    /**
     * Four face buttons in a diamond.
     *
     * A wordmark at this size is a grey smudge; these are geometry, and
     * geometry is the one thing that survives being a dozen pixels wide.
     * Laid out as a controller's buttons are — one at each compass point.
     */
    const marks: { left: string; top: string; shape: "tri" | "circ" | "cross" | "sq" }[] = [
      { left: "50%", top: "26%", shape: "tri" },
      { left: "68%", top: "50%", shape: "circ" },
      { left: "50%", top: "74%", shape: "cross" },
      { left: "32%", top: "50%", shape: "sq" },
    ];
    return (
      <span aria-hidden className="absolute inset-0" style={{ background: "#0a0f1c" }}>
        <span
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{
            width: "80%",
            height: "90%",
            background:
              "radial-gradient(ellipse at center, rgba(60,130,255,0.30), transparent 72%)",
            filter: "blur(7px)",
          }}
        />
        {marks.map((m) => (
          <span
            key={m.shape}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: m.left,
              top: m.top,
              width: "13%",
              height: "17%",
              ...(m.shape === "circ"
                ? { borderRadius: "50%", boxShadow: "inset 0 0 0 1.5px #dfe6f2" }
                : m.shape === "sq"
                  ? { boxShadow: "inset 0 0 0 1.5px #dfe6f2" }
                  : m.shape === "tri"
                    ? { background: "#dfe6f2", clipPath: "polygon(50% 0, 100% 100%, 0 100%)" }
                    : {
                        background: "#dfe6f2",
                        clipPath:
                          "polygon(42% 0, 58% 0, 58% 42%, 100% 42%, 100% 58%, 58% 58%, 58% 100%, 42% 100%, 42% 58%, 0 58%, 0 42%, 42% 42%)",
                      }),
            }}
          />
        ))}
      </span>
    );
  }

  // Apple TV: a dark screen with one soft light on it, which is honestly
  // all that resolves. Anything more becomes a grey smudge.
  return (
    <span aria-hidden className="absolute inset-0" style={{ background: "#0d0d0f" }}>
      <span
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          width: "26%",
          height: "36%",
          background:
            "radial-gradient(circle at 40% 35%, #f4f6f8, #9aa1ab 60%, #4a5058 100%)",
        }}
      />
    </span>
  );
}

/** Cubic ease-in-out. */
const easeInOut = (p: number) =>
  p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

/**
 * Which layers the opening frame actually needs.
 *
 * The circuits that are switched on, whichever of the two views the clock is
 * showing, and the sun angles that are contributing. Everything else can land
 * afterwards: a layer at weight zero changes nothing on screen, so a late
 * arrival is invisible rather than wrong.
 */
function loadOrder(
  layers: string[],
  states: Record<string, unknown>,
  clockMin: number,
): { needed: string[]; rest: string[] } {
  // `rest` is still returned because it is the other half of the statement
  // this function is making, and the caller builds its waves from both the
  // layer split and the plate-set split rather than from this list alone.
  const lit = dayness(clockMin);
  const needed: string[] = [];
  const rest: string[] = [];
  for (const layer of layers) {
    let wanted: boolean;
    switch (layerRole(layer)) {
      case "circuit": {
        const s = states[deviceIdOf(layer)] as LightState | undefined;
        wanted = Boolean(s?.on && s.level > 0);
        break;
      }
      case "sky":
        wanted = lit < 1;
        break;
      case "skyDay":
        wanted = lit > 0;
        break;
      default:
        wanted = lit > 0 && DAY_ORDER.includes(layer);
    }
    (wanted ? needed : rest).push(layer);
  }
  return { needed, rest };
}

async function loadImage(url: string): Promise<ImageBitmap | HTMLImageElement> {
  // `createImageBitmap` keeps the decode off the main thread; a dozen
  // 1920x1080 WebP decodes inline is about a second of jank landing exactly
  // while the client is first looking at the room.
  const res = await fetch(url);
  if (!res.ok) throw new Error(`plates: ${url} — ${res.status}`);
  const blob = await res.blob();
  if (typeof createImageBitmap === "function") return createImageBitmap(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`plates: could not decode ${url}`));
    img.src = URL.createObjectURL(blob);
  });
}

export function PlateStage({
  dir,
  profile: profileName,
  curtain,
  overlay,
  cues,
  screenArt = "ambient",
  screenRectName = "tv_rect",
  screenDeviceId: screenDeviceIdProp,
  controlsOpen = false,
}: {
  dir: string;
  /** Names the calibration in `plates/profiles`. */
  profile?: string;
  /**
   * The window's two further plate sets, and the shade that drives them.
   *
   * See `Space.plates.curtain`. Absent for the three rooms with no curtain,
   * which take the single-pass path unchanged.
   */
  curtain?: {
    sheerDir?: string;
    closedDir: string;
    deviceId: string;
    window?: {
      quad: [number, number][];
      pad?: number;
      travel?: string;
      split?: [number, number];
      softPx?: number;
    };
    /** Glazing that turns a corner: one plane per quad. See `Space.plates.curtain`. */
    windows?: Array<{
      quad: [number, number][];
      pad?: number;
      travel?: string;
      split?: [number, number];
      softPx?: number;
    }>;
  };
  /** A set composited over the room inside a named rect. See `Space.plates.overlay`. */
  overlay?: {
    dir: string;
    deviceId: string;
    rect: string;
    travel?: "fade" | "drop";
    pinLayers?: string[];
    /** This room has a rendered frame sequence for its fan. */
    sequence?: boolean;
  };
  /** Soft overlays the space opts into. See `Space.plates.cues`. */
  cues?: ("tv" | "screen" | "airflow")[];
  /** What the `screen` cue paints. See `Space.plates.screenArt`. */
  screenArt?: "ambient" | "videocall" | ScreenService;
  /** Which rectangle it paints inside. See `Space.plates.screenRect`. */
  screenRectName?: string;
  /** Which device says there is a picture. See `Space.plates.screenDeviceId`. */
  screenDeviceId?: string;
  /** Controls tab is showing, so the room should say where each circuit is. */
  controlsOpen?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tier, setTier] = useState<PlateTier | null>(null);
  /**
   * The base set's cache revision, for the holding still.
   *
   * State rather than a ref because the still is rendered in JSX below and
   * has to re-render once the manifest has landed. Null until then, which
   * is also when `tier` is null, so the image is not mounted yet anyway.
   */
  const [baseRev, setBaseRev] = useState<string | undefined>(undefined);
  const [hotspots, setHotspots] = useState<HotspotFile | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  /**
   * Whether the overlay set is actually compositing.
   *
   * False until a set and a usable rectangle have both turned up, and
   * read by the hotspot layer: with no blur to show, the fan's own
   * marker spins instead, so the control still has something to point at.
   */
  const [overlayLive, setOverlayLive] = useState(false);
  // Destructured so the effect depends on two strings rather than on an
  // object literal the space file rebuilds on every render.
  const sheerDir = curtain?.sheerDir;
  const declaredWindow = curtain?.window;
  const declaredWindows = curtain?.windows;
  const overlayDir = overlay?.dir;
  const overlayRect = overlay?.rect;
  const overlayId = overlay?.deviceId;
  const overlayTravel = overlay?.travel ?? "fade";
  const overlaySequence = Boolean(overlay?.sequence) && overlayTravel !== "drop";
  const overlayPinned = overlay?.pinLayers?.join(",") ?? "";
  const closedDir = curtain?.closedDir;
  const curtainId = curtain?.deviceId;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let cancelled = false;
    let renderer: PlateRenderer | null = null;
    let unsubscribe: (() => void) | null = null;
    let observer: ResizeObserver | null = null;
    let onscreen: IntersectionObserver | null = null;
    let onVisible: (() => void) | null = null;
    let frame = 0;

    (async () => {
      let manifest: PlateManifest;
      /** The further sets, in shader order: sheer, shut, then the overlay. */
      let extra: PlateManifest[] = [];
      /** Whether the overlay set was actually there to load. */
      let overlayLoaded = Boolean(overlayDir);
      /** Every set's directory, in shader order. Filled with the manifests. */
      let setDirs: string[] = [dir];
      let hotspotFile: HotspotFile;
      let chosen: PlateTier;
      try {
        /**
         * In shader order: the middle state if there is one, then shut,
         * then the overlay.
         *
         * The overlay is *probed* rather than declared-and-trusted. A
         * space can name a set the render has not produced yet — the
         * office names its fan before the blur exists — and the honest
         * behaviour is to find out, not to hard-code the absence. A 404
         * here simply means no overlay this load.
         */
        const dirs = closedDir ? [...(sheerDir ? [sheerDir] : []), closedDir] : [];
        if (overlayDir) dirs.push(overlayDir);
        setDirs = [dir, ...dirs];
        const [m, h, ...rest] = await Promise.all([
          fetch(`${dir}/manifest.json`).then((r) => r.json() as Promise<PlateManifest>),
          fetch(`${dir}/hotspots.json`).then((r) => r.json() as Promise<HotspotFile>),
          ...dirs.map((d) =>
            fetch(`${d}/manifest.json`)
              .then((r) => (r.ok ? (r.json() as Promise<PlateManifest>) : null))
              .catch(() => null),
          ),
        ]);
        if (cancelled) return;
        manifest = m;
        hotspotFile = h;
        // A covering set that will not load is a broken plate set and is
        // reported below; an overlay that will not load is routine.
        if (overlayDir && rest.length && rest[rest.length - 1] === null) {
          rest.pop();
          setDirs.pop();
          overlayLoaded = false;
        }
        extra = rest.filter((x): x is PlateManifest => x !== null);
        chosen = pickTier(1 + extra.length);
        setTier(chosen);
        setBaseRev(m.rev);
        setHotspots(h);
      } catch (e) {
        if (!cancelled) setFailed(e instanceof Error ? e.message : "plate set would not load");
        return;
      }

      /**
       * Each set's revision, by directory.
       *
       * Per set rather than one for the room: the curtain sets are rendered
       * and replaced independently, so a re-rendered `room_closed` should
       * not throw away the cached `room`. A set with no `rev` maps to
       * undefined and keeps its old URL.
       */
      const revs: Record<string, string | undefined> = {};
      [manifest, ...extra].forEach((m, i) => {
        if (setDirs[i]) revs[setDirs[i]] = m.rev;
      });

      const layers = layersOf(manifest);
      const plateW = chosen === "hd" ? manifest.width : manifest.sd[0];
      const plateH = chosen === "hd" ? manifest.height : manifest.sd[1];

      /**
       * The overlay's rectangle, validated rather than trusted.
       *
       * `rectNamed` rejects anything that cannot contain a pixel, which
       * covers more than absence: the office set shipped `fan_rect` as
       * `[1.1018, 0, 1, 0.2976]` — inverted, and entirely off the right
       * edge of the frame. Compositing into that would show nothing at
       * best, so it counts as not having one.
       */
      const overlayBox = overlayLoaded ? rectNamed(hotspotFile, overlayRect ?? "") : null;
      if (overlayLoaded && !overlayBox) {
        console.warn(
          `plates: ${dir} has no usable "${overlayRect}" rectangle — the overlay set will not be composited`,
        );
        extra.pop();
        setDirs.pop();
        overlayLoaded = false;
      }
      // The hotspot marks the fan itself while there is no blur to show.
      setOverlayLive(overlayLoaded);

      /**
       * A layer the base set has and a later set does not falls back to
       * the base set's own plate.
       *
       * The sampler order comes from the base manifest, so nothing is
       * matched positionally — a set that *renamed* a layer would still
       * be caught, because the name would simply not be found. But a set
       * that does not have one at all is ordinary and should not cost
       * the room its blinds: the office's closed render has no `ow_cove`,
       * a cove inside a dropped ceiling that lowering a blind has no
       * bearing on. Pointing that layer at the base plate in every set
       * makes `mix(a, a, t)` return `a` whatever the position, which is
       * exactly the statement "this circuit does not change".
       */
      /**
       * Layers the overlay set owns outright, in every pass.
       *
       * The passes' shares sum to one at every pixel, so a layer sampled
       * from the same plate in all of them lands at exactly its own
       * weight across the whole frame — which is how the boardroom's
       * projection spills into the room rather than being trapped inside
       * the screen's rectangle.
       */
      const pinnedDir = overlayLoaded ? setDirs[setDirs.length - 1] : null;
      const pinned = new Set(pinnedDir ? (overlayPinned ? overlayPinned.split(",") : []) : []);

      const fallback = extra.map((e) => layers.filter((l) => e.layers[l] === undefined));
      const absent = [...new Set(fallback.flat())];
      if (absent.length) {
        console.warn(
          `plates: ${absent.join(", ")} is missing from a covering set of ${dir} — using the base plate, so it does not change as the covering moves`,
        );
      }

      /**
       * Where the glass is, so a covering can travel across it rather than
       * dissolving over it.
       *
       * Null is a working outcome and often the intended one: a venetian
       * blind lowering and tilting is the whole aperture closing at once,
       * not an edge crossing it, so a plate set with no quad crossfades on
       * purpose. Only a quad that is *present and unusable* is worth
       * saying anything about.
       */
      // The space's own measurement wins where it has one; otherwise the
      // quad the offline renderer projected into the plate set. A space
      // that declares `windows` is glazing that turns a corner: several
      // planes, each with its own homography, one motor driving them.
      const projected = hotspotFile.curtain;
      const spec = declaredWindows?.length
        ? declaredWindows
        : declaredWindow
          ? [declaredWindow]
          : projected?.quads?.length
            ? projected.quads.map((quad) => ({ ...projected, quad }))
            : projected?.quad
              ? [{ ...projected, quad: projected.quad }]
              : [];
      const glass = extra.length
        ? curtainWindows(spec, { width: plateW, height: plateH })
        : [];
      if (extra.length && spec.length && glass.length < spec.length) {
        console.warn(
          `plates: ${dir} declares ${spec.length} curtain quad(s) and ${glass.length} resolved — the rest of the glazing will crossfade rather than travel`,
        );
      }

      try {
        renderer = new PlateRenderer(
          canvas,
          manifest.gamma,
          // A set without a layer borrows the base set's scale with its
          // plate; a pinned layer takes the overlay set's in every pass.
          [manifest, ...extra].map((m) =>
            layers.map((l) =>
              pinned.has(l)
                ? (extra[extra.length - 1].layers[l] ?? manifest.layers[l]).scale
                : (m.layers[l] ?? manifest.layers[l]).scale,
            ),
          ),
          toneCurve(),
          glass,
          overlayBox,
          overlayTravel,
          // The noise gate, per layer, in sampler order.
          layers.map((l) =>
            profileFor(profileName).noiseFloor?.includes(l) ? 1 : 0,
          ),
        );
      } catch (e) {
        if (!cancelled) {
          setFailed(e instanceof Error ? e.message : "WebGL2 unavailable");
          useSim.getState().setStageStatic(true);
        }
        return;
      }

      const profile = profileFor(profileName);
      const exposure = Number(param("exposure")) || profile.exposure;
      const clockIdx = layers.map((l) => isClockDriven(l));

      /** Where the store says each layer should be. */
      const target = emptyWeights(layers.length);
      /** What is actually on screen, which lags `target` for clock layers. */
      const shown = emptyWeights(layers.length);
      /** The tween's start value, for the clock layers only. */
      const from = emptyWeights(layers.length);
      /**
       * The clock layers' last *target*, which is what decides a new tween.
       *
       * Restarting whenever any weight moved looked equivalent and was not:
       * a scene fade changes the circuit weights on every tick, so the clock
       * tween was re-based sixty times a second, `p` never grew past a frame
       * and the window crawled from night to day over far longer than the
       * 1.5 s it was supposed to take. Only a change in where the clock
       * layers are *going* starts a tween.
       */
      const lastClockTarget = emptyWeights(layers.length);
      let tweenStart = 0;
      let tweening = false;
      let dirty = true;

      /**
       * Walk the eased layers toward their target.
       *
       * Only the clock-driven ones: circuit levels and colour temperatures
       * are already being tweened by the scene engine over each scene's own
       * `fadeMs`, and easing them a second time here would both slow the
       * Dinner sequence past its three-second budget and make two different
       * parts of the app disagree about how long a fade is.
       *
       * Returns true while there is still movement left to draw.
       */
      const easeClockLayers = (now: number): boolean => {
        if (!tweening) return false;
        const p = Math.min(1, (now - tweenStart) / CLOCK_EASE_MS);
        const e = easeInOut(p);
        for (let i = 0; i < layers.length; i++) {
          if (!clockIdx[i]) continue;
          for (let c = 0; c < 3; c++) {
            const o = i * 3 + c;
            shown[o] = from[o] + (target[o] - from[o]) * e;
          }
        }
        if (p >= 1) tweening = false;
        // True because something moved this frame, including the frame that
        // lands on the target — returning `tweening` there skipped the draw
        // that put the final value on screen.
        return true;
      };

      /**
       * Thirty, not sixty.
       *
       * A fan is the one thing on this stage that asks for frames when
       * nothing else is happening, and at three revolutions a second the
       * difference between 30 and 60 Hz is not something anybody can see —
       * the blades move about six degrees between frames either way, and
       * the motion blur is already averaging across more than that. Half
       * the draws is half the GPU for a demo that may be running on a
       * laptop beside a presentation.
       */
      const FAN_HZ = 30;

      /**
       * Should the fan be given frames at all right now?
       *
       * True while the atlases are still on their way, too, as long as
       * somebody has asked for speed. Nothing is drawn in that state —
       * there is no sequence to draw from — but the angle keeps
       * advancing, so when the frames land the fan appears already
       * turning at the speed the room asked for instead of starting its
       * spin-up from rest. The rectangle is showing a motion-blurred
       * still until then, which reads as a running fan; stopping it dead
       * and spinning it up again would be the visible jump.
       */
      const fanAwake = () =>
        (Boolean(fanSeq) || (fanLoading && fanMotion.want > 0)) && visible && inView;

      const schedule = () => {
        if (frame) return;
        frame = requestAnimationFrame((now) => {
          frame = 0;
          if (!renderer) return;
          const moved = easeClockLayers(now);
          let spun = false;
          let turning = false;
          if (fanAwake()) {
            const seq = fanSeq;
            // Clamped, because a backgrounded tab hands back one enormous
            // delta on its first frame and the fan would jump a third of a
            // turn rather than resume.
            const dt = fanTick ? Math.min(0.1, (now - fanTick) / 1000) : 0;
            fanTick = now;
            turning = stepFan(fanMotion, dt);
            if (seq && (now - fanDrawn >= 1000 / FAN_HZ - 1 || !turning)) {
              fanDrawn = now;
              renderer.setFanFrame(
                fanFrame(fanMotion, seq.file),
                // `fanTaps`, not an index: a scene moving the fan between
                // speeds tweens the setting through fractions, and the
                // table has four entries.
                fanTaps(fanMotion.want),
                { cols: seq.file.cols, rows: seq.file.rows, frames: seq.file.frames },
              );
              spun = true;
            }
          } else {
            fanTick = 0;
          }
          if (dirty || moved || spun) {
            dirty = false;
            renderer.draw(shown, exposure, curtainPos, overlayMix);
          }
          if (tweening || turning) schedule();
        });
      };

      /**
       * Where the curtain is, 0 drawn back to 1 shut.
       *
       * Outside `target` because it is not a layer weight — it mixes the two
       * plate sets rather than scaling one of them, so it reaches the GPU as
       * its own uniform and has to be watched for change separately.
       */
      /**
       * How many of the sets are *coverings* rather than the overlay.
       *
       * Declared here because everything downstream needs it — which
       * track positions to read, which roles to bind, which sets the
       * opening frame is showing — and it has to exist before the first
       * of those runs.
       */
      const covering = overlayLoaded ? extra.length - 1 : extra.length;

      /**
       * Which layers of each plate set have reached the GPU.
       *
       * A set that is still downloading is not an empty set. Every layer
       * it has not delivered is bound to one black texel — the right
       * placeholder for a layer that *adds* light, and the wrong one for
       * a set that replaces or covers, because those two put the blank
       * on screen instead of leaving it out.
       *
       * The overlay replaces. `mix(base, overlay, f)` with a blank
       * overlay at the 0.85 a medium fan asks for leaves fifteen per cent
       * of the room inside the rectangle, and that is the black box that
       * appeared when a scene switched the fan on before the overlay set
       * had landed: measured on a throttled link, the rect sat at 0.35 to
       * 0.55 of the ceiling beside it for about two and a half seconds.
       * The coverings are the same hazard wearing blinds — a blackout
       * drawn across an unloaded closed set is a black window.
       *
       * So a set composites only once it is whole. Recorded by name
       * rather than tallied, so a retry cannot complete a set twice.
       */
      const landed: Set<string>[] = setDirs.map(() => new Set<string>());
      const setFull = (set: number) => set >= 0 && landed[set].size >= layers.length;
      /** Where each role's plates live in `setDirs`, or -1 for absent. */
      const sheerSet = covering === 2 ? 1 : -1;
      const closedSet = covering >= 1 ? covering : -1;
      const overlaySet = overlayLoaded ? setDirs.length - 1 : -1;

      /**
       * Where the tracks are, and where the shader is allowed to see them.
       *
       * `gated` off gives the shade's real position, which is what the
       * loader prioritises by — the master bedroom opens with its sheer
       * fully drawn, and it has to fetch that set in the first wave or
       * its opening frame is the wrong room. `gated` on is what the
       * shader gets: a track whose plates have not all arrived stays at
       * zero, reading as the covering still being open. A blind that
       * draws a second late is a blind that is late; a blind that draws
       * over a set of blank plates is a hole in the room.
       */
      const trackPositions = (gated = true): [number, number] => {
        if (!curtainId) return [0, 0];
        const st = useSim.getState().states[curtainId] as ShadeState | undefined;
        const clamp = (v: number) => Math.min(Math.max(v / 100, 0), 1);
        // A one-covering window reports no middle track, so its shade's
        // unused `sheer` never reaches the shader as a position.
        return [
          covering === 2 && (!gated || setFull(sheerSet)) ? clamp(st?.sheer ?? 0) : 0,
          covering >= 1 && gated && !setFull(closedSet) ? 0 : clamp(st?.blackout ?? 0),
        ];
      };
      let curtainPos: [number, number] = trackPositions();

      /**
       * How strongly the overlay set shows, from the fan's speed.
       *
       * The client's figures: off, then 0.6, 0.85 and 1.0. A blurred
       * blade at low speed is still a blade, so the lowest setting is
       * more than half rather than a tenth — the thing being signalled is
       * "running", and only then how fast.
       */
      const OVERLAY_BY_SPEED = [0, 0.6, 0.85, 1];
      const overlayStrength = (): number => {
        // `setFull` is the gate on the black box. Until every plate of
        // the overlay set is on the card the overlay does not composite
        // at all, so the rectangle is drawn from the base plates and the
        // fan simply looks still — which is what a room with no overlay
        // rendered shows, and is a picture rather than a hole.
        if (!overlayLoaded || !overlayId || !setFull(overlaySet)) return 0;
        const st = useSim.getState().states[overlayId];
        if (!st) return 0;
        if (overlayTravel === "drop") {
          // A screen's position is how far it has rolled out, 0 to 100.
          return Math.min(Math.max(((st as AvState).screen ?? 0) / 100, 0), 1);
        }
        const fan = st as FanState;
        if (!fan.on) return 0;
        return OVERLAY_BY_SPEED[Math.min(Math.max(fan.speed, 0), 3)] ?? 1;
      };
      let overlayMix = overlayStrength();

      /* ---------------- the fan, when it has a sequence to play -------- */

      /**
       * Fetched after the plates, and before anybody asks.
       *
       * The office's thirteen atlases are 292 KB at SD and 648 KB at HD —
       * less than the five used to cost, because a tile that is mostly
       * unlit ceiling compresses to almost nothing. Small enough that the
       * old on-demand fetch was not buying much and was costing a second
       * of still fan between pressing a scene and the blades moving, so
       * they are now preloaded at idle once the plate set is down (see
       * the end of the loader). Turning the fan on still asks, for the
       * case where somebody is quicker than the idle callback, and
       * `wantFanSeq` only ever fetches once.
       *
       * Thirteen rather than five because the rect has to be *complete*.
       * Any layer missing from the atlas is drawn inside the rectangle
       * from the base plate, which is a still: correct while the plate and
       * frame 0 agree, and a visible step everywhere else. The cove's
       * diagonal run across the ceiling was the one that showed it.
       */
      let fanSeq: FanSeq | null = null;
      let fanSlots: number[] = [];
      let fanAsked = false;
      /** Asked for and not yet settled, either way. */
      let fanLoading = false;
      const fanMotion = newFanMotion();
      let fanTick = 0;
      let fanDrawn = 0;
      let visible = typeof document === "undefined" || !document.hidden;
      let inView = true;

      /** The speed the room is asking for, 0 off to 3 high. */
      const fanSpeed = (): number => {
        if (overlayTravel === "drop" || !overlayId) return 0;
        const st = useSim.getState().states[overlayId] as FanState | undefined;
        if (!st || !st.on) return 0;
        return Math.min(Math.max(st.speed, 0), 3);
      };

      /**
       * Fetch the atlases, once per visit to the room.
       *
       * Nothing here can draw a half-loaded sequence. `loadFanSeq` waits
       * on every atlas decoding before it returns one, `setFanAtlas`
       * fills every slice of the array texture before it raises `uFanOn`,
       * and the shader reads the base plate while that flag is down. The
       * black box was never the atlas; it was the overlay set compositing
       * blank, which `setFull` above now prevents.
       */
      const wantFanSeq = () => {
        if (fanAsked || !overlaySequence || !renderer?.fanCapable) return;
        fanAsked = true;
        fanLoading = true;
        void (async () => {
          try {
            const seq = await loadFanSeq(fanSeqDir(dir), chosen, layers, loadImage);
            // `fanSeqUsable` has already refused a file with no usable rect,
            // so this is the type narrowing and not a second opinion.
            const rect = seq && fanRect(seq.file);
            if (cancelled || !seq || !rect || !renderer) {
              if (seq) for (const im of seq.images) if ("close" in im) im.close();
              return;
            }
            // The tile is the tier's own: the SD atlases are half-size, and
            // the inset and the feather are both counted in texels of
            // whichever grid is actually loaded.
            const [tw, th] = chosen === "hd" ? seq.file.tile : seq.file.tile_sd;
            fanSlots = layers.map((name) => seq.order.indexOf(name));
            const ok = renderer.setFanAtlas(
              seq.images,
              fanSlots,
              { cols: seq.file.cols, rows: seq.file.rows, frames: seq.file.frames },
              { width: tw, height: th },
              rect,
            );
            // The decoded bitmaps have been copied into the array texture and
            // are a few megabytes of nothing from here on.
            for (const im of seq.images) if ("close" in im) im.close();
            if (!ok) return;
            fanMotion.periods = 360 / seq.file.period_deg;
            fanSeq = seq;
            dirty = true;
          } finally {
            fanLoading = false;
            /**
             * `refresh` as well as `schedule`, whichever way it went.
             *
             * On success the composited still is up and has to come down:
             * the fan may have been switched on a moment ago and
             * `overlayStrength` was asked for its share before there was a
             * sequence to replace it. Drawing without recomputing that
             * share puts the atlas and the still on screen together, which
             * is two fans at two angles. On failure this is what parks the
             * loop that was keeping the angle warm.
             */
            if (!cancelled) {
              refresh();
              schedule();
            }
          }
        })();
      };

      const refresh = () => {
        const { space, states, clockMin, daylightMix, daylightTint } = useSim.getState();
        if (!space) return;
        const weightsMoved = computeWeights(
          target,
          layers,
          space,
          states,
          clockMin,
          profile,
          daylightMix,
          daylightTint,
        );
        let curtainMoved = false;
        if (covering && curtainId) {
          // Through `trackPositions` rather than recomputed here, so the
          // readiness gate on the covering sets lives in one place and
          // cannot drift out of step with the position the opening frame
          // was loaded for.
          const next = trackPositions();
          /**
           * Exactly, with no deadband — unlike the layer weights.
           *
           * The weights need one because the simulation never quite sits
           * still: the lux sensor resamples at 10 Hz and the rules nudge
           * levels by fractions, so an exact test redrew a room nobody was
           * touching. A shade position does not do that. It is a tween
           * that stops, and between tweens it is a constant, so an exact
           * test costs nothing and never fires at rest.
           *
           * It also has to be exact. `inOutCubic` decelerates hard, so the
           * frame before a curtain lands is four parts in a million from
           * its target — under any sensible deadband. The last frame, the
           * one that carries the exact 1.0, was therefore being dropped,
           * the shader never saw a fully drawn track, and a closed
           * blackout kept a seam of night sky down the middle of it.
           */
          if (next[0] !== curtainPos[0] || next[1] !== curtainPos[1]) {
            curtainPos = next;
            curtainMoved = true;
          }
        }
        /**
         * The fan, and the still it replaces.
         *
         * Once a sequence is playing the composited still has to go to
         * zero, or the room gets both: the still is a separate render
         * whose blades are somewhere else, which is the double fan the
         * brief rules out. Until then `overlayStrength` carries on exactly
         * as before, which is what keeps the bedroom and the living room
         * working untouched.
         */
        const speed = fanSpeed();
        if (speed > 0) wantFanSeq();
        if (speed !== fanMotion.want) {
          fanMotion.want = speed;
          if (fanSeq) schedule();
        }
        const nextOverlay = fanSeq ? 0 : overlayStrength();
        const overlayMoved = nextOverlay !== overlayMix;
        if (overlayMoved) overlayMix = nextOverlay;
        if (!weightsMoved && !curtainMoved && !overlayMoved) return;

        // Circuits pass straight through; the clock layers start a tween from
        // wherever they currently are, so a scene that moves the clock slides
        // the window instead of cutting it.
        let clockRetargeted = false;
        for (let i = 0; i < layers.length; i++) {
          for (let c = 0; c < 3; c++) {
            const o = i * 3 + c;
            if (!clockIdx[i]) {
              shown[o] = target[o];
            } else if (Math.abs(lastClockTarget[o] - target[o]) > 1e-6) {
              lastClockTarget[o] = target[o];
              clockRetargeted = true;
            }
          }
        }
        if (clockRetargeted) {
          from.set(shown);
          tweenStart = performance.now();
          tweening = true;
        }
        dirty = true;
        schedule();
      };

      /**
       * Size the drawing buffer to the box, capped at the plate.
       *
       * Rendering more pixels than the plate has cannot add detail, it only
       * magnifies the same texels through a bigger framebuffer.
       */
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.max(1, Math.min(Math.round(container.clientWidth * dpr), plateW));
        const h = Math.max(1, Math.min(Math.round(container.clientHeight * dpr), plateH));
        if (renderer?.resize(w, h)) {
          dirty = true;
          schedule();
        }
      };
      resize();
      observer = new ResizeObserver(resize);
      observer.observe(container);

      /**
       * Stop spending frames on a fan nobody is looking at.
       *
       * Two ways to not be looking at it: the tab is in the background,
       * which `visibilitychange` covers, and the stage has been scrolled
       * off, which it does not. Both park the loop rather than the fan —
       * `fanMotion` keeps its angle, so coming back resumes mid-turn
       * instead of snapping to frame 0.
       */
      onVisible = () => {
        visible = !document.hidden;
        if (visible) {
          fanTick = 0;
          schedule();
        }
      };
      document.addEventListener("visibilitychange", onVisible);
      onscreen = new IntersectionObserver(
        (entries) => {
          const next = entries.some((e) => e.isIntersecting);
          if (next === inView) return;
          inView = next;
          if (inView) {
            fanTick = 0;
            schedule();
          }
        },
        { threshold: 0 },
      );
      onscreen.observe(container);

      const { states, clockMin } = useSim.getState();
      const { needed } = loadOrder(layers, states, clockMin);

      refresh();
      // The first frame has nothing to slide from, so land it rather than
      // tween it up from black.
      shown.set(target);
      lastClockTarget.set(target);
      tweening = false;
      unsubscribe = useSim.subscribe(refresh);

      const fetchLayer = async (layer: string, set: number) => {
        try {
          // A pinned layer always comes from the overlay set; otherwise
          // set 0 is the base, and any later set missing a layer borrows it.
          const from = pinned.has(layer)
            ? pinnedDir!
            : set > 0 && fallback[set - 1]?.includes(layer)
              ? setDirs[0]
              : setDirs[set];
          const image = await loadImage(plateUrl(from, chosen, layer, revs[from]));
          if (cancelled || !renderer) return;
          renderer.setLayer(layers.indexOf(layer), image, set);
          if ("close" in image) image.close();
          dirty = true;
          schedule();
        } catch (e) {
          // One missing plate is a dark circuit, not a dead room.
          console.error(e);
        } finally {
          /**
           * Marked whether it arrived or threw.
           *
           * The question `setFull` is asking is "is anything still on its
           * way", not "is every plate perfect" — a layer that 404s is
           * never going to arrive, and counting only successes would mean
           * one bad file in the overlay set stopped the fan compositing
           * for the life of the page. It has already been logged above.
           */
          if (!cancelled) {
            landed[set].add(layer);
            if (landed[set].size === layers.length) {
              // The set has just become usable: the overlay or a track
              // that was being held at zero can take its real value now.
              refresh();
              schedule();
            }
          }
        }
      };

      /**
       * Which plate sets the opening frame is actually showing.
       *
       * A curtain sits at one end or the other almost always, and the set at
       * the other end contributes nothing until it moves — so with the
       * curtain open the whole closed set is second-wave, and with it shut
       * the whole open set is. Only a scene that opens on sheer needs both
       * before the room can be shown.
       */
      // Ungated: `curtainPos` is held at zero until the covering sets
      // land, and prioritising by that would send every room to fetch the
      // open set first — including the one that opens on sheer, which
      // would then show the wrong room until its own set turned up.
      const [sheerNow, blackoutNow] = trackPositions(false);
      const first: (() => Promise<void>)[] = [];
      const later: (() => Promise<void>)[] = [];
      // The same test `draw` uses to decide which sets contribute, so the
      // first wave is exactly the plates the opening frame will sample.
      const byRole = [
        sheerNow < 1 && blackoutNow < 1,
        sheerNow > 0 && blackoutNow < 1,
        blackoutNow > 0,
        true,
      ];
      const roles = covering === 2 ? [0, 1, 2] : covering === 1 ? [0, 2] : [0];
      if (overlayLoaded) roles.push(3);
      const showing = roles.map((r) => byRole[r]);
      for (let set = 0; set < showing.length; set++) {
        for (const layer of layers) {
          const urgent = showing[set] && needed.includes(layer);
          (urgent ? first : later).push(() => fetchLayer(layer, set));
        }
      }
      // Two waves, each in parallel. Over HTTP/2 the expensive part of a
      // small file is the round trip, so awaiting thirteen in a row turns one
      // 300 ms penalty into thirteen.
      await Promise.all(first.map((run) => run()));
      if (cancelled) return;
      setReady(true);
      await Promise.all(later.map((run) => run()));
      if (cancelled) return;
      /**
       * Then go and get the fan's frames, before anybody asks for them.
       *
       * They used to be fetched on the first press of a switch, which
       * put a second of downloading between the ask and the blades
       * moving — and on a slow link that second is the whole of a scene
       * change. Six hundred and fifty kilobytes at HD is small beside
       * the plate set that has just finished landing, and this runs
       * after it rather than beside it, so first paint is untouched.
       *
       * Only a room that declares `sequence` gets here at all, so the
       * ten rooms without one still fetch nothing. `wantFanSeq` is
       * idempotent, so a switch pressed in the meantime does not start a
       * second fetch — it finds this one already running.
       */
      if (overlaySequence) {
        const soon = (fn: () => void) =>
          typeof requestIdleCallback === "function"
            ? requestIdleCallback(fn, { timeout: 3000 })
            : setTimeout(fn, 1000);
        soon(() => {
          if (!cancelled) wantFanSeq();
        });
      }
    })();

    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      onscreen?.disconnect();
      if (onVisible) document.removeEventListener("visibilitychange", onVisible);
      unsubscribe?.();
      // Before dispose, which would take the atlas with it anyway — but
      // only this one says so, and it is the line somebody will look for.
      renderer?.releaseFanAtlas();
      // Drops the thirteen textures, the program and the context. Without
      // this, leaving and re-entering the room leaks a plate set each time,
      // which on the HD tier is about 130 MB a visit.
      renderer?.dispose();
      useSim.getState().setStageStatic(false);
    };
  }, [dir, profileName, sheerDir, closedDir, curtainId, declaredWindow, declaredWindows, overlayDir, overlayRect, overlayId, overlayTravel, overlayPinned, overlaySequence]);

  const space = useSim((s) => s.space);
  const select = useSim((s) => s.select);
  const hoveredDeviceId = useSim((s) => s.hoveredDeviceId);
  const selectionId = useSim((s) => s.selectionId);
  const setSelection = useSim((s) => s.setSelection);
  /**
   * Markers appear with the Controls tab, and not otherwise.
   *
   * An earlier version revealed them whenever the pointer crossed the stage,
   * which meant they turned up in screenshots and in screen-shares the
   * moment anyone moved the mouse — on the one surface in this demo that is
   * meant to look like a photograph. Now they belong to the Controls tab,
   * where someone is already looking at a list of circuit names and wants to
   * know which part of the room each one is. The single exception is a row
   * being hovered: that marker shows wherever you are, because pointing at
   * one control and lighting one spot is unambiguous in a way eight spots
   * are not.
   */
  const showHotspots = controlsOpen;
  const states = useSim((s) => s.states);
  const overlaySpinnerId = overlay?.deviceId;
  const sequence = useSim((s) => s.sequence);
  const fireMomentary = useSim((s) => s.fireMomentary);
  const applyScene = useSim((s) => s.applyScene);
  const momentaryId = space?.momentary?.deviceId;
  const cameraId = space?.avPanel?.cameraId;
  /**
   * The television's glass, and whether anything is on it.
   *
   * Both null unless the space opted into the `screen` cue *and* the set
   * projected a usable `tv_rect` — `rectNamed` rejects a rectangle that
   * cannot contain a pixel, so a re-render that loses the screen falls
   * back to showing the glass as it was path-traced rather than to
   * painting a gradient over the middle of the room.
   */
  const screenRect = cues?.includes("screen")
    ? rectNamed(hotspots, screenRectName)
    : null;
  const screenDeviceId =
    screenDeviceIdProp ?? space?.plates?.hotspotAliases?.tv?.deviceId;
  const screenState = screenDeviceId
    ? (states[screenDeviceId] as AvState | undefined)
    : undefined;
  const screenOn = Boolean(screenState?.on);
  /**
   * What the picture is, which the room's own source decides.
   *
   * A space can still name a fixed `screenArt` — the boardroom is always
   * a call, whatever its transport claims — but where the source is a
   * service the picture follows it, so switching the den to the console
   * puts a controller on the screen without a second place to edit.
   */
  const screenService = screenServiceForSource(screenState?.source) ?? screenArt;
  /**
   * How much of the television a descending projection screen has taken.
   *
   * The call is a DOM layer over the canvas, so it knew nothing about the
   * fabric coming down in front of it and carried on painting straight
   * through — the client saw the call sitting on top of a screen that was
   * meant to be hiding it. The plates get this right on their own; only
   * the one element that is not photometry had to be told.
   *
   * Returns the share of the panel, from the top, that is covered. The
   * screen owns every row above its travelling line, so the visible part
   * of the television is whatever is below it.
   */
  const overlayDropRect =
    overlay?.travel === "drop" ? rectNamed(hotspots, overlay.rect ?? "") : null;
  const overlayDropPos = overlay?.deviceId
    ? Math.min(
        Math.max(((states[overlay.deviceId] as AvState | undefined)?.screen ?? 0) / 100, 0),
        1,
      )
    : 0;
  /**
   * Whether the picture belongs *to* the descending screen rather than
   * behind it.
   *
   * A room naming the overlay's own rectangle as its screen is a room
   * whose picture arrives on the fabric — the den. There the image is not
   * something the screen hides, it is the only reason the screen came
   * down, and it has to appear row by row as the fabric does. A room that
   * names a different rectangle is a television with a screen descending
   * in front of it, which is the boardroom's case and the opposite one.
   */
  const screenIsProjection =
    overlay?.travel === "drop" && (overlay.rect ?? "") === screenRectName;
  let tvCovered = 0;
  if (!screenIsProjection && screenRect && overlayDropRect && overlayDropPos > 0) {
    const overlaps =
      overlayDropRect[0] < screenRect[2] && overlayDropRect[2] > screenRect[0];
    if (overlaps) {
      const line =
        overlayDropRect[1] + (overlayDropRect[3] - overlayDropRect[1]) * overlayDropPos;
      const span = screenRect[3] - screenRect[1];
      tvCovered = Math.min(Math.max((line - screenRect[1]) / (span || 1), 0), 1);
    }
  }
  /** How much of the fabric is down, and so how much picture there is. */
  const screenRevealed = screenIsProjection ? overlayDropPos : 1;

  return (
    <div ref={containerRef} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="h-full w-full"
        style={{ opacity: ready && !failed ? 1 : 0, transition: "opacity 400ms ease-out" }}
      />

      {/* The still, holding the frame until the scene's own layers land. */}
      {tier && (
        <img
          src={stillUrl(dir, tier, baseRev)}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          style={{ opacity: ready && !failed ? 0 : 1, transition: "opacity 400ms ease-out" }}
        />
      )}

      {failed && <Fallback reason={failed} />}

      {/**
        * Two things the plates cannot show, drawn over them.
        *
        * A television's own screen and the air moving out of a diffuser
        * are states no lighting circuit was rendered for — there is no
        * plate with the TV awake and none with the air conditioning
        * running. They are small, soft and positioned from the same
        * hotspots the markers use, so they sit on the object rather
        * than near it, and they are the only part of this stage that is
        * not photometry.
        */}
      {ready && !failed && hotspots && space &&
        (["tv", "hvac"] as const).map((key) => {
          const wanted = key === "tv" ? "tv" : "airflow";
          if (!cues?.includes(wanted)) return null;
          const point = hotspots.points[key];
          if (!point?.visible) return null;
          const id = space.plates?.hotspotAliases?.[key]?.deviceId;
          const st = id ? states[id] : undefined;
          const on =
            key === "tv"
              ? Boolean((st as AvState | undefined)?.on)
              : Boolean((st as ClimateState | undefined)?.on);
          if (!on) return null;
          const screen = key === "tv";
          return (
            <span
              key={key}
              aria-hidden
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${clampEdge(point.u) * 100}%`,
                top: `${clampEdge(point.v) * 100}%`,
                width: screen ? "17%" : "13%",
                height: screen ? "13%" : "7%",
                background: screen
                  ? "radial-gradient(ellipse at center, rgba(130,180,255,0.30), rgba(130,180,255,0.10) 55%, transparent 75%)"
                  : "linear-gradient(180deg, rgba(190,225,255,0.16), transparent 80%)",
                filter: screen ? "blur(10px)" : "blur(7px)",
                animation: screen ? undefined : "pulse 3.2s ease-in-out infinite",
              }}
            />
          );
        })}

      {/**
        * The same job again, for a set that projected the glass.
        *
        * `tv` above is a soft glow centred on a point, which is all a
        * set without a rectangle can honestly do. `screen` is for a set
        * that projected `tv_rect`: the picture is clipped to the actual
        * panel, so its edge is the edge of the television rather than a
        * blurred ellipse near it, and the spill is drawn separately
        * below because a screen lights the floor in front of it and not
        * the wall it is hung on.
        *
        * Two slow animations on different periods — a pan and a hue
        * drift — because a loop a client can count is worse than a
        * still frame. Neither is photometry and neither pretends to be;
        * they are the one object in this room that no plate was
        * rendered for.
        */}
      {ready && !failed && screenRect && screenOn && screenRevealed > 0 && (
        <>
          <span
            aria-hidden
            className="pointer-events-none absolute overflow-hidden"
            style={{
              left: `${screenRect[0] * 100}%`,
              top: `${screenRect[1] * 100}%`,
              width: `${(screenRect[2] - screenRect[0]) * 100}%`,
              height: `${(screenRect[3] - screenRect[1]) * 100}%`,
              opacity: 0.85,
              // Two opposite clips, and which one applies is which side of
              // the fabric the picture is on. A television behind a
              // descending screen loses its rows from the top as the
              // screen covers them; a picture *on* that screen gains its
              // rows from the top as the screen unrolls. Getting these the
              // wrong way round is how a call ends up shining through the
              // thing that is meant to be hiding it.
              clipPath: screenIsProjection
                ? screenRevealed < 1
                  ? `inset(0 0 ${(1 - screenRevealed) * 100}% 0)`
                  : undefined
                : tvCovered > 0
                  ? `inset(${tvCovered * 100}% 0 0 0)`
                  : undefined,
              animation:
                screenService === "ambient"
                  ? "screen-tone 17s ease-in-out infinite"
                  : undefined,
            }}
          >
            {screenService === "videocall" ? (
              <VideoCallScreen />
            ) : screenService === "ambient" ? (
              <span
                aria-hidden
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(120% 90% at 28% 30%, #74d8ff 0%, #2f84dc 38%, #10306c 72%, #06142e 100%)",
                  animation: "screen-drift 23s ease-in-out infinite",
                }}
              />
            ) : (
              <ServiceScreen variant={screenService} />
            )}
          </span>
          <span
            aria-hidden
            className="pointer-events-none absolute"
            style={{
              left: `${(screenRect[0] - (screenRect[2] - screenRect[0]) * 0.8) * 100}%`,
              top: `${screenRect[3] * 100}%`,
              width: `${(screenRect[2] - screenRect[0]) * 2.6 * 100}%`,
              height: `${(screenRect[3] - screenRect[1]) * 1.7 * 100}%`,
              background:
                "radial-gradient(ellipse at top center, rgba(120,180,255,0.22), rgba(120,180,255,0.07) 45%, transparent 72%)",
              filter: "blur(12px)",
              // The spill goes with the picture that casts it — growing as
              // a projection screen unrolls, fading as a drop screen hides
              // a television.
              opacity: screenIsProjection ? screenRevealed : 1 - tvCovered,
            }}
          />
        </>
      )}

      {ready && !failed && hotspots && space && (
        <div className="pointer-events-none absolute inset-0">
          {Object.entries(markerPoints(hotspots, space)).map(([pointId, raw]) => {
            // A point of interest resolves to the circuit that lights it,
            // and keeps its own name for the tooltip.
            const alias = space.plates?.hotspotAliases?.[pointId];
            // A hand-measured position overrides the projected one, and
            // says by its presence that the point is in frame.
            const point = alias?.at ? { ...raw, ...alias.at, visible: true } : raw;
            if (!point.visible) return null;
            const deviceId = alias?.deviceId ?? pointId;
            const device = space.devices.find((d) => d.id === deviceId);
            if (!device) return null;
            const caption = alias?.label ?? device.name;
            const option = space.selection?.options.find(
              (o) => o.deviceId === deviceId,
            );
            const chosen =
              Boolean(option) &&
              (selectionId ?? space.selection?.defaultDeviceId) === deviceId;
            /**
             * A circuit marker belongs to the Controls tab; a selectable
             * thing is always there.
             *
             * The rule for circuits has not changed — markers over a
             * photograph read as dirt, and they turned up in every
             * screen-share the moment the mouse crossed the room. But a
             * space that declares a selection is a space where picking the
             * subject is the point, and a car you cannot click until you
             * have found the right tab is not clickable. So the six
             * vehicles sit there quietly, and the chosen one wears its name.
             */
            const vehicle = Boolean(option);
            /**
             * A fan with no blur to show marks itself instead.
             *
             * The overlay set is what makes the blades move, and until it
             * exists the control has nothing to point at — so the marker
             * spins, stays visible while the fan runs, and goes back to
             * being an ordinary hotspot the moment the real composite
             * takes over.
             */
            const spinning =
              !overlayLive &&
              deviceId === overlaySpinnerId &&
              Boolean((states[deviceId] as FanState | undefined)?.on);
            /**
             * Speakers with something coming out of them.
             *
             * Read off the DEVICE, not off the audio: a scene that turns
             * the music on has turned the music on whether or not this
             * browser is allowed to make a sound, and the room saying
             * otherwise is the complaint this marker exists to answer.
             * `useAmbientPad` only ever starts after a gesture, so on a
             * laptop nobody has clicked yet the bars are the only thing
             * reporting the truth.
             *
             * Keyed on the MARKER, not on the shape of the device behind
             * it. `hasScreen` looked like the discriminator and is wrong
             * both ways round: the boardroom's AV system and the den's
             * both carry a screen and a pair of speakers on one device,
             * so a screen test takes the bars off the two rooms that
             * already had a speakers marker - while the boardroom's
             * conference camera, two televisions and a media player all
             * declare no screen and would have grown bars they have no
             * business with, the camera stacking them under its own red
             * dot. `speakers` and `music` are what the renderer names the
             * room's audio, and a marker for the room's audio is exactly
             * the thing this belongs on.
             *
             * Volume zero draws nothing. A system that is on with the
             * level at the bottom has nothing coming out of it, and bars
             * over silence are the same lie in the other direction.
             */
            const audio = pointId === "speakers" || pointId === "music";
            const sound = audio ? (states[deviceId] as AvState | undefined) : undefined;
            const playing =
              device.kind === "av" && Boolean(sound?.on) && (sound?.volume ?? 0) > 0;
            /** A conference camera that is running says so on the wall. */
            const live =
              Boolean(cameraId) &&
              deviceId === cameraId &&
              Boolean((states[deviceId] as AvState | undefined)?.on);
            /** The circuit the running demonstration is narrating. */
            const pulsing = Boolean(sequence?.deviceIds?.includes(deviceId));
            const shown =
              showHotspots ||
              hoveredDeviceId === deviceId ||
              vehicle ||
              spinning ||
              live ||
              playing ||
              pulsing;
            return (
              <button
                key={pointId}
                type="button"
                tabIndex={shown ? 0 : -1}
                onClick={() => {
                  select(deviceId);
                  if (option) setSelection(deviceId);
                  // The wardrobe marker in the room *is* the door contact,
                  // so tapping it is the same event the panel's button is.
                  if (deviceId === momentaryId) fireMomentary();
                  // A marker that names a use of the room rather than a
                  // fitting recalls the scene for that use — the den's
                  // desk is "set the room up to work at this".
                  if (alias?.sceneId) applyScene(alias.sceneId);
                }}
                aria-pressed={option ? chosen : undefined}
                aria-label={
                  option ? `Select ${option.name}` : `Show ${caption} controls`
                }
                className="group absolute -translate-x-1/2 -translate-y-1/2 p-2.5 transition-opacity duration-200"
                style={{
                  left: `${clampEdge(point.u) * 100}%`,
                  top: `${clampEdge(point.v) * 100}%`,
                  opacity: shown ? 1 : 0,
                  pointerEvents: shown ? "auto" : "none",
                }}
              >
                {spinning && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border border-brand-300/70 border-t-transparent"
                    style={{ animationDuration: "0.6s" }}
                  />
                )}
                {pulsing && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full bg-brand-300/40"
                  />
                )}
                {playing && <SoundWaves volume={sound?.volume ?? 0} />}
                {live && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-pulse rounded-full bg-red-500/50"
                  />
                )}
                {/* No dot while the rings are running.
                    Once the ceiling actually has a grille in it, the grille
                    IS the source and the dot is a brass disc sitting on top
                    of the thing it is pointing at - the fitting is 36x13 px
                    at 1920 and the dot covers its middle. The rings say
                    where the speaker is and what it is doing; the dot comes
                    back on hover, where it is the thing being pointed at. */}
                <span
                  className={`block rounded-full ring-1 ring-black/50 transition group-hover:scale-125 group-hover:bg-brand-300 ${
                    playing && hoveredDeviceId !== deviceId
                      ? "h-0 w-0 opacity-0 group-hover:h-2 group-hover:w-2 group-hover:opacity-100"
                      : chosen
                      ? "h-2.5 w-2.5 bg-brand-300 ring-2 ring-brand-300/40"
                      : hoveredDeviceId === deviceId
                        ? "h-2 w-2 scale-150 bg-brand-300"
                        : live
                        ? "h-2.5 w-2.5 bg-red-500 ring-2 ring-red-500/40"
                        : vehicle
                          ? "h-2 w-2 bg-white/45"
                          : "h-2 w-2 bg-brand-400/80"
                  }`}
                />
                <span
                  className={`pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded bg-black/80 px-1.5 py-0.5 text-[10px] transition group-hover:opacity-100 group-focus-visible:opacity-100 ${
                    // Explicit white and an explicit brand tint, not shell
                    // tokens: this chip draws its OWN dark background over
                    // the photograph, so it does not follow the chrome.
                    chosen
                      ? "text-brand-300 opacity-100"
                      : "text-white opacity-0"
                  }`}
                >
                  {option ? option.name : caption}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * No WebGL2, so the room is a photograph.
 *
 * The brief's fallback was a 2D-canvas composite with `lighter` and
 * `multiply`, and it does not survive this encoding: the plates carry a
 * gamma-5 curve that has to be undone per channel before the layers can be
 * summed, and `globalCompositeOperation` has no exponent. In `ImageData` that
 * is thirteen layers of 518 400 pixels per redraw, some hundreds of
 * milliseconds a frame, which is not a fallback but a slower way to fail.
 *
 * So the honest degradation is the still: the room, correct, not live. The
 * keypad, the app, the scenes, the energy figures and the rules keep working.
 */
function Fallback({ reason }: { reason: string }) {
  useEffect(() => {
    console.warn(`plates: falling back to the still — ${reason}`);
  }, [reason]);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3">
      <p className="text-xs text-white/70">
        Static view — this device has no WebGL2, so the room cannot change.
        Scenes are disabled; the keypad, schedules and energy figures still run.
      </p>
    </div>
  );
}
