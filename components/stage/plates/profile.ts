/**
 * Everything about compositing a plate set that is true of one room only.
 *
 * The pipeline itself — decode, sum, tone map — is the same for every space.
 * What is not the same is the calibration: which layers are out of
 * proportion and by how much, how hard the whole composite should be driven,
 * which fixtures carry their own colour, and which of them are RGBW and
 * follow a colour bus. Those are properties of a particular render of a
 * particular room, so they live here rather than as constants in the
 * renderer, and a space names the one it wants.
 *
 * A profile is a measurement, not a preference. `scripts/measure-plates.py`
 * derives the gains and the two luminance targets, and re-running it is the
 * right response to a re-render — nudging the numbers by eye is not.
 */

export interface PlateProfile {
  /** Per-layer gain. A layer not listed is used at its encoded scale. */
  gain: Record<string, number>;
  /**
   * Exposure on the summed HDR, before the tone curve.
   *
   * Applied once, after every layer has been added in linear — never per
   * layer, which tone-maps the same pixel repeatedly and is what makes a
   * composite go flat and brown. It and the gains are one calibration: what
   * matters is their product and where that lands on the AgX curve.
   */
  exposure: number;
  /**
   * How far a colour temperature is allowed to pull the picture.
   *
   * A blackbody tint at unit luminance really is a saturated orange at
   * 2700 K; rooms do not look like that because the eye adapts to the
   * illuminant and a still frame gives it nothing to adapt to. This pulls
   * the chroma back toward neutral so warm white reads as warm white.
   *
   * 0..1 for a set with no `referenceK`, where 1 is the full blackbody
   * chroma and anything above it is colour the illuminant does not have.
   * With a reference the figure is relative to that instead, so the ceiling
   * is a look decision rather than a physical one — but values above 1 are
   * still inventing chroma and want a reason. See `measure-plates.py --tint`,
   * which solves these against a travel target rather than the eye.
   */
  tintSaturation: number;
  /**
   * The illuminant the room is held to have adapted to, in kelvin.
   *
   * Absent, a circuit's colour is taken against equal-energy white, which is
   * what this renderer always did and is why `tintSaturation` had to sit at
   * 0.40: the whole blackbody chroma, undiscounted, is sodium at the warm
   * end. The cost was that the useful part went with it — a 2700-4000 K
   * slider moved the bedroom by a mean ΔE of 2.89 end to end, which is to
   * say not at all, and the client reported exactly that in all five rooms
   * calibrated this way.
   *
   * Set, the colour is taken *relative* to this temperature, so the
   * saturation can run near full without the warm end going orange. The
   * figure is a look decision and not a recovery of anything: every lamp in
   * every build renders at `ld.color = (1, 1, 1)`, and the per-circuit tint
   * in the compositor feeds the preview rather than the saved passes, so a
   * plate carries no illuminant colour to recover. The midpoint of the
   * room's tunable range is the sane default and measured better than
   * anchoring at the white end in four rooms of five — but it is a number
   * per room rather than one derived here, because a room mixes ranges (the
   * cabin's cove is 2700-5000 K and its task light 3000-5000 K) and because
   * the boardroom genuinely prefers its white end.
   *
   * Optional, and absent it computes bit-identically to before. That is what
   * lets the five rooms the client reported move while the other five stay
   * exactly as they were graded.
   */
  referenceK?: number;
  /** Layers whose plate already carries the colour of its own fixtures. */
  neutralLayers: string[];
  /**
   * Circuits wired at a fixed colour temperature, in kelvin.
   *
   * A dimmer-only fixture has no colour control, but the store still gives
   * its state a `cct` — 3000 K, because every state needs a number. Tinting
   * the plate by that is tinting it by an implementation detail: the sheet
   * says these circuits are 2700 K warm white and they should look it
   * whatever the engine happened to seed.
   *
   * Only for layers that are *not* in `neutralLayers`. A plate that already
   * carries its fixture colour wants no tint at all, not a different one.
   */
  fixedTint?: Record<string, number>;
  /**
   * Layers whose fixtures are RGBW rather than tunable white.
   *
   * While `colourBus` is running saturated these take its hue at full
   * saturation instead of sitting on the blackbody locus.
   */
  rgbwLayers: string[];
  /** Device id the RGBW layers take their hue from, or null for none. */
  colourBus: string | null;
  /**
   * Layers that get a noise gate on the raw texel, before the decode.
   *
   * For a circuit that lights one object in a wide shot. Most of its plate
   * is the faint bounce of that object against the rest of the room, and
   * at the gain such a circuit needs — hundreds of times what a room-wide
   * layer takes — that bounce stops being faint. The 8-bit floor becomes
   * visible banding, the path tracer's denoiser leaves grey cloud patches
   * across the walls, and anything the lit object is coloured reflects
   * that colour over the whole frame: four spots on a red car turned the
   * showroom pink.
   *
   *     m     = max(r, g, b)
   *     keep  = max(m - 0.02, 0) / 0.98 * smoothstep(0.015, 0.04, m)
   *     texel = texel * keep / m
   *
   * On the encoded value rather than the decoded one, because that is
   * where the quantisation is, and keyed on the peak channel rather than
   * run on each. Per channel it subtracts the same amount from the
   * weakest channel first, so a dim reddish pixel survives as a pure red
   * one: measured on the red coupe's circuit, a per-channel gate left the
   * room at R/G 2.25 against 2.17 with no gate at all, and this one
   * brings it to 2.07 at the same brightness on the car. One key, applied
   * to all three, takes a pixel to black without changing its hue on the
   * way. The smoothstep keeps the gate from showing an edge of its own.
   */
  noiseFloor?: string[];
}

/** Sensible nothing, for a plate set with no calibration of its own. */
export const NEUTRAL_PROFILE: PlateProfile = {
  gain: {},
  exposure: 1,
  tintSaturation: 1,
  neutralLayers: [],
  rgbwLayers: [],
  colourBus: null,
};

export function gainOf(profile: PlateProfile, layer: string): number {
  return profile.gain[layer] ?? 1;
}

/** How long clock-driven layers take to catch up, in milliseconds. */
export const CLOCK_EASE_MS = 1500;
