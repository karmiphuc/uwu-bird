# People: where it stands

Branch `people`, worktree `.wt/people`, based on ffd5ea2 (older than main: `src/game.ts` and `state.ts` here are the starter's). Not merged.

## What works
- 14 residents (`PersonKind`), each `assets/people/<kind>.glb` with all 31 authored clips plus walk and run. 15-20k triangles close up, about 4k from 11 m, about 1k from 33 m. One 2048x1024 set (colour, normal, roughness+tint mask) and one 1024 hair picture each. 14 files: 41 MB source, 13 MB after the asset cook.
- `src/entities/people/index.ts`: `await loadPeople(ctx)` in a scene's `load`, then `people.create(kind, seed)`. The seed picks the shirt colour and the phase. Add `person.root` to the scene, call `person.update(dt, distanceToCamera)` every frame. Posing happens once for everybody in `ctx.beforeRender`.
- `startle_*`, `throw_stand`, `film_bird` play once and hold. `lean_*` are scrubbed: `scrub("lean_bench_l", 0..1)`.
- Phone, newspaper, spoon, pen and camera appear by themselves in the clips that need them; so does the blanket in `*_bed`.

## Decisions a newcomer cannot guess
- Lovers: put the two roots 0.26 m either side of the pair's middle, both facing +Z. `_l` stands at +X. Lips meet at the middle.
- `sleep_bench` is sitting slumped, not lying: a bench is 1.7 m at most.
- `walk`/`run` step rate follows how far the root really moved, so move the root yourself and leave `speed` alone.
- The red channel of the roughness picture is the shirt mask for tinting, not occlusion.
- A wrist that would bend over 58 degrees gives way in the solver (`Body.arm`); a planted hand may ask for more with `bend`.
- `src/game.ts` got a small hook for `?scene=people`. On merge keep main's version and add the scene to its list.

## Build and look (on the Mac, in `.wt/people`)
- `tools/people/rebuild.sh [kind ...]` builds the GLBs and restarts the server on port 5201 (tmux `uwu-people`). Do not run `build.mjs` for all kinds with the server up: its texture worker aborts.
- By hand: `http://127.0.0.1:5201/main.html?scene=people&kinds=uncle,girl` or `&crowd=40`. Flags work on `main.html` only.
- Pictures: `node tools/play.mjs --url "<that url>" --script tools/people/look.mjs --out name --size 560x640 --kind uncle --clips sit_read,zen --views front,side`; also `--faces`, `--bodies`, `--matrix`, `--pair girl,guy`. Sheet lands in `shots/name-sheet.png`.
- Promises of `IPerson`: `--script tools/people/behave.mjs`. Cost: `--script tools/people/cost.mjs` with `&crowd=40`.
- To change a person: `tools/people/kinds.mjs`. A movement: `tools/people/clips.mjs`.

## Measured (Mac Mini M4, 1600x900, headless Chromium, 40 people, 6.5 m and 12 m)
Steady 60 fps. CPU 0.1 ms update and 0.2-0.3 ms posing a frame. 206 draws (main + shadow). GPU milliseconds: not available, the browser gave no timestamps. With all 40 at full detail (before the far shapes) it fell to 51 fps, so a dense crowd right at the camera is the case to avoid.

## Weak points
- Bride: do not use `zen`, `run` or the `*_mat` clips; the skirt gapes or a knee comes through.
- Officelady on the mat: the short skirt rides up.
- Kiss misses by 4-10 cm for grandma, auntie and grandpa on the mat, and for grandma standing. Young couples and the bridal pair meet.
- Faces read well from about 1.5 m; closer, skin is smooth and eyes are dark. Faces do not differ much within a kind.
- Thin light seam on some shirt shoulders at 12 m.
- Once, a figure's hair appeared a moment after its body when it was first created mid-scene. Create people while loading.

## Not checked
Desktop player, phone or tablet, the real game's light, grandpa-to-grandma style mixed pairs beyond girl+guy, bride+groom, auntie+uncle, officelady+officeman, and foot sliding by measurement.

## Source data
MakeHuman CC0 data (base mesh, targets, clothes, hair, skins), copied to `tools/people/data` (236 MB, ignored by git). It is needed only to rebuild. On a fresh clone, copy it from the old worktree first.
