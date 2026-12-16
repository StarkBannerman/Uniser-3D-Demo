import type { PlateProfile } from "../profile";

/**
 * The luxury car showroom's calibration, for the v15 re-render.
 *
 * This round answers the client's last three notes on the room: the CCT,
 * a stretch ceiling over the launch area behind reception, and "make sure
 * all the cars are properly and fully illuminated". Two of those moved the
 * render, and the gains follow them.
 *
 *   sr_rgb     7.172 -> 110.1, a 15.4x rise, and it is a correction rather
 *              than a change. The stretch panel's perimeter LED was first
 *              put on `sr_rgb`, which is off in Open, so the panel shipped
 *              without a border and read as a hole in the ceiling. The LED
 *              now sits on `sr_arch` with the rest of the architectural
 *              line, and `sr_rgb` is back to lighting the feature-wall fins
 *              and nothing else. The fitted gain landing within 3% of its
 *              pre-stretch 107.4 is the check that says the move was clean.
 *   sr_arch    2.996 -> 2.839. The other half of that move: it picked up
 *              the panel's perimeter, so it needs slightly less gain.
 *   sr_tunable 4.673 -> 4.857. The panel's 23 m2 of lit fabric is on this
 *              circuit, because sixteen is every texture unit the shader
 *              has and a seventeenth layer throws. The cost is that the
 *              twenty-four pillar washers now follow a much larger emitter
 *              rather than lead the circuit, and the device is named for
 *              what it does now: "Stretch Ceiling & Washers".
 *   sr_deco    191.0 -> 179.6, a 6% shift with no cause in the room. The
 *              pendants are unchanged and an emission shader does not
 *              reflect the panel above it; this is the 99.995th percentile
 *              of a pass carried by two very bright globes moving between
 *              sample seeds. The gain absorbs it, which is what a gain is for.
 *
 * Everything else came back within 1-2%, which is what says the re-render
 * is the same room.
 *
 * Every gain here is a measurement: each circuit rendered alone at full
 * output, through this file's own exposure and the AgX curve, bisected
 * until the frame mean hits the target its job implies.
 *
 *   0.25  the two circuits that light the room — general and linear
 *   0.12  the ones that light a thing — spots, track, tunable, the
 *         architectural line and the six per-vehicle circuits
 *   0.06  the ones that are decoration — pendants, floor, accent, colour
 *
 * v14 moved the layers a long way relative to each other, which is why no
 * old value survived. `sr_spot` went from twelve narrow beams that barely
 * registered to a wrap around the turntable car plus three low front
 * spots: its plate mean rose 65x and its gain fell from 52 263 to 355.
 * `sr_floor` gained the ring on the floor and rose 5.1x. `sr_general`
 * halved, `sr_arch` lost the pillar washes and gained the desk grazer, and
 * `sr_linear` moved its output off the diffuser and onto the floor.
 *
 * `sr_deco` is new: three opal globes over the reception desk. Like any
 * decorative circuit whose fixtures are in shot, its plate mean is carried
 * by a few hundred very bright pixels — 0.0369 against `sr_general`'s
 * 0.0164 from three globes against sixty-four downlights — so 0.06 is the
 * target that makes it read as glass rather than as a lamp.
 *
 * The six vehicle circuits are the exception worth knowing about, and the
 * reason is in their plates. Four heads aimed at one car in a 900 m² wide
 * shot leave 76% to 99% of the frame black, so a frame-mean target spends
 * all of its light on the few hundred pixels that are lit. At the 0.12
 * these are solved to, each car's own hotspot clips hard with the circuit
 * alone at full: zone 6 at 62% of the disc, zone 1 at 57%, zone 5 at 56%,
 * zone 4 at 34%. The scenes carry them below full for that reason, and the
 * figures are in the space file beside the levels. A frame mean is the
 * wrong statistic for a circuit that is deliberately not lighting the
 * frame, and the honest fix is a target measured at the car.
 *
 * Two things are deliberately absent. There are no RGBW layers: the sheet
 * puts colour on the feature-wall fins and nowhere else, so `sr_rgb` tints
 * its own plate and nothing follows it — which is also what keeps the cars
 * white under a coloured wall in New Car Launch. And there are no neutral
 * layers, because nothing here was rendered with its lamp colour baked in.
 */
