# City: where things stand

Branch `city`, worktree `~/Projs/uwu-bird/.wt/city`. Local only: no remote, nothing pushed, not merged.
Everything is on this Mac; nothing needed lives on another machine.
The map is `src/world/layout.ts`, the promise to the game is `ICity` in `src/world/contracts.ts`
(both shared: do not change them here). Who owns which file is in `PLAN.md`.

## State: complete and drawn on the C++ engine; now being polished
`createCity(ctx, { mirror? })` in `src/render/city/index.ts` builds every district of `layout.ts`:
| File in `src/render/city/` | What it makes |
|---|---|
| `builder.ts` | One mesh per district and material; boxes, pillars, perches. `#settle()` moves each perch onto the triangle drawn under it |
| `materials.ts`, `atlas.ts` | Textures, stain map, leaves, glass; where each picture sits in the painted atlases |
| `furniture.ts` | Benches, stools, tables, beds, mats, food: all `ANCHORS` |
| `hdb.ts` | Three blocks, sleeper rooms, void decks, roofs, laundry |
| `street.ts`, `hawker.ts` | Shophouses and five-foot way; hawker centre |
| `roadside.ts` | Car park with cars, bus stop, bicycles (extra, not in `layout.ts`) |
| `ground.ts`, `park.ts` | Lawn, paths, road; playground, pavilion, supertrees, glass dome |
| `bay.ts`, `water.ts` | Promenade, lion-fish, sky deck, lotus, theatre, skyline; mirror water, fountain jet |
| `trees.ts`, `grass.ts` | Trees, hedges, fallen leaves, roost bough; blades near the camera |
| `haze.ts` | `tropicalHaze(scene, sun, thickness)`: pale haze and a closed horizon. For the game scene to call |

`tools/textures/make.mjs [name ...]` paints `assets/city/` (about 1 s). Provenance files sit beside the pictures.

## Look at it
    cd ~/Projs/uwu-bird/.wt/city
    . ~/Projs/uwu-bird/.tools/env.sh            # project-local pnpm, telemetry off
    pnpm exec tsc --noEmit
    pnpm exec vite --host 127.0.0.1 --port 5202 --strictPort   # not running now; first start cooks textures, ~30 s
    U=http://127.0.0.1:5202/src/stage/city.html
    node tools/play.mjs --out look  --url "$U" --script tools/textures/look.mjs --views green,street   # pictures in shots/
    node tools/play.mjs --out check --url "$U" --script tools/textures/check.mjs      # perches, solids, seats against the drawing
    node tools/play.mjs --out lamps --url "$U" --script tools/textures/lamps.mjs      # bedroom lamps on and off while running
    node tools/play.mjs --out cost  --url "$U" --script tools/textures/measure.mjs --views street,bench   # the first view carries start-up work: ignore it
    grep -c TN_ENGINE_FALLBACK shots/look.log   # must be 0, otherwise Three.js drew it and not the C++ engine
All view names are in `VIEWS` in `tools/textures/look.mjs`. Stage flags: `at=x,y,z`, `to=x,y,z`, `perches=1` (red balls),
`solids=1` (wire boxes), `lamps=1`, `mirror=0`, `haze=N`, `only=name,..`, `without=word,..`.

## Needed in the game scene (the lead's files, so not done here)
1. **Post chain crash.** `setupPost` loads its grade table late and rebuilds the chain. Under this heavy scene that hits the first
   frame and the C++ engine is lost (`TN_WASM_RENDERER_LOST ... Destroyed texture`), silently falling back to Three.js.
   `src/stage/city.ts` shows the cure: build post once in `load()`, wait until `debug().dropped` changes, dispose, build again in `enter()`.
2. **Shadows** need `VirtualShadowNode` (see `setupLighting` in the stage). Moving leaves do not cast; still twins named `leafshade:*`
   on the virtual shadow caster layers do. Without that node trees have no shadow. With casting leaves the green cost 31 ms.
3. **Haze:** call `tropicalHaze` after `setupSky`; the camera's far plane must pass 3400 m (the stage uses 4000).
4. **Sun:** set `SUN_DIRECTION` from `SUN` in `layout.ts` before `setupSky` and before `createCity`.

## Measured (1600x900, this M4, GPU shared with the other builders' work)
Main pass 1.2 to 4.3 ms in most views; the green (`bench`, `greenlow`) read 3.8 to 4.9 ms in one run and 6.9 to 7.1 ms in the
last, so it sits at the 7 ms limit. 41 to 188 draws, shadows 0 when nothing moves, 60 fps. City builds in 0.55 s; stage ready
in 3.1 s. Post processing is counted apart ("other", 13 to 28 ms, with higher spikes) and is not part of this branch.
Last code: tsc, eslint and biome format clean, `check` PASS (727 boxes, 137 pillars, 178 perches, 25 named), 0 engine fallbacks.

## Known weak points
- Leaves right in front of the camera look painted; from a few metres they are convincing.
- Far towers are flat close up; the lion's face is a little toy-like; cars are simple shapes, fine from a few metres.
- Solids of the lotus petals and the hawker roof are stepped blocks, up to about a metre off the drawn surface.
- `public/city/` and `public/basis/` are build outputs that `.gitignore` misses. Do not commit them.

## Not checked
- The city inside the real game scene: only the stage has been run. This is the big one.
- The cost of the water mirror alone, and shadow cost while the bird and people move.
- Any browser or machine other than this Mac's.

## Next
1. Merge into the game scene with the four points above; measure there, trim the grass (`index.ts`, `GrassField3D`) if it is over.
2. The weak points.

## Decisions a newcomer could not guess
- Floors people stand on have their top at y = 0; the lawn lies at y = -0.04 so that nothing flickers.
- Two colliders of a block leave the sleeper rooms open: the bird can fly in through those windows. No laundry pole or street
  tree stands in front of a sleeper's window.
- Sleeper lamps: a glowing shade per room plus two shared point lights, because six lights cost every pixel. So only the two rooms lit last throw light; other shades just glow.
- Grass was 6 of the green's 8 ms. It now draws to 17 m; the painted lawn takes over beyond.
- Leaves have roughness 1: anything smoother mirrors the sky and turns crowns grey from below.
- Leaf `subsurfaceColor` is multiplied by 0.085 because the engine adds that light without dividing by pi.
- `sharp` comes from `node_modules/.pnpm`, where the asset compiler put it. No packages added, nothing downloaded. Shop names invented.
- Engine traps: no `CanvasTexture` (black), no transmissive glass, cut-outs by `alphaTest`, some tsl helpers are refused
  (`TN_NATIVE_UNCATALOGUED_*`), do not set `frustumCulled = false` on batches.
- `city.html` has `<base href="/">` because assets resolve against the page address.
