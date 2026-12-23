import type { PlateProfile } from "../profile";

/**
 * The hotel restaurant's calibration, for the v8h re-render.
 *
 * Carried unchanged through the v10 re-render, December 2026, and that is
 * the finding rather than an omission.
 *
 * The plate decode recovers absolute radiance - `pow(texel, gamma) * scale`
 * - so a circuit whose fixtures did not change reproduces itself at the
 * same gain however much the scale moves. Measured against the shipped set
 * with the gains below untouched, circuit alone at full: rs_tunable 1.00x,
 * rs_cove 1.00x, rs_pendant 0.99x, rs_feature 0.99x, rs_table 1.01x. Five
 * circuits inside a per cent is a better proof that v10 changed only what
 * it meant to than the plate scales are - those drift up to 2% on sampling
 * noise alone, and rs_arch's moved by a factor of ten.
 *
 * Four circuits moved, and each is a thing the client asked for:
 *
 *   rs_general  2.10x   the downlight grid went from 16 heads to 62
 *   rs_arch     2.74x   the columns are washed, not spotted
 *   rs_rgb      0.81x   the pier floor uplights were removed
 *   rs_shelf    1.07x   the bar's top shelf got the strip it was missing
 *
 * None is re-anchored back to 0.25 / 0.12, and that is deliberate. Holding
 * rs_general at its old frame mean would dim every head to pay for the ones
 * that were added, which is the opposite of what "please add ceiling
 * downlights" asks for. At the same gain each head delivers exactly what it
 * delivered before and the room is brighter because there are more of them,
 * which is what adding fixtures does.
 *
 * 62 heads, not the 67 or 75 earlier passes built. v8 declared 80 grid
 * positions and its own exception rules killed 64 of them, leaving 16 in a
 * room whose space file claimed 42 - which is why the client kept asking
 * for downlights. v10 lays the grid properly and then takes back out the
 * thirteen he struck in his December markup, which are the whole bar-strip
 * column plus three on the right.
 *
 * rs_general's plate scale goes 1.27 to 22.18, which looks alarming and is
 * not. The scale is the 99.995th percentile, and the grid put lens apertures
 * two metres from the camera. The circuit still encodes its room light at
 * 43/255 against v8's 51/255, and the room reads: Day clips 3.42% to 3.59%,
 * every clipped pixel single-channel, and NO pixel in any scene with two
 * channels at the rail.
 *
 * rs_arch is the circuit to watch if this room is ever re-lit. It carries
 * both the pier grazers and the runs along the ceiling fins, and those are
 * different jobs - any grazer bright enough to read on a column pushes the
 * whole circuit past what the fins are calibrated for. Three versions were
 * thrown away learning that: a 230 W spot at 62 degrees took it to 9.3x, a
 * 62 W linear washer to 15.8x, and both lit the entire room rather than the
 * columns. The 2.74x here is a single 260 W spot at 38 degrees aimed
 * straight down the face. If it ever needs to be brighter than this, split
 * it the way rs_shelf was split out of rs_feature in v8.
 *
 * **v11 raised rs_arch 1.24x without touching this gain, and that is a
 * fix rather than a drift.** One of the two pier grazers had been sitting
 * on top of a timber slat fin since v10 - every ray out of it stopped
 * within 150 mm - so the circuit was only ever delivering one column's
 * worth of light. Measured on the plate alone, pier_1's region max was
 * 0.0362 against pier_0's 0.4606; it is 0.3260 against 0.4233 now, and
 * the rest is viewing angle. Scene means move between +0.002 and +0.005,
 * three-channel clipping stays at 0.000%, so the gain stays where it is:
 * the circuit is doing the job it was calibrated for, finally with both
 * fixtures in it. The warning above still stands for anything brighter.
 *
 * Scene means, shipped then v10: Day 0.302/0.315, Lunch 0.297/0.318,
 * Evening 0.175/0.218, Dinner 0.139/0.154, Fine Dining 0.099/0.103, Private
 * Event 0.239/0.316, Party 0.166/0.191, Cleaning 0.357/0.449. Fine Dining
 * barely moves because it runs rs_general off, which is the check that the
 * rise is the downlights and nothing else.
 *
 * Not lumen-proportional, and deliberately so. `--gains` divides a
 * circuit's lumen share by its plate mean, and v8 changed what a plate
 * *contains*: every circuit now carries its own fixtures, so a downlight
 * lens, a strip or a pendant globe glows inside its own layer and is dark
 * when that circuit is at zero. A few hundred pixels of bright lens then
 * outweigh the wash the circuit actually throws, and the lumen line puts
 * the decorative layers far too high and the ambient ones far too low —
 * which is what produced the overexposed scenes in the first v8 pass.
 *
 * So each circuit is solved alone at full against a target chosen by what
 * the circuit is *for*, with `measure-plates.py`'s own anchor maths:
 *
 *   0.25  the three ambient layers — general, track, cove
 *   0.12  the four accent layers — feature, shelf, arch, table — and rgb
 *   0.06  the pendants, which are an object in frame rather than a layer
 *
 * Measured alone at full, in that order: 0.250, 0.247, 0.247 / 0.118,
 * 0.113, 0.035, 0.118, 0.131 / 0.060. `rs_general` anchors the set and
 * clips 2.60% of the frame at full, which is its own forty-two lenses.
 *
 * One layer misses its target and is capped instead. `rs_arch` reads 0.035
 * against 0.12, and reaching it needs a gain near 55,000 — at which the
 * layer amplifies path-tracer sampling noise rather than lighting
 * anything: high-frequency energy across a ceiling region containing no
 * fixture rises 85x between 3,000 and that figure. Its plate is nearly
 * empty, a mean of 0.00007, holding one lit object on the right of frame
 * and no architectural wash at all where v7 held 256 times the linear
 * energy. 8,000 lets that object read without flaring. This wants a
 * re-render rather than a gain.
 *
 * v8h re-rendered `rs_general` alone, to make the lit lenses read: its
 * plate mean rose 1.10x and its lit coverage 81% -> 87%, which moved the
 * anchor from 669.1 to 512.5. Every other circuit's plate is identical to
 * within encoder noise, so every other gain is unchanged — the room is the
 * brightness it was, and the scene table below is the only thing moving it.
 *
 * The two exterior layers are measured inside a mask of the glazing rather
 * than a box over the right of frame, and the night figure is a median
 * rather than a mean. See `scripts/measure-plates.py`, which carries the
 * targets:
 *
 *   sky     01:00, circuits off — glass median 0.03-0.12, p98 above 0.45.
 *   sky_day 13:00, circuits off — glass mean 0.65-0.80, frame not clipping.
 *
 * Both are `--solve` output against this render: 0.075 and 0.725.
 */
