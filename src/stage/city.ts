// The city alone, for looking at it. Open /src/stage/city.html on the dev server.
//   ?at=x,y,z&to=x,y,z   where the camera stands and looks (default: over the green)
//   &perches=1           a red ball on every perch    &solids=1   colliders drawn as wire boxes
//   &sun=az,el           the sun of another hour, for setting a photograph beside the game
//   &near=200            nothing nearer than this: a photograph's own spot may be built over today
//   &lamps=1             all bedroom lamps on     &mirror=0   the bay without its mirror pass
// In the page, `cityStage.view(x, y, z, tx, ty, tz)` moves the camera and `cityStage.ready` tells
// when the first picture is up; tools/textures/look.mjs drives it.
import {
  type ICtx,
  Scene,
  type SceneFrame,
  VirtualShadowNode,
  debugValue,
  defineGame,
  getPlatform,
  isMobile,
  resolveTargetFps,
} from "@threenative/core";
import {
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  MeshBasicMaterial,
  type PerspectiveCamera,
  SphereGeometry,
  Vector3,
} from "three";
import config from "../../threenative.config.js";
import { createCity } from "../render/city/index.js";
import { tropicalHaze } from "../render/city/haze.js";
import { setupLighting, shadeLikeSubstrate } from "../render/lighting.js";
import { observeQualityWindow, setupPost } from "../render/postprocessing.js";
import { SUN_DIRECTION, prepareSky, setupSky } from "../render/sky.js";
import type { ICity } from "../world/contracts.js";
import { SLEEPER_WINDOWS, SUN } from "../world/layout.js";
import { checkCity } from "./check.js";

// `?name=value` through the engine's own launch flags.
const FLAGS = [
  "at",
  "to",
  "perches",
  "solids",
  "lamps",
  "mirror",
  "haze",
  "only",
  "without",
  "sun",
  "near",
] as const;
const query = new Map(
  FLAGS.flatMap((name) => {
    const value = debugValue(name);
    return value === undefined || value === null ? [] : [[name as string, String(value)] as const];
  }),
);
const triple = (key: string, fallback: readonly number[]): Vector3 => {
  const list = query.get(key)?.split(",").map(Number) ?? fallback;
  return new Vector3(list[0], list[1], list[2]);
};
const eye = triple("at", [-6, 5, 40]);
const aim = triple("to", [0, 4, 0]);
const stage = {
  check: (): string[] => (stage.city === undefined ? ["not ready"] : checkCity(stage.city)),
  lamp: (id: string, on: boolean): void => stage.city?.setLamp(id, on),
  city: undefined as ICity | undefined,
  loadMs: 0,
  ready: false,
  /** The upright angle of view in degrees, so a photo can be matched. */
  fov: 55,
  view(x: number, y: number, z: number, tx: number, ty: number, tz: number, fov = 55): void {
    stage.fov = fov;
    eye.set(x, y, z);
    aim.set(tx, ty, tz);
  },
};
Object.assign(globalThis, { cityStage: stage });
type StageState = Record<string, never>;
type StageCtx = ICtx<StageState>;

/** Red balls on the perches and wire boxes round the solids. */
function drawAids(ctx: StageCtx, city: ICity): void {
  if (query.has("perches")) {
    const balls = new InstancedMesh(
      new SphereGeometry(0.12, 8, 6),
      new MeshBasicMaterial({ color: 0xff2020 }),
      city.perches.length,
    );
    city.perches.forEach((p, i) =>
      balls.setMatrixAt(i, new Matrix4().makeTranslation(p.x, p.y + 0.12, p.z)),
    );
    ctx.add(balls);
  }
  if (!query.has("solids")) return;
  const points: number[] = [];
  const add = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): void => {
    for (const y of [y0, y1])
      points.push(
        x0,
        y,
        z0,
        x1,
        y,
        z0,
        x1,
        y,
        z0,
        x1,
        y,
        z1,
        x1,
        y,
        z1,
        x0,
        y,
        z1,
        x0,
        y,
        z1,
        x0,
        y,
        z0,
      );
    for (const [x, z] of [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ] as const)
      points.push(x, y0, z, x, y1, z);
  };
  for (const c of city.boxes) add(c.minX, c.maxX, c.minY, c.maxY, c.minZ, c.maxZ);
  for (const c of city.pillars)
    add(c.x - c.radius, c.x + c.radius, c.minY, c.maxY, c.z - c.radius, c.z + c.radius);
  const g = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  ctx.add(new LineSegments(g, new LineBasicMaterial({ color: 0x20ff60 })));
}

class CityStage extends Scene<StageState> {
  static override readonly initialState: StageState = {};
  #city: ICity | undefined;

