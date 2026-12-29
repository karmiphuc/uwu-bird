# Where things come from

| What | Source |
|---|---|
| Engine, starter project, `assets/sky.jpg`, `assets/pickup.wav`, `assets/native-proof.*` | [ThreeNative](https://github.com/ThreeNativeHQ/threenative-engine) starter |
| `assets/mannequin.glb` | Quaternius, Universal Animation Library, CC0 |
| People (`assets/people`) | Bodies, clothes, hair and skins from MakeHuman's CC0 data; movements written for this game (`tools/people`) |
| `assets/city/tex-*`, `assets/city/bay-*` | Made with an image model, normal maps computed from them. Prompts are in the two PROVENANCE files beside them |
| All other pictures in `assets/city` | Painted by code: `tools/textures/make.mjs` |
| Sounds in `assets/audio` | Computed by code: `tools/make-sounds.mjs`. No recordings |
| Birds, city, trees, grass | Built by code in `src/render` |
