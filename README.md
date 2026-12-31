# Uwu Bird

![The title: the business district, the Fullerton and the Merlion in the morning sun](docs/title.jpg)

It is 6.50 am in Singapore. You are a koel, the bird behind the "uwu" that wakes the whole block, and far too many
people are still asleep, in love, or enjoying the quiet.

Fly through the real Marina Bay and business district, at true scale: every street, shore and building outline comes
from OpenStreetMap, and the landmarks are sculpted one by one: the Merlion, the Fullerton, the Esplanade, Marina Bay
Sands, the ArtScience Museum, the Helix, the Flyer, Gardens by the Bay, Boat Quay, Lau Pa Sat and the old courts. Sing at
sleepers, ruin kisses, rob pigeons of their breakfast, laugh at angry people, dodge their slippers, and
slip your egg into a crows' nest, as koels really do, while two crows hunt you. Twelve jobs
stand between you and "Singapore is awake".

Different pranks in a row multiply your points, until a slipper or a beak hits. Woken people shout and wake their neighbours, a
crowd turns round and films a full song, and skimming the bay, bridges, near misses and deep dives keep a chain alive on
the way. The three-minute rampage is for records.

It runs in a browser with WebGPU and is built with [ThreeNative](https://github.com/ThreeNativeHQ/threenative-engine),
whose renderer and post-processing are C++ compiled to WebAssembly.

| | | |
|---|---|---|
| ![Flying over the bay toward Marina Bay Sands](docs/mbs.jpg) | ![Low over the crowd at the Merlion](docs/crowd.jpg) | ![A couple on a bench, and the bird beside them](docs/lovers.jpg) |

All pictures are taken in the game.

Everything you do goes into a bird log: ranks from polite mynah upwards, eighteen stickers, and a card with your score to dare a friend with.

## Play
Online, on a computer with a mouse and a keyboard: <https://karmiphuc.github.io/uwu-bird/>
([the trailer, 30 seconds](https://karmiphuc.github.io/uwu-bird/trailer.mp4)). Or on your own:

```
pnpm install
pnpm dev --port 5199     # then open http://127.0.0.1:5199/
```

| Key | |
|---|---|
| Mouse | steer |
| Click | sing; again on the beat to get louder |
| W | faster |
| A / D | turn |
| S | hover on the spot; look down to land |
| Shift | dive |
| Space | take off, flap up |
| E | sit down on the ringed perch |
| F | steal food, take the egg |
| Q | laugh at angry people |
| X | poop |
| R | back to your tree |
| T | the whole to-do list |
| G | be led to another job |
| Right mouse, held | look round without turning |
| Esc | pause |

## State
Playable from title to ending. At 1920x1080 on an Apple M4 it aims at 60 pictures a second: in fast flight
over the whole map 95 in 100 come on time.
What works, what doesn't and what comes next is in [HANDOFF.md](HANDOFF.md). Where everything in it comes from is in
[CREDITS.md](CREDITS.md). Map data © OpenStreetMap contributors, ODbL. No licence has been chosen yet.
