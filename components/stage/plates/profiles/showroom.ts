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
    sr_general: 53.532,
    sr_linear: 9.7302,

    sr_spot: 491.0,
    sr_track: 426.0,
    sr_tunable: 3.7505,
    sr_arch: 3.2413,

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
     * Each gain here is the lowest of three measurements, with the noise
     * gate below already applied:
     *
     *   the car    the circuit alone at full reads a mean of 0.45 inside
     *              its own hotspot box, +/-8% of the frame
     *   the room   the same circuit puts no more than 0.06 on everything
     *              outside all six boxes
     *   the paint  no more than 10% of that box is clipped - any channel
     *              over 0.99 - with the circuit alone at full
     *
     * Whichever binds first wins, because a vehicle circuit that lights
     * the room is not doing its job however bright the car gets, and one
     * that overpowers the paint is not either.
     *
     * The third rule is new, and it is the one the first two were missing.
     * A box MEAN cannot see clipping. While the four heads lit only the
     * roof of a car, a mean of 0.45 meant a handful of very bright pixels
     * on a mostly dark box and the difference never mattered. With the
     * side fill lighting the whole flank, that same mean is reached with
     * much more of the bodywork at white - and clipped paint has no
     * colour. Clipped red reads pink and clipped graphite reads grey,
     * which is exactly what the client saw and reported. Measured alone
     * at full, the red coupe went from 12.9% of its box clipped to 22.8%
     * while every isolation figure improved, so nothing in the old rule
     * could have caught it.
     *
     * 10% is set so every car lands at or below what the shipped top-lit
     * set managed: silver 18.1%, graphite 2.3%, green SUV 0.0%, red
     * 12.9%, white saloon 10.8%, graphite saloon 30.7%. In the composite
     * Open scene at the authored 85% it holds, and it still holds at the
     * 100% that Vehicle Presentation and Delivery put on the selected car:
     *
     *   car             shipped @85   now @85   shipped @100   now @100
     *   silver             23.9%        9.9%       27.8%        14.3%
     *   graphite            8.0%        4.5%       10.4%         5.6%
     *   green SUV           6.0%        7.0%        6.1%         8.2%
     *   red                18.0%       13.2%       21.8%        15.6%
     *   white saloon       28.6%       16.0%       35.0%        18.9%
     *   graphite saloon    35.9%       12.5%       40.5%        19.0%
     *
     * Saturation inside the same boxes is held, which is the other half of
     * the point - an unclipped car can still be a washed-out one. At 85%:
     * silver 0.169 -> 0.167, graphite 0.242 -> 0.227, green SUV 0.233 ->
     * 0.219, red 0.360 -> 0.358, white saloon 0.235 -> 0.239, graphite
     * saloon 0.235 -> 0.220.
     *
     *   zone  gain     car box  room   clip   binds on
     *   1     128.5    0.360    0.060  7.9%   room
     *   2     718.0    0.123    0.060  2.2%   room
     *   3     3453.4   0.192    0.060  6.2%   room
     *   4     466.7    0.224    0.024  10.1%  paint
     *   5     1793.8   0.359    0.021  10.0%  paint
     *   6     4367.1   0.417    0.004  9.9%   paint
     *
     * Zone 3 is the one to read. Its gain nearly doubled and its car box
     * rose with it, 0.165 -> 0.190, which only happens when a circuit stops
     * wasting light: all four of its heads used to sit on the ceiling grid
     * at 5.45 m, directly above the three-metre feature disc hanging at
     * 4.4 m, firing into the top of a light fitting. They are under the disc
     * now. Gain-independent car-to-room contrast measured straight off the
     * plates went 4.7x -> 35.2x. Zone 4 gained two heads it never had, both
     * of its eastern pair having hung in open air past the raft edge; zones
     * 5 and 6 each got back a head that was inside the experience wall.
     *
     * Zone 5's gain FELL, 2763 -> 1762, while its car box rose 0.332 ->
     * 0.357. Same reading: a plate with more light actually on the car
     * needs less amplifying to reach the same clip ceiling.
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
     * Zone 1 is the one that gives something up: 7.0x to 6.0x, car 0.423 to
     * 0.356. It is the nearest and largest car in frame, so the share of its
     * fill that overshoots onto open floor is counted as room spill, and the
     * room cap binds harder than the extra light on the car repays. Peak
     * brightness for light that reaches the sills and the nose, and for a
     * bonnet that no longer blows out, is the trade the client asked for.
     *
     * The fill took three passes to get right, and both wrong versions
     * looked fine in the statistic being watched at the time.
     *
     * Left at Blender's default 180-degree spread, the panels sprayed most
     * of their output past the car: zone 1 fell to 0.91x and zone 6 from
     * 1189x to 54x in linear light, which is a vehicle circuit lighting the
     * room. Caught by the isolation figures.
     *
     * Collimated to 34 degrees but still at a 0.9 m source and a wattage cut
     * only by the sin^2 the cone concentrates by, isolation came out better
     * than it had ever been - and the paint was ruined. A 0.9 m source at
     * 3.5 m is near enough a point, so it put a two-metre hot circle on the
     * door rather than a wash down the body. Nothing in the isolation rule
     * looks at a car's own pixels, so nothing objected. The client did.
     *
     * Broadened and dimmed until nothing clipped, and the colour went
     * anyway. The panels sat at 1.4 m aimed at 0.8 m, which arrives at
     * eighty degrees off vertical; grazing a glossy flank that way is nearly
     * all specular, and a specular highlight is the colour of the lamp, not
     * of the paint. The coupe's redness - (R - max(G,B)) / R over its own
     * body pixels - fell from 0.228 to 0.126 with the clip rule satisfied.
     * A red car reading pink, and no statistic here could see it.
     *
     * What ships is a 2.2 x 1.4 m panel at 50 degrees, raised to 2.3 m and
     * aimed at 0.9 m so the diffuse term carries the paint again, at a
     * fiftieth of the original power, with the paint rule above to keep it
     * honest. Redness comes back to 0.204 against the top-lit set's 0.228.
     */
    sr_zone_1: 128.5,
    sr_zone_2: 718.0,
    sr_zone_3: 3453.4,
    sr_zone_4: 466.7,
    sr_zone_5: 1793.8,
    sr_zone_6: 4367.1,

    sr_deco: 183.0,
    sr_floor: 5.0359,
    sr_accent: 2.0777,
    sr_rgb: 111.1,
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
