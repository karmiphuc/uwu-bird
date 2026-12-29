// A room to look at the residents: main.html?scene=people[&kinds=uncle,girl][&crowd=40]. Not part of the game.
// `globalThis.people` drives it: show(kind, clip, at, seed), pair(a, b, clip, at), view, line(clip).
import {
  Scene,
  type SceneFrame,
  debugValue,
  getPlatform,
  isMobile,
  resolveTargetFps,
} from "@threenative/core";
import { type IEnvironmentSample, sampleEnvironment } from "@threenative/core/render/environment";
import type { IPhysicsContext } from "@threenative/physics";
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  Vector3,
} from "three";
import config from "../../threenative.config.js";
import { KINDS, loadPeople, poseCost } from "../entities/people/index.js";
import { setupLighting, shadeLikeSubstrate } from "../render/lighting.js";
import { createMaterialLighting } from "../render/materialLighting.js";
import { setupPost } from "../render/postprocessing.js";
import { isWebGLFallbackRenderer, materialLightingEnabled } from "../render/quality.js";
import { SUN_DIRECTION, prepareSky, setupSky } from "../render/sky.js";
import type { GameCtx } from "../scenes/stage.js";
import { type GameState, INITIAL_STATE } from "../state.js";
import type { IPeople, IPerson, PersonClip, PersonKind } from "../world/contracts.js";
import { SUN } from "../world/layout.js";

const wanted = (debugValue("kinds")?.split(",") ?? []).filter((k): k is PersonKind =>
  KINDS.includes(k as PersonKind),
);
const crowdSize = Number(debugValue("crowd") ?? 0);
const view = { x: 0.9, y: 1.45, z: 2.6, tx: 0, ty: 0.95, tz: 0, fov: 40 };

const wood = new MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 });
const stone = new MeshStandardMaterial({ color: 0xb9b4a8, roughness: 0.85 });
const cloth = new MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.95 });
/** Plain boxes in the exact sizes promised by layout.ts. */
function furniture(clip: PersonClip): Group {
  const g = new Group();
  const box = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    m = wood,
  ): void => {
    const b = new Mesh(new BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
  };
  const table = /sit_(eat|study|chess)/.test(clip);
  if (/_bed$/.test(clip)) {
    box(1.2, 0.25, 2, 0, 0.425, 0, cloth);
    box(1.24, 0.3, 2.04, 0, 0.15, 0);
    box(0.6, 0.09, 0.36, 0, 0.585, -0.8, cloth);
  } else if (/_mat/.test(clip) || clip === "zen") box(1.8, 0.01, 1.6, 0, -0.004, 0, cloth);
  else if (table) {
    const round = (r: number, h: number, y: number, z: number): void => {
      const c = new Mesh(new CylinderGeometry(r, r, h, 40), stone);
      c.position.set(0, y, z);
      c.castShadow = c.receiveShadow = true;
      g.add(c);
    };
    round(0.17, 0.45, 0.225, 0);
    round(0.4, 0.05, 0.715, 0.62);
    round(0.09, 0.69, 0.345, 0.62);
    if (clip === "sit_eat") {
      const bowl = new Mesh(new CylinderGeometry(0.09, 0.05, 0.06, 24, 1, true), cloth);
      bowl.position.set(0.02, 0.77, 0.43);
      g.add(bowl);
    }
  } else if (/sit|bench/.test(clip)) {
    box(1.7, 0.05, 0.42, 0, 0.425, 0.0);
    box(1.7, 0.4, 0.04, 0, 0.72, -0.3);
    for (const x of [-0.75, 0.75]) box(0.06, 0.4, 0.4, x, 0.2, 0, stone);
  }
  return g;
}

export class PeopleStage extends Scene<GameState, IPhysicsContext> {
  static override readonly initialState: GameState = INITIAL_STATE;
  #people: IPeople | undefined;
  #sample: IEnvironmentSample | undefined;
  #materials: ReturnType<typeof createMaterialLighting> | undefined;

