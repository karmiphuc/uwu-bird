// Sun, sky, shadows and the post chain, set up once and shared by the game and the aviary.
import { type ICtx, VirtualShadowNode, getPlatform, isMobile, resolveTargetFps } from "@threenative/core";
import { type IEnvironmentSample, sampleEnvironment } from "@threenative/core/render/environment";
import type { IPhysicsContext } from "@threenative/physics";
import type { DirectionalLight, PerspectiveCamera, Vector3 } from "three";
import config from "../../threenative.config.js";
import { setupLighting, shadeLikeSubstrate } from "../render/lighting.js";
import { createMaterialLighting } from "../render/materialLighting.js";
import { setupPost } from "../render/postprocessing.js";
import { isWebGLFallbackRenderer, materialLightingEnabled } from "../render/quality.js";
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
  dispose(): void;
}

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
  setupSky(ctx.scene, undefined, ctx.renderer.softwareAdapter !== undefined, undefined, undefined, { sceneResources: ctx.sceneResources });
  return await sampleEnvironment(ctx.renderer.raw, ctx.scene, conditions(ctx));
}

export function createStage(ctx: GameCtx, sample: IEnvironmentSample | undefined): IStage {
  aimSun();
  const where = conditions(ctx);
  setupSky(ctx.scene, undefined, where.software, undefined, undefined, { sceneResources: ctx.sceneResources });
  const { key, shadows } = setupLighting(
    ctx.scene,
    ctx.renderer.raw as Parameters<typeof setupLighting>[1],
    where.mobile,
    // Half-widths: the bird and its perch, the bench and its tree, the block, the town.
    [22, 80, 280],
    VirtualShadowNode,
    { sceneResources: ctx.sceneResources },
  );
  if (shadows === undefined) throw new Error("The stage needs its clipmap shadows.");
  ctx.add(key.target);
  let materials: ReturnType<typeof createMaterialLighting> | undefined;
  const post = ctx.entities.add(
    "quality",
    setupPost(ctx.renderer, ctx.scene, ctx.camera, {
      sceneResources: ctx.sceneResources,
      onTierChanged: (tier) => materials?.setEnabled(materialLightingEnabled(tier, where)),
      mobile: where.mobile,
      software: where.software,
      gpuClass: ctx.renderer.gpuClass?.class,
      targetFps: resolveTargetFps(config, getPlatform()).targetFps,
      ready: () => ctx.startup.phase === "ready",
    }),
  );
  return {
    key,
    shadows,
    focus: (point) => shadows.setFocus(point),
    finish: () => {
      shadeLikeSubstrate(ctx.scene);
      materials = ctx.entities.add(
        "material-lighting",
        createMaterialLighting(ctx.scene, ctx.camera as PerspectiveCamera, key, { ...where, enabled: materialLightingEnabled(post.tier, where) }),
      );
      if (sample !== undefined) materials.setEnvironmentMeasurement(sample.measurement, sample.source, sample.intensity, sample);
    },
    dispose: () => {
      materials?.dispose();
      materials = undefined;
    },
  };
}
