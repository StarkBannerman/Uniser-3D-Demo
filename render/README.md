# Re-rendering a room

The ten rooms in this demo are not real-time 3D. Each one was path-traced
offline in Blender, once per lighting circuit, and the web app sums those
images live. That is why a scene change is instant and why the lighting is
photometric rather than approximated.

**You do not need Blender to change the lighting.** Every dimmer level,
colour temperature, scene, curtain position, RGB colour and gain lives in
the app, and new scenes — even whole new rooms built from existing plates —
can be authored without ever opening this folder. `scripts/measure-plates.py`
in the repo root measures the result offline, using the same maths as the
shader.

You need what is in here only to change **what is in the room**: the
furniture, the camera, the architecture, or a lighting circuit that was
never rendered.

---

## 1. Install

1. **Blender 4.2 LTS** for macOS (Apple Silicon) from
   [blender.org/download/lts](https://www.blender.org/download/lts/). Drag it
   to Applications and open it once so macOS approves it.
2. The converter's Python dependencies:
   ```
   pip3 install openexr numpy pillow
   ```

## 2. Get the models

The geometry and textures are **not in this repository**. They are 487 MB of
third-party assets from Sketchfab and Poly Haven, plus two 4K sky HDRIs, and
git cannot compress them — every clone would pay for them forever.

Download `uniser-render-models.zip` from the repository's **Releases** page
and unzip it so that `render/models/` exists beside the scripts.

Every asset directory keeps its `license.txt`, and those **are** tracked in
git. Each one records the asset's title, author and source URL, so the set is
re-downloadable by hand if the archive is ever lost — and they are the legal
record for redistribution, which matters more.

### Four assets are not in the archive

Twenty-four of the twenty-eight are CC-BY-4.0: free to redistribute and to
use commercially, provided the author is credited. Four are not, so they are
excluded from the bundle and must be fetched individually from the URLs in
their `license.txt`, by whoever is going to use them, under terms they
accept themselves.

| Asset | Licence | The restriction |
|---|---|---|
| `models/room/armchair` | Sketchfab Standard | Commercial use is fine; redistributing the model file is not |
| `models/cabin/decor_metal_sculpture` | CC-BY-NC-4.0 | No commercial use |
| `models/cabin/sofa_cabin` | CC-BY-NC-ND-4.0 | No commercial use; no distributing modified versions |
| `models/lobby/decor_2` | CC-BY-NC-SA-4.0 | No commercial use; share-alike |

The three **NC** assets are a live question rather than a handover
technicality: they appear in the CXO Cabin and the Hotel Lobby, which are
part of a commercial sales demo. If this is shown or sold commercially they
should be swapped for CC-BY or CC0 equivalents and those two rooms
re-rendered. The Sketchfab Standard armchair in the Hotel Room is fine to
keep using — only republishing the file is restricted.

Note also that CC-BY-4.0 requires the author to be credited "wherever you
share it". The twenty-four credit lines are in the `license.txt` files; the
deployed demo does not currently surface them anywhere.

## 3. Which script built which room

The plate sets in `public/plates/` came from these scripts and no others.
This mapping is the one thing that cannot be recovered by looking at the
files, so it is worth trusting over a filename: three of these are *not* the
highest version number in the author's working folder.

| Room | Script | Renders | Plate sets in `public/plates/` |
|---|---|---|---|
| Hotel Restaurant | `restaurant_build_v11.py` | `--final`, `--daysky` | `restaurant` |
| Car Showroom | `showroom_build_v15.py` | `--final` | `showroom` |
| Hotel Lobby | `lobby_build_v19.py` | `--final`, `--final --sheer`, `--final --closed` | `lobby`, `lobby_sheer`, `lobby_closed` |
| Hotel Room | `room_build_v14.py` | `--final`, `--closed`, `--sheer` | `room`, `room_closed`, `room_sheer` |
| CXO Cabin | `cabin_build_v4.py` | `--final`, `--closed` | `cabin`, `cabin_closed` |
| Office Workspace | `office_build_v20.py` | `--final`, `--closed`, `--fanblur` | `office`, `office_closed`, `office_fan`, `office_fanseq` |
| Boardroom | `boardroom_build_v4.py` | `--final`, `--closed`, `--screen` | `boardroom`, `boardroom_closed`, `boardroom_screen` |
| Bedroom | `bedroom_build_v1.py` | `--final`, `--closed`, `--fanblur` | `bedroom`, `bedroom_closed`, `bedroom_fan` |
| Living Room | `living_build_v1.py` | `--final`, `--closed`, `--fanblur` | `living`, `living_closed`, `living_fan` |
| Den / Media Room | `den_build_v4.py` | `--final`, `--closed`, `--screen` | `den`, `den_closed`, `den_screen` |

Three notes on that table.

The showroom line said `showroom_build_v13.py` until 2026-12-15, and it was
wrong. v13 builds fifteen circuits and has no `sr_deco` in it at all, while
the shipped set has sixteen and `sr_deco.webp` was added by the v14 re-render
(`d55f984`, which rewrote all thirty-two plate files). v14 was never
committed — it sat in the author's working folder, so for three weeks the one
mapping this file exists to record pointed at a script that cannot reproduce
the room. It is in here now. Its own docstring is the changelog: hidden
strips, lens trims, the desk grazer and the opal pendants over reception.

It said `showroom_build_v14.py` until 2026-12-17, which was right at the
time and stopped being right when v15 rendered the shipped set. v15 is v14
plus the client's three rounds of notes: 4000 K pinned on the circuits that
were falling through to the engine's 3000 K seed, the side fill that lights
a whole car instead of its roof, the stretch ceiling, and the vehicle heads
moved off the feature disc, out of the experience wall and onto the track
rail. Its own docstring is the changelog.

The lesson generalises: a script that has rendered a shipped plate set
belongs in this folder on the same commit as the plates, not afterwards.

The lobby line said `lobby_build_v15.py` until 2026-12-21 and was two
revisions stale. The shipped plates were v16's, rendered 26 November; v17 sat
unrendered in this folder for most of a month with a real fix in it — v16 put
the art profile's lamp inside its own housing, so `ca_accent` rendered the art
wall black and needed a gain of 2916 to register at all. v18 is v17 plus the
client's shading and the ceiling speakers, and it is the first lobby script to
render three sets rather than one.

v19 is v18 with the art wall re-lit. The client asked for the framed piece to
be "illuminate[d] ... uniformly instead of creating only a circular light
effect", and he was reading the render correctly: v18 threw one centred 420 W
profile with a 22 degree half-angle at a 4.2 m canvas, so it lit the middle
half and left the outer half at exactly zero. v19 puts four cross-aimed 260 W
heads on the same track at 58 degrees — the arrangement `cabin_build_v3.py`
had already solved — and the whole canvas is lit. All three sets were
re-rendered; eleven of the twelve plate scales came back within 0.6% of the
shipped set, and the twelfth is `ca_accent`, which is the circuit that
changed.

## Four rows in that table were wrong on 2026-12-21, and one nearly cost a room

This file was written to stop exactly one mistake and then made it four
more times. The Hotel Room row said `room_build_v11.py`; the shipped room
was rendered by `room_build_v12.py`, which had never been committed. A
re-render off v11 produced a room whose converter scales were five times
the shipped set's, and installing it would have thrown away the whole
0.25 re-anchor. It was caught only because the gain solve returned
drifts — `rm_tunable` -78.6%, `rm_bath` -0.4% — that no single fixture
could explain.

The check that settles it, and the one to run before trusting any row
here: **re-render, convert, and compare `manifest.json` scales against
the shipped set.** The right script reproduces them within a few per
cent. v11 gave `rm_tunable` 30.99 against the shipped 6.15; v13, branched
from the real v12, gives 6.31. Timestamps are evidence, scales are proof.

The commit that shipped each plate set names its version in the subject
line, which is the cheapest place to look first:

| Plates | Commit says | Table had said |
|---|---|---|
| `restaurant` | "Restaurant v8h" | `restaurant_build_v7i.py` |
| `room` | "Hotel room v12" | `room_build_v11.py` |
| `cabin` | "Cabin v3" | `cabin_build_v2.py` |
| `office` | "Office v18" | `office_own_v2.py` |

`cabin_build_v3.py` and `office_build_v18.py` were already in this folder
and only the table was wrong. `room_build_v12.py` is here now, beside the
v13 that supersedes it.

## The cabin, v4 — four fixed, and one hypothesis that was wrong

The blind, the art, the shelf pins and the lounge heads all landed. The
beam on the sofa did not, and the way it failed is the useful part.

**What worked.** Closed, the slat stack ran `0.06 + k * 0.045` and stopped
at z 2.625 while the headrail starts at 2.75 — 125 mm of bare glass at the
top. Hung from the head instead, daylight in that band fell from a mean
of 0.2724 to 0.0158, a factor of seventeen. The art went from two
cross-aimed spots to one centred; the two accent pins 0.55 m off the
bookshelf came out; the lounge heads moved from x 0.72 to x 1.95 and
`cx_lounge` went up 3.14x, which is a circuit that was grazing a wall now
lighting a rug.

**What did not.** The streak on the sofa is `cx_plinth` — measured at
276x the brightness of the sofa immediately below it, with no other
circuit above 5.7x, so the circuit was never in doubt. The diagnosis was:
a glossy reflection of the plinth and desk LED strips, fix it with
`visible_glossy = False`. After the render the ratio was **320x**. The
specular arc on the marble coffee table did disappear, so the flag worked
— the streak is simply not a reflection.

It is diffuse light. `strip()` builds an emissive box *and* an aimed AREA
light, and only the AREA light points anywhere: the box emits in every
direction, and a 6 m bar at z 0.09 throws grazing light clean across the
room. `visible_glossy` does nothing to that. The fix is
`visible_diffuse = False` on the box, which leaves it as the visible line
of light it is meant to be and hands the lighting to the lamp that was
always aimed.

**The lesson:** `hide_src` sets camera and glossy, and every strip in this
project has been written as though those are the only two ways an emitter
can escape. They are not. An emissive box is a light whether or not
anything can see it.

## The boardroom, v4 — the cassette, the bigger panel, and two chairs

Three notes, all of them things the client could see and the build could
not.

**The screen came out of nowhere because it did.** `screen_slot` was a
5 mm reveal flush in the slab — the fabric appeared out of a line no
camera could resolve. It is now a surface-mounted case 170 mm deep with
end caps, and the fabric leaves by a slot on its underside.

**The side and head of a descending screen were feathered.** Not a
geometry problem: `overlayShare` put six pixels of smoothstep on all four
sides of the overlay rect, which is right for the fan and wrong for a
rigid screen. The client's words were "the corners of the screen are
faded so it feels like a glitch instead of an actual screen", and he was
describing that line of GLSL exactly.

**Two chairs stood in front of the speaker towers.** Projected: speaker 0
at u 0.393 against a chair spanning 0.392 to 0.432, speaker 1 at u 0.597
against 0.567 to 0.607. One per side, both on the sight line. The back
pair is left out.

The panel went 1.36 m to 1.70 m and `bd_display` is 1.475x for it, which
is the area ratio. Everything else sits between 0.98x and 1.01x. Screen
travel contrast is 7.93x against v3's 5.42x — a bigger lit panel is more
to cover.

## The boardroom, v3 — the TV centred, and why that fixed the screen

Two client notes, and they turned out to be one fix.

He asked for the TV in the middle. Centred at x 4.0 it sits inside the
projection screen's own footprint (x 2.1 to 5.9, z 0.95 to 2.85), so the
screen now descends **across a lit display**.

That is what fixed "it just appears". The machinery was never broken and
v2 was wrong to treat the bottom bar as the cure: driving the real store
shows `bd-av.screen` travelling 0 to 100 over 5.4 seconds in 278 distinct
values, and the overlay composites correctly when forced. What was
missing was **contrast**. With the projector off the fabric measured
0.0349 against the stone panel's 0.1027 — a dark rectangle growing over a
dark wall, during a beat that has just dimmed the room by design. Six
seconds of that is invisible, so all anybody perceives is the end state.

Measured across the travel with the panel live: 0.2072, 0.1898, 0.1686,
0.0981, 0.0382 — 5.42x, and the shape is a bright object being covered
rather than a dark one appearing.

**The lesson, which is the reusable part:** when a client says an
animation does not play, measure the contrast before you touch the
animation. A correct transition over two surfaces that match is
indistinguishable from no transition at all.

## The boardroom, v2 — the TV that was declared and never built

`DISP = dict(x0=6.3, ...)`, a 65 inch VC display, has sat in this script
since v1 and was never referenced again. The camera's own comment read
"VC camera bar on the credenza, centred under the screen (no TV)". The
client asked for a TV and a conference camera on the wall, which is to
say he asked for the thing the script already intended. Both are built
now, on a new `bd_display` circuit — a row his CCT sheet has carried from
the start — along with a confidence monitor on the table.

**The blinds were the office's bug again.** `f = rb.uniform(0.15, 0.35)`
per bay, so "raised" was five rails at five heights. The office had the
identical line and drew the identical complaint one round earlier, and
nobody checked the other rooms. The general form, which is why this is
written down: **a per-bay random is a per-bay defect, not variety.**
Nobody specifies a blind that parks at a different height in each bay.
Check `bedroom_build`, `living_build`, `cabin_build` and `room_build`
before a client does.

They also had no window quad at all — the space file argued for the
crossfade on the grounds that `sky` drops 0.056 to 0.022 across the whole
elevation, which is visible without an edge to follow. It is visible, and
it is not a blind coming down. The script projects the quad now.

**The projection screen's bar.** The overlay machinery was never broken —
forcing `screen: 100` composites correctly, and the replica shows a clean
top-down travel. What was wrong is that the descending edge had nothing
to catch the light with: the bottom bar was `MAT["beam"]`, near-black,
against a stone panel that is also dark, so the travel read as a void
growing rather than as fabric unrolling. It is aluminium now, which is
what a weighted screen rail actually is.

Measured v1 to v2: six of eight circuits at 0.992 to 1.012x. `bd_front`
is 0.822x, and it should be — it washes the wall the TV now covers.
`day_midday` is 1.270x because raised blinds let the sun in.

## The restaurant, v11 — a grazer buried in the slats

The client reported the V on one pier and nothing on the other, and asked
for them to match. They already matched: `pier_graze_0` and
`pier_graze_1` are the same 260 W spot at the same 38 degrees, aimed the
same way, at the same height. Isolating the circuit measured the gap —
pier_0's region max 0.4606, pier_1's 0.0362, two orders of magnitude
apart from two identical lights.

Ray-casting out of each lamp found it in one go. **`pier_graze_1` was
sitting on top of a timber fin.** Every ray from it hit `slat_100` within
150 mm; `pier_graze_0` happened to land in a gap and lit its column
perfectly. The fins run `y = Y0 + 0.1 + k * 0.15`, each 50 mm deep, so
the gaps are 100 mm wide — and y 12.6 falls exactly on a fin's leading
edge while y 6.8 falls just clear of one. Both grazers are now placed in
the gap on purpose.

Two things worth keeping from this:

**Grepping the build confirms intent, not result.** An earlier round
answered "is there a double fixture on that pier?" by grepping every
`light(...)` on `rs_arch` and finding one per pier. That was true and
beside the point — the fixtures matched and the light did not, and
nothing short of casting a ray out of the lamp would have shown it.

**When two identical fixtures behave differently, the difference is in
the room, not in the fixture.** Six attempts at this pier went into the
optic — cone angle, wattage, aim, area versus spot. The seventh looked at
what was in front of it and took a minute.

Also in v11: three more downlights struck, `(3, 8)`, `(4, 8)` and
`(5, 8)`, the row over the wine wall. The ring was detected in his
annotation, closed by dilation, filled, and every projected lens tested
against the enclosed region rather than read off the picture.

## The restaurant row is settled

This section used to carry a warning that `restaurant_build_v10.py` was
ahead of its plates — written while the pier grazer was still one 230 W
head at 62 degrees, which lit the column correctly and also lit the whole
room. That is no longer true and has not been since the v10 re-render
landed on 2026-12-22. The grazers are one 260 W spot per pier aimed
straight down, `rs_arch` is **0.577975** in the shipped manifest, and the
script in this folder reproduces the plates beside it.

The warning outlived the thing it warned about by one commit, which is
worth more than the correction: a temporary section is only temporary if
deleting it is part of the work that makes it false.

**The restaurant row was verified on 2026-12-22, without a render.** The
check does not need one when the original EXR still exists. In
`~/Downloads/blender/out/`: `restaurant.blend` saved 25 Nov 16:41, the
same minute `restaurant_build_v8.py` was last written, and
`passes_final_0001.exr` finished at 17:00 - a 19 minute render off that
build. Converting that EXR reproduces all twelve of the shipped
`manifest.json` scales to six decimal places, worst drift 0.0000%. The
thirteenth, `sky_day`, comes from the separate `--daysky` pass, which is
the other EXR in the same folder.

So v8 is the script, and "v8h" was never a typo: the file's docstring
calls itself v8 while its own closing `print` says `built scene v8h`.
The two names are the same script disagreeing with itself, which is how
the row came to look unverifiable in the first place. Two things ruled the alternatives out: v7i
builds no `rs_shelf` at all and the shipped plates have that circuit, and
the only other restaurant plates on disk, `~/Downloads/blender/
plates_restaurant/`, are dated 24 Oct and also have no `rs_shelf`.

The general lesson, worth more than the row: **look for the original EXR
before booking a verification render.** A render costs half an hour and
answers the same question the archived pass answers in two minutes.

The older note this replaces said `office_own_v2.py` was "the script that
produced the shipped office plates, confirmed against render timestamps".
It was true when written and stopped being true at the v18 re-render on
27 November, which is the way every row here goes wrong: not by being
written carelessly, but by being right once.

`office --fanblur` has been run since: `public/plates/office_fan/` is on
disk. `public/plates/office_fanseq/` was too — a 24-frame atlas with one
layer per circuit. **The tool that built the atlas was never in this
repo.** `--fanblur` makes the still crop; nothing committed here made the
sequence. That was fine while the fan rectangle did not change — it is
the top-right corner under the coffer, nowhere near the glazing — but a
re-render moving a light inside that rectangle had no committed way to
rebuild the atlas to match.

That is exactly what happened, and the warning above was written before
it did. v20 removed `fan_light_disc` at the client's request. The disc
was a 220 mm plate of `MAT["led"]` in light group `ow_break`, inside the
fan rectangle. With no way to re-render the atlas, `ow_break` was dropped
from `fanseq.json` so the atlas would stop painting the deleted light
back over the room.

It stopped painting the light. It did not remove the disc. An unlit
emissive plate renders black, so every frame of every remaining layer
carried a dark 220 mm ellipse beside the fan, and the client found it.

The atlas is deleted and the office no longer declares an overlay — see
the comment where it used to be in `lib/spaces/commercial/office.ts`. The
fan is still modelled, lit, driven and metered; its blades do not blur.
`public/plates/office_fan/` is still on disk and now unused: it is
reproducible from `--fanblur`, and it has a defect of its own anyway (it
composites as a visibly lighter rectangle, which predates all of this).

Putting the blur back means writing the generator first, then rebuilding
the atlas from `office_build_v20.py`. The bedroom and the living room are
unaffected — they use a plain still crop and never had an atlas.

## The office, v20 — the third round

Two things, both from one message and both needing the render.

**A bare emitter disc under the fan.** He circled it and called it an
unnecessary lighting effect, which is what it was: `fan_light_disc`, a
flat 220 mm plate of `MAT["led"]` with no housing, rim or shade, 40 mm
below the motor. At that distance it reads as a white ellipse stuck to
the blades rather than as a fitting. v18 put a lens or a lip in front of
every other bare source in this room — `hide_src` on the coves and the
task strips — and missed this one. It and its 30 W lamp are gone, so
`ow-break` is ten fittings now rather than eleven.

The general lesson, which is why this is written down: **an emissive
surface with no housing is a rendering artefact, not a light.** Every
time one has shipped in this project a client has spotted it within a
round, and the fix has never been to dim it.

**The fan atlas had to be edited, not just left alone.** In v19 the stale
`office_fanseq` was harmless — 1.4/255 mean. Removing the fan light broke
that: the light was *inside* the fan rectangle, `ow_break` fell 79% there,
and the atlas still held tiles with the disc in them. Left alone it would
have painted the removed light straight back whenever the fan ran, at
p99 33/255 and a worst pixel of 177/255.

The fix needs no generator. `loadFanSeq` filters its layer list against
the plate set's, so a layer the atlas does not name is simply not
substituted and keeps the base plate. `ow_break` is out of
`fanseq.json` and its two atlases are deleted — the spinning blades take
their other twelve circuits from the sequence and their break light from
the fresh plate, where `ow_break` is now a soft 5.6% of that rectangle
rather than a structured 27%. Checked in the browser with the fan at
speed 2: no disc, no ghost, no seam.

**While checking that:** the *other* fan path, the `office_fan` still
crop, composites as a visibly lighter rectangle. It is the fallback for a
device that cannot load the sequence. The cause looks like the converter
giving a near-empty layer a near-zero scale — `ow_accent` is 0.0004 there
against a gain of 748 — and it is **pre-existing**, not from this round:
the same manifest at 13c4f18 has `ow_accent` at 0.001227. Worth its own
look.

**The sensor, rebuilt to the photo he sent.** v19 had a white trim ring
and a *dark* dome, picked for contrast against the exposed slab. His
reference is the opposite and it is what the hardware looks like: a white
body with a pale Fresnel dome standing proud of it. Built white it read
as a flat smudge at nine metres — so look at the photo again and the lens
is plainly a smoked grey, a clear step darker than the body. That step is
doing the same work in the product that it does here.

## The office, v19 — what the second round changed

Four things, and three of them needed the render.

**The blinds were at eight different heights.** `venetian()` drew each
1.5 m bay to `rb.uniform(0.2, 0.45)` of the drop in the open render, so
the *raised* state was a staircase of bottom rails while the shade's own
Open preset called itself "Raised, the full elevation". The client saw
that and asked for blinds that move in a single straight line. Raised is
now the slats bundled at 11 mm pitch under the head, identical in every
bay, so the travelling edge the app wipes is the only edge in the
picture.

**The motion sensor was twelve pixels of flat white.** One
`boxb("occupancy_sensor", ...)`, 100 x 100 x 20 mm, set flush in the
slab. It is now a trim ring with a dome hanging below it, and there are
two — over zone A and zone B — because the floor's automation story is
two zones that can disagree and they had one sensor between them.

**The glazing turns a corner and the quad did not.** `office.ts` declared
a single hand-measured quad fitted across both elevations. Measured at
half travel it dropped 0.077 in `v` across the frame where the back
elevation's own transoms drop 0.002, so the rail crossed the glass
diagonally. The script now projects both planes and the space declares
both; `curtainWindows` in the app and `window_coords` in
`measure-plates.py` loop them. Coverage went from 86% to 95.1%.

**`tv_rect`,** projected from `tv_screen`'s corners, so the meeting
display can carry a call instead of a glow.

None of this touches a light source, so every circuit's gain should come
back where it was. The two that will not are the ones the slats were
bouncing daylight off: check `sky` and the day passes against the shipped
scales before assuming a re-solve is needed.

## 4. The three passes

Every script takes the same shape. Run from this folder:

```bash
BL=/Applications/Blender.app/Contents/MacOS/Blender

# Build the scene and save the .blend. About a minute.
$BL -b -P den_build_v4.py -- --build

# Low-resolution look check. 10-20 minutes.
$BL -b -P den_build_v4.py -- --preview

# The real thing: 1920x1080, one EXR layer per circuit. Hours.
$BL -b -P den_build_v4.py -- --final
```

Open the `.blend` that `--build` writes to look around before committing to a
render. Numpad 0 is the hero camera; Z then Rendered gives a live preview.

A room with more than one plate set needs one `--final` per set, each with
its own flag:

```bash
$BL -b -P den_build_v4.py -- --final            # curtains open, screen up
$BL -b -P den_build_v4.py -- --final --closed   # curtains closed
$BL -b -P den_build_v4.py -- --final --screen   # curtains closed, screen down
```

Other flags: `--cpu` forces CPU rendering if the GPU path misbehaves,
`--skytest` renders four quick frames at HDRI rotations 0/90/180/270 to
choose a sky angle, `--daylight` and `--daysky` render the exterior passes
separately.

Outputs land in `out_<room>/`: `passes_final*.exr` with one layer per circuit
plus the daylight passes, and `hotspots.json`.

## 5. Converting EXR to web plates

```bash
python3 convert_plates_v4.py out_den/passes_final_0001.exr
```

This writes a `plates/` directory **beside the script**, always with that
name. Move and rename it to its destination yourself:

```bash
mv plates ../public/plates/den
```

Repeat per set. Pass several EXRs in one invocation to merge their layers
into a single set, which is how a separately rendered daylight pass gets
folded in.

What it writes:

- `hd/<layer>.webp` at 1920×1080 and `sd/<layer>.webp` at 960×540, one per
  circuit.
- `manifest.json` — the layer list, dimensions and decode constants.
- `hotspots.json`, copied from the render output if present.
- `still_hd.jpg` / `still_sd.jpg`.

**The still it writes is wrong, by design, and must be replaced.** It is
every circuit at 70% and 2700 K summed together — a state no scene in the
room ever reaches, which is why the shipped ones were overbright and orange.
The app uses the still to hold the frame until the shader lands, so it has to
match the room's *opening scene* or there is a visible jump. Regenerate both
sizes from the repo root:

```bash
npx tsx scripts/dump-state.mts den work > /tmp/den-work.json
python3 scripts/measure-plates.py --dir public/plates/den \
        --still /tmp/den-work.json --out public/plates/den
```

That path drives the real store, settles it, and renders through the app's
own decode, gains and tone curve.

## 6. After a re-render

The gains in `components/stage/plates/profiles/<room>.ts` are a measurement
of a particular render. A new render invalidates them. Re-derive rather than
adjusting by eye:

```bash
python3 scripts/measure-plates.py --dir public/plates/den --gains lumens.json \
        --ref dn_general --target 0.25
python3 scripts/measure-plates.py --dir public/plates/den     # check the targets
```

`--gains` takes a `{layer: lumens}` map built from each circuit's
`fixtures × lumensEach` in the space file. The report checks the curtain
window against where the covering actually changes the picture, so a camera
that has moved fails loudly instead of quietly wiping the wrong rectangle.

## 7. Conventions the app depends on

- **Layer names are the contract.** A pass named `dn_cove` becomes the device
  `dn-cove`. Rename a pass and you rename a circuit.
- **`hotspots.json`** carries `points` — `{u, v, visible}` per circuit and
  per point of interest — and named rectangles. Rect order is
  `[u0, v0, u1, v1]` with **v measured downward**, and a screen's rect drops
  from `v0` to `v1`.
- **Rect names in use:** `fan_rect`, `tv_rect`, `screen_rect`, `curtain_rect`.
- **A curtain quad is one flat wall.** `hotspots.json` carries `curtain.quad`
  for a single plane and `curtain.quads` for glazing that turns a corner —
  the office is the only room with the second. Corner order is the same
  either way: near-sill, far-sill, far-head, near-head. One quad fitted
  across two walls resolves, masks and wipes without complaining, and
  carries a bottom rail at an angle matching neither; that is what the
  plural key is for.
- **Check a curtain rect before trusting it.** The den shipped
  `curtain_rect` as `[0, 0, 0.7802, 1]`, which describes the room *beside*
  the drapes rather than the drapes; the space file declares the measured
  band instead and says so. `measure-plates.py` scores a declared window
  against where closing the covering really changes the picture.
- **Empty layers are fine.** The den's five exterior passes are empty because
  it is an enclosed room; the converter skips a pass with no light in it and
  the app treats a missing layer as absent rather than as an error.

## 8. Deliberately not here

Old script versions, the `out_*` render folders, the `.blend` files and the
EXRs. All are reproducible from what is here, and together they came to about
10 GB. The author's working folder has them if a specific historical render
is ever needed.
