// The bay. Two octaves of ripples bend the light; the far shore, the palms and the statue stand
// mirrored in it (their own layer, so the mirror never redraws the whole city); the sky's
// reflection comes from the same mirror. The fountain's jet lives here too.
import { WaterSurface3D } from "@threenative/core";
import {
  Color,
  DoubleSide,
  Mesh,
  type Object3D,
  PlaneGeometry,
  type Texture,
  TubeGeometry,
  QuadraticBezierCurve3,
  Vector3,
} from "three";
import {
  cameraPosition,
  dot,
  float,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  saturate,
  smoothstep,
  texture,
  time,
  transformNormalToView,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshStandardNodeMaterial } from "three/webgpu";
import { MERLION, WATER } from "../../world/layout.js";
import { waterGeometry } from "./ground.js";

const MIRROR_LAYER = 3;
/** The statue's mouth, and how far out the jet falls into the bay. */
export const JET = { from: new Vector3(MERLION.x + 1.75, 6.75, MERLION.z), reach: 15 } as const;
export function mirrored(object: Object3D): void {
  object.traverse((part) => part.layers.enable(MIRROR_LAYER));
}

export function createWater(
  ripples: Texture,
  grime: Texture,
  mirrorOn = true,
): { objects: Object3D[]; dispose(): void } {
  const mirror = mirrorOn
    ? new WaterSurface3D({
        level: WATER.level,
        maxThickness: 20,
        reflection: { layers: 1 << MIRROR_LAYER, resolutionScale: 0.5 },
      })
    : undefined;
  const p = vec2(positionWorld.x, positionWorld.z);
  const turned = vec2(p.x.mul(0.8).sub(p.y.mul(0.6)), p.x.mul(0.6).add(p.y.mul(0.8)));
  const slope = (at: typeof p, size: number, vx: number, vz: number) =>
    texture(ripples, at.div(size).add(time.mul(vec2(vx, vz)))).xy.sub(0.5);
  const eye = cameraPosition.sub(positionWorld);
  const away = eye.length();
  // Ripples too small for a far pixel turn into roughness instead of glitter noise.
  const near = float(1).sub(smoothstep(30, 260, away));
  const tilt = slope(p, 19, 0.011, 0.006)
    .mul(0.24)
    .add(slope(turned, 6.3, -0.021, 0.017).mul(near.mul(0.21).add(0.05)))
    .add(slope(p, 1.9, 0.05, 0.036).mul(near.mul(0.2)));
  const normal = normalize(vec3(tilt.x, 1, tilt.y));
  const material = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.12 });
  material.name = "Bay";
  material.transparent = true;
  // The mirror already holds the sky; the scene's own light would add it a second time.
  if (mirror !== undefined) material.envNode = vec3(0);
  material.normalNode = transformNormalToView(normal);
  material.roughnessNode = mix(float(0.3), float(0.13), near);
  const drift = texture(grime, p.div(61).add(time.mul(0.002))).r;
  // The river carries silt; the bay is deep and green.
  const river = float(1).sub(smoothstep(-160, 20, p.x));
  material.colorNode = mix(
    mix(vec3(0.007, 0.016, 0.0085), vec3(0.016, 0.028, 0.015), drift),
    mix(vec3(0.034, 0.037, 0.016), vec3(0.05, 0.052, 0.024), drift),
    river,
  );
  const facing = saturate(dot(normal, eye.div(away)));
  // Ripples hide each other at a low angle, so broken water never becomes the full mirror still water is.
  const fresnel = pow(float(1).sub(facing), 5).mul(0.6).add(0.02);
  if (mirror !== undefined) material.emissiveNode = mirror.reflectionAt(tilt.mul(0.1)).mul(fresnel);
  const surface = new Mesh(waterGeometry(), material);
  surface.position.y = WATER.level;
  surface.receiveShadow = true;
  surface.name = "bay-water";

  // The jet: one thick rope and a looser sheath, both torn by scrolling noise.
  const objects: Object3D[] = [surface];
  if (mirror?.target !== undefined) objects.push(mirror.target);
  const end = new Vector3(JET.from.x + JET.reach, WATER.level, JET.from.z);
  const bend = new Vector3(JET.from.x + 9, JET.from.y + 1.4, JET.from.z);
  const curve = new QuadraticBezierCurve3(JET.from, bend, end);
  for (const [radius, density, speed] of [
    [0.1, 0.75, 1.5],
    [0.17, 0.42, 1.3],
    [0.29, 0.22, 1.1],
  ] as const) {
    const jet = new MeshStandardNodeMaterial({
      color: new Color(0xb9ccd2),
      roughness: 0.2,
      side: DoubleSide,
    });
    jet.transparent = true;
    jet.depthWrite = false;
    const at = uv();
    const torn = texture(grime, vec2(at.x.mul(0.7).sub(time.mul(speed * 0.33)), at.y.mul(3))).r;
    const fine = texture(grime, vec2(at.x.mul(4.1).sub(time.mul(speed * 1.9)), at.y.mul(5))).b;
    // Solid at the mouth, beads and gaps by the time it falls.
    jet.opacityNode = saturate(
      torn.mul(0.6).add(fine.mul(0.7)).sub(at.x.mul(0.42)).sub(0.12).mul(2.4),
    ).mul(density);
    const rope = new Mesh(new TubeGeometry(curve, 28, radius, 9), jet);
    rope.name = "fountain-jet";
    objects.push(rope);
  }
  const foam = new MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.6 });
  foam.transparent = true;
  foam.depthWrite = false;
  const from = uv().sub(0.5).mul(2);
  const ring = from.length();
  const fizz = texture(grime, from.mul(0.35).sub(from.mul(time.mul(0.12)))).r;
  foam.opacityNode = saturate(fizz.mul(1.5).sub(max(ring, 0.12)).mul(1.5));
  const splash = new Mesh(new PlaneGeometry(5, 5), foam);
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(end.x, WATER.level + 0.03, end.z);
  splash.name = "fountain-splash";
  objects.push(splash);
  return { dispose: () => mirror?.dispose(), objects };
}
