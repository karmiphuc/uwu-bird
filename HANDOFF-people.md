# People: where things stand

Branch `people`, worktree `~/Projs/uwu-bird/.wt/people`. Goal: realistic Singapore residents behind
`IPeople` / `IPerson` in `src/world/contracts.ts`, one GLB per `PersonKind` in `assets/people/` with all `PersonClip`s baked.
Owned files: `tools/people/`, `assets/people/`, `src/entities/people/`, `src/stage/people.ts` (see `PLAN.md`).

## Exists
- `tools/people/mh.mjs`: reads the MakeHuman CC0 data, shapes a body from sliders, fits clothes, returns joints and weights.
- `tools/people/kinds.mjs`: the 14 kinds (body, skin mix, outfit, hair, shirt tints).
- `tools/people/person.mjs`: one person as arrays: face joints (jaw, lids, brows, mouth corners, eyes) made from the expression
  shapes, covered skin cut away, triangles reduced, textures packed (2048x1024 colour, normal, ORM; 1024 hair cut-out).
  Red in the ORM picture is not occlusion: it marks the shirt texels a run-time tint may change.
- `tools/people/try.mjs`: builds kinds and writes only their atlas pictures to `shots/`.

## Checked
- `try.mjs` ran for `uncle` (14,467 + 1,418 hair triangles) and `officelady` (16,131 + 3,967), about 2.4 s each. Atlas pictures looked at.

## NOT checked
- The other 12 kinds have never been built. Nobody has been seen in 3D yet: fit, skin poking through, faces, hair and joint weights are unproven.

## Not written yet
Pose solver and clips, GLB writer, `assets/people/*.glb`, `src/entities/people/index.ts`, `src/stage/people.ts`, cost for 40 people.

## Known faults to fix
- Trousers with a plain colour still show the fading of the jeans picture: divide its brightness by a blurred copy.
- Brows look drawn on. Files chosen by eye, not yet in `kinds.mjs`: uncle 008, auntie 005, grandpa 012, grandma 005, guy 012, girl 001,
  student 012, studentgirl 004, officeman 009, officelady 010, bride 001, groom 004, tourist 012, sporty 001.
- The mouth interior takes too much of the atlas and half of the atlas is empty: scale the interior down, clothes up.
- `officelady` is over the 12-18k triangle aim with hair counted.

## Build and look
```
cd ~/Projs/uwu-bird/.wt/people
node tools/people/try.mjs uncle officelady      # pictures: shots/atlas-<kind>.png and -hair.png
. ~/Projs/uwu-bird/.tools/env.sh                # project-local pnpm, telemetry off
tmux new-session -d -s uwu-people -c "$PWD" ". ~/Projs/uwu-bird/.tools/env.sh; pnpm exec vite --host 127.0.0.1 --port 5201 --strictPort"
node tools/play.mjs --out name --url http://127.0.0.1:5201/   # hidden Chrome capture into shots/
```
The dev server on 5201 has not been started from this worktree yet.

## Next, in order
1. Pose solver: specs (hips, feet, palms, face) solved with two-bone IK to joint rotations; report reach and wrist twist.
2. Clips; walk and run retargeted from `assets/mannequin.glb`. GLB writer.
3. One person end to end in `src/stage/people.ts` behind a URL flag, viewed from 1.5 to 4 m, before building the other 13.
4. Runtime class, all captures, cost for 40 people (budget 3 ms), typecheck, lint, format.

## Decisions a newcomer could not guess
- Everything runs in Node with `sharp`, `meshoptimizer` and `three` already in `node_modules/.pnpm`. No Blender, no new packages, no downloads.
- Only MakeHuman's CC0 data files are used, no MakeHuman or MPFB code. Plain skins only; bodies stay clothed.
- All rest rotations are identity, so a joint's world rotation is how far it turned from the rest pose.
- Expressions are joints, not morph targets, to stay clear of morphs in the C++ engine (morphs there are untested, not known broken).
- Lovers: each person's root stands 0.26 m either side of the pair's middle with the anchor's yaw; lips meet at the middle.
- `sleep_bench` is planned as sitting slumped, so it blends into `startle_sit` and `angry_sit`. Brides may get a long skirt from the
  `helper-skirt` part of the base mesh (`gown: true`), untested.

## Outside git or outside this Mac
- `tools/people/data/` (236 MB, gitignored) is the source data. It exists only in this worktree folder: do not delete the worktree
  without moving it. It was copied from the other computer and holds every file `kinds.mjs` names.
- Nothing on the other computer is needed for the steps above. Left there: helper scripts that only wrap ssh, MakeHuman parts not chosen
  (beards, `male_worksuit01`, other skins), and a Blender-based reference kit that this converter does not use.
