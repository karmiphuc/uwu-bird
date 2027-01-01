// `createCity`: the whole neighbourhood of `src/world/layout.ts`, its solids and its perches.
import { GrassField3D, markStatic } from "@threenative/core";
import { Group, PointLight } from "three";
import type { ICity } from "../../world/contracts.js";
import { isGrass, isWater } from "../../world/land.js";
import type { IAnchor } from "../../world/layout.js";
import { Builder } from "./builder.js";
import { buildCivic } from "./civic.js";
import { furnish } from "./furniture.js";
import { gather } from "./gather.js";
import { buildGardens } from "./gardens.js";
import { grassBlade, grassMaterial } from "./grass.js";
import { buildGround, createLand } from "./ground.js";
import { buildMarina } from "./marina.js";
import { buildMarket } from "./market.js";
import { buildQuayside } from "./quayside.js";
import { createTraffic } from "./traffic.js";
import { type ITextureSource, type SurfaceKey, createSurfaces, loadTextures } from "./materials.js";
import { buildRooms } from "./rooms.js";
import { castInPatches } from "./shade.js";
import { buildSkyline } from "./skyline.js";
import { buildTowers, tileOf } from "./towers.js";
import { buildTrees } from "./trees.js";
import { type IModelSource, createVisitors } from "./visitors.js";
import { createWater, mirrored } from "./water.js";

export interface ICityContext {
  readonly assets: ITextureSource & IModelSource;
}

const districtOf = (a: IAnchor): string => (a.kind === "bed" ? "rooms" : tileOf("near", a.x, a.z));

export async function createCity(
  ctx: ICityContext,
  options: { mirror?: boolean } = {},
): Promise<ICity> {
  const textures = await loadTextures(ctx.assets);
  const surfaces = createSurfaces(textures);
  const b = new Builder<SurfaceKey>(surfaces);
  const root = new Group();
  root.name = "city";
  buildGround(b);
  buildTowers(b);
  buildSkyline(b);
  buildCivic(b);
  buildMarina(b);
  buildGardens(b);
  buildMarket(b);
  buildQuayside(b);
  furnish(b, districtOf);
  const lamps = buildRooms(b, root);
  const trees = buildTrees(b, textures);

  const fixed = b.build();
  fixed.add(...createLand(textures));
  for (const mesh of fixed.children) {
    if (/^city:(beyond|paint|farland|ground)/.test(mesh.name)) mesh.castShadow = false;
    if (/^city:(beyond|town|quay|bridge|hero)/.test(mesh.name)) mirrored(mesh);
  }
  fixed.add(...castInPatches(fixed.children));
  gather(fixed);
  const traffic = createTraffic(surfaces);
  root.add(fixed, ...trees.meshes, ...traffic.meshes);
  markStatic(fixed);

  const people = await createVisitors(ctx.assets, {
    boxes: [...b.boxes],
    pillars: [...b.pillars],
  });
  root.add(...people.meshes);
  b.pillars.push(...people.pillars);

  const water = createWater(textures["ripples.png"], textures["grime.webp"], options.mirror);
  for (const object of water.objects) root.add(object);

  const grass = new GrassField3D({
    blade: grassBlade(),
    bounds: { maxX: 1340, maxZ: 960, minX: -690, minZ: -650 },
    buildBudgetMs: 2,
    chunkSize: 5,
    density: 190,
    drawDistance: 17,
    farDensity: 0.16,
    getDensity: (x: number, z: number) => (isGrass(x, z, 0.4) ? 1 : 0),
    getHeight: () => 0,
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
      if (use !== undefined) light.position.copy(use.at);
    });
  };

  return {
    boxes: b.boxes,
    perches: b.perches,
    pillars: b.pillars,
    root,
    setLamp,
    film: people.film,
    hit: people.hit,
    water: isWater,
    update(camera, bird, elapsed, dt) {
      traffic.update(camera, dt);
      people.update(camera.position, elapsed);
      grass.pushers[0]?.set(bird.x, bird.y, bird.z, 0.45);
      grass.update(camera);
      trees.update(camera);
    },
  };
}
