# Music beds

Drop `.mp3` files in here and the rooms play them instead of the
synthesised pad. Nothing here is required — with the folder empty the demo
still works, offline, on the pad (`lib/sim/ambient-audio.ts`).

## What is here

Four beds, one per showroom source. `license.txt` beside them is the legal
record: all four are Pixabay Content License, commercial use, no
attribution.

| File | Plays for | Loop |
|---|---|---|
| `showroom.mp3` | Showroom's "Showroom" | 1:12 |
| `ambient.mp3` | Showroom's "Ambient" | 1:00 |
| `launch-set.mp3` | Showroom's "Launch Set" | 1:12 |
| `lounge.mp3` | Showroom's "Lounge", and the Office's | 0:48 |

Each is a steady section cut from the middle of the original — past the
intro, clear of any breakdown — with its tail crossfaded back over its
head, so `loop = true` wraps without a seam. 96 kbps joint stereo: these
play at a gain of 0.05 under a room, and 256 kbps was 21 MB for four
tracks where this is 2.9 MB.

If you replace one, it only has to loop cleanly; everything else is the
loader's problem.

**The lobby and the restaurant play these four too**, by name rather than
by filename — see `sourceFiles` on `ca-music` and on `rs-music`. The
restaurant's map was missing until 23 December, which is why switching its
speakers on produced nothing: with no name matching a file the loader
falls through to the synthesised pad, and the pad under a room is quiet
enough to read as silence. **A room with named sources and no
`sourceFiles` is a room with no music** — that is the check to run before
anybody reports it as a bug again. Still unmapped: the cabin, the office
and the living room.

The lobby's, for the shape:

| Lobby source | Bed |
|---|---|
| Lobby Ambient | `ambient.mp3` |
| Morning | `lounge.mp3` |
| Lounge Jazz | `lounge.mp3` |
| Event Set | `launch-set.mp3` |

Morning doubles up on the lounge bed, and that is a gap stated rather than
a choice: a lighter breakfast track is a sourcing job. Mapping beat copying
— four more mp3s under four more names is 2.9 MB of duplicate bytes to
satisfy a filename rule.

**The restaurant, cabin, office and living room are still on the pad** —
they name sources these files do not cover and have no `sourceFiles` map. A
`default.mp3` would give all of them something; per-source files or a map
would give them their own.

## Naming

A room looks for up to four files in order and plays the first it finds:

| Looked for | Covers |
|---|---|
| `sourceFiles[source].mp3` | one button, named by the space |
| `<source>.mp3` | one button — `launch-set.mp3`, `lounge-jazz.mp3` |
| `<room>.mp3` | one room — `showroom.mp3`, `restaurant.mp3` |
| `default.mp3` | everywhere else |

So **one file called `default.mp3` gives every room music.** Add a room
file where a room should differ, and a source file where one button should.
The source name is lower-cased with runs of non-letters turned into single
hyphens: "Launch Set" → `launch-set.mp3`.

The source names in use, by room:

- **showroom** — Showroom, Ambient, Launch Set, Lounge
- **restaurant** — Brunch, Bossa, Jazz Trio, Club Set
- **lobby** — Lobby Ambient, Morning, Lounge Jazz, Event Set
- **cabin** — Cabin Ambient, Lounge Jazz, Focus
- **office** — Floor Ambient, Lounge, Focus
- **living** — Living Ambient, Dinner, Party

## What to use

Seamless loops, 30–90 s, mp3. Size is not a concern next to the plates.

## Licensing

This is a commercial sales demo, so a bed must allow commercial use, and
preferably need no attribution — the deployed demo credits nobody. CC0 or
the Pixabay licence are the safe choices; CC-BY-NC is not usable at all.

Keep a `license.txt` beside each file recording title, author, source URL
and licence, the way `render/models/` does. That is the legal record.
