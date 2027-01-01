# Where the uwu bird stands, and what comes next

Milestone 7, 31 December 2026: a koel one can look at, controls one can read, a bird log to show around, and a trailer. S hovers on the
spot, A and D turn, crows can be outflown; ranks and eighteen stickers are kept between visits; "Dare a friend" makes a card and a link
with the score to beat; phones that open such a link get the trailer and a plain word instead of a game they cannot steer.
Milestone 6: polish. Golden morning light, rooms behind the glass, a title that swoops to the bird, a new
interface, and the repairs a first playtester asked for. From milestone 5: pranks chain up, woken guests wake their neighbours, crowds film the bird, flying has tricks,
a three-minute rampage keeps a record, and an egg has to go into the nest of two angry crows. The game plays in the real Marina Bay and business
district, from OpenStreetMap and at true scale. It can be played from title to ending. If there is a `HANDOFF.local.md` beside this
file, read it too: it holds what belongs to one computer only and is not in git.

## The wish
An exploration and casual game about being the "uwu bird" of Singapore: fly around, target sleeping or quiet-seeking
people, jokingly disturb lovers, steal food from pigeons, mock humans. So good, so fun, so photorealistic, with proper
C++ post-processing, bootstrapped with ThreeNative.

Since 30 December: the place must be the real Singapore, researched, from OpenStreetMap, with the landmarks sculpted to be
exact; 60 pictures a second and photorealistic, without visible losses; the business district and the bay are enough.
They must match real life to at least 95 in 100, and the famous buildings carry their real logos.
Since 31 December: gameplay counts as much as the look.

## Works, and how it was checked
| What | Check |
|---|---|
| All twelve jobs and the ending | `tools/all-jobs.mjs`: carried from place to place, but every act by real click or key and by the game's own rules |
| Chain, tricks, domino, filming crowd, poop on passers-by, lessons, rampage and its record | `tools/chaos.mjs`: real flight, clicks and keys through one whole rampage |
| The egg and the crows | `tools/egg.mjs`: taken, chased, crows shaken off and egg laid, by real flight with a scripted mouse, 18 s |
| Lens off the wall at a window, E from the air, mark for droppings, G, right mouse | `tools/assist.mjs` |
| Title, flying, singing, pause, "Start again" | `tools/real.mjs` on the start page of the finished web build |
| Speed at 1920x1080 on an M4, "high" quality | Standing: 10 to 12 ms a picture (`tools/cost.mjs`). Flying the whole map at 94 km/h: 97 to 98 in 100 pictures shown on time, before 1 January 92 to 94; the graphics chip itself finishes 91 to 92 in 100 on time, before 84 to 86 (`tools/route.mjs`, old and new flown in turn, three times each; other work on the Mac disturbed all but the last, and held one new flight down to 93 and 88) |
| Every resting place and seat against the drawing | `tools/textures/check.mjs` on `src/stage/city.html`: PASS |
| Bird log, stickers, card and dare link | `tools/log.mjs` |
| A dare link on a phone; the title in small windows | `tools/phone.mjs` |
| Rules | `node --test tests/*.test.mjs`: 42 tests |
| Type check, lint, format, web build | clean; the build is 65 MB |

## Decisions a newcomer cannot guess
- **Never switch to `engine: "threejs"`.** The default engine is the C++ one. In `shots/<name>.log`, a `FALLBACK` or
  `LOST` means that plain Three.js drew the picture.
- **Shadow maps have a fixed size** (`SHADOW_DETAIL` in `src/scenes/stage.ts`). Left to itself the shadow node drew up to
  230 million triangles in one frame and flight stuttered at 32 pictures a second. The nearest map is 1024 and the steps at which
  a map is drawn again (`refreshStep`) are as wide as the engine takes: each must stay under 0.9 minus itself. The engine
  reads these options once, when the light is built; changing them in a running game does nothing.
- **A caster is drawn once for every page of the shadow map it touches.** One wide mesh with many triangles costs up to 256
  times itself. So the city's solid pieces cast through patches cut by place (`src/render/city/shade.ts`), and the still
  crowd through 10 m patches. More than a few hundred extra meshes cost the processor more than they save.