export const RESTAURANT_PROFILE: PlateProfile = {
  gain: {
    rs_general: 512.5,
    rs_tunable: 1058.9,
    rs_cove: 1577.0,
    rs_pendant: 2.5753,
    rs_arch: 8000,
    rs_feature: 10.9,
    rs_table: 138.0,
    /**
     * The bottle displays, the back bar and the wine wall, split out of
     * `rs_feature` in v8. Its lumen share would be 4.0; 10.0 is what puts
     * it on the 0.12 accent target, and at that gain the shelves clip
     * 1.42% of the frame — lit glass rather than glare.
     */
    rs_shelf: 10.0,
    rs_rgb: 73,
    /**
     * `sky_day` carries the daytime view and the light coming in with it, so
     * it is the one that has to make the room read as naturally lit. `sky`
     * is the night view and sits lower, because a city at night should be
     * visible through the glass without lighting the dining room. The three
     * sun angles are accents on top of whichever view is showing;
     * `day_morning` needs 600 to register at all, its plate decoding to a
     * mean of 0.00001, which is close enough to empty that it is listed
     * mostly so the asymmetry is on the record.
     */
    sky: 6.841,
    sky_day: 44.594,
    day_morning: 600,
    day_midday: 25,
    day_evening: 15,
  },
  exposure: 0.25,
  tintSaturation: 0.55,
  /**
   * The pendants are smoked amber glass and the globes are in shot, so that
   * warmth is a property of the object rather than of the beam; tinting it
   * again by a 2000 K circuit colour applies it twice.
   */
  /**
   * `rs_arch` joins `rs_shelf` here because the client's CCT sheet makes it
   * Fixed 3000 K, which took its `tunable` range out of the space file. A
   * dimmer-only circuit carries the engine's generic 3000 K seed, and
   * tinting by that is tinting by an accident even when the number happens
   * to be right - so it is stated.
   */
  fixedTint: { rs_shelf: 3000, rs_arch: 3000 },
  neutralLayers: ["rs_pendant"],
  /**
   * A cove run and a linear architectural profile are almost always RGBW in
   * a room specified like this — the white dies light dinner, the colour
   * dies are why the same floor can be sold for a party.
   */
  rgbwLayers: ["rs_cove", "rs_arch"],
  colourBus: "rs-rgb",
};
