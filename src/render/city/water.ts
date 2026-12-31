// The bay. Three octaves of ripples bend the light; the far shore, the palms and the statue stand
// mirrored in it (their own layer, so the mirror never redraws the whole city); the sky's
// reflection comes from the same mirror. The fountain's jet lives here too.
import { WaterSurface3D } from "@threenative/core";
import {
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  type Object3D,
  PlaneGeometry,
  Sphere,
  type Texture,
  Vector3,
} from "three";
import {
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cos,
  cross,
  dot,
  float,
  fract,
  max,
  mix,
  normalize,
  positionWorld,
  pow,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  time,
  transformNormalToView,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshStandardNodeMaterial, type Node } from "three/webgpu";
import { MERLION, WATER } from "../../world/layout.js";
import { rand } from "./builder.js";
import { waterGeometry } from "./ground.js";

const MIRROR_LAYER = 3;
/** How bright the water itself is, by eye against the sunlit quays. */
const BODY = 0.5;
type Look = ReturnType<WaterSurface3D["reflectionAt"]>;
/** The statue's mouth, and how far out the jet falls into the bay. */
const AHEAD = new Vector3(Math.sin(MERLION.yaw), 0, Math.cos(MERLION.yaw));
export const JET = {
  from: new Vector3(MERLION.x, 8.03, MERLION.z).addScaledVector(AHEAD, 1.7),
  reach: 20,
} as const;
export function mirrored(object: Object3D): void {
  object.traverse((part) => part.layers.enable(MIRROR_LAYER));
}

/** The jet: thousands of drops thrown from the mouth, drawn as streaks along their flight. A close
 * rope at first; the air tears it into white strands, then into fine drops as it falls. Every drop is a function of time. */