- **Few things to draw.** `src/render/city/gather.ts` joins the city's small solid meshes by material and 512 m block. The
  simplest tree crowns are one mesh per kind and block of 4 x 4 tiles; a tile that shows fuller crowns shrinks its own there to nothing.
- **Shapes drawn by the thousand must share their corners** (`mergeVertices` in `woods`, `src/render/city/trees.ts`): the far woods had
  174 corners a clump where 35 do, and cost the chip 3 to 4 ms a picture instead of 1.4.
- **Skin** (`src/render/skin.ts`) is a computed tile of pores, creases and blotches, laid only where the photographed roughness says
  skin. Bend normals with its `bend()`, not with the stock `normalMap`: that one divides by zero where a mesh has no proper map
  coordinates, and turned a wedding gown black.
- **The engine is patched** (`patches/create-threenative@0.2.49.patch`, `inSlices`): without it the game stood still for about
  two seconds whenever the browser cleared away tens of thousands of the engine's small objects in one go. The fault has not been reported to the engine's makers yet.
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
- Two faces one behind the other need room: 0.1 m tears at 700 m away. Window strips on towers stand 0.5 m or more off the wall.
- **How points work** (`src/sim/chain.ts`): a prank pays its points times the number of *different* kinds in the running chain; repeats of a
  kind share theirs, so nothing can be farmed. A slipper breaks the chain. Tricks (`src/sim/tricks.ts`) exist to carry it from victim to victim.
- **The crows** (`src/sim/crows.ts`) only watch while one sits on the nest. Come close or call loudly and both give chase; lose them and they
  search for 5 s before they turn for home: that gap is the way in. In a straight dash to the nest the peck must come before the egg (a test holds that).
- **The crowd has no bodies in the rules.** Its places live in a table for the graphics card; `film` and `hit` in
  `src/render/city/visitors.ts` write into it, and `now` there must stay the twin of the shader's `moment`.
- A rampage does not touch the to-do list: points and lookouts are put aside in `begin` (`src/scenes/Play.ts`). The record is kept by the
  page (`src/ui/Menu.tsx`, localStorage), since the game itself runs in a worker without one.
- "Start again" resets the rules in the same city (`fresh` in `src/scenes/Play.ts`). Never `goto("play")` again: a second reload
  ran the engine out of memory (`std::bad_alloc`).
- **Light:** the sun stands at 14 degrees. Its warm part (`GOLD_KELVIN` in `src/world/atmosphere.ts`) is for sunlight only; the sky keeps its own.
- **Feathers:** only the plain `specularIntensity` tames the glare of an edge against the sun, `specularIntensityNode` does not. With
  `vertexColors: true` a `colorNode` is multiplied by the vertex colour once more: it turned the koel flat black.
- **Rooms behind windows** (`src/render/city/facade.ts`) are computed in the glass, in metres of the world. There is no geometry behind it.
- **Water gives light back evenly** (`BODY` in `src/render/city/water.ts`). Lit like a solid it looked like a lawn from above.
- **The lens** (`ASIDE` in `src/scenes/Play.ts`): sitting with a wall at his back, it goes to the nearest free place round him. When somebody
  out of the picture is annoyed, it looks round at them for a moment, unless less motion is asked for or the mouse moves.
- **The title's lens waits by the bird until `ctx.startup.phase` is "ready".** Elsewhere the shadow maps round him are never drawn, and the
  loading screen stays up ten seconds longer (`TN_STARTUP_LATE`; `tools/real.mjs` fails on it).
- **The trailer is filmed, not recorded** (`tools/film.mjs`, shots in `tools/film-shots.mjs`, cut and sound by `tools/film-cut.mjs`): the game
  runs on the film's own clock, 60 steps a second, however long a picture takes. Real rules and keys, only the lens is placed. What
  happens once in a shot must go through `once()`, since the stage is set twice. The music is not in git. `public/trailer.mp4` is what phones see.
