# Where things come from

| What | Source |
|---|---|
| Engine, starter project, `assets/sky.jpg`, `assets/pickup.wav`, `assets/native-proof.*` | [ThreeNative](https://github.com/ThreeNativeHQ/threenative-engine) starter |
| `assets/mannequin.glb` | Quaternius, Universal Animation Library, CC0 |
| People (`assets/people`) | Bodies, clothes, hair and skins from MakeHuman's CC0 data; movements written for this game (`tools/people`) |
| `assets/city/tex-*`, `assets/city/bay-*` | Made with an image model, normal maps computed from them. Prompts are in the two PROVENANCE files beside them |
| All other pictures in `assets/city` | Painted by code: `tools/textures/make.mjs` |
| Names and logos on the towers (`assets/city/logos.png`) | Drawn by the same code after photographs, to show the real skyline. They are trade marks of their owners, who have no part in this game and do not endorse it |
| Sounds in `assets/audio` | Computed by code: `tools/make-sounds.mjs`. No recordings |
| The real map: shores, streets, building outlines and heights, trees (`src/world/data`, `assets/city/land.webp`, `assets/city/farland.webp`) | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database License 1.0. Made from it by `tools/osm/build.mjs`; the derived data is under the same licence |
| Birds, landmarks, city, trees, grass | Built by code in `src/render`. Sizes of the landmarks from their architects, engineers and owners as published; no models or photos of others are used |