function spray(): Mesh {
  const [ROPE, STRANDS, DROPS, MIST] = [900, 26000, 44000, 900];
  const total = ROPE + STRANDS + DROPS + MIST;
  const seed = new Float32Array(total * 16);
  const kind = new Float32Array(total * 12);
  const index: number[] = [];
  for (let i = 0; i < total; i += 1) {
    const r = [1, 2, 3, 4].map((k) => rand(i, k, 77)) as [number, number, number, number];
    // The water leaves in gulps: most drops fly with a clump and share its place in the stream.
    if (i % 4 > 0) {
      const clump = i % 260;
      r[0] = (rand(clump, 5) + r[0] ** 2 * 0.034) % 1;
      r[1] = rand(clump, 6) + (r[1] - 0.5) * 0.16;
      r[2] = 0.25 + rand(clump, 7) * 0.5 + (r[2] - 0.5) * 0.35;
      r[3] = rand(clump, 8) * 0.8 + r[3] * 0.2;
    }
    // Half width, how much longer than wide, and how solid.
    const look =
      i < ROPE
        ? [0.06, 5, 0.3]
        : i < ROPE + STRANDS
          ? [0.0095, 4, 0.36]
          : i < ROPE + STRANDS + DROPS
            ? [0.0036, 2.4, 0.42]
            : [0.22, 1.7, 0.09];
    for (let c = 0; c < 4; c += 1) {
      seed.set(r, (i * 4 + c) * 4);
      kind.set(look, (i * 4 + c) * 3);
    }
    const s = i * 4;
    index.push(s, s + 1, s + 2, s, s + 2, s + 3);
  }
  const g = new BufferGeometry();
  const corners = Array.from({ length: total }, () => [0, 0, 1, 0, 1, 1, 0, 1]).flat();
  g.setAttribute("position", new Float32BufferAttribute(new Float32Array(total * 12), 3));
  g.setAttribute(
    "normal",
    new Float32BufferAttribute(
      new Float32Array(total * 12).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("uv", new Float32BufferAttribute(corners, 2));
  g.setAttribute("dropSeed", new Float32BufferAttribute(seed, 4));
  g.setAttribute("dropKind", new Float32BufferAttribute(kind, 3));
  g.setIndex(index);
  g.boundingSphere = new Sphere(
    JET.from
      .clone()
      .addScaledVector(AHEAD, JET.reach / 2)
      .setY(3),
    13,
  );
  const material = new MeshStandardNodeMaterial({
    color: 0xb4b6b3,
    roughness: 1,
    side: DoubleSide,
  });
  material.transparent = true;
  material.depthWrite = false;
  const s = attribute("dropSeed", "vec4");
  const look = attribute("dropKind", "vec3");
  const fall = Math.sqrt((JET.from.y - WATER.level) / 4.9);
  const age = fract(s.x.add(time.div(fall)));
  const t = age.mul(fall);
  // The rope is gone after a quarter of the way; mist only forms where it has torn.
  const rope = step(0.045, look.x).mul(step(look.x, 0.1));
  const loose = float(0.07).add(pow(age, 1.2).mul(0.46));
  const around = s.y.mul(Math.PI * 2);
  // The strands hold together to the end; the finest drops scatter and fall short, a veil under them.
  const fine = step(look.x, 0.006);
  const off = loose
    .mul(pow(s.z, 0.8))
    .mul(mix(mix(float(0.78), float(1.15), fine), float(0.35), rope));
  // Small drops lose their speed to the air and hang behind.
  const mist = step(0.1, look.x);
  const drag = float(1).sub(s.w.mul(s.w).mul(age).mul(max(fine, mist).mul(0.5).add(0.35)));
  const speed = JET.reach / fall;
  const out = t.mul(speed).mul(drag);
  const aside = cos(around).mul(off);
  const centre = vec3(
    out.mul(AHEAD.x).sub(aside.mul(AHEAD.z)).add(JET.from.x),
    float(JET.from.y).sub(t.mul(t).mul(4.9)).add(sin(around).mul(off)),
    out.mul(AHEAD.z).add(aside.mul(AHEAD.x)).add(JET.from.z),
  );
  const flight = normalize(vec3(AHEAD.x * speed, t.mul(-9.8), AHEAD.z * speed));
  const across = normalize(cross(flight, cameraPosition.sub(centre)));
  const wide = look.x.mul(s.w.mul(0.9).add(0.55)).mul(mix(age.mul(1.5).add(0.6), float(1), rope));
  const at = uv().sub(0.5).mul(2);
  material.positionNode = centre
    .add(across.mul(at.x.mul(wide)))
    .add(flight.mul(at.y.mul(wide).mul(look.y)));
  const soft = saturate(float(1).sub(at.length()).mul(1.8));
  material.opacityNode = soft
    .mul(look.z)
    .mul(mix(float(1), saturate(float(1).sub(age.mul(2.6))), rope))
    .mul(
      // Close by, single drops show; from across the bay they are a white veil.
      mix(
        float(1),
        smoothstep(0.3, 0.7, age).mul(
          smoothstep(20, 120, centre.distance(cameraPosition)).mul(0.8).add(0.2),
        ),
        mist,
      ),
    );
  const jet = new Mesh(g, material);
  jet.name = "fountain-jet";
  return jet;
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
  const tilt = slope(p, 34, 0.011, 0.006)
    .mul(0.24)
    .add(slope(turned, 6.3, -0.021, 0.017).mul(near.mul(0.2).add(0.19)))
    .add(slope(p, 2.7, 0.05, 0.036).mul(near.mul(0.2)))
    // The river lies stiller than the bay.
    .mul(smoothstep(-430, -300, p.x).mul(0.55).add(0.45));
  const normal = normalize(vec3(tilt.x, 1, tilt.y));
  const material = new MeshStandardNodeMaterial({ metalness: 0, roughness: 0.12 });
  material.name = "Bay";
  material.transparent = true;
  // The mirror already holds the sky; the scene's own light would add it a second time.
  if (mirror !== undefined) material.envNode = vec3(0);
  material.normalNode = transformNormalToView(normal);
  material.roughnessNode = mix(float(0.3), float(0.13), near);
  // Silt near the river mouth gives way to greener water out in the bay.
  const bay = smoothstep(-160, 20, p.x);
  const body = mix(vec3(0.078, 0.08, 0.052), vec3(0.059, 0.1, 0.066), bay);
  // Light comes back out of water from below, evenly. Lit like a solid, each ripple under a low sun had a dark
  // side, and the bay seen from above looked like a lawn.
  material.colorNode = body.mul(0.3);
  // At distance, unresolved ripples scatter sky light into the reflection; the still river has few.
  const glow = body
    .mul(vec3(0.86, 0.87, 0.77))
    .mul(BODY)
    .add(vec3(0.094, 0.081, 0.102).mul(float(1).sub(near)).mul(bay.mul(0.65).add(0.35)));
  const facing = saturate(dot(normal, eye.div(away)));
  // Ripples hide each other at a low angle, so broken water never becomes the full mirror still water is.
  const fresnel = pow(float(1).sub(facing), 5).mul(0.83).add(0.035);
  // Out in the straits the haze lies bright on the sea; the mirror only knows the blue above it.
  const straits = smoothstep(900, 2100, away).mul(0.75);
  const shine = vec3(0.3, 0.32, 0.325);
  if (mirror !== undefined) {
    // Limit the strip on long lenses so the taps do not all clamp to the bottom row.
    const lens = cameraProjectionMatrix as unknown as { element(i: number): Node<"vec4"> };
    const zoom = lens.element(1).y.div(2.6).min(1.5);
    // One point of rough water mirrors a tall strip of the view, not a spot: so four looks up that strip.
    const strip = [0, 0.042, 0.09, 0.16].map((up, i) =>
      mirror.reflectionAt(
        tilt
          .mul(vec2(0.1 + i * 0.045, 0.52 + i * 0.23))
          .add(vec2(0, up))
          .mul(zoom),
      ),
    );
    const seen = (strip as [Look, Look, Look, Look]).reduce((a, b) => a.add(b) as Look).mul(0.25);
    material.emissiveNode = mix(
      seen
        .mul(vec3(1, 0.99, 0.82))
        .mul(fresnel)
        .add(glow),
      shine,
      straits,
    );
  }
  const surface = new Mesh(waterGeometry(), material);
  surface.position.y = WATER.level;
  // Brown water shows hardly any shadow; what stands over it is in the mirror.
  surface.receiveShadow = false;
  surface.name = "bay-water";

  const objects: Object3D[] = [surface];
  if (mirror?.target !== undefined) objects.push(mirror.target);
  objects.push(spray());
  const end = JET.from.clone().addScaledVector(AHEAD, JET.reach);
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
