"""
Build the ceiling-fan frame atlas from a set of `--fanblur --fanframe N` renders.

    python3 convert_fanseq.py out_office ../public/plates/office_fanseq

This is the tool `render/README.md` spent a year recording as missing. Its
absence had a real cost: when v20 removed `fan_light_disc` at the client's
request, the atlas could not be rebuilt to match, the light's unlit geometry
stayed in every frame as a black ellipse, and the client found it.

What it writes, per circuit that lights the fan:

    hd/<layer>.webp   a cols x rows sheet of tiles, frame i at (i%cols, i//cols)
    sd/<layer>.webp   the same at half size, for phones
    fanseq.json       tile geometry and the scale each atlas decodes by

Encoding is the base plates' exactly - `linear = pow(texel, gamma) * scale`,
and `scale` is one number per layer across the whole sequence rather than per
frame, because a per-frame white point would make the fan flicker as the
blades turn. See `components/stage/plates/fanseq.ts` for the other side.

Frame 0 is the fan where the base plate has it, so tile 0 is the base render
with blurred blades and nothing else moved. `--check ../public/plates/office`
measures that against the real plate and is worth running every time.
"""

import json, os, sys
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from convert_plates_v4 import read_layers, encode, GAMMA, PCT, HEADROOM, WEBP_QUALITY

FRAMES, COLS, ROWS = 24, 5, 5
PERIOD_DEG = 120.0


def frame_path(src, i):
    tag = "final_fan" if i == 0 else f"final_fan{i:02d}"
    return os.path.join(src, f"passes_{tag}_0001.exr")


