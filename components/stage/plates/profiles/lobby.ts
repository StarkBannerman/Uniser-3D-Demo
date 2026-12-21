import type { PlateProfile } from "../profile";

/**
 * The hotel common area's calibration.
 *
 * Re-balanced against the v16 plates, November 2026.
 *
 * Started from `scripts/measure-plates.py --gains`, spread across the
 * circuits in proportion to `fixtures x lumensEach` from the space file,
 * then held against what the room actually looked like before the
 * re-render. The two exterior layers are solved inside the glazing mask
 * against the same targets the restaurant uses: night glass median
 * 0.03-0.12, and daytime glass mean 0.65-0.80.
 *
 * `ca_tunable` is anchored at 0.25 now, which is 134, and that is a
 * reversal of what this header argued for two revisions.
 *
 * The old reasoning: the gain was solved to reproduce what v15 put on
 * screen, 51.26, on the grounds that "the lobby's brightness has always
 * been set by its scene table rather than by a single-circuit anchor".
 * The number it rejected was this one — the header even computed it, and
 * said anchoring there "would roughly double every scene in the room" as
 * though that settled it.
 *
 * It did not settle it, because nobody had asked whether the room was
 * bright enough. The client did: in the morning scene, with the lights
 * on, the light impact was not showing at ground level. `ca_tunable` is
 * the circuit that does the floor — alone at full it reads 0.288 there
 * against 0.045 on the ceiling, 86.6% of its visible effect below waist
 * height — so it is the right circuit to answer that with, and reproducing
 * an older render is not a reason to keep a room under-lit.
 *
 * Measured across all seven scenes, the move costs nothing: clipping goes
 * 0.35% to 0.37% in Morning, 4.11% to 4.13% in Day, 0.13% to 0.19% at
 * Night. The clipped pixels in Day and Welcome are the glazing and were
 * always there. The floor gains 10-24% depending on the scene, and with
 * the daylight-harvesting floor raised alongside it (see `ca-daylight` in
 * the space file, which was the larger half of the problem) the Morning
 * marble goes 0.340 to 0.497.
 *
 * `ca_deco` stays at 6.4 and is the one circuit meant to change. v16 lights
 * every candle on the chandelier, puts a sparkle inside each crystal tier
 * and a glow down onto the lounge, and hangs four opal globes over the
 * table; at the same gain the circuit decodes 2.4x brighter than v15
 * (0.0234 to 0.0570 alone at full). Evening clips 0.45% of the frame with
 * it at 100, against the 2% the brief allows, so it keeps the whole rise.
 *
 * `ca_accent` was 2916 and is 800, which is the re-render this file has been
 * waiting on since November finally arriving. v16 put the art profile's lamp
 * inside its own housing, so the circuit lit nothing: measured at the same
 * gain on both plate sets, the art wall reads 0.00033 on v16 and 0.09802 on
 * v18 — three hundred times the light, from unsealing one fixture.
 *
 * So the old gain was not a calibration, it was a circuit being shouted at
 * to make up for a lamp in a box, and carrying it over would have blown the
 * artwork to white. 800 is solved on the art wall rather than on the frame:
 * 0.02% of that box clipped against 8.55% at the old figure, and the piece
 * keeps its surface instead of reading as a lit oval of nothing. A frame-mean
 * target is no use for this circuit for the reason the paragraph below gives
 * — thirty narrow spots in a wide shot leave almost every pixel black, and
 * anchoring on that asks for 23 260.
 *
 * The other five fixed circuits are solved to reproduce v16 exactly, because
 * nothing else in the room changed: the only new geometry is the shading
 * hardware, the ceiling speakers and that one unsealed lamp. Their gains all
 * landed within 0.3% of where they were, which is the check that the
 * re-render did what it was supposed to and nothing more.
 *
 * The widest gap is still the accent circuit, and that is honest: thirty
 * narrow spots on artwork and plants in a wide shot leave almost every
 * pixel of their plate black.
 */
