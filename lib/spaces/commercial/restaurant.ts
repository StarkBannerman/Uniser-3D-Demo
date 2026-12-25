import type { Space } from "@/lib/sim/types";

/**
 * A hotel restaurant, built to the client's sheet.
 *
 * The sheet names eight lighting layers and eight scenes, and the eight layers
 * are the reason this room is worth demonstrating at all: a dining room is the
 * one commercial space where the lighting *is* the product. An office is
 * judged on whether you can read; a restaurant is judged on whether the room
 * made the evening feel like an occasion, and that judgement is made in the
 * first ten seconds, before anybody has tasted anything.
 *
 * Two of the eight look like duplicates and are not. "General Ambient" is the
 * lux layer — recessed heads over the floor, there so people can see their
 * plates and staff can work. "Tunable White" is the track, and its job is
 * colour rather than quantity: it is the layer that takes the room from a
 * 3000 K lunch to a 2700 K dinner service. Running them as one circuit is the
 * usual value-engineering cut, and it is why value-engineered restaurants only
 * ever have one atmosphere.
 *
 * Grouped with the lobby and the showroom under the door titled
 * "Commercial", which is the `hospitality` segment — the `commercial`
 * segment is the one behind the Office door, and a dining room listed
 * beside a boardroom reads as a filing error rather than as a range.
 */

/** 15 x 22 m of dining floor, a single tall volume down one glazed side. */
const AREA = 330;