def main():
    if len(sys.argv) < 3:
        sys.exit("usage: convert_fanseq.py <out_office> <public/plates/office_fanseq> [--check <base plate dir>]")
    src, out = sys.argv[1], sys.argv[2]
    check = sys.argv[sys.argv.index("--check") + 1] if "--check" in sys.argv else None

    hs = json.load(open(os.path.join(src, "hotspots.json")))
    u0, v0, u1, v1 = hs["fan_rect"]

    frames = []
    for i in range(FRAMES):
        p = frame_path(src, i)
        if not os.path.exists(p):
            sys.exit(f"missing frame {i}: {p}")
        frames.append({k: v for k, v in read_layers(p).items() if k != "beauty"})
        print(f"  read frame {i:2d}  {os.path.basename(p)}")

    h, w = next(iter(frames[0].values())).shape[:2]
    x0, y0 = int(round(u0 * w)), int(round(v0 * h))
    x1, y1 = int(round(u1 * w)), int(round(v1 * h))
    tw, th = x1 - x0, y1 - y0
    if tw % 2 or th % 2:
        # The SD sheet is a clean half of the HD one, which it cannot be from
        # an odd tile. Grow toward the inside of the frame, never past its edge.
        x0 -= tw % 2 and x0 > 0
        y0 -= th % 2 and y0 > 0
        tw, th = x1 - x0, y1 - y0
    print(f"plate {w}x{h}   rect px [{x0},{y0},{x1},{y1}]   tile {tw}x{th}")

    for sub in ("hd", "sd"):
        os.makedirs(os.path.join(out, sub), exist_ok=True)

    layers = sorted(set().union(*(f.keys() for f in frames)))
    rng = np.random.default_rng(7)
    manifest = {
        "frames": FRAMES, "cols": COLS, "rows": ROWS, "period_deg": PERIOD_DEG,
        "gamma": GAMMA, "tile": [tw, th], "tile_sd": [tw // 2, th // 2],
        "rect_px": [x0, y0, x1, y1],
        "rect_uv": [x0 / w, y0 / h, x1 / w, y1 / h],
        "plate_size": [w, h],
        "layers": {},
        "note": "decode like the base plates: linear = pow(texel, gamma) * scale; "
                "frame i at (i % cols, i // cols); frame 0 == base plate",
    }

    for name in layers:
        tiles = []
        for f in frames:
            img = f.get(name)
            if img is None:
                tiles.append(np.zeros((th, tw, 3), np.float32)); continue
            tiles.append(np.nan_to_num(np.maximum(img[y0:y1, x0:x1], 0), nan=0.0, posinf=0.0, neginf=0.0))

        # One white point for the whole sequence. Per frame, a blade crossing a
        # bright patch would move the percentile and the fan would pulse.
        lum = np.concatenate([t.max(-1).ravel() for t in tiles])
        nz = lum[lum > 1e-6]
        scale = float(np.percentile(nz, PCT) * HEADROOM) if nz.size else 0.0
        if scale <= 0:
            print(f"  {name:12s} empty in the fan rect, skipped"); continue

        sheet = np.zeros((th * ROWS, tw * COLS, 3), np.float32)
        for i, t in enumerate(tiles):
            r, c = divmod(i, COLS)
            sheet[r * th:(r + 1) * th, c * tw:(c + 1) * tw] = t
        encode(sheet, scale, rng).save(os.path.join(out, "hd", f"{name}.webp"),
                                       "WEBP", quality=WEBP_QUALITY, method=6)
        small = sheet.reshape(sheet.shape[0] // 2, 2, sheet.shape[1] // 2, 2, 3).mean((1, 3))
        encode(small, scale, rng).save(os.path.join(out, "sd", f"{name}.webp"),
                                       "WEBP", quality=WEBP_QUALITY, method=6)
        kb = os.path.getsize(os.path.join(out, "hd", f"{name}.webp")) / 1024
        manifest["layers"][name] = {"scale": round(scale, 6)}
        print(f"  {name:12s} scale {scale:10.4f}   hd {kb:6.0f} KB")

    with open(os.path.join(out, "fanseq.json"), "w") as f:
        json.dump(manifest, f, indent=1)
    print("done:", out)

    if check:
        """
        Frame 0 against the base plate.

        A mean over the tile is not enough on its own and this is not a
        hypothetical: the first atlas built by this script had the fan
        rotated a hundred degrees out of position and smeared across a third
        of a turn, and the mean difference on `ow_general` still read 0.04%.
        The fan is a small bright thing in a large flat tile, so it can be
        completely wrong while the average barely moves.

        So: the worst pixel, which catches the fan being somewhere else, and
        the edge energy, which catches it being smeared into a grey disc.
        Frame 0 should sit a little under the base plate on edges - it has
        one exposure of blade travel in it - and nowhere near half.
        """
        print("\nframe 0 against the base plate (it should be the same render, blades aside):")
        base_man = json.load(open(os.path.join(check, "manifest.json")))["layers"]

        def edges(a):
            g = a.mean(axis=2)
            g = g / max(g.max(), 1e-9)
            return float(np.abs(np.diff(g, axis=0)).mean() + np.abs(np.diff(g, axis=1)).mean())

        worst = 0.0
        for name in manifest["layers"]:
            bp = os.path.join(check, "hd", f"{name}.webp")
            if not os.path.exists(bp):
                print(f"  {name:12s} not in the base set"); continue
            a = np.asarray(Image.open(os.path.join(out, "hd", f"{name}.webp")).convert("RGB"), np.float32) / 255
            b = np.asarray(Image.open(bp).convert("RGB"), np.float32) / 255
            lin_a = np.power(a[0:th, 0:tw], GAMMA) * manifest["layers"][name]["scale"]
            lin_b = np.power(b[y0:y1, x0:x1], GAMMA) * base_man[name]["scale"]
            m = max(lin_b.max(), 1e-6)
            mean = np.abs(lin_a - lin_b).mean() / m
            mx = np.abs(lin_a - lin_b).max() / m
            ea, eb = edges(lin_a), edges(lin_b)
            worst = max(worst, mx)
            flag = "  <-- look at this" if mx > 0.5 or ea < eb * 0.6 else ""
            print(f"  {name:12s} mean {mean * 100:5.2f}%  worst pixel {mx * 100:6.1f}%"
                  f"  edges {ea:.5f} vs {eb:.5f}{flag}")
        print(f"\n  worst pixel across every layer: {worst * 100:.1f}% of that layer's peak")
        if worst > 0.5:
            print("  that is too much for the same render with the blades moved -"
                  " check the fan has not left its axis")


if __name__ == "__main__":
    main()