export const LOBBY_PROFILE: PlateProfile = {
  gain: {
    ca_tunable: 133.2,
    ca_arch: 3.6086,
    ca_deco: 6.4074,
    ca_feature: 7.8919,
    /**
     * Unchanged at 2916, and it cannot fix what is wrong here.
     *
     * v16 replaced the art wall's two 260 W spots with one centred 420 W
     * profile, and the wall went dark: its pixels decode to 0.00000 in
     * this layer against v15's 0.00742, which is not dimmer, it is
     * nothing. In the Event scene the wall reads 0.231 where v15 read
     * 0.758 — 30% of it, and all of that from other circuits.
     *
     * The cause is in `render/lobby_build_v16.py:463`. `cyl()` places a
     * cylinder with its *base* at the point given, so `art_profile_head`
     * spans z 4.40 to 4.60, and `art_profile` sits at z 4.52 — the spot is
     * inside its own closed metal housing, on its axis. A gain cannot
     * reach light that was never traced: taking this layer to 150 000
     * brings the wall to 0.125, still a sixth of v15, and by then the
     * plants and floor pools the circuit also lights are at 23x.
     *
     * So it is left where it is, which keeps everything the circuit still
     * reaches at exactly its v15 brightness, and the fix belongs in the
     * next render — drop the light below the housing, or shorten it.
     */
    ca_accent: 800,
    ca_cove: 12.9087,
    ca_facade: 17.4013,
    /**
     * The view and the sun, separately.
     *
     * `day_sky` is the blue outside seen through the glass and `sky` is the
     * city after dark; they crossfade, and a scene that names an hour sets
     * them directly. The three sun passes sit on top of whichever is
     * showing and are accents rather than illumination — a lobby this size
     * is lit by its own fixtures even at noon.
     */
    sky: 1.67,
    /**
     * The view, and the sun on top of it.
     *
     * `day_sky` runs at about two and a half times what the glazing solve
     * asks for. That solve matches how bright the sky *looks* through the
     * glass and got that right while leaving the room behind it dark — at
     * 1 PM the ceiling was black and the lobby read dimmer than it did at
     * midnight. These layers carry the daylight bouncing in as well as the
     * view, so they are worth more than the view alone says.
     *
     * The three suns are solved against the scene table rather than
     * against the glass: `day_midday` so Day lands at 0.32, and
     * `day_morning` low because by the time the sky is at 70% Morning is
     * already at 0.270 and the brief wants about 0.27. At 2 the early sun
     * is visible in the frame without pushing Morning up level with Day,
     * which is also how a low sun at half past seven actually behaves.
     */
    day_sky: 6.46,
    day_morning: 2,
    day_midday: 8.1,
    day_evening: 4.5,
  },
  /**
   * 0.10, which is the lowest of the three rooms and for a plain reason:
   * the lobby's plates are the brightest. Six of its seven circuits decode
   * to frame means an order of magnitude above the restaurant's, because
   * they light a pale double-height room with a polished floor rather than
   * a dark dining one.
   *
   * Measured scene means on the v16 plates, with the v15 figure each one
   * replaces beside it — those were stale by a wide margin and are
   * corrected here rather than carried forward:
   *
   *   Night 0.151 (0.145)    Cleaning 0.355 (0.183)   Event 0.250 (0.233)
   *   Morning 0.267 (0.266)  Evening  0.280 (0.276)   Welcome 0.381 (0.375)
   *   Day 0.298 (0.299)
   *
   * Worst-case clipping is 4.79%, in Welcome, and it is single-channel
   * everywhere: no pixel in any scene of this room has two channels at the
   * rail, and the peak display luminance across all seven is 0.926.
   *
   * The two that moved are both deliberate. Cleaning nearly doubled because
   * it now runs every circuit at full instead of three. Evening and Event
   * rose a few per cent on the new decoratives. Day sits above Evening by
   * mean and the ranking is not the point: Day is cool and even where
   * Evening is warm and pooled, which is the thing a mean cannot see.
   */
  exposure: 0.1,
  tintSaturation: 0.55,
  /**
   * Six of the seven circuits are fixed warm white on the sheet, and the
   * plates were rendered that way — re-measured on v16, the cove is R/B
   * 1.54, the accent 2.03, the decoratives 1.64 (up from 1.28: the new
   * chandelier candles are warmer than what they replaced) and the water
   * wall 0.45, which is blue and must keep that too. A 2700 K tint on top
   * of any of them is R/B 2.8
   * again, and the two multiply into something closer to sodium than to a
   * hotel lobby. So the circuits that already carry their colour keep it,
   * and only the tunable downlights are tinted, which is also the only
   * circuit whose colour the client can actually change.
   */
  neutralLayers: ["ca_cove", "ca_deco", "ca_accent", "ca_feature"],
  /**
   * The two circuits that are fixed warm white and whose plates are not.
   *
   * `ca_cove`, `ca_deco`, `ca_accent` and `ca_feature` are left alone
   * above — not because a lamp colour is baked into them, but because what
   * is baked in is the SUBJECT's colour. Measured off the plates, accent
   * reads R/G 0.64 and feature reads B/G 1.99: that is the planting and
   * the water wall, not a lamp. Tinting those by a fixture CCT turns a
   * blue water feature orange.
   *
   * These two came out neutral, so they need the colour the sheet
   * specifies — and they need it stated, because a dimmer-only fixture's
   * state carries the engine's default 3000 K and tinting by that is
   * tinting by an accident. 3000 K, not the 2700 K this file used to
   * claim the sheet asked for: the client's own CCT-by-circuit sheet has
   * `ca_arch` (linears, pillars) and `ca_facade` both at fixed 3000 K.
   */
  fixedTint: { ca_arch: 3000, ca_facade: 3000 },
  rgbwLayers: [],
  colourBus: null,
};
