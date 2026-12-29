# UWU — be the bird Singapore wakes up to

You are an Asian koel, the "uwu bird". It is 6.50 am. Wake sleepers, ruin kisses, rob pigeons, laugh at humans.

## Who owns what
| Part | Files |
|---|---|
| Shared, change only by agreement | `src/world/layout.ts`, `src/world/contracts.ts` |
| People | `tools/people/`, `assets/people/`, `src/entities/people/`, `src/stage/people.ts` |
| City | `tools/textures/`, `assets/city/`, `src/render/city/`, `src/stage/city.ts` |
| Bird, pigeons, rules, camera, sound, HUD, post | everything else |

`createCity(ctx): Promise<ICity>` is exported by `src/render/city/index.ts`.
`loadPeople(ctx): Promise<IPeople>` is exported by `src/entities/people/index.ts`.

## Rules for all
- Only the packages already in `package.json`. No new packages, no downloads from the web.
- The default engine (the owned C++ one). No `engine: "threejs"`, no `CanvasTexture`.
- `three/tsl` and `three/webgpu` names must be ones the engine knows: a refused import shows in the dev overlay.
- Budget on this M4 at 1600x900: whole frame under 16.6 ms. City 7 ms, people 3 ms, everything else the rest.
- Look at real captures up close, at a bird's distance (1 to 4 m), not only from afar.