export const restaurant: Space = {
  id: "restaurant",
  name: "Hotel Restaurant",
  segment: "hospitality",
  category: "Commercial",
  blurb:
    "A 330 m² hotel restaurant, path-traced offline and relit live — eight separately controlled lighting layers across the dining floor, a bar and wine wall, a pendant cluster and a glazed façade, with music, climate, occupancy and daylight response, and the eight scenes a restaurant runs through from breakfast to the last table.",
  renderer: "plates",
  plates: {
    dir: "/plates/restaurant",
    profile: "restaurant",
    hotspotAliases: {
        /**
         * Projected, at last. This used to be a point picked off the still
         * by hand, with a note saying to re-measure it "once real grilles
         * are modelled" - v9 models them, so the build now projects the
         * grille nearest the camera that lands in frame and this is its
         * answer. It moved 15 points in u and 9 in v, which is the
         * distance between clear plaster and an actual speaker.
         */
      speakers: {
        deviceId: "rs-music",
        label: "Ceiling speakers",
        at: { u: 0.304, v: 0.2323 },
      },
    },
  },

  keypad: {
    layout: "grid",
    finish: "brass",
    scenes: ["lunch", "dinner", "fine-dining", "party"],
  },

  zones: [{ id: "rs-main", name: "Dining Room", areaM2: AREA }],

  /* ---------------------------------------------------------------- */
  /* Devices — the eight layers on the sheet, plus what drives them    */
  /* ---------------------------------------------------------------- */

  devices: [
    {
      id: "rs-general",
      kind: "light",
      name: "General Ambient",
      zoneId: "rs-main",
      productId: "proplus-downlight",
      subsystem: "lighting",
      pitch:
        "Forty-four recessed heads on a uniform grid across the dining floor, tunable 2700 K to 3000 K. The only layer in the room whose job is lux rather than atmosphere, which is why dinner service keeps it under a tenth and Fine Dining switches it off outright — and why the two scenes that run it hardest, Private Event and Cleaning, are the two where the room has stopped being a dining room.",
      dimmable: true,
      /**
       * 3000 K, which is the client's standard range rather than his area
       * range.
       *
       * His CCT-by-circuit sheet gave this room an area range of 2700-4000 K
       * and a standard of 2700-3000 K, and the slider was built to the first
       * of those. Looking at the result he asked for the second: "adjust the
       * lighting CCT to 2700 K-3000 K instead of the current higher
       * temperature". That also retires his own Cleaning preset of 3500 K,
       * which was the only one of his presets above the standard — worth
       * knowing, because it is his number being overridden by his note.
       */
      tunable: { minK: 2700, maxK: 3000 },
      /**
       * 44, up from 42, because v9 lays the downlight grid uniformly.
       * Three of v8's exception rules came out - no heads on the bar
       * strip, none within 600 mm of a wall, one centred head per pier -
       * and twenty of the forty-four now sit on the bar strip that was
       * bare when the client marked it up.
       */
      fixtures: 44,
      wattsEach: 12,
      lumensEach: 1200,
      baselineWattsEach: 50,
      glow: [],
    },
    {
      id: "rs-tunable",
      kind: "light",
      name: "Tunable White",
      zoneId: "rs-main",
      productId: "magneto-track",
      subsystem: "lighting",
      pitch:
        "Thirty-four track heads on six runs, driven here across 2700 K to 3000 K. This is the layer that makes one room serve breakfast and then serve dinner: same fixtures, same positions, and a colour temperature shift that does more to change the hour than any amount of dimming.",
      dimmable: true,
      tunable: { minK: 2700, maxK: 3000 },
      fixtures: 34,
      wattsEach: 11,
      lumensEach: 900,
      baselineWattsEach: 50,
      glow: [],
    },
    {
      id: "rs-cove",
      kind: "light",
      name: "Cove",
      zoneId: "rs-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      pitch:
        "Seventy-four metres of concealed run in the dropped ceiling. The light whose source a guest never finds, and the reason a flat soffit reads as a designed ceiling rather than a lid — it is doing most of the work in every photograph of this room.",
      dimmable: true,
      /**
       * 3000 K, which is where a cove normally stops anyway.
       *
       * This reached 4000 K for a while, on the argument that a room serving
       * breakfast against a wall of glass needs its ceiling to agree with the
       * window rather than argue with it. The client has since asked for the
       * whole room inside 2700-3000 K, and 3000 K is the ordinary cap for a
       * cove — it is a warmth device. Day and Lunch sit at the top of the
       * range instead of above it.
       */
      tunable: { minK: 2700, maxK: 3000 },
      /**
       * Eighteen is the ceiling for this circuit in every scene but
       * Cleaning, and it is a measurement rather than a preference.
       *
       * The cove extrusion is the brightest object in frame, and past a
       * point its red channel rails. Measured on a mask of the lit line,
       * with this circuit alone: 0.5% of the line saturated at level 20,
       * 95% at 25, 100% at 30 and at everything above it. The line never
       * reaches pure white — AgX holds its luminance at about 0.92 and
       * the warm tint keeps blue off maximum — but once red is pinned the
       * strip stops responding to level at all. It is the same flat cream
       * band at 30 as at 90, and that flatness is what "the cove is
       * washed out" describes.
       *
       * In a scene the other circuits land on the line too, so the
       * threshold comes down: 18 is where Evening, Dinner, Fine Dining,
       * Private Event and Lunch all measure zero saturated pixels on it.
       * The brightness those scenes need comes from the circuits that are
       * not sitting on a rail. Cleaning runs it at 50 and blows the whole
       * line, which is the one place that is wanted — it is the visual
       * tell that the room has gone over to working light.
       */
      fixtures: 74, // metres of run
      wattsEach: 9,
      lumensEach: 950,
      glow: [],
    },
    {
      id: "rs-pendant",
      kind: "light",
      name: "Decorative Pendants",
      zoneId: "rs-main",
      productId: "pipeline-pendant",
      subsystem: "lighting",
      pitch:
        "Eighteen smoked-glass globes on staggered drops over the centre of the floor. Statement lighting is not an illumination layer and should never be asked to be one — these are dim, they are warm, and they are the thing a guest photographs.",
      dimmable: true,
      /**
       * Capped at 2900 K, deliberately narrow.
       *
       * A decorative filament above 3000 K stops looking like a filament and
       * starts looking like a lamp somebody fitted wrongly, so the range was
       * always narrow. The client's sheet closes it completely: `rs_pendant`
       * is Fixed 2700 K. No `tunable` key, so the panel shows a dimmer and
       * no colour slider, which is what a smoked-glass globe actually is.
       *
       * Nothing changes on screen. The layer is in `neutralLayers` in the
       * plate profile - the amber is a property of the glass, baked into
       * the plate - so its CCT never reached the renderer anyway.
       */
      fixtures: 18,
      wattsEach: 6,
      lumensEach: 280,
      glow: [],
    },
    {
      id: "rs-arch",
      kind: "light",
      name: "Architectural",
      zoneId: "rs-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      pitch:
        "Grazing runs up the stone columns and along the timber fins of the ceiling raft. Light aimed at a material rather than at a surface — it is what makes stone read as stone across a dining room instead of as a grey rectangle.",
      dimmable: true,
      /**
       * Fixed 3000 K on the client's sheet, so the range is gone and
       * `fixedTint` in the plate profile pins the white instead - without
       * that pin a dimmer-only circuit falls through to the engine's
       * generic 3000 K seed, which lands in the same place by accident
       * rather than on purpose.
       *
       * It stays in `rgbwLayers`. Fixed white and RGBW are not in conflict:
       * the sheet fixes where the white dies sit, and the colour dies are
       * still there for the scenes that drive them off `rs-rgb`.
       */
      fixtures: 22,
      wattsEach: 8,
      lumensEach: 620,
      glow: [],
    },
    {
      id: "rs-feature",
      kind: "light",
      name: "Feature",
      zoneId: "rs-main",
      productId: "magneto-track",
      subsystem: "lighting",
      pitch:
        "The bar back, the wine wall and the art panel by the entrance. A restaurant's feature lighting is a revenue layer, not a decorative one: a lit wine wall sells wine, and a dark one is storage.",
      dimmable: true,
      tunable: { minK: 2700, maxK: 3000 },
      fixtures: 16,
      wattsEach: 9,
      lumensEach: 700,
      glow: [],
    },
    {
      id: "rs-table",
      kind: "light",
      name: "Table / Accent",
      zoneId: "rs-main",
      productId: "pipeline-pendant",
      subsystem: "lighting",
      pitch:
        "A cordless shaded lamp on every table, plus tight narrow-beam heads centred on each top. The pool of light on a tablecloth is the single most recognisable thing in fine dining, and it is the layer guests mean when they say a room felt intimate.",
      dimmable: true,
      /**
       * 2700-3000 K, where this used to be 1900-2700 K.
       *
       * The client's sheet moved this circuit from fixed to tunable and put
       * its floor where the old ceiling was. His note on the row is "prefer
       * 2700 K for intimate dining; ensure suitable CRI for food
       * presentation", so every scene still sits at 2700 - the range is
       * headroom for a daytime service, not a new look. The top came down
       * from 4000 K with the rest of the room.
       */
      tunable: { minK: 2700, maxK: 3000 },
      fixtures: 26,
      wattsEach: 4,
      lumensEach: 180,
      glow: [],
    },
    {
      id: "rs-shelf",
      kind: "light",
      name: "Shelf Lighting",
      zoneId: "rs-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      /**
       * Split out of `rs-feature` in the v8 re-render.
       *
       * Both bottle displays, the back bar shelf and the full-height wine
       * wall. It used to ride on the feature circuit, which meant the only
       * way to light the wall graphic was to light four hundred bottles
       * with it. They are different jobs on different hours — the wine
       * wall is the thing a guest photographs, and it should still be lit
       * when the room has gone down for dinner.
       *
       * Dim only, fixed 3000 K: a shelf strip behind glass is specified
       * once and never tuned, and a bottle display that drifts warm looks
       * like a fridge that has lost its light.
       */
      dimmable: true,
      fixtures: 30,
      wattsEach: 4,
      lumensEach: 260,
      glow: [],
    },
    {
      id: "rs-rgb",
      kind: "light",
      name: "RGB",
      zoneId: "rs-main",
      productId: "flexi-delta-rgb",
      subsystem: "lighting",
      pitch:
        "Colour-changing runs behind the planters and up the window piers, off for every normal service. This is the layer that lets a dining room be sold twice — the same floor at eight o'clock on a Tuesday and at eleven on a Saturday, with nothing rebuilt in between.",
      dimmable: true,
      /**
       * The white band only. The sheet's row reads "RGB + tunable white,
       * RGB + 2700-3000 K white" with the note "use warm white for normal
       * scenes; RGB only for feature effects" - so the colour bus is
       * untouched and it is the white point that narrows.
       */
      tunable: { minK: 2700, maxK: 3000 },
      rgb: true,
      fixtures: 20,
      wattsEach: 10,
      lumensEach: 420,
      glow: [],
    },

    {
      id: "rs-ac",
      kind: "climate",
      name: "Air Conditioning",
      zoneId: "rs-main",
      productId: "sensibo-airbend",
      subsystem: "climate",
      pitch:
        "Six concealed fan-coils on one setpoint, set back when the floor is empty between services. A dining room's load swings with covers rather than with the hour, which is why a timeclock gets this wrong twice a day.",
      minC: 16,
      maxC: 30,
      ratedWatts: 7600,
    },
    {
      id: "rs-music",
      kind: "av",
      name: "Music",
      zoneId: "rs-main",
      productId: "smartspaces-audio",
      subsystem: "av",
      pitch:
        "Distributed ceiling speakers across the floor, carried on the same scenes as the light. Lighting and music are one atmosphere control or they are two things fighting each other, and a guest notices the music stopping before they notice anything else.",
      sources: ["Brunch", "Bossa", "Jazz Trio", "Club Set"],
      /**
       * Which bed each source names, because none of them is a filename.
       *
       * Without this the loader tries `/audio/brunch.mp3`, then
       * `/audio/restaurant.mp3`, then `/audio/default.mp3`, misses all
       * three and falls back to the synthesised pad — which runs at a
       * gain of 0.05 under a room and is, in practice, silence. That is
       * what the client heard when he switched the speakers on. The
       * lobby and the showroom have been mapped this way for weeks and
       * this room was simply never done.
       */
      sourceFiles: {
        Brunch: "ambient",
        Bossa: "lounge",
        "Jazz Trio": "lounge",
        "Club Set": "launch-set",
      },
      hasScreen: false,
      ratedWatts: 320,
      glow: [],
    },

    {
      id: "rs-occ",
      kind: "sensor",
      name: "Floor Occupancy",
      zoneId: "rs-main",
      productId: "smartspaces-multisensor",
      subsystem: "sensors",
      pitch:
        "Presence across the dining floor. A restaurant is dark for more hours than it is open, and the hours between services are when a room quietly spends money it does not need to.",
      metric: "occupancy",
      unit: "",
      min: 0,
      max: 1,
    },
    {
      id: "rs-lux",
      kind: "sensor",
      name: "Ambient Light",
      zoneId: "rs-main",
      productId: "smartspaces-multisensor",
      subsystem: "sensors",
      pitch:
        "Measured light on a window table, which is what daylight response regulates against. The tables by the glass need almost nothing from the ceiling at lunch and all of it after dark.",
      metric: "lux",
      unit: "lx",
      derived: true,
    },
    {
      id: "rs-temp",
      kind: "sensor",
      name: "Dining Temperature",
      zoneId: "rs-main",
      productId: "smartspaces-multisensor",
      subsystem: "sensors",
      pitch:
        "Air temperature on the floor, which is what the fan-coils regulate to and the first thing a full room complains about.",
      metric: "temperature",
      unit: "°C",
      derived: true,
    },
  ],

  /* ---------------------------------------------------------------- */
  /* Scenes — the eight on the client's sheet                          */
  /* ---------------------------------------------------------------- */

  /**
   * What these levels actually render as.
   *
   * Mean display luminance of the plates composite at each scene's own
   * clock, measured by `scripts/measure-plates.py`. Levels are tuned against
   * these ratios rather than against each other, because the circuits are
   * wildly unequal in what they put into the picture and a number that looks
   * balanced in this table is not necessarily balanced on screen.
   *
   *     Party           0.075   0.37x Dinner
   *     Fine Dining     0.084   0.42x
   *     Dinner          0.200   1.00x
   *     Evening         0.251   1.26x
   *     Cleaning        0.256   1.28x
   *     Lunch           0.257   1.28x
   *     Day             0.261   1.31x
   *     Private Event   0.279   1.40x
   *
   * Re-measure after any plate re-render: the gains in `plates/gains.ts` are
   * derived from the plates, and these ratios move with them.
   */
  scenes: [
    {
      id: "day",
      clockMin: 9 * 60,
      name: "Day",
      icon: "☀",
      blurb:
        "Breakfast and the room between services. Cool, bright and even, with the façade doing most of it — the decorative layers are off because a filament globe in daylight is a switched-on bulb and nothing more.",
      fadeMs: 2200,
      targets: {
        "rs-general": { on: true, level: 100, cct: 3000, sat: 0 },
        "rs-tunable": { on: true, level: 74, cct: 3000, sat: 0 },
        "rs-cove": { on: false },
        "rs-pendant": { on: false },
        "rs-arch": { on: false },
        "rs-feature": { on: false },
        "rs-table": { on: false },
        "rs-shelf": { on: true, level: 76 },
        "rs-rgb": { on: false },
        /**
         * Carried by the track rather than the downlights, on purpose.
         *
         * `rs-daylight` regulates the general layer and nothing else, and at
         * nine in the morning the façade is supplying enough that it trims
         * it to its 12% floor whatever this says. So a Day scene written
         * around the general layer renders at a fifth of what it asks for —
         * measured, the interior drops from 0.225 to 0.123 — which is the
         * dark brown room. The track is outside the rule, so it is what
         * actually lights breakfast. The cove is off here on purpose: a lit
         * ceiling ring against a wall of daylight reads as a colour cast
         * rather than as light.
         */
        "rs-ac": { on: true, setpointC: 23, mode: "cool", fan: 2 },
        "rs-music": { on: true, source: "Brunch", volume: 22 },
      },
      highlight: ["proplus-downlight", "magneto-track"],
    },
    {
      id: "lunch",
      clockMin: 13 * 60,
      name: "Lunch",
      icon: "◑",
      blurb:
        "Full service in daylight. Brighter on the tables than Day and a little warmer overall, so the room reads as hospitality rather than as a canteen, while the window still carries the floor.",
      fadeMs: 2000,
      targets: {
        "rs-general": { on: true, level: 60, cct: 3000, sat: 0 },
        "rs-tunable": { on: true, level: 41, cct: 3000, sat: 0 },
        "rs-cove": { on: true, level: 18, cct: 3000, sat: 0 },
        "rs-pendant": { on: true, level: 29, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 41, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 45, cct: 3000, sat: 0 },
        "rs-table": { on: true, level: 35, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 58 },
        "rs-rgb": { on: false },
        "rs-ac": { on: true, setpointC: 22, mode: "cool", fan: 3 },
        "rs-music": { on: true, source: "Bossa", volume: 28 },
      },
      highlight: ["magneto-track", "pipeline-pendant"],
    },
    {
      id: "evening",
      clockMin: 18 * 60 + 45,
      name: "Evening",
      icon: "◐",
      blurb:
        "The turn. Daylight has gone, the downlights drop to under a fifth, and the room hands itself to the cove, the pendants and the lit bar — enough light left on the floor to work a full service, little enough that the glazing stops being a dark wall and starts being a view.",
      fadeMs: 2400,
      targets: {
        "rs-general": { on: true, level: 18, cct: 2700, sat: 0 },
        "rs-tunable": { on: true, level: 15, cct: 2800, sat: 0 },
        "rs-cove": { on: true, level: 18, cct: 2700, sat: 0 },
        "rs-pendant": { on: true, level: 32, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 26, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 32, cct: 2800, sat: 0 },
        "rs-table": { on: true, level: 26, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 37 },
        "rs-rgb": { on: false },
        "rs-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
        "rs-music": { on: true, source: "Bossa", volume: 30 },
      },
      highlight: ["connekt-profile", "pipeline-pendant"],
    },
    {
      id: "dinner",
      clockMin: 20 * 60 + 15,
      name: "Dinner",
      icon: "🍴",
      blurb:
        "The requirement doc's own demonstration, run as one button: general lighting reduces, warm white increases, table lighting becomes prominent, decorative lighting activates, ambient music starts. Five stages, under three seconds.",
      fadeMs: 1200,
      /**
       * This block is stage zero, not the resting state.
       *
       * `store.ts` applies `targets` first and then plays `steps` on the
       * wall clock, so what is written here is the room the sequence
       * starts from and the five beats move away from. It is the evening
       * service a minute before dinner is called: the ceiling still up and
       * still cool, the tables and the pendants at half of what they will
       * be holding. Only `rs-feature` and `rs-shelf` are at their final
       * values, because no beat touches them.
       *
       * The levels here are the destination divided by the move each beat
       * makes. Set them equal to the step values and the demonstration
       * still runs, still prints its five labels, and shows nothing.
       */
      targets: {
        "rs-general": { on: true, level: 20, cct: 3000, sat: 0 },
        "rs-tunable": { on: true, level: 13, cct: 3000, sat: 0 },
        "rs-cove": { on: true, level: 14, cct: 3000, sat: 0 },
        "rs-pendant": { on: true, level: 13, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 13, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 25, cct: 3000, sat: 0 },
        "rs-table": { on: true, level: 17, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 33 },
        "rs-rgb": { on: false },
        "rs-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
      },
      /**
       * The five beats, in the doc's order and its words.
       *
       * Worth being literal about, because the second beat is the one that is
       * easy to get backwards. "Warm white increases" means the track layer
       * goes UP as it goes warm - an earlier pass here had it coming down
       * with the general layer, which reads as the room simply dimming. The
       * point of the demonstration is that light is being *moved*, out of the
       * ceiling and onto the tables, not taken away.
       *
       * Timings are the authored ones; `PACE` plays fades at 0.35 and holds
       * at 0.38, so these five land in about 2.85 s against the client's
       * three.
       */
      steps: [
        {
          label: "General lighting reduces",
          holdMs: 1300,
          targets: {
            "rs-general": { on: true, level: 8, cct: 2700, fadeMs: 1300, sat: 0 },
          },
        },
        {
          label: "Warm white increases",
          holdMs: 1300,
          targets: {
            "rs-tunable": { on: true, level: 17, cct: 2700, fadeMs: 1300, sat: 0 },
            "rs-cove": { on: true, level: 18, cct: 2700, fadeMs: 1300, sat: 0 },
          },
        },
        {
          label: "Table lighting becomes prominent",
          holdMs: 1300,
          targets: {
            "rs-table": { on: true, level: 35, cct: 2700, fadeMs: 1300, sat: 0 },
          },
        },
        {
          label: "Decorative lighting activates",
          holdMs: 1300,
          targets: {
            "rs-pendant": { on: true, level: 29, cct: 2700, fadeMs: 1300, sat: 0 },
            "rs-arch": { on: true, level: 17, cct: 3000, fadeMs: 1300, sat: 0 },
          },
        },
        {
          label: "Ambient music starts",
          holdMs: 1200,
          targets: {
            "rs-music": { on: true, source: "Jazz Trio", volume: 34 },
          },
        },
      ],
      highlight: ["pipeline-pendant", "connekt-profile", "smartspaces-audio"],
    },
    {
      id: "fine-dining",
      clockMin: 21 * 60,
      name: "Fine Dining",
      icon: "✦",
      blurb:
        "The darkest the room goes while still serving, and the only scene with the ceiling switched off. The table lamps run at more than twice any other circuit and everything else is reduced to a glow — the contrast ratio is the whole argument, and it is what separates a restaurant from a dining hall.",
      fadeMs: 2600,
      targets: {
        /**
         * Off, not dimmed — the one scene in the room where it is.
         *
         * An earlier pass held the downlights at ten per cent on the
         * argument that a floor with no ambient at all loses its edges.
         * The v8h render settles it the other way: the downlight lenses now
         * glow when their circuit is lit, so ten per cent is no longer an
         * invisible floor — it is forty-two lit points across a ceiling
         * whose darkness is the point of the scene. What keeps the floor
         * readable instead is the table lamps, running at more than twice
         * any other circuit here, which is where a fine-dining room puts
         * its light anyway.
         */
        "rs-general": { on: false },
        "rs-tunable": { on: true, level: 12, cct: 2700, sat: 0 },
        "rs-cove": { on: true, level: 9, cct: 2700, sat: 0 },
        "rs-pendant": { on: true, level: 16, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 12, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 18, cct: 2700, sat: 0 },
        "rs-table": { on: true, level: 43, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 24 },
        "rs-rgb": { on: false },
        "rs-ac": { on: true, setpointC: 22, mode: "cool", fan: 1 },
        "rs-music": { on: true, source: "Jazz Trio", volume: 26 },
      },
      highlight: ["pipeline-pendant", "magneto-track"],
    },
    {
      id: "private-event",
      clockMin: 20 * 60,
      name: "Private Event",
      icon: "◈",
      blurb:
        "A booked floor, and the brightest the room goes while it is still hosting anybody. Every layer on and a little cooler at 3300 K, because this is a venue rather than a restaurant — people stand, circulate and look at each other rather than at a plate, and a scene lit for a plate leaves the rest of the floor dark. Still well clear of Cleaning, which is the only scene here that stops being hospitality.",
      fadeMs: 2000,
      targets: {
        "rs-general": { on: true, level: 32, cct: 3000, sat: 0 },
        "rs-tunable": { on: true, level: 32, cct: 3000, sat: 0 },
        "rs-cove": { on: true, level: 18, cct: 3000, sat: 0 },
        "rs-pendant": { on: true, level: 41, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 29, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 41, cct: 3000, sat: 0 },
        "rs-table": { on: true, level: 36, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 47 },
        "rs-rgb": { on: false },
        /**
         * Off, where it used to carry a low amber wash.
         *
         * The wash was the right instinct for a dressed room and the wrong
         * circuit to do it with. `rs-rgb` is mounted low behind the planters
         * and up the window piers, so in the plates it throws colour onto
         * the ceiling, and at 38 saturation that read as a pink cast over a
         * scene whose whole point is that it looks like an expensive private
         * dinner. Party is now the only scene in the room with any colour in
         * it, and the dressing comes from the cove and the pendants instead.
         */
        "rs-ac": { on: true, setpointC: 21, mode: "cool", fan: 3 },
        "rs-music": { on: true, source: "Jazz Trio", volume: 38 },
      },
      highlight: ["flexi-delta-rgb", "connekt-profile"],
    },
    {
      id: "party",
      clockMin: 23 * 60,
      name: "Party / Celebration",
      icon: "✸",
      blurb:
        "Colour takes the room. Ambient down to a floor-safety level, the white layers pulled back, and the RGB runs at full saturation — the one scene where the architecture stops being the subject.",
      fadeMs: 1200,
      targets: {
        "rs-general": { on: true, level: 12, cct: 2700, sat: 0 },
        "rs-tunable": { on: false },
        "rs-cove": { on: true, level: 18, cct: 2700, sat: 0 },
        "rs-pendant": { on: true, level: 15, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 36, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 18, cct: 2700, sat: 0 },
        "rs-table": { on: true, level: 21, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 54 },
        "rs-rgb": { on: true, level: 48, hue: 30, sat: 88 },
        /**
         * The colour is carried by the architecture, not by a strip of tape.
         *
         * The earlier version ran the colour circuit alone against a dimmed
         * white room, and because that circuit is mounted low it put a bright
         * line along the sill and left everything above it grey. A party is
         * not a line; it is the ceiling.
         *
         * So the cove and the architectural profiles come up rather than
         * down — they are RGBW fixtures and `weights.ts` puts them on the
         * colour bus's hue while it is running — and the white layers go to
         * almost nothing, because colour on top of white is a pastel and the
         * point here is saturation. What is left in white is the five per
         * cent of ambient that keeps the floor safe, the table lamps at a
         * third so every cover still has its own pool, and enough pendant to
         * keep the cluster readable as glass rather than as silhouette.
         */
        "rs-ac": { on: true, setpointC: 20, mode: "cool", fan: 4 },
        "rs-music": { on: true, source: "Club Set", volume: 56 },
      },
      /**
       * No drift. Party is a fixed amber now.
       *
       * This scene used to cycle the wash from magenta round to violet,
       * which is what the v8 feedback asked us to take out: amber only,
       * no pink, purple or blue. The drift had to go with the hue — it
       * overrides whatever colour the scene sets, so leaving it in simply
       * reinstated the magenta a frame later.
       *
       * The brief offers an optional #FF8A1F to #FFB347 pulse in its
       * place. Those two are five degrees of hue apart and differ mostly
       * in brightness, and `SceneDrift` interpolates hue alone — it would
       * animate nothing a client could see. A brightness pulse is a new
       * mechanism rather than a parameter, so this stays static until
       * somebody asks for one.
       */
      highlight: ["flexi-delta-rgb", "smartspaces-audio"],
    },
    {
      id: "cleaning",
      clockMin: 1 * 60,
      name: "Cleaning",
      icon: "✚",
      blurb:
        "Every circuit at the same level, cool, with the colour off. Nobody is being sold anything at one in the morning and the staff turning the room around need to see what they are doing — this is the one scene in the restaurant allowed to blow its highlights, and the cove line is where it shows.",
      fadeMs: 900,
      targets: {
        "rs-general": { on: true, level: 50, cct: 3000, sat: 0 },
        "rs-tunable": { on: true, level: 50, cct: 3000, sat: 0 },
        "rs-cove": { on: true, level: 50, cct: 3000, sat: 0 },
        "rs-pendant": { on: true, level: 50, cct: 2700, sat: 0 },
        "rs-arch": { on: true, level: 50, cct: 3000, sat: 0 },
        "rs-feature": { on: true, level: 50, cct: 3000, sat: 0 },
        "rs-table": { on: true, level: 50, cct: 2700, sat: 0 },
        "rs-shelf": { on: true, level: 50 },
        "rs-rgb": { on: false },
        "rs-ac": { on: true, setpointC: 25, mode: "cool", fan: 1 },
        "rs-music": { on: false },
      },
      highlight: ["proplus-downlight"],
    },
  ],

  /* ---------------------------------------------------------------- */
  /* Automation                                                        */
  /* ---------------------------------------------------------------- */

  rules: [
    {
      id: "rs-occupancy",
      kind: "occupancy",
      name: "Between Services",
      explain:
        "The floor falls back when nobody has been on it for fifteen minutes and comes straight back when they are. Feature and decorative layers are untouched: a wine wall going dark while the bar is still serving is a fault, not a saving.",
      enabledByDefault: true,
      sensorId: "rs-occ",
      holdMin: 15,
      onOccupied: {
        "rs-general": { on: true, level: 62, fadeMs: 1200, sat: 0 },
        "rs-tunable": { on: true, level: 64, fadeMs: 1400, sat: 0 },
      },
      onVacant: {
        "rs-general": { on: true, level: 25, fadeMs: 3000, sat: 0 },
        "rs-tunable": { on: true, level: 25, fadeMs: 3400, sat: 0 },
      },
    },
    {
      id: "rs-daylight",
      kind: "daylight",
      name: "Daylight Harvesting",
      explain:
        "The ambient layer gives back what the façade is already supplying, regulated to 200 lux on a window table. Cove, pendants, feature and table lighting are excluded — none of them is there to make lux, and trimming them would undo the scene.",
      enabledByDefault: true,
      deviceIds: ["rs-general"],
      targetLux: 200,
      minLevel: 12,
    },
    {
      id: "rs-circadian",
      kind: "circadian",
      name: "Circadian Tuning",
      explain:
        "The ambient and track layers follow the hour, cool through the middle of the day and warm at either end, so the ceiling agrees with the window instead of fighting it. The decorative layers hold their warmth around the clock, because a filament has no business tracking the sun.",
      enabledByDefault: true,
      deviceIds: ["rs-general", "rs-tunable"],
      /**
       * Inside 2700-3000 K end to end.
       *
       * This used to reach 4000 K across the middle of the day, off the
       * client's area range. He has since asked for the restaurant to sit in
       * his standard range instead, so the curve keeps its shape — coolest
       * at lunch, warm at either end — within a thousand kelvin less room to
       * move. The shape is the point; the span was never the argument.
       */
      curve: [
        { min: 0, cct: 2700 },
        { min: 360, cct: 2900 },
        { min: 540, cct: 3000 },
        { min: 780, cct: 3000 },
        { min: 1020, cct: 2950 },
        { min: 1140, cct: 2800 },
        { min: 1320, cct: 2700 },
      ],
    },
  ],

  /* ---------------------------------------------------------------- */

  defaults: {
    "rs-general": { on: true, level: 44, cct: 3000, sat: 0 },
    "rs-tunable": { on: true, level: 58, cct: 3000, sat: 0 },
    "rs-cove": { on: true, level: 60, cct: 2800, sat: 0 },
    "rs-pendant": { on: true, level: 40, cct: 2700, sat: 0 },
    "rs-arch": { on: true, level: 55, cct: 3000, sat: 0 },
    "rs-feature": { on: true, level: 70, cct: 3000, sat: 0 },
    "rs-table": { on: true, level: 45, cct: 2700, sat: 0 },
    "rs-rgb": { on: false, level: 0, cct: 2700, hue: 312, sat: 90 },
    "rs-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
    "rs-music": { on: false, source: "Jazz Trio", volume: 32 },
  },

  openingSceneId: "dinner",
  openingClockMin: 20 * 60 + 15,

  environment: {
    sunriseMin: 6 * 60 + 20,
    sunsetMin: 18 * 60 + 55,
    outdoorPeakLux: 95000,
    /**
     * Just under the lobby's, and for a plainer reason than it looks.
     *
     * Both rooms have one fully glazed side. This one is shallower front to
     * back, which would push the figure up, but it is also single height
     * where the lobby is double, which pulls it down harder — a tall window
     * puts daylight much further into a plan than a wide one does.
     */
    windowFactor: 0.0035,
    /**
     * 200 lux, which is a dining room and not an office.
     *
     * The design figure for restaurant dining is 100-200 lux on the table
     * with accent on top of it, against 400 for an open-plan floor. 200 is
     * the lunch number; dinner service runs at a third of it and is supposed
     * to.
     */
    designLux: 200,
    outdoorMinC: 26,
    outdoorMaxC: 34,
  },

  baseline: {
    /**
     * Halogen throughout, which is what a restaurant of this vintage runs.
     *
     * Dining rooms held on to halogen longer than any other commercial space
     * because early LED rendered food badly, and a chef who has seen a steak
     * look grey under 80 CRI does not ask twice. The saving here starts as a
     * straight wattage swap and only then becomes a control argument.
     */
    lightingWatts: 16400,
    hvacWatts: 9200,
    operatingHours: { startMin: 7 * 60, endMin: 25 * 60 + 30 },
    hvacHours: { startMin: 6 * 60 + 30, endMin: 26 * 60 },
    note:
      "50 W halogen downlights and track throughout, decorative pendants on the same uncontrolled circuit, and fan-coils with no setback between services — a dining room fitted out around 2012.",
  },

  tariffPerKwh: 11.5,
  currency: "₹",
};
