# City: where things stand

Branch `city`, worktree `~/Projs/uwu-bird/.wt/city`. Local only: no remote, nothing pushed.
Everything written so far is on this Mac; nothing lives only on another machine.
The map is `src/world/layout.ts`, the promise to the game is `ICity` in `src/world/contracts.ts`
(both shared: do not change them here). Who owns which file is in `PLAN.md`.

## State: work in progress, nothing has been drawn on screen yet

Written:
- `tools/textures/make.mjs`: paints the city's textures into `assets/city/` and copies the bundled photo textures with
  their provenance files. Runs in about 1 s. The pictures were looked at on a contact sheet, except
  `signs.png` and `laundry.png` after their last small fix (shorter sign text, shorter cloth folds).
- `src/render/city/builder.ts`: collects geometry into one mesh per district and material; also collects boxes, pillars, perches.
- `src/render/city/materials.ts`: loads the textures, makes the materials (stain map, sun through leaves).
- `src/render/city/atlas.ts`: where each picture sits in the painted atlases.
- `src/render/city/furniture.ts`: benches, stools, tables, beds, mats, food, for every entry in `ANCHORS`.
- `src/render/city/hdb.ts`: the three blocks, sleeper rooms, void decks, roofs, their colliders and perches.

Not written yet:
- `street.ts` (shophouses, hawker centre), the green with paths, playground and pavilion, gardens (supertrees, dome),
  promenade, statue, bay water, far shore, trees, grass.
- `index.ts` with `createCity(ctx)`, so there is no `setLamp` and no `update` yet.
- `src/stage/city.ts`, so there is no way to look at the city yet.

## Not checked
- Only `tsc --noEmit` has passed. No picture, no draw count, no GPU time, no load time.
- Whether the engine accepts every shader node in `materials.ts` (an unknown one fails as `TN_NATIVE_UNCATALOGUED_*`).
- Whether colliders and perches match what is drawn. No lint or format run.

## Commands
    cd ~/Projs/uwu-bird/.wt/city
    . ~/Projs/uwu-bird/.tools/env.sh            # project-local pnpm, telemetry off
    pnpm exec tsc --noEmit
    node tools/textures/make.mjs [name ...]     # repaint textures
    pnpm exec vite --host 127.0.0.1 --port 5202 --strictPort   # this branch's port, tmux session `uwu-city`
    node tools/play.mjs --url http://127.0.0.1:5202/ --out name --script file.mjs   # pictures in shots/

The dev server for this branch is not running. Until the stage exists, that page shows the untouched starter game.

## Next
1. `street.ts`, then the park, gardens, bay and trees; `index.ts`; the stage with a URL flag.
2. First pictures; fix what is wrong; commit.
3. Look at every district from bird height, close and far, and improve. Goals: under 250 draws, under 7 ms GPU at
   1600x900, at least 60 perches with about 15 named.

## Decisions a newcomer could not guess
- Floors people stand on have their top at y = 0; the lawn is meant to lie at y = -0.04 so that nothing flickers.
- Two colliders of a block leave the sleeper rooms open: the bird can fly in through those windows.
- Laundry poles are never put in front of a sleeper's window.
- Sleeper lamps: planned as a glowing shade per room plus two shared point lights, because six lights cost every pixel.
- Leaves use the engine's `twoSidedFoliage` + `subsurfaceColor` for sunlight through them.
- `sharp` is imported from `node_modules/.pnpm`, where the asset compiler already put it. No packages are added and nothing
  is downloaded. Shop names are invented.
- Engine traps met in the docs: no `CanvasTexture`, no transmissive glass, cut-outs by `alphaTest` rather than blending.
- `SUN` in `layout.ts` is the sun to use; set `SUN_DIRECTION` in the stage before `setupSky`, do not edit `sky.ts`.