  #where(ctx: GameCtx) {
    return {
      web: getPlatform().runtime === "web",
      rendererKind: ctx.renderer.kind,
      webglFallback: isWebGLFallbackRenderer(ctx.renderer.raw),
      mobile: isMobile(),
      software: ctx.renderer.softwareAdapter !== undefined,
    };
  }
  #sky(ctx: GameCtx): void {
    const a = (SUN.azimuth * Math.PI) / 180;
    const e = (Number(debugValue("sun") ?? SUN.elevation) * Math.PI) / 180;
    SUN_DIRECTION.set(
      Math.sin(a) * Math.cos(e),
      Math.sin(e),
      -Math.cos(a) * Math.cos(e),
    ).normalize();
    setupSky(ctx.scene, undefined, false, undefined, undefined, {
      sceneResources: ctx.sceneResources,
    });
  }
  override async load(ctx: GameCtx): Promise<void> {
    const t = performance.now();
    this.#people = await loadPeople(ctx, wanted.length > 0 ? wanted : KINDS);
    console.info(`people loaded in ${Math.round(performance.now() - t)} ms`);
    await prepareSky(ctx.assets.memo);
    this.#sky(ctx);
    this.#sample = await sampleEnvironment(ctx.renderer.raw, ctx.scene, this.#where(ctx));
  }
  override enter(ctx: GameCtx): SceneFrame<GameState, IPhysicsContext> {
    const people = this.#people;
    if (people === undefined) throw new Error("People did not load.");
    const where = this.#where(ctx);
    this.#sky(ctx);
    const { key } = setupLighting(
      ctx.scene,
      ctx.renderer.raw as Parameters<typeof setupLighting>[1],
      false,
      undefined,
      undefined,
      { sceneResources: ctx.sceneResources },
    );
    const post = setupPost(ctx.renderer, ctx.scene, ctx.camera, {
      sceneResources: ctx.sceneResources,
      onTierChanged: (tier) => this.#materials?.setEnabled(materialLightingEnabled(tier, where)),
      mobile: false,
      gpuClass: ctx.renderer.gpuClass?.class,
      targetFps: resolveTargetFps(config, getPlatform()).targetFps,
      ready: () => ctx.startup.phase === "ready",
    });
    ctx.entities.add("quality", post);
    const floor = new Mesh(
      new PlaneGeometry(80, 80),
      new MeshStandardMaterial({ color: 0x8c877d, roughness: 0.9 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    ctx.add(floor);
    ctx.add(ctx.camera);

    const cast: { person: IPerson; clip: PersonClip; at: number | undefined; speed: number }[] = [];
    let room = new Group();
    ctx.add(room);
    const cache = new Map<string, IPerson>();
    const get = (kind: PersonKind, seed: number): IPerson => {
      const id = `${kind}|${seed}`;
      let p = cache.get(id);
      if (p === undefined) {
        p = people.create(kind, seed);
        cache.set(id, p);
        shadeLikeSubstrate(p.root);
      }
      return p;
    };
    const clear = (clip: PersonClip): void => {
      for (const c of cast) c.person.root.removeFromParent();
      cast.length = 0;
      room.removeFromParent();
      room = furniture(clip);
      ctx.add(room);
    };
    const put = (
      person: IPerson,
      clip: PersonClip,
      at: number | undefined,
      x: number,
      z = 0,
    ): void => {
      person.root.position.set(x, 0, z);
      ctx.add(person.root);
      if (at === undefined) person.play(clip, { fade: 0 });
      else person.scrub(clip, at);
      cast.push({ person, clip, at, speed: 0 });
    };
    const api = {
      view,
      kinds: wanted.length > 0 ? wanted : KINDS,
      show: (kind: PersonKind, clip: PersonClip, at?: number, seed = 0) => {
        clear(clip);
        put(get(kind, seed), clip, at, 0);
      },
      pair: (
        left: PersonKind,
        right: PersonKind,
        clip: "lean_bench" | "lean_stand" | "lean_mat",
        at?: number,
      ) => {
        clear(`${clip}_l`);
        put(get(left, 0), `${clip}_l`, at, 0.26);
        put(get(right, 0), `${clip}_r`, at, -0.26);
      },
      line: (clip: PersonClip, at?: number, seed = 0) => {
        clear("stand_idle");
        api.kinds.forEach((k, i) =>
          put(get(k, seed), clip, at, (i - (api.kinds.length - 1) / 2) * 0.85),
        );
      },
      look: (x: number, y: number, z: number) => {
        for (const c of cast) c.person.lookAt(new Vector3(x, y, z));
      },
      /** Lets the first person play on in real time, with a cross-fade, moving forward at `speed`. */
      play: (clip: PersonClip, fade = 0.25, speed = 0) => {
        const c = cast[0];
        if (c === undefined) return;
        c.at = undefined;
        c.speed = speed;
        c.person.play(clip, { fade });
      },
      unlook: () => {
        for (const c of cast) c.person.lookAt(undefined);
      },
      report: () =>
        cast.map((c) => ({
          kind: c.person.kind,
          clip: c.clip,
          top: c.person.headTop(new Vector3()).toArray(),
          at: c.person.root.position.toArray(),
          l: c.person.hand("l", new Vector3()).toArray(),
          r: c.person.hand("r", new Vector3()).toArray(),
        })),
      cost: { js: 0, frames: 0 },
      pose: poseCost,
    };
    if (crowdSize > 0) {
      const calm: PersonClip[] = [
        "stand_idle",
        "stand_phone",
        "taichi",
        "angry_stand",
        "walk",
        "stand_camera",
        "cover_ears_stand",
      ];
      for (let i = 0; i < crowdSize; i += 1)
        put(
          people.create(api.kinds[i % api.kinds.length] as PersonKind, i),
          calm[i % calm.length] as PersonClip,
          undefined,
          ((i % 8) - 3.5) * 1.1,
          -Math.floor(i / 8) * 1.4,
        );
      Object.assign(view, { x: 0, y: 2.4, z: Number(debugValue("z") ?? 6.5), ty: 0.9, tz: -2 });
    } else api.show(api.kinds[0] as PersonKind, "stand_idle", 0.25);
    shadeLikeSubstrate(ctx.scene);
    this.#materials = ctx.entities.add(
      "material-lighting",
      createMaterialLighting(ctx.scene, ctx.camera as PerspectiveCamera, key, {
        ...where,
        enabled: materialLightingEnabled(post.tier, where),
      }),
    );
    if (this.#sample !== undefined)
      this.#materials.setEnvironmentMeasurement(
        this.#sample.measurement,
        this.#sample.source,
        this.#sample.intensity,
        this.#sample,
      );
    (globalThis as { people?: typeof api }).people = api;

    const camera = ctx.camera as PerspectiveCamera;
    const at = new Vector3();
    const head = new Vector3();
    return (_ctx, dt) => {
      camera.fov = view.fov;
      camera.near = 0.05;
      camera.updateProjectionMatrix();
      camera.position.set(view.x, view.y, view.z);
      camera.lookAt(at.set(view.tx, view.ty, view.tz));
      const t = performance.now();
      for (const c of cast) {
        if (c.at !== undefined) c.person.scrub(c.clip, c.at);
        c.person.root.position.z += c.speed * dt;
        c.person.update(dt, head.copy(c.person.root.position).distanceTo(camera.position));
      }
      api.cost.js += performance.now() - t;
      api.cost.frames += 1;
    };
  }
}
