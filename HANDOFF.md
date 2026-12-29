# Where the uwu bird stands, and what comes next

Written 29 December 2026 by the Claude that worked from the other computer. That PC is out of it from now on:
the Mac's Claude carries on alone. `PLAN.md` holds the map of who owns which files.
Two builders write their own notes: `HANDOFF-people.md` on branch `people`, `HANDOFF-city.md` on branch `city`.

## What the user asked for
> Start a new project using this framework to build an exploration and casual game about roleplaying as the
> "uwu bird" of Singapore to fly around, to target sleeping or quiet-seeking people (or jokingly disturbing lovers
> having romantic moments), to steal food from pigeon, to mock at humans etc around Singapore. Focus on it being so
> good so fun so photorealistic with proper C++ postprocessing. Must bootstrap with this framework:
> https://github.com/ThreeNativeHQ/threenative-engine
> If you need research details there have been a few pigeon in Europe or mocking jay in Austria games of similar ideas.
> Own it and persistent mode.
> You may install the packages that the ThreeNative starter project lists, plus its desktop player, inside that
> project folder on the Mac.

Build and test on this Mac, in this folder. Allowed installs are only those in the last sentence.

## Branches and folders
| Branch | Folder | Port | What |
|---|---|---|---|
| `main` | none checked out | | starter, map, contracts, plan |
| `bird` | `~/Projs/uwu-bird` | 5199 | bird, flight, call, stage, this file |
| `people` | `.wt/people` | 5201 | 14 kinds of people and their movements. Done, merged into `bird` |
| `city` | `.wt/city` | 5202 | estate, green, hawker centre, bay |

There is no git remote. Nothing has been pushed or published. When people and city are done: check them with your
own pictures, then merge both into `bird`, then `bird` into `main`.

## Works, and was looked at
- Untouched starter: real Chrome on the M4, 53 fps at 1600x900, no errors, all effects on.
- Bird models (`src/render/bird/`): koel, hen, pigeon, crow; real feathers, folding wings. Rendered with no errors.
- `src/scenes/stage.ts`: morning sun from `layout.ts`, sky, four-level shadows, post chain. Used by the aviary.
- "C++ postprocessing": the default engine is C++ compiled to WebAssembly. Tone mapping, bloom and ambient occlusion
  were found in its symbols. So never switch to `engine: "threejs"`.

- First flight (`src/scenes/Play.ts`, `src/entities/Koel.ts`), by real keys in Chrome: sit, call twice on the beat, take
  off, cruise at 40 km/h, dive at 73, brake to 10. No errors, 55 fps at 1600x900, but only plain blocks stand in for the
  city (`src/world/standin.ts`).

- By real mouse and keys: steering, braking down to a landing, walking, take-off, E to perch, R for home.
- `node --test tests/sim.test.mjs`: 8 tests of flying, walls, landing and the song pass.

- People: merged; look at them with `?scene=people` (`HANDOFF-people.md` has the commands and weak points). `Play.ts` does
  not use them yet. After new files land in `assets/`, the dev server needs a moment before the page starts without errors.

- The rules, on `bird`, still among plain blocks: noise wakes sleepers and quiet people, lovers lean in until they kiss,
  the angry throw slippers (hit or dodge), droppings, stealing food from pigeons (F), laughing at the angry (Q), ten tasks, points.
  Rules: `src/sim/residents.ts`, `pigeons.ts`, `tasks.ts`. On screen: `src/entities/Crowd.ts`, `Flocks.ts`, `Sounds.ts`.
- `node --test tests/*.test.mjs`: 19 pass. In the browser with `main.html?test=1`: `tools/visit.mjs` (six victims looked at,
  steady 60 fps at 1600x900) and `tools/rob.mjs` (steal, chase, eat, laugh with real keys).
- Couples are adults only; a test guards it.
- `vite.config.ts` must keep ignoring `.pnpm-store` and `.wt`, or the dev server eats two processor cores and the game drops to 42 fps.

## Written, but not checked
- Sounds are computed and played, but nobody has listened to them.
- In the browser, not looked at yet: the sleepers in their beds, students, chess, tai chi, `lovers-2`, a dropping hitting somebody,
  pigeons robbing the food back, running out of feathers, finishing all tasks.

## Broken or missing
- Still plain blocks: the real city is on branch `city`, being polished, not merged. `HANDOFF-city.md` there lists four things
  the game scene must do for it (post chain, shadows, haze, sun).
