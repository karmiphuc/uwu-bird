# Where the uwu bird stands, and what comes next

Milestone 1, 29 December 2026. The game can be played from title to ending. If there is a `HANDOFF.local.md` beside this
file, read it too: it holds what belongs to one computer only and is not in git.

## The wish
An exploration and casual game about being the "uwu bird" of Singapore: fly around, target sleeping or quiet-seeking
people, jokingly disturb lovers, steal food from pigeons, mock humans. So good, so fun, so photorealistic, with proper
C++ post-processing, bootstrapped with ThreeNative.

## Works, and how it was checked
| What | Check |
|---|---|
| All eleven jobs and the ending | `tools/all-jobs.mjs`: carried from place to place, but every act by real click or key and by the game's own rules |
| Title, flying, singing, pause, "Start again" | `tools/real.mjs` on the start page of the finished web build |
| 60 pictures a second at 1920x1080 on an M4, "high" quality | `tools/gpu.mjs`, asks the graphics chip itself; `tools/tour.mjs` for flying through all districts |
| Rules | `node --test tests/*.test.mjs`: 22 tests |
| Type check, lint, format, web build | clean; the build is 65 MB |

## Decisions a newcomer cannot guess
- **Never switch to `engine: "threejs"`.** The default engine is the C++ one. In `shots/<name>.log`, a `FALLBACK` or
  `LOST` means that plain Three.js drew the picture.
- **Shadow maps have a fixed size** (`SHADOW_DETAIL` in `src/scenes/stage.ts`). Left to itself the shadow node drew up to
  230 million triangles in one frame and flight stuttered at 32 pictures a second.
- **Quality is judged by pictures shown** (`src/render/shownFrames.ts`), not by the engine's graphics meter. That one read
  132 ms while the chip finished 60 a second, and dropped every game to "low", without shadows, after 15 seconds.
- In `facades.webp` the material takes everything darker than about 25% for glass. Keep walls lighter, glass darker.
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
- The lotus stands in the water as one big pale patch; behind the towers the horizon is empty from high up.
- In flight, about once a second the graphics chip finishes a picture 45 to 90 ms after the last one, though 60 a second are
  sent. `tools/route.mjs` measures it; standing still it does not happen. Cause: redrawing the shadow map as the bird moves.
  With shadows not following, or without tree or building shadows, it nearly goes away. No help: a wider `refreshStep`, smaller
  far maps, no shadows from bowls, lanterns, panes and signs, hiding people, pigeons, grass or water. The metal parts
  (railings, coolers, supertrees) do matter, but their shadows show. Untried: city meshes split into smaller pieces, so that
  each shadow window draws only what lies in it.
- Bird: a pale sheen on the nape against the sun; wing edges stand a little proud from straight ahead.
- People: smooth skin close up. The kiss misses by a few centimetres for the older couples.
- The starter's `playtests/` and `native-playtests/` are gone; `AGENTS.md` still mentions them. `pnpm test:native` is the starter's and has never been run here.

## Next, in this order
1. Let a person play it and listen. Tune the beat, the mouse and the slippers by what they say.
2. Done: `pnpm test` runs the type check, lint, format, the 22 tests, the build and `tools/real.mjs` on it, and fails if one fails.
3. Done: far fronts repainted with depth, glass that mirrors, stepped towers; the haze starts 170 m away.
4. Those late pictures in flight, if a player notices them at all: ask first, then split the city meshes.
5. Ideas not asked for by the user, so only on their yes: the crow's nest and the egg.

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
