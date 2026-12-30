# Where the uwu bird stands, and what comes next

Milestone 3, 30 December 2026: the skyline drawn again from photographs, with its real names and logos. The invented town is gone: the game now plays in the real Marina Bay and business
district, from OpenStreetMap and at true scale. It can be played from title to ending. If there is a `HANDOFF.local.md` beside this
file, read it too: it holds what belongs to one computer only and is not in git.

## The wish
An exploration and casual game about being the "uwu bird" of Singapore: fly around, target sleeping or quiet-seeking
people, jokingly disturb lovers, steal food from pigeons, mock humans. So good, so fun, so photorealistic, with proper
C++ post-processing, bootstrapped with ThreeNative.

Since 30 December: the place must be the real Singapore, researched, from OpenStreetMap, with the landmarks sculpted to be
exact; 60 pictures a second and photorealistic, without visible losses; the business district and the bay are enough.
They must match real life to at least 95 in 100, and the famous buildings carry their real logos.

## Works, and how it was checked
| What | Check |
|---|---|
| All eleven jobs and the ending | `tools/all-jobs.mjs`: carried from place to place, but every act by real click or key and by the game's own rules |
| Title, flying, singing, pause, "Start again" | `tools/real.mjs` on the start page of the finished web build |
| 60 pictures a second at 1920x1080 on an M4, "high" quality | `tools/gpu.mjs`, asks the graphics chip itself; `tools/tour.mjs` and `tools/route.mjs` for flying over the whole map |
| Every resting place and seat against the drawing | `tools/textures/check.mjs` on `src/stage/city.html`: PASS |
| Rules | `node --test tests/*.test.mjs`: 22 tests |
| Type check, lint, format, web build | clean; the build is 65 MB |

## Decisions a newcomer cannot guess
- **Never switch to `engine: "threejs"`.** The default engine is the C++ one. In `shots/<name>.log`, a `FALLBACK` or
  `LOST` means that plain Three.js drew the picture.
- **Shadow maps have a fixed size** (`SHADOW_DETAIL` in `src/scenes/stage.ts`). Left to itself the shadow node drew up to
  230 million triangles in one frame and flight stuttered at 32 pictures a second.
- **Quality is judged by pictures shown** (`src/render/shownFrames.ts`), not by the engine's graphics meter. That one read
  132 ms while the chip finished 60 a second, and dropped every game to "low", without shadows, after 15 seconds.
- **The map is data** (`src/world/data/city.json`, `assets/city/land.webp`, `farland.webp`), made by `tools/osm/build.mjs`.
  Never edit it by hand. Metres from the Merlion, +X east, +Z south. `src/world/layout.ts` holds only the game's own places.
- `assets.textures: "none"` in `threenative.config.ts`: the asset cook would compress the ground's distance map and
  fray every kerb and shore.
- **The processor is the limit, not the graphics chip**: 640x360 took as long as 1920x1080. `tools/cost.mjs` with
  `--uncapped` shows what a picture really costs, and each part of it. `autoBatch: false` (`src/game.ts`) alone gave back 2 to 3 ms.
- The ground, water and lawns read the same distance map as the rules (`isWater`, `isRoad`, `isGrass` in `src/world/land.ts`).
- "High" uses the cheaper bounced light (`finalGatherMethod: "irradianceField"`): a third less time, hardly visible.
- Leaves, lawn and feathers need `MeshPhysicalNodeMaterial` with a low `specularIntensity`, or the low sun burns them white.
- `vite.config.ts` must keep ignoring `.pnpm-store`, `.wt` and `tools`, or the dev server eats two processor cores.
- Don't build while the dev server is still cooking changed files in `assets/`: the build then stops with
  `TN_ASSETS_UNDECLARED_OUTPUT`. Run it again.
- Couples are adults only. A test guards it.
- `CanvasTexture` draws black here: use `DataTexture` or files. Some `three/tsl` imports are refused. Move bones and
  particles in `ctx.beforeRender`. New files in `assets/` need some seconds of cooking before the page starts cleanly.
- `index.html` runs the game in a worker, `main.html` on the page. Flags work on `main.html` only: `?test=1` puts
  `uwu` in the console, `?tier=medium` pins the quality, `?scene=aviary` and `?scene=people` show birds and people.

## Not checked
- Nobody has listened to the sounds. They are computed, so they may sound wrong.
- No person has played it yet. The fun, the difficulty and the mouse feel are unproven.
- A real, visible window; other browsers; screens sharper than full HD (at 3840x2160 it ran at about 17 before the last speed-up).

## Known faults
- **The likeness is not at 95 yet.** An independent judge with eight photographs beside the game's own pictures gave 59 in 100
  before the last three rounds of work (new facades, logos, roads, trees). It has not been judged again since.
- The speed has not been measured again since the skyline was redrawn. Once a session there was a halt of about two seconds.
- Known gaps against the photographs: rain trees too dense and too domed, One Fullerton's roof line, some tower colours,
  the far shore. Clifford Centre and the Float stand as they were before their rebuilding; two towers still being built are shown finished.
- Behind the famous towers, buildings have the right outline and height, but a facade picked from patterns, not their own.
- Some small park buildings and kiosks look like little white offices.
- A bridge's deck climbs by rule, since the map holds no heights for it.
- At 94 km/h along the whole map the graphics chip finishes about 4 in 100 pictures late (was 15); the game itself is late
  10 times in 11,000. Cause: redrawing the shadow map as the bird moves.
- Bird: a pale sheen on the nape against the sun; wing edges stand a little proud from straight ahead.
- People: smooth skin close up. The kiss misses by a few centimetres for the older couples.
- The starter's `playtests/` and `native-playtests/` are gone; `AGENTS.md` still mentions them. `pnpm test:native` is the starter's and has never been run here.

## Next, in this order
1. Let a person play it and listen. Tune the beat, the mouse and the slippers by what they say.
2. Judge the likeness again, view by view, and mend the worst first. Measure the speed on a quiet computer.
3. Ideas not asked for by the user, so only on their yes: the crow's nest and the egg.

## Commands
```
pnpm dev --port 5199
pnpm test                               # everything below plus the build, played in the Mac's Chrome (about a minute)
pnpm check                              # types, lint, format
node --test tests/*.test.mjs
U="http://127.0.0.1:5199/main.html?test=1"
node tools/play.mjs --size 1920x1080 --url "$U" --script tools/all-jobs.mjs --out all    # pictures and log in shots/
```
`tools/play.mjs` drives the Chrome installed on a Mac, hidden. The other scripts in `tools/` say in their first lines what they check.
Notes of the two builders: `HANDOFF-people.md`, `HANDOFF-city.md`. The map of who owns which file: `PLAN.md`.
