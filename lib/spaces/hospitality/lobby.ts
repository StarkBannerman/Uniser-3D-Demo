import type { Space } from "@/lib/sim/types";

/**
 * A luxury hotel common area — lobby, reception and lounge.
 *
 * The room the client uses to demonstrate time-of-day lighting, and the
 * right one for it: a lobby is the only space in a hotel that is occupied
 * around the clock and expected to feel different at every hour of it. At
 * seven in the morning it is a thoroughfare and wants to be bright and cool;
 * at nine at night it is the first impression of an expensive building and
 * wants to be dark, warm and theatrical. Same fixtures, same positions.
 *
 * Seven circuits on the sheet, and six of them are fixed warm white. Only
 * the recessed downlights are tunable, which is the usual and correct
 * specification: the architectural and decorative layers are *the look* and
 * should not drift, while the downlights are the working light and have to
 * agree with the glazing through the day.
 */

/** 620 m² of lobby, reception and lounge under a double-height soffit. */
const AREA = 620;

export const lobby: Space = {
  id: "lobby",
  name: "Hotel Lobby",
  segment: "hospitality",
  category: "Commercial",
  blurb:
    "A 620 m² hotel common area — lobby, reception and lounge — path-traced offline and relit live. Seven lighting layers across a glazed façade, a double-height soffit, a crystal chandelier and a water wall, with the time-of-day automation a building like this actually runs on.",
  renderer: "plates",
  plates: {
    dir: "/plates/lobby",
    profile: "lobby",
    /**
     * The facade's other two states, and the two motors that drive them.
     *
     * Three complete renders of the same camera — glass clear, sheer
     * across, blind down — because a covering is the one thing in a room
     * that light cannot be summed around: it is an occluder, so its
     * effect lands on every other circuit's plate rather than on a plate
     * of its own.
     *
     * One device, two layers, not two devices. The sim already keeps a
     * `sheer` and a `blackout` position on a single shade and feeds them
     * to the shader as two independent values, and both the panel and
     * this renderer look up exactly one shade per space — so splitting
     * them into two devices would mean changing both for nothing the
     * client would see.
     *
     * No curtain quad in `hotspots.json`, so the sets crossfade rather
     * than travelling. That is what six of the seven covered rooms in
     * this project already do; the guest room is the exception. A wipe
     * needs a quad that describes one opening, and this facade is
     * forty-four metres of glass carrying two coverings of different
     * heights — one rectangle cannot honestly describe both.
     */
    curtain: {
      sheerDir: "/plates/lobby_sheer",
      closedDir: "/plates/lobby_closed",
      deviceId: "ca-shade",
    },
    // The desk glow and the logo wall behind it are one circuit, so the
    // marker over reception opens the Feature control and says why.
    hotspotAliases: {
      reception: { deviceId: "ca-feature", label: "Reception & logo wall" },
      // Among the downlight grid, clear of the chandelier and the globes.
        /**
         * Projected now, not hand-placed, because there is finally
         * something to project.
         *
         * This used to read "the position is clear ceiling picked off
         * the still; re-measure it once real grilles are modelled". v18
         * models them. The build script picks whichever grille lands
         * nearest where the designer had put the marker and emits it as
         * a hotspot, so the marker moved the last few pixels to meet a
         * speaker rather than a speaker being dragged to wherever a
         * screenshot was convenient. Re-read it off `hotspots.json` if
         * the camera or the grille layout moves again.
         */
      speakers: {
        deviceId: "ca-music",
        label: "Ceiling speakers",
        at: { u: 0.6266, v: 0.2099 },
      },
    },
  },

  keypad: {
    layout: "grid",
    finish: "brass",
    scenes: ["morning", "day", "evening", "night"],
  },

  zones: [{ id: "ca-main", name: "Common Area", areaM2: AREA }],

  /** 06:00 Morning · 10:00 Day · 17:00 Evening · 21:00 Night · 02:00 Cleaning. */
  schedule: [
    { atMin: 6 * 60, sceneId: "morning" },
    { atMin: 10 * 60, sceneId: "day" },
    { atMin: 17 * 60, sceneId: "evening" },
    { atMin: 21 * 60, sceneId: "night" },
    { atMin: 2 * 60, sceneId: "cleaning" },
  ],

  /**
   * What an empty lobby does.
   *
   * The working light, the artwork spots and the decoratives fall back; the
   * architecture, the coves and the façade do not. That split is the whole
   * argument: a hotel cannot let its lobby go dark at two in the morning
   * because the building is still being looked at from the street, so the
   * saving has to come from the layers nobody is standing under.
   */
  autoDim: {
    deviceIds: ["ca-tunable", "ca-accent", "ca-deco"],
    toFraction: 0.3,
    afterMs: 10000,
    restoreMs: 1500,
  },

  /* ---------------------------------------------------------------- */
  /* Devices — the sheet's seven types                                 */
  /* ---------------------------------------------------------------- */

  devices: [
    {
      id: "ca-tunable",
      kind: "light",
      name: "Tunable White",
      zoneId: "ca-main",
      productId: "proplus-downlight",
      subsystem: "lighting",
      pitch:
        "Seventy-eight recessed heads across the lobby, reception and lounge, 2700 K to 6500 K. The only circuit here whose colour moves, and it moves for one reason: at eleven in the morning it has to agree with a wall of glass, and at eleven at night it has to agree with a chandelier.",
      dimmable: true,
      tunable: { minK: 2700, maxK: 4000 },
      fixtures: 78,
      wattsEach: 13,
      lumensEach: 1400,
      baselineWattsEach: 50,
      glow: [],
    },
    {
      id: "ca-arch",
      kind: "light",
      name: "Architectural",
      zoneId: "ca-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      pitch:
        "A hundred and sixty metres of line: the soffit and beam runs, the high ceiling lines, the pilaster reveals, the walnut pillar corners and the stone grazers. Nobody looks at any of it and everybody would notice it gone — switch it off and the room loses its shape before it loses any light.",
      dimmable: true,
      fixtures: 160, // metres of run
      wattsEach: 5,
      lumensEach: 550,
      glow: [],
    },
    {
      id: "ca-cove",
      kind: "light",
      name: "Cove",
      zoneId: "ca-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      pitch:
        "Ninety-five metres in the soffit step and the ceiling coffers. The light whose source a guest never finds, and the reason a double-height lid reads as a designed ceiling rather than as the underside of the floor above.",
      dimmable: true,
      fixtures: 95, // metres of run
      wattsEach: 6,
      lumensEach: 700,
      glow: [],
    },
    {
      id: "ca-deco",
      kind: "light",
      name: "Decorative",
      zoneId: "ca-main",
      productId: "pipeline-pendant",
      subsystem: "lighting",
      pitch:
        "The crystal chandelier over the lounge, and the table and floor lamps around it. Statement lighting is not an illumination layer and should never be asked to be one — these are warm, they are low, and they are the thing a guest photographs on the way to the lift.",
      dimmable: true,
      fixtures: 46,
      wattsEach: 5,
      lumensEach: 260,
      glow: [],
    },
    {
      id: "ca-feature",
      kind: "light",
      name: "Feature",
      zoneId: "ca-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      pitch:
        "The logo wall, the reception desk glow and the water wall. A hotel's feature lighting is the part a guest sees before they have been spoken to, which makes it the only layer in the building that is doing brand work rather than lighting work.",
      dimmable: true,
      fixtures: 38,
      wattsEach: 7,
      lumensEach: 700,
      glow: [],
    },
    {
      id: "ca-accent",
      kind: "light",
      name: "Accent",
      zoneId: "ca-main",
      productId: "magneto-track",
      subsystem: "lighting",
      pitch:
        "Thirty narrow beams on the artwork, the sculpture, the lounge centrepiece and up out of the planters. The layer that tells a guest what in the room is worth looking at, which in a hotel is a commercial decision rather than a decorative one.",
      dimmable: true,
      fixtures: 30,
      wattsEach: 9,
      lumensEach: 900,
      glow: [],
    },
    {
      id: "ca-facade",
      kind: "light",
      name: "Façade",
      zoneId: "ca-main",
      productId: "connekt-profile",
      subsystem: "lighting",
      pitch:
        "The entrance canopy, the kerb line, the palm uplights and the car on the forecourt. Off through the day because daylight beats it, and the single most valuable circuit in the building after dark — this is what a hotel looks like from a taxi.",
      dimmable: true,
      fixtures: 44,
      wattsEach: 11,
      lumensEach: 1100,
      glow: [],
    },

    {
      id: "ca-shade",
      kind: "shade",
      name: "Facade Shading",
      zoneId: "ca-main",
      productId: "uniser-curtain-track",
      subsystem: "shades",
      pitch:
        "Two coverings on the glass and two motors, because they do different jobs and the client asked to run them separately. The sheer takes the whole eleven and a half metres and is about privacy and softening — it drops the frame's clipped highlights from 4.1% to 0.3% without taking the view away. The solar blind is a band to the upper transom at 7.6 m, leaves the clerestory clear, and is the one that actually cuts heat and glare: the glazing goes from 0.41 to 0.22 behind it.",
      /**
       * Two layers, and neither is the halfway point of the other.
       *
       * The guest room's sheer is the first half of one curtain's travel,
       * so its card runs one slider that hands over from one track to the
       * next. This is a different thing: a sheer and a solar blind on one
       * facade, at different heights, doing different jobs, and the
       * client asked for separate control of each. The engine has always
       * stored the two positions independently — see `trackPositions` in
       * PlateStage, which reads `sheer` and `blackout` off this one device
       * and hands them to the shader as `curtain[0]` and `curtain[1]`.
       * What changed for this room is the card, which now gives each
       * layer its own slider instead of sequencing them.
       */
      layers: ["sheer", "blackout"],
      independentLayers: true,
      layerNames: { sheer: "Sheer", blackout: "Solar blind" },
      presets: [
        { label: "Clear", sheer: 0, blackout: 0, hint: "Both off the glass" },
        { label: "Sheer", sheer: 100, blackout: 0, hint: "Softened, view kept" },
        { label: "Shaded", sheer: 0, blackout: 100, hint: "Solar blind to the transom" },
        { label: "Both", sheer: 100, blackout: 100, hint: "Sheer and blind together" },
      ],
      stoppable: true,
      watts: 220,
      /**
       * Twelve seconds, which is the honest number for this elevation.
       *
       * The office's micro-blinds take eight over a single-height curtain
       * wall. This is eleven and a half metres of sheer on a forty-four
       * metre track; travel scales with distance and a motor that crossed
       * it in four would be a stage curtain.
       */
      travelMs: 12000,
      window: { x: 0.78, y: 0.1, w: 0.22, h: 0.72 },
      draw: "both",
    },
    {
      id: "ca-ac",
      kind: "climate",
      name: "Air Conditioning",
      zoneId: "ca-main",
      productId: "sensibo-airbend",
      subsystem: "climate",
      pitch:
        "Ten concealed fan-coils on one setpoint. A glazed double-height volume with a revolving door at one end is the hardest space in a hotel to hold at a temperature, and the only one every guest passes through twice a day.",
      minC: 16,
      maxC: 30,
      ratedWatts: 9800,
    },
    {
      id: "ca-music",
      kind: "av",
      name: "Music",
      zoneId: "ca-main",
      productId: "smartspaces-audio",
      subsystem: "av",
      pitch:
        "Distributed ceiling speakers through the lobby and lounge, carried on the same scenes as the light. A lobby is quiet enough that the music is part of the first impression, and a guest notices it stopping before they notice anything else.",
      sources: ["Lobby Ambient", "Morning", "Lounge Jazz", "Event Set"],
      /**
       * Which bed each source plays.
       *
       * This room named its sources after what a hotel would call them and
       * the beds are named after the showroom they were bought for, so
       * every button here fell through to the synthesised pad — the music
       * device worked, the scenes carried a source and a level, and the
       * speakers rang, but nothing a presenter could hear ever came out.
       *
       * Three of the four are a straight fit: Drone Ambient under the
       * lobby, Future Downtempo Lounge over the seating, and the upbeat
       * electronic bed for a function. Morning doubles up on the lounge
       * track, which is the honest statement of a gap rather than a
       * choice — a lighter breakfast bed is a sourcing job, not a code
       * one, and `public/audio/README.md` says what to look for.
       */
      sourceFiles: {
        "Lobby Ambient": "ambient",
        Morning: "lounge",
        "Lounge Jazz": "lounge",
        "Event Set": "launch-set",
      },
      hasScreen: false,
      ratedWatts: 380,
      glow: [],
    },

    {
      id: "ca-occ",
      kind: "sensor",
      name: "Lobby Occupancy",
      zoneId: "ca-main",
      productId: "smartspaces-multisensor",
      subsystem: "sensors",
      pitch:
        "Presence across the lobby and lounge. A common area is never closed and rarely busy, and the hours in between are where a building like this quietly spends money.",
      metric: "occupancy",
      unit: "",
      min: 0,
      max: 1,
    },
    {
      id: "ca-lux",
      kind: "sensor",
      name: "Ambient Light",
      zoneId: "ca-main",
      productId: "smartspaces-multisensor",
      subsystem: "sensors",
      pitch:
        "Measured light at the lounge seating, which is what daylight response regulates against. The seats by the glass need almost nothing from the ceiling at noon and all of it after dark.",
      metric: "lux",
      unit: "lx",
      derived: true,
    },
    {
      id: "ca-temp",
      kind: "sensor",
      name: "Lobby Temperature",
      zoneId: "ca-main",
      productId: "smartspaces-multisensor",
      subsystem: "sensors",
      pitch:
        "Air temperature in the lobby, which is what the fan-coils regulate to and the first thing a guest in a coat complains about.",
      metric: "temperature",
      unit: "°C",
      derived: true,
    },
  ],

  /* ---------------------------------------------------------------- */
  /* Scenes — the client's seven                                       */
  /* ---------------------------------------------------------------- */

  scenes: [
    {
      id: "morning",
      clockMin: 7 * 60 + 30,
      name: "Morning",
      icon: "☼",
      blurb:
        "Checkout and breakfast traffic. Cool and bright with the façade doing most of it, the decoratives barely on — a chandelier in morning daylight is a switched-on bulb and nothing more.",
      fadeMs: 2000,
      daylight: { day_sky: 70, day_morning: 100, day_midday: 0, day_evening: 0, sky: 0 },
      targets: {
        "ca-tunable": { on: true, level: 100, cct: 3500, sat: 0 },
        "ca-arch": { on: true, level: 50 },
        "ca-cove": { on: true, level: 85 },
        "ca-deco": { on: true, level: 30 },
        "ca-feature": { on: true, level: 50 },
        "ca-accent": { on: true, level: 40 },
        "ca-facade": { on: false },
        // low eastern sun at seven-thirty is exactly what a sheer is for, and the view is the thing a breakfast guest is looking at
        "ca-shade": { sheer: 100, blackout: 0 },
        "ca-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
        "ca-music": { on: true, source: "Morning", volume: 18 },
      },
      highlight: ["proplus-downlight", "connekt-profile"],
    },
    {
      id: "day",
      clockMin: 13 * 60,
      name: "Day",
      icon: "☀",
      blurb:
        "The middle of the day, with the glass carrying the room. The leanest scene in the building, and the saving is the automation's rather than the author's: the decoratives are off entirely, and the downlights command full and have a quarter of it trimmed straight back by daylight harvesting. The rows over reception and the back of the lounge keep it, because no daylight reaches them.",
      fadeMs: 2000,
      daylight: { day_sky: 100, day_morning: 0, day_midday: 100, day_evening: 0, sky: 0 },
      targets: {
        "ca-tunable": { on: true, level: 100, cct: 4000, sat: 0 },
        "ca-arch": { on: true, level: 50 },
        "ca-cove": { on: true, level: 85 },
        "ca-deco": { on: true, level: 20 },
        "ca-feature": { on: true, level: 50 },
        "ca-accent": { on: true, level: 40 },
        "ca-facade": { on: false },
        // midday is heat and glare, not privacy, so the blind does it and the sheer stays off the glass
        "ca-shade": { sheer: 0, blackout: 100 },
        "ca-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
        "ca-music": { on: true, source: "Lobby Ambient", volume: 16 },
      },
      highlight: ["proplus-downlight"],
    },
    {
      id: "evening",
      clockMin: 18 * 60 + 30,
      name: "Evening",
      icon: "◑",
      blurb:
        "The turn, run as one button: the daylight goes, the downlights warm, the feature and cove layers come up, the chandelier and lamps arrive and the music starts. Six stages, about six seconds — the scene that makes the glazing read as a view instead of a dark wall.",
      fadeMs: 1000,
      /**
       * Stage zero is housekeeping only.
       *
       * A staged scene applies `targets` before its first step and the
       * runner skips any step that commands nothing new, so anything named
       * here that a beat also names has already happened by the time that
       * beat runs — which turns the demonstration into a cut with captions
       * nobody sees. Every circuit the six beats talk about is therefore
       * absent, and the daylight starts where beat one puts it.
       */
      targets: {
        // the glazing has to read as a view rather than a dark wall, which is this scene's whole argument
        "ca-shade": { sheer: 0, blackout: 0 },
        "ca-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
      },
      steps: [
        {
          label: "Daytime",
          holdMs: 2300,
          daylight: { day_sky: 100, day_morning: 0, day_midday: 100, day_evening: 0, sky: 0 },
          targets: {
            "ca-tunable": { on: true, level: 50, cct: 4000, fadeMs: 1000, sat: 0 },
            "ca-arch": { on: true, level: 30, fadeMs: 1000 },
            "ca-cove": { on: true, level: 40, fadeMs: 1000 },
            "ca-deco": { on: false, fadeMs: 1000 },
            "ca-feature": { on: true, level: 40, fadeMs: 1000 },
            "ca-accent": { on: true, level: 30, fadeMs: 1000 },
            "ca-facade": { on: false, fadeMs: 1000 },
          },
        },
        {
          label: "Daylight fading",
          holdMs: 2300,
          daylight: { day_sky: 30, day_morning: 0, day_midday: 0, day_evening: 40, sky: 70 },
          targets: {},
        },
        {
          label: "Warming colour temperature",
          holdMs: 2300,
          targets: {
            /**
             * 40, down from 50, and the cove follows in the next beat.
             *
             * v16 made the chandelier a real fixture — every candle lit, a
             * sparkle inside each crystal tier, a glow down onto the lounge
             * — and added four opal globes over the table. Measured, the
             * circuit decodes 2.4x brighter than v15 at the same gain. The
             * working light has to come down to let it lead, or the room is
             * simply brighter rather than more focused.
             */
            "ca-tunable": { on: true, level: 40, cct: 3000, fadeMs: 1000, sat: 0 },
          },
        },
        {
          label: "Feature lighting increases",
          holdMs: 2300,
          targets: {
            "ca-feature": { on: true, level: 80, fadeMs: 1000 },
            // 60, down from 80 — see the downlights two beats above.
            "ca-cove": { on: true, level: 60, fadeMs: 1000 },
            "ca-facade": { on: true, level: 60, fadeMs: 1000 },
            "ca-arch": { on: true, level: 70, fadeMs: 1000 },
          },
        },
        {
          label: "Decorative lighting activates",
          holdMs: 2300,
          targets: {
            "ca-deco": { on: true, level: 100, fadeMs: 1000 },
            "ca-accent": { on: true, level: 70, fadeMs: 1000 },
          },
        },
        {
          label: "Background music starts",
          holdMs: 2000,
          targets: {
            "ca-music": { on: true, source: "Lounge Jazz", volume: 30 },
          },
        },
      ],
      highlight: ["connekt-profile", "pipeline-pendant", "smartspaces-audio"],
    },
    {
      id: "night",
      clockMin: 22 * 60 + 30,
      name: "Night",
      icon: "☾",
      blurb:
        "Late. The downlights drop to a quarter and the façade goes to full — after midnight the building is lit for the street and for the few people crossing the floor, not for a full lobby.",
      fadeMs: 2600,
      daylight: { day_sky: 0, day_morning: 0, day_midday: 0, day_evening: 0, sky: 100 },
      targets: {
        "ca-tunable": { on: true, level: 25, cct: 2700, sat: 0 },
        "ca-arch": { on: true, level: 50 },
        "ca-cove": { on: true, level: 60 },
        "ca-deco": { on: true, level: 50 },
        "ca-feature": { on: true, level: 60 },
        "ca-accent": { on: true, level: 50 },
        "ca-facade": { on: true, level: 70 },
        // the facade is lit for the street after midnight; covering it defeats the scene
        "ca-shade": { sheer: 0, blackout: 0 },
        "ca-ac": { on: true, setpointC: 23, mode: "cool", fan: 1 },
        "ca-music": { on: true, source: "Lobby Ambient", volume: 14 },
      },
      highlight: ["connekt-profile", "pipeline-pendant"],
    },
    {
      id: "welcome",
      clockMin: 16 * 60,
      name: "Welcome",
      icon: "◈",
      blurb:
        "A party is arriving and the lobby is the first thing they see. Everything up, the logo wall at full and the façade lit whatever the hour — the one scene that ignores the clock because a coach at four in the afternoon deserves the same entrance as one at nine.",
      fadeMs: 1800,
      targets: {
        "ca-tunable": { on: true, level: 80, cct: 3500, sat: 0 },
        "ca-arch": { on: true, level: 90 },
        "ca-cove": { on: true, level: 90 },
        "ca-deco": { on: true, level: 80 },
        "ca-feature": { on: true, level: 100 },
        "ca-accent": { on: true, level: 80 },
        "ca-facade": { on: true, level: 100 },
        // softened for arrival at any hour, with the view kept
        "ca-shade": { sheer: 100, blackout: 0 },
        "ca-ac": { on: true, setpointC: 22, mode: "cool", fan: 3 },
        "ca-music": { on: true, source: "Lounge Jazz", volume: 26 },
      },
      highlight: ["connekt-profile", "magneto-track"],
    },
    {
      id: "event",
      clockMin: 20 * 60,
      name: "Event",
      icon: "✦",
      blurb:
        "A function in the lounge, with the lobby as its approach. The decoratives and coves run at full and the air conditioning pre-cools to twenty-one — a room fills with people faster than a fan-coil can answer, so it goes early.",
      fadeMs: 2000,
      targets: {
        /**
         * The downlights come down, not up.
         *
         * An event is the one scene where the working light is the enemy:
         * drop it to a quarter and the chandelier, the coves and the accents
         * are suddenly the only things in the room, which is the contrast
         * that makes a lobby look like a venue rather than a bright lobby
         * with people in it.
         */
        "ca-tunable": { on: true, level: 15, cct: 2700, sat: 0 },
        "ca-arch": { on: true, level: 60 },
        "ca-cove": { on: true, level: 100 },
        "ca-deco": { on: true, level: 100 },
        "ca-feature": { on: true, level: 100 },
        "ca-accent": { on: true, level: 100 },
        "ca-facade": { on: true, level: 100 },
        // a function wants the lounge to be the room, not the car park
        "ca-shade": { sheer: 100, blackout: 100 },
        "ca-ac": { on: true, setpointC: 21, mode: "cool", fan: 4 },
        "ca-music": { on: true, source: "Event Set", volume: 40 },
      },
      highlight: ["pipeline-pendant", "smartspaces-audio"],
    },
    {
      id: "cleaning",
      clockMin: 2 * 60,
      name: "Cleaning",
      icon: "✚",
      blurb:
        "Two in the morning and the floor is being turned around. Every circuit at full on 4000 K — the chandelier, the globes, the water wall and the linears included. The one scene that is not selling anything, and the only one that proves every fixture in the room still works.",
      fadeMs: 900,
      targets: {
        /**
         * Every circuit at full on 4000 K, which reverses this scene.
         *
         * It used to be the lean one: downlights at 6500 K, the
         * architecture dropped to 35 to keep warm light from swamping
         * them, and everything decorative off on the grounds that nobody
         * is being sold anything at two in the morning. The client wants
         * the opposite, and for the reason Housekeeping exists in the
         * guest room — this is the scene that proves a fixture works, and
         * a circuit left out of it is a circuit nobody checks until a
         * guest sees it dead. Bright and even everywhere beats cool.
         *
         * 4000 K rather than 6500. The old comment is worth keeping
         * because the measurement behind it has not changed: `cctToRgb`
         * normalises the brightest channel to 255, and at 6500 K that
         * channel is still red — the tint it returns is
         * (1.005, 1.000, 0.981). No scene in this engine can tint a room
         * cool, so 6500 K was buying almost nothing over 4000 K and the
         * sheet asks for 4000 K.
         */
        "ca-tunable": { on: true, level: 100, cct: 4000, sat: 0 },
        "ca-arch": { on: true, level: 100 },
        "ca-cove": { on: true, level: 100 },
        "ca-deco": { on: true, level: 100 },
        "ca-feature": { on: true, level: 100 },
        "ca-accent": { on: true, level: 100 },
        "ca-facade": { on: true, level: 100 },
        // housekeeping wants every surface visible, including the glass
        "ca-shade": { sheer: 0, blackout: 0 },
        "ca-ac": { on: true, setpointC: 25, mode: "fan", fan: 1 },
        "ca-music": { on: false },
      },
      highlight: ["proplus-downlight"],
    },
  ],

  /* ---------------------------------------------------------------- */

  rules: [
    {
      id: "ca-occupancy",
      kind: "occupancy",
      name: "Quiet Hours",
      explain:
        "The working light falls back when nobody has crossed the floor for twenty minutes and comes straight back when they do. The architecture, the coves and the façade are untouched: a hotel cannot let its lobby go dark, because the building is still being looked at from the street.",
      enabledByDefault: true,
      sensorId: "ca-occ",
      holdMin: 20,
      onOccupied: {
        "ca-tunable": { on: true, level: 60, fadeMs: 1500, sat: 0 },
        "ca-accent": { on: true, level: 50, fadeMs: 1600 },
      },
      onVacant: {
        "ca-tunable": { on: true, level: 20, fadeMs: 3000, sat: 0 },
        "ca-accent": { on: true, level: 20, fadeMs: 3200 },
      },
    },
    {
      id: "ca-daylight",
      kind: "daylight",
      name: "Daylight Harvesting",
      explain:
        "The downlights give back what the glazing is already supplying, regulated to 300 lux at the lounge seating. The architectural, cove and decorative layers are excluded — none of them is there to make lux, and trimming them would undo the scene.",
      enabledByDefault: true,
      deviceIds: ["ca-tunable"],
      targetLux: 300,
      /**
       * A high floor, because this room is deeper than its glazing, and
       * because in daylight this number IS the scene.
       *
       * `trim` is `daylightLux / targetLux` clamped to 1, so against a
       * twenty-one metre wall of glass it saturates: every daylight scene
       * lands on `minLevel` exactly, whatever it was authored at. Morning
       * is written as 70 and Day as 80, and before this both settled to
       * 55. Nobody was ever seeing the authored level.
       *
       * That is what the client was looking at when he said the light
       * impact was not showing at ground level. `ca-tunable` is the circuit
       * that does the floor — 86.6% of its output lands there against 4.5%
       * on the ceiling — and the automation was holding it at its minimum
       * in exactly the two scenes he was judging.
       *
       * 80, because one circuit has to stand for rows of fixtures in very
       * different daylight. The glazing is on one long side of a lobby
       * forty metres deep; the perimeter downlights genuinely should trim
       * hard at noon and the ones over reception and the back of the lounge
       * never see daylight at all. A real scheme zones them and dims only
       * the perimeter. With a single circuit, the floor has to represent
       * the rows that never get to harvest anything.
       *
       * At 15 the rule took the whole cool component out of Day and it
       * rendered warmer and dimmer than Morning. 55 fixed that and was
       * still too low to read.
       *
       * 75, and the two daylight scenes now command 100 rather than 70 and
       * 80. That pairing matters: the rule skips any fixture whose
       * commanded level is already at or below the floor, so raising the
       * floor above the authored levels would have left Daylight
       * Harvesting switched on in the UI and doing nothing at all in the
       * only scenes it exists for. Commanding full and giving a quarter
       * back is also the better demonstration — the scene asks for what
       * the room needs and the building decides what it draws, which is
       * the argument for the rule in the first place.
       */
      minLevel: 75,
    },
    {
      id: "ca-circadian",
      kind: "circadian",
      name: "Circadian Tuning",
      explain:
        "The downlights follow the hour, cool through the middle of the day and warm at either end, so the ceiling agrees with the glass instead of fighting it. The six fixed-warm circuits hold their colour around the clock, which is what makes them the constant the room is read against.",
      enabledByDefault: true,
      deviceIds: ["ca-tunable"],
      curve: [
        { min: 0, cct: 2700 },
        { min: 360, cct: 4000 },
        { min: 600, cct: 4000 },
        { min: 840, cct: 4000 },
        { min: 1020, cct: 3800 },
        { min: 1200, cct: 3000 },
        { min: 1380, cct: 2700 },
      ],
    },
  ],

  /* ---------------------------------------------------------------- */

  defaults: {
    "ca-tunable": { on: true, level: 60, cct: 4000, sat: 0 },
    "ca-arch": { on: true, level: 40 },
    "ca-cove": { on: true, level: 50 },
    "ca-deco": { on: true, level: 20 },
    "ca-feature": { on: true, level: 40 },
    "ca-accent": { on: true, level: 30 },
    "ca-facade": { on: false, level: 0 },
    "ca-ac": { on: true, setpointC: 22, mode: "cool", fan: 2 },
    "ca-music": { on: false, source: "Morning", volume: 18 },
  },

  openingSceneId: "evening",
  openingClockMin: 18 * 60 + 30,

  environment: {
    sunriseMin: 6 * 60 + 20,
    sunsetMin: 18 * 60 + 55,
    outdoorPeakLux: 95000,
    /**
     * High, and the plates agree.
     *
     * A double-height lobby behind a fully glazed entrance wall is the most
     * daylit space in a hotel, and this one has the sun passes to show it.
     * Above the restaurant's because the glass runs floor to soffit rather
     * than to a head height — but not as far above as the glazing suggests,
     * because the plates show what the room actually is: a deep floor whose
     * back half the façade never reaches.
     */
    windowFactor: 0.0045,
    designLux: 300,
    outdoorMinC: 26,
    outdoorMaxC: 34,
  },

  baseline: {
    lightingWatts: 14600,
    hvacWatts: 11800,
    operatingHours: { startMin: 0, endMin: 24 * 60 },
    hvacHours: { startMin: 0, endMin: 24 * 60 },
    note:
      "50 W halogen downlights throughout, decorative and feature circuits uncontrolled, façade on a timeclock and fan-coils with no setback — a lobby fitted out around 2011 and running twenty-four hours.",
  },

  tariffPerKwh: 11.5,
  currency: "₹",
};
