// `createCity`: the whole neighbourhood of `src/world/layout.ts`, its solids and its perches.
import { GrassField3D, markStatic } from "@threenative/core";
import { Color, Group, LatheGeometry, Mesh, PointLight, Vector2 } from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";
import type { ICity } from "../../world/contracts.js";
import { BLOCKS, HDB, type IAnchor, SLEEPER_WINDOWS } from "../../world/layout.js";
import { buildBay } from "./bay.js";
import { Builder } from "./builder.js";
import { furnish } from "./furniture.js";
import { grassBlade, grassMaterial } from "./grass.js";
import { LAWN_Y, buildGround, isLawn } from "./ground.js";
import { buildHawker } from "./hawker.js";
import { buildHdb } from "./hdb.js";
import { type ITextureSource, type SurfaceKey, createSurfaces, loadTextures } from "./materials.js";
import { buildGardens, buildGreen } from "./park.js";
import { buildRoadside } from "./roadside.js";
import { buildStreet } from "./street.js";
import { buildTrees } from "./trees.js";
import { createWater, mirrored } from "./water.js";

export interface ICityContext {
  readonly assets: ITextureSource;
}

/** Districts whose shapes read in the water. */
const IN_WATER = ["promenade", "farshore", "skyline"];
/** Far away, a shadow is lost in the haze and only costs a draw. */
const NO_SHADOW = ["skyline", "estate", "farshore", "fartrees"];

interface ILamp {
  readonly shade: MeshStandardNodeMaterial;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function districtOf(a: IAnchor): string {
  if (a.kind === "bed") return SLEEPER_WINDOWS.find((w) => w.id === a.id)?.block ?? "b118";
  if (a.id === "nap-bench" || a.id.startsWith("chess")) return "b118";
  if (a.id.startsWith("study")) return "b119";
  if (a.id.startsWith("hawker")) return "hawker";
  if (a.z > 60) return "promenade";
  return a.x < -55 ? "gardens" : "green";
}

/** Bedside lamps: a foot that belongs to the furniture, and a shade that can glow. */
function createLamps(b: Builder<SurfaceKey>, root: Group): Map<string, ILamp> {
  const lamps = new Map<string, ILamp>();
  const shape = new LatheGeometry(
    [
      new Vector2(0.15, 0),
      new Vector2(0.095, 0.21),
      new Vector2(0.088, 0.21),
      new Vector2(0.142, 0),
    ],
    20,
  );
  for (const w of SLEEPER_WINDOWS) {
    const block = BLOCKS.find((c) => c.id === w.block);
    if (block === undefined) throw new Error(`No block "${w.block}" for ${w.id}`);
    const x = w.x - 1.68;
    const y = HDB.deck + HDB.storey * w.floor + 0.46;
    const z = block.z + block.depth / 2 - 2.18;
    b.district = w.block;
    b.lathe(
      "gloss",
      x,
      z,
      [
        [0.075, y],
        [0.07, y + 0.02],
        [0.045, y + 0.05],
        [0.07, y + 0.13],
        [0.02, y + 0.21],
        [0.012, y + 0.3],
      ],
      14,
      0x5d8a8c,
    );
    const shade = new MeshStandardNodeMaterial({
      color: 0xf2e3c6,
      emissive: new Color(0xffb765),
      emissiveIntensity: 0,
      roughness: 0.9,
      side: 2,
    });
    const mesh = new Mesh(shape, shade);
    mesh.position.set(x, y + 0.22, z);
    mesh.name = `lamp:${w.id}`;
    root.add(mesh);
    lamps.set(w.id, { shade, x, y: y + 0.36, z });
  }
  return lamps;
}

export async function createCity(
  ctx: ICityContext,
  options: { mirror?: boolean } = {},
): Promise<ICity> {
  const textures = await loadTextures(ctx.assets);
  const b = new Builder<SurfaceKey>(createSurfaces(textures));
  const root = new Group();
  root.name = "city";
  buildGround(b);
  buildHdb(b);
  buildStreet(b);
  buildHawker(b);
  buildRoadside(b);
  buildGreen(b);
  buildGardens(b);
  buildBay(b);
  furnish(b, districtOf);
  const lamps = createLamps(b, root);
  const leaves = buildTrees(b, textures);

  const fixed = b.build();
  for (const mesh of [...fixed.children, ...leaves]) {
    const district = mesh.name.split(":")[1]?.split("|")[0] ?? "";
    if (NO_SHADOW.includes(district) || mesh.name === "leaves:far") mesh.castShadow = false;
    if (IN_WATER.includes(district) || mesh.name === "leaves:palms" || mesh.name === "leaves:far")
      mirrored(mesh);
  }
  root.add(fixed);
  for (const mesh of leaves) root.add(mesh);
  markStatic(fixed);

  const water = createWater(textures["ripples.png"], textures["grime.webp"], options.mirror);
  for (const object of water.objects) root.add(object);

  const grass = new GrassField3D({
    blade: grassBlade(),
    bounds: { maxX: 60, maxZ: 60, minX: -165, minZ: -120 },
    buildBudgetMs: 2,
    chunkSize: 5,
    density: 190,
    drawDistance: 17,
    farDensity: 0.16,
    getDensity: (x: number, z: number) => (isLawn(x, z, 0.03) ? 1 : 0),
    getHeight: () => LAWN_Y,
    lodDistances: [1.8, 5],
    material: grassMaterial,
    thinEnd: 14,
    thinStart: 3,
  });
  grass.name = "grass";
  root.add(grass);

  // Two real lights serve all six rooms: more would cost every pixel of the city.
  const pool = [0, 1].map(() => {
    const light = new PointLight(0xffb469, 0, 6, 2);
    light.position.set(0, -50, 0);
    root.add(light);
    return light;
  });
  const lit: string[] = [];
  const setLamp = (id: string, on: boolean): void => {
    const lamp = lamps.get(id);
    if (lamp === undefined) throw new Error(`No sleeper window "${id}"`);
    lamp.shade.emissiveIntensity = on ? 26 : 0;
    const at = lit.indexOf(id);
    if (at >= 0) lit.splice(at, 1);
    if (on) lit.unshift(id);
    pool.forEach((light, i) => {
      const use = lamps.get(lit[i] ?? "");
      light.intensity = use === undefined ? 0 : 60;
      if (use !== undefined) light.position.set(use.x + 0.1, use.y + 0.1, use.z + 0.1);
    });
  };

  return {
    boxes: b.boxes,
    perches: b.perches,
    pillars: b.pillars,
    root,
    setLamp,
    update(camera, bird) {
      grass.pushers[0]?.set(bird.x, bird.y, bird.z, 0.45);
      grass.update(camera);
    },
  };
}
