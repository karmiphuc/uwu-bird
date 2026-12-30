# City: how the real Marina Bay is built

`createCity(ctx, { mirror? })` in `src/render/city/index.ts` builds everything; the promise to the game is `ICity` in
`src/world/contracts.ts`. The map comes from OpenStreetMap through `tools/osm/build.mjs`.

| File in `src/render/city/` | What it makes |
|---|---|
| `builder.ts`, `shapes.ts`, `facade.ts` | One mesh per area and material; boxes, prisms, curved skins, facades with depth. `#settle()` moves each perch onto the triangle drawn under it |
| `materials.ts`, `atlas.ts` | Textures, leaves, glass; where each picture sits in the painted atlases |
| `ground.ts`, `water.ts` | Asphalt, paving, lawn and shores from the distance map; quay walls, lane paint, bridges; mirror water, the Merlion's jet |
| `towers.ts`, `looks.ts` | All other buildings: outline and height from the map, colour and facade by name in `LOOKS`, else by kind; the far town |
| `skyline.ts` | What no outline can say: crowns, sky gardens, slanted tops, bridges. `looks.ts` leaves out the parts rebuilt here (`false`, `t`, `cut`) |
| `shade.ts` | The shadow shapes of all solid pieces, cut by place |
| `logos.ts` | The real names on the towers: name, place, direction, width. Drawn by `node tools/textures/make.mjs logos` |
| `visitors.ts` | The crowds, posed on the graphics chip |
| `civic.ts` | Merlion, Fullerton Hotel with the sleepers' real rooms, One Fullerton, Waterboat House, Esplanade, both courts, Victoria Theatre, cathedral, Clifford Pier |
| `marina.ts` | Marina Bay Sands and SkyPark, ArtScience Museum, Helix, Flyer, the glass sphere |
| `gardens.ts` | Supertrees and skyway, Flower Dome, Cloud Forest |
| `market.ts`, `quayside.ts` | Lau Pa Sat; Boat Quay's shophouses, lamps, shrubs, the crow's nest |
| `traffic.ts`, `street.ts` | Cars, taxis and buses in the real lanes; one car, lamp, bicycle, shrub |
| `trees.ts`, `grass.ts`, `furniture.ts`, `rooms.ts`, `haze.ts` | 5,200 trees and the game's own; blades near the lens; seats and food; hotel rooms; the horizon |

## Look at it
```
U=http://127.0.0.1:5199
node tools/play.mjs --url "$U/main.html?test=1" --script tools/postcards.mjs --out card            # ten places in the real game
VIEWS='name:x,y,z,yaw,pitch' node tools/play.mjs --url "$U/main.html?test=1" --script tools/postcards.mjs --out one
node tools/play.mjs --url $U/src/stage/city.html --script tools/textures/check.mjs --out check      # perches and seats
node tools/play.mjs --uncapped --size 1920x1080 --url "$U/main.html?test=1&tier=high" --script tools/cost.mjs --out cost
```

The stage page takes `?sun=azimuth,height` (the light of a photograph) and `?near=metres` (leaves out what is built in front today).

## Decisions a newcomer could not guess
- **Likeness is measured, not guessed.** Solve the camera of a photograph from known corners, set the stage to it, compare side by
  side. A sign's place is the ray from that camera through the sign to the modelled wall.
- The Merlion is sculpted by `tools/blender/merlion.py` (Blender) into `src/world/data/merlion.json`. It looks thirteen degrees north of east.
- Glass seen at a flat angle turned grey from the sky's reflection. In this engine only `aoNode` dims that, not roughness or metalness.
- Logos are blended (`transparent`), not cut by `alphaTest`: cut letters broke up a few hundred metres away.
- Moving things must not cast shadows: each would have the shadow map redrawn in every picture (31 ms). So leaves cast through
  still twins (`leafshade:*`), and traffic casts none.
- Small districts, not big ones: a mesh is drawn into every page of the shadow map it touches (`shade.ts`).
- Leaf pictures have heads of light and shade and gaps between them: made tiny, evenly lit leaves become one flat green.
- The water stands at -2.3, the streets at 0. A far crown fades by `opacity`, so its leaves must stay cut-outs.
- Quads are one-sided, and a deck that faces down is invisible from above: all bridges once were. A landmark seen from below can hide an inside-out roof: look from above too.
- Nothing tall may stand in front of `FULLERTON.fronts`: the bird flies in through those windows.
- Two real lights serve all six rooms; other lamps only glow.
- Engine traps: no `CanvasTexture`, no transmissive glass, cut-outs by `alphaTest`, some tsl helpers and `ShapeUtils` are refused.