- No title, pause, ending or guide arrow. `src/ui/Menu.tsx` is an empty stub. No crow, no egg, no hawker diners, no lookouts.
- When the bird dives it looks like a small ball from behind: give it a longer, clearer dive pose or move the camera.
- The starter's playtests in `playtests/` test the starter's level. They must be replaced; not run since, expected to fail.
- `pnpm test`, lint, format check and the web build have not been run since the changes.
- Small bird faults left: a pale sheen on the crow's tail and the koel's nape against the sun; wing edges stand a
  little proud seen from straight ahead (view `pigeon`).
- Shadow edges showed steps in the aviary (view `back`, `crow`). Cause not looked into.

## Next, in this order
1. A better dive pose.
2. Title, pause, ending, guide arrow; crow and egg, hawker diners, lookouts (design below).
3. Merge the city. Tune look and speed together: whole frame under 16.6 ms at 1600x900.
4. New playtests, `CREDITS.md`, a long play, the real window opened once.

## The design that was settled
**Controls.** Mouse steers. W flap and speed, Shift tuck and dive, S brake and hover, Space flap up, A/D bank,
E perch or take off (snaps within 1.6 m), F grab or steal, left click or C call, X poop, Q mock, R back to roost, Esc pause.
Mouse look: `look: { pointerRelative: true }`, read with `ctx.input.vector("look")`.

**The call** is a rhythm: call again on the beat and it climbs to step 7, the "FULL UWU"; off the beat the voice cracks.
Louder calls reach further.

**People.** Sleepers have a sleep meter, then startle, lamp on, angry, slipper thrown. Lovers build up to a kiss over
about 26 s; ruining it late pays most. Also meditators, tai chi, students, a reader, hawker diners, a man on the phone, a
wedding shoot to photobomb. Slippers can be dodged for style. Five feathers are health.

**Birds.** Pigeon flocks guard roti prata, curry puff, kaya toast, chicken rice: steal, get chased, eat on a perch.
Lure the crow off its nest so the mate can lay her egg there.

**To-do list, goose-game style.** Wake Block 118's four sleepers; stop a kiss at the last second; steal prata from
pigeons; break the zen; photobomb the wedding; full crescendo from the sky deck; dodge five slippers; the egg in the
crow's nest; poop on the phone man; steal a curry puff from a hawker table; make the students give up; find ten
lookouts. Ending: "SINGAPORE IS AWAKE".

**Sound.** A Node script writes WAVs to `assets/audio`: 8 rising koel calls, crack, hen's kik-kik, coo, caw, flap, wind,
slipper, splat, plates, morning ambience. Apple's `say` voices may be for personal use only: do not ship them unflagged.

**Facts behind it.** Male koels call to claim territory in the early morning; the hen answers "kik-kik-kik"; koels lay in
house crows' nests; Singapore's NParks got about 640 koel noise complaints a year from 2016 to 2020.

## Commands
```
. .tools/env.sh                 # project-local pnpm, telemetry off. Always first
pnpm dev --port 5199            # already running in tmux session "uwu"
pnpm exec tsc --noEmit -p tsconfig.json
node tools/play.mjs --out name  # hidden Chrome, writes shots/name-0.png and shots/name.log
node tools/play.mjs --url http://127.0.0.1:5199/main.html --script tools/fly.mjs --out fly   # a short flight
node tools/play.mjs --url "http://127.0.0.1:5199/main.html?scene=aviary" --script tools/aviary.mjs --out av --views head,back
```
`pnpm test` first runs `playwright install chromium`, which downloads a browser outside this folder. That is not
covered by the install permission; `tools/play.mjs` uses the Chrome that is already on the Mac.

## Good to know
- **No desktop player for macOS exists to install.** The framework lists it as unpublished. Building it needs CMake
  and probably Rust, which the user has not allowed. Tell the user; the game runs in the browser meanwhile.
- Framework telemetry would send the game's name out on dev runs. It is off in `threenative.config.ts` and `.tools/env.sh`.
- Not in the starter's list, so not installed: `@threenative/procedural-environment`, `@threenative/backend`,
  `@yowasp/clang`.
- The starter guide (`AGENTS.md`) suggests downloading assets. The user has not approved any download: ask first,
  naming file, source and size. A hook also blocks new files under `src/` until its engine search ran.
- `CanvasTexture` draws black here: use `DataTexture` or files. Some `three/tsl` imports are refused. Move bones and
  particles in `ctx.beforeRender`.
- `index.html` runs the game in a worker, `main.html` on the page. `?scene=aviary` works only on `main.html`.
- The user wants short, plain reports, result first, and wants results opened and checked before "done" is said.