  override async load(ctx: StageCtx): Promise<void> {
    const start = performance.now();
    const [azimuth = SUN.azimuth, elevation = SUN.elevation] =
      query.get("sun")?.split(",").map(Number) ?? [];
    const e = (elevation * Math.PI) / 180;
    const a = (azimuth * Math.PI) / 180;
    SUN_DIRECTION.set(
      Math.sin(a) * Math.cos(e),
      Math.sin(e),
      -Math.cos(a) * Math.cos(e),
    ).normalize();
    this.#city = await createCity(ctx, { mirror: query.get("mirror") !== "0" });
    console.info(`CITY built in ${Math.round(performance.now() - start)} ms`);
    await prepareSky(ctx.assets.memo);
    // The grade table arrives after the first post chain is built and rebuilds it. Under a scene this
    // heavy that rebuild lands in the middle of the first frame and the engine is lost
    // (TN_WASM_RENDERER_LOST, "Destroyed texture"). So the table is fetched here, before any frame.
    const early = this.#post(ctx);
    const before = JSON.stringify(early.debug().dropped);
    for (let i = 0; i < 100 && JSON.stringify(early.debug().dropped) === before; i += 1)
      await new Promise((done) => setTimeout(done, 20));
    early.dispose();
    stage.loadMs = Math.round(performance.now() - start);
  }

  #post(ctx: StageCtx): ReturnType<typeof setupPost> {
    return setupPost(ctx.renderer, ctx.scene, ctx.camera, {
      gpuClass: ctx.renderer.gpuClass?.class,
      mobile: isMobile(),
      ready: () => ctx.startup.phase === "ready",
      sceneResources: ctx.sceneResources,
      software: ctx.renderer.softwareAdapter !== undefined,
      targetFps: resolveTargetFps(config, getPlatform()).targetFps,
    });
  }

  override enter(ctx: StageCtx): SceneFrame<StageState> {
    const city = this.#city;
    if (city === undefined) throw new Error("The city did not load.");
    const software = ctx.renderer.softwareAdapter !== undefined;
    setupSky(ctx.scene, undefined, software, undefined, undefined, {
      sceneResources: ctx.sceneResources,
    });
    tropicalHaze(ctx.scene, SUN_DIRECTION);
    const { key } = setupLighting(
      ctx.scene,
      ctx.renderer.raw as Parameters<typeof setupLighting>[1],
      isMobile(),
      [60, 200],
      VirtualShadowNode,
      { sceneResources: ctx.sceneResources },
    );
    this.#post(ctx);
    ctx.add(key.target);
    // &only=ground,leaves  keeps just the meshes whose name contains one of these (fault finding).
    for (const word of query.get("without")?.split(",") ?? [])
      for (const mesh of [
        ...city.root.children,
        ...(city.root.getObjectByName("city-fixed")?.children ?? []),
      ])
        if (mesh.name.includes(word) || mesh.constructor.name.includes(word)) mesh.visible = false;
    const only = query.get("only")?.split(",");
    for (const mesh of only === undefined
      ? []
      : [...city.root.children, ...(city.root.getObjectByName("city-fixed")?.children ?? [])])
      if (mesh.name !== "city-fixed" && !only?.some((word) => mesh.name.includes(word)))
        mesh.removeFromParent();
    ctx.add(city.root);
    drawAids(ctx, city);
    shadeLikeSubstrate(ctx.scene);
    if (query.has("lamps")) for (const w of SLEEPER_WINDOWS) city.setLamp(w.id, true);
    const camera = ctx.camera as PerspectiveCamera;
    camera.fov = 55;
    camera.near = Number(query.get("near") ?? 0.4);
    camera.far = 4000;
    camera.updateProjectionMatrix();
    ctx.add(camera);
    stage.city = city;
    console.info(
      `CITY boxes ${city.boxes.length} pillars ${city.pillars.length} perches ${city.perches.length} named ${city.perches.filter((p) => p.name !== undefined).length} load ${stage.loadMs} ms`,
    );
    let elapsed = 0;
    ctx.beforeRender(() => {
      camera.position.copy(eye);
      camera.lookAt(aim);
      if (camera.fov !== stage.fov) {
        camera.fov = stage.fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
      city.update(camera, eye, elapsed, 1 / 60);
      if (ctx.startup.phase === "ready") stage.ready = true;
    });
    return (_, dt) => {
      elapsed += dt;
    };
  }
}

const game = defineGame<StageState>({
  container: document.getElementById("stage") ?? undefined,
  display: config.display,
  frameBudget: { onWindow: (window) => observeQualityWindow(window) },
  renderer: config.renderer,
  scenes: { city: CityStage },
  start: "city",
});
await game.start();