export const SHOWROOM_PROFILE: PlateProfile = {
  gain: {
    sr_general: 50.98,
    sr_linear: 11.413,

    sr_spot: 347.0,
    sr_track: 406.0,
    sr_tunable: 4.8575,
    sr_arch: 2.8394,

    /**
     * Six four-head circuits, solved on the car and then on the room.
     *
     * Not on the frame. A frame-mean target asks a circuit that lights one
     * vehicle to light the whole picture, and the only way it can is by
     * amplifying what is nearly nothing everywhere else: at the gains that
     * produced, selecting a car covered the walls in grey denoiser cloud,
     * put visible 8-bit banding in the floor, and — the red coupe's spots
     * bouncing red light off red paint — turned the entire showroom pink.
     *
     * Each gain here is the lower of two measurements, with the noise gate
     * below already applied:
     *
     *   the car   the circuit alone at full reads a mean of 0.45 inside
     *             its own hotspot box, +/-8% of the frame
     *   the room  the same circuit puts no more than 0.06 on everything
     *             outside all six boxes
     *
     * Whichever binds first wins, because a vehicle circuit that lights
     * the room is not doing its job however bright the car gets.
     *
     *   zone  gain       car box  room   contrast  binds on
     *   1     110.5      0.384    0.060  6.4x      room
     *   2     605.4      0.147    0.060  2.5x      room
     *   3     1123.9     0.140    0.060  2.3x      room
     *   4     1095.1     0.286    0.060  4.8x      room
     *   5     5402.6     0.450    0.042  10.7x     car
     *   6     11209.7    0.450    0.006  73.6x     car
     *
     * Every one of those is the v15 side fill, which is the answer to "only
     * part of the car's top is lit". The four heads are at 5.6 m, offset
     * 2.6 m fore and aft and 2.2 m across, aimed at mid-body: twenty-eight
     * degrees off vertical, which is downlight. It lands on a roof, a
     * bonnet and a boot lid and leaves the flanks, the shoulder line and
     * the nose dark. Two collimated 0.9 m panels per car now rake the body
     * from 3.5 m out at waist height, and every zone's linear car-box mean
     * rose with them: zone 3 from 0.00002 to 0.0016, zone 4 from 0.0057 to
     * 0.0303, zone 1 from 0.0255 to 0.0388.
     *
     * The note that used to sit here said `sr_zone_2` and `sr_zone_3` could
     * not isolate their vehicle at any gain — 1.6x and 1.1x their own spill,
     * because their brightest pixels were the lit fixture on the ceiling
     * rather than the car under it — and that both wanted re-aiming in the
     * render. The fill is that re-aiming. They now reach 2.5x and 2.3x, and
     * their car-box means more than doubled, 0.097 -> 0.147 and 0.069 ->
     * 0.140. Those two cars are visibly lit when selected for the first time.
     *
     * Zone 1 is the one that gives something up: 7.0x to 6.4x, car 0.423 to
     * 0.384. It is the nearest and largest car in frame, so the share of its
     * fill that overshoots onto open floor is counted as room spill, and the
     * room cap binds harder than the extra light on the car repays. A 9% cut
     * in peak for light that reaches the sills and the nose is the trade the
     * client asked for.
     *
     * The spread angle is the whole trick, and the first attempt went
     * without it. At Blender's default 180 degrees these panels sprayed most
     * of their output past the car: zone 1 fell to 0.91x and zone 6 from
     * 1189x to 54x in linear light, which is a vehicle circuit that lights
     * the room. Collimated to 34 degrees, with the wattage cut by the
     * sin^2 the narrower cone concentrates by, they cover the body and
     * little else.
     */
    sr_zone_1: 110.5,
    sr_zone_2: 605.4,
    sr_zone_3: 1123.9,
    sr_zone_4: 1095.1,
    sr_zone_5: 5402.6,
    sr_zone_6: 11209.7,

    sr_deco: 179.6,
    sr_floor: 4.6229,
    sr_accent: 2.0182,
    sr_rgb: 110.1,
  },
  /**
   * 0.20. Gain and exposure are one calibration — only their product
   * matters — and the gains above were solved against this number, so
   * moving it invalidates all sixteen of them at once.
   */
  exposure: 0.2,
  tintSaturation: 0.55,
  /**
   * The three dimmer-only circuits, each pinned where the sheet puts it.
   *
   * The pendants are opal glass and the globes are in shot, so their
   * warmth is a property of the object. The device carries no `tunable`
   * range for the same reason; this is the other half of that statement.
   *
   * The accent and floor circuits are here for the opposite reason: they
   * had no entry at all, so they fell through to the engine's generic
   * 3000 K seed - a number nobody chose, visible on back-lit posters, the
   * wall reveals and the turntable halo. The sheet is explicit about both
   * ("keep accent lighting consistent with the showroom's primary CCT",
   * "match to the main display lighting"), and that primary is 4000 K.
   *
   * `sr_arch` is here now too, at the TOP of the range rather than the
   * bottom. The sheet gives it 3000-4000 K and the engine's unpinned seed
   * happens to land on 3000 — so a hundred and twenty metres of raft edge,
   * turntable ring, pillar slot, mezzanine edge and desk glow were running
   * at the warm end of what the client allowed, in a room whose Standard
   * CCT is 4000 K. Left open is not the same as left at the bottom.
   */
  fixedTint: { sr_deco: 2700, sr_accent: 4000, sr_floor: 4000, sr_arch: 4000 },
  neutralLayers: [],
  rgbwLayers: [],
  colourBus: "sr-rgb",
  /**
   * The six vehicle circuits, and only those.
   *
   * Each one lights a single car in a wide shot and needs a gain in the
   * thousands to do it, which turned what is nearly nothing across the
   * rest of its plate into something: grey denoiser cloud over the walls,
   * 8-bit banding in the floor, and — because the light bouncing off a
   * red car is red — a pink room whenever the red coupe was selected.
   * The gate removes the bounce and leaves the car.
   */
  noiseFloor: [
    "sr_zone_1",
    "sr_zone_2",
    "sr_zone_3",
    "sr_zone_4",
    "sr_zone_5",
    "sr_zone_6",
  ],
};