- **Helpers in worktrees under `.wt/` look at stale pictures** if their dev server uses this `vite.config.ts`: its watcher ignores `.wt`.
  Give them a config with a watcher of its own.
- Couples are adults only. A test guards it.
- `CanvasTexture` draws black here: use `DataTexture` or files. Some `three/tsl` imports are refused. Move bones and
  particles in `ctx.beforeRender`. New files in `assets/` need some seconds of cooking before the page starts cleanly.
- `index.html` runs the game in a worker, `main.html` on the page. Flags work on `main.html` only: `?test=1` puts
  `uwu` in the console, `?tier=medium` pins the quality, `?scene=aviary` and `?scene=people` show birds and people.

## Not checked
- Nobody has listened to the sounds. They are computed, so they may sound wrong.
- One person has started to play it. What they said so far: the wings were not seen to beat, which is mended. Fun and difficulty are unproven.
- Another AI played about ten minutes of game time by script and looked at 94 pictures of it, before the repairs of milestone 6: fun 7, flying 6,
  picture 6.5, clarity 6 out of 10. Best to it: the couple on the bench, the crows, the meditation circle, skimming the bay. Mended since: the
  screen full of stone at windows, landing, aiming, pranks out of sight, choosing a job, looking round, breakfast twice instead of three
  times, a thinner crowd. It could not judge sound or smoothness.
- A real, visible window; other browsers; screens sharper than full HD (at 3840x2160 it ran at about 17 before the last speed-up).

## Known faults
- **The likeness is not at 95 yet.** Strict judges with eight photographs beside the game's own pictures gave 55 to 71 in 100,
  each by their own yardstick; compare two states with one judge, never two judges' numbers. The last rounds, each pair by one judge:
  57.4 to 61.4, 62.6 to 66.0, 60.8 to 63.6. Shapes and places are right; what still tells the game from a photograph is glass (flat, drawn
  grids where real panes differ), trees made of leaf cards, Victoria Theatre's front wing, quay steps like planks, and a thin far city.
- Clifford Centre and the Float stand as they were before their rebuilding; two towers still being built are shown finished.
  Singapore Land Tower wears its new blue glass, older photographs show it with white bands. Signs come from photographs of different years.
- Behind the famous towers, buildings have the right outline and height, but a facade picked from patterns, not their own.
- Some small park buildings and kiosks look like little white offices.
- A bridge's deck climbs by rule, since the map holds no heights for it.
- It needs a mouse and a keyboard: there are no touch controls.
- At 94 km/h 2 to 3 in 100 pictures are still shown late, most of them in the gardens and at the Merlion, where the most triangles and
  shadow maps come together.
- Bird: wing edges stand a little proud from straight ahead.
- People: the kiss misses by a few centimetres for the older couples.
- The starter's `playtests/` and `native-playtests/` are gone; `AGENTS.md` still mentions them. `pnpm test:native` is the starter's and has never been run here.

## Next, in this order
1. Let a person play it and listen. Tune the beat, the mouse, the slippers, the 14 seconds of a chain and the points by what they say:
   all of them are guesses that only machines have tried.
2. Mend the faults of likeness, the worst view first. Measure the speed only on a quiet computer: other work spoils it.

## Commands
```
pnpm dev --port 5199
pnpm test                               # everything below plus the build, played in the Mac's Chrome (about a minute)
pnpm check                              # types, lint, format
sh tools/pages.sh push                  # builds the game and puts it online: branch gh-pages, GitHub Pages
node --test tests/*.test.mjs
U="http://127.0.0.1:5199/main.html?test=1"
node tools/play.mjs --size 1920x1080 --url "$U" --script tools/all-jobs.mjs --out all    # pictures and log in shots/
```
`tools/play.mjs` drives the Chrome installed on a Mac, hidden. The other scripts in `tools/` say in their first lines what they check.
Notes of the two builders: `HANDOFF-people.md`, `HANDOFF-city.md`. The map of who owns which file: `PLAN.md`.
