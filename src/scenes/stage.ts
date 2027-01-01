// Sun, sky, shadows and the post chain, set up once and shared by the game and the aviary.
import {
  type ICtx,
  VirtualShadowNode,
  debugValue,
  getPlatform,
  isMobile,
  resolveTargetFps,
} from "@threenative/core";
import { type IEnvironmentSample, sampleEnvironment } from "@threenative/core/render/environment";
import type { IPhysicsContext } from "@threenative/physics";
import type { DirectionalLight, Object3D, PerspectiveCamera, Vector3 } from "three";
import config from "../../threenative.config.js";
import { tropicalHaze } from "../render/city/haze.js";
import { setupLighting, shadeLikeSubstrate } from "../render/lighting.js";
import { createMaterialLighting } from "../render/materialLighting.js";
import { setupPost } from "../render/postprocessing.js";
import {
  type QualityTier,
  isWebGLFallbackRenderer,
  materialLightingEnabled,
} from "../render/quality.js";
import { SUN_DIRECTION, prepareSky, setupSky } from "../render/sky.js";
import type { GameState } from "../state.js";
import { SUN } from "../world/layout.js";

export type GameCtx = ICtx<GameState, IPhysicsContext>;
export interface IStage {
  readonly key: DirectionalLight;
  readonly shadows: VirtualShadowNode;
  /** Windows of the shadow map follow this point (the bird). */
  focus(point: Vector3): void;
  /** Call when every material of the scene exists. */
  finish(): void;
  /** Adds scenery after `finish`, without the rim light: on thin leaves against the sun it burned them white. */
  addScenery(root: Object3D): void;
  dispose(): void;
}

/**
 * Left to itself the shadow node picks far larger maps and draws the whole city once per page of them:
 * 230 million triangles in a frame, and 32 fps in flight instead of 61. `tools/stutter.mjs` measures it.
 */
const SHADOW_DETAIL = {
  // Finest first. Pages are 128 texels wide, and a caster is drawn once for each it touches. The bird's own
  // shadow comes from the map for what moves, so the finest window needs no more texels than that one.
  mapSize: [1024, 2048, 2048, 2048],
  // How far a window trails the bird before its map is drawn again, in half-widths. At an eighth, in flight,
  // the finest was drawn again in every second picture. The more it trails, the less of it is used.
  refreshStep: [0.4, 0.3, 0.2, 0.125],
  maxLevelRatio: Number.POSITIVE_INFINITY,
  // The maps for what moves are drawn in every picture: 4.0 ms at 2048, 1.2 ms at 1024 (Apple M4).
  moverMapSize: 1024,
} as const;
function aimSun(): void {
  const a = (SUN.azimuth * Math.PI) / 180;
  const e = (SUN.elevation * Math.PI) / 180;
  SUN_DIRECTION.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).normalize();
}
const conditions = (ctx: GameCtx) => ({
  web: getPlatform().runtime === "web",
  rendererKind: ctx.renderer.kind,
  webglFallback: isWebGLFallbackRenderer(ctx.renderer.raw),
  mobile: isMobile(),
  software: ctx.renderer.softwareAdapter !== undefined,
});

/** During `load`: computes the morning sky and measures its light. */
export async function loadStage(ctx: GameCtx): Promise<IEnvironmentSample> {
  aimSun();
  await prepareSky(ctx.assets.memo);
  setupSky(ctx.scene, undefined, ctx.renderer.softwareAdapter !== undefined, undefined, undefined, {
    sceneResources: ctx.sceneResources,
  });
  const sample = await sampleEnvironment(ctx.renderer.raw, ctx.scene, conditions(ctx));
  // The grade table arrives after the first post chain is built and rebuilds it. Under a scene as heavy as
  // the city that lands in the first frame and the C++ engine is lost, so the table is fetched here.
  const early = buildPost(ctx);
  const before = JSON.stringify(early.debug().dropped);
  for (let i = 0; i < 100 && JSON.stringify(early.debug().dropped) === before; i += 1)
    await new Promise((done) => setTimeout(done, 20));
  early.dispose();
  return sample;
}
function buildPost(
  ctx: GameCtx,
  onTierChanged?: NonNullable<Parameters<typeof setupPost>[3]>["onTierChanged"],
): ReturnType<typeof setupPost> {
  const where = conditions(ctx);
  return setupPost(ctx.renderer, ctx.scene, ctx.camera, {
    sceneResources: ctx.sceneResources,
    ...(onTierChanged === undefined ? {} : { onTierChanged }),
    mobile: where.mobile,
    software: where.software,
    gpuClass: ctx.renderer.gpuClass?.class,
    targetFps: resolveTargetFps(config, getPlatform()).targetFps,
    ready: () => ctx.startup.phase === "ready",
    ...(debugValue("tier") === undefined
      ? {}
      : { tier: String(debugValue("tier")) as QualityTier }),
  });
}

export function createStage(ctx: GameCtx, sample: IEnvironmentSample | undefined): IStage {
  aimSun();
  const where = conditions(ctx);
  setupSky(ctx.scene, undefined, where.software, undefined, undefined, {
    sceneResources: ctx.sceneResources,
  });
  // Clear air over the bay, thick at the horizon, where the land would end in a hard line.
  tropicalHaze(ctx.scene, SUN_DIRECTION);
  const { key, shadows } = setupLighting(
    ctx.scene,
    ctx.renderer.raw as Parameters<typeof setupLighting>[1],
    where.mobile,
    // Half-widths: the bird and its perch, the bench and its tree, the block, the town.
    [22, 80, 280],
    VirtualShadowNode,
    {
      sceneResources: ctx.sceneResources,
      shadowDetail: SHADOW_DETAIL,
    },
  );
  if (shadows === undefined) throw new Error("The stage needs its clipmap shadows.");
  ctx.add(key.target);
  let materials: ReturnType<typeof createMaterialLighting> | undefined;
  const post = ctx.entities.add(
    "quality",
    buildPost(ctx, (tier) => materials?.setEnabled(materialLightingEnabled(tier, where))),
  );
  return {
    key,
    shadows,
    focus: (point) => shadows.setFocus(point),
    finish: () => {
      shadeLikeSubstrate(ctx.scene);
      materials = ctx.entities.add(
        "material-lighting",
        createMaterialLighting(ctx.scene, ctx.camera as PerspectiveCamera, key, {
          ...where,
          enabled: materialLightingEnabled(post.tier, where),
        }),
      );
      if (sample !== undefined)
        materials.setEnvironmentMeasurement(
          sample.measurement,
          sample.source,
          sample.intensity,
          sample,
        );
    },
    addScenery: (root) => {
      ctx.add(root);
      shadeLikeSubstrate(root);
    },
    dispose: () => {
      materials?.dispose();
      materials = undefined;
    },
  };
}
