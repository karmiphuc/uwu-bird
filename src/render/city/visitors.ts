// The crowd of the bay: people on the Merlion's deck with their phones up, walkers along the quays.
// Nobody here has a skeleton of their own. Every step of the clips they use is written to one table of joint
// matrices at the start, and the graphics card poses and moves them all from the clock.
import { VIRTUAL_SHADOW_CASTER_LAYER, VIRTUAL_SHADOW_WIDE_CASTER_LAYER } from "@threenative/core";
import {
  AnimationMixer,
  type BufferAttribute,
  BufferGeometry,
  Color,
  BoxGeometry,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  FloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  RGBAFormat,
  type SkinnedMesh,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";
import {
  Fn,
  attribute,
  cameraViewMatrix,
  cos,
  cross,
  dFdx,
  dFdy,
  dot,
  faceDirection,
  float,
  floor,
  fract,
  int,
  inverseSqrt,
  ivec2,
  max,
  mix,
  mod,
  positionGeometry,
  positionWorld,
  normalGeometry,
  saturate,
  sin,
  smoothstep,
  step,
  texture,
  textureLoad,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import {
  MeshBasicNodeMaterial,
  MeshPhysicalNodeMaterial,
  MeshStandardNodeMaterial,
  type Node,
} from "three/webgpu";
import { RIGS } from "../../entities/people/rig.generated.js";
import type { ICity, IPillar, ISolids, PersonClip, PersonKind } from "../../world/contracts.js";
import { BRIDGES, QUAYS, isGrass, isRoad, isWater, WALK, rise } from "../../world/land.js";
import { ANCHORS, MERLION, PIGEON_SPOTS, SUN } from "../../world/layout.js";
import { insideSolid } from "../../world/solids.js";
import { rand } from "./builder.js";

export interface IModelSource {
  model<T>(path: string): Promise<T>;
}
interface IModel {
  readonly scene: Object3D;
  readonly animations: readonly { name: string; duration: number }[];
}
const KINDS = [
  "tourist",
  "girl",
  "guy",
  "officeman",
  "officelady",
  "auntie",
  "uncle",
  "studentgirl",
  "student",
  "sporty",
] as const satisfies readonly PersonKind[];
const CLIPS = {
  angry_stand: 12,
  film_bird: 16,
  stand_camera: 10,
  stand_idle: 12,
  stand_phone: 10,
  walk: 20,
} as const;
type Clip = keyof typeof CLIPS & PersonClip;
/** Black, navy, white, reds, denim, olive, mustard. */
const CLOTHES = [
  0x16181c, 0x1d2540, 0xe4e0d8, 0x9a1c24, 0x5e1620, 0x34496a, 0x454a32, 0xb07c22, 0x26282c,
  0xb4aea4, 0x1f524e, 0xa84460, 0x101216, 0x2a2c38,
] as const;
/** How far from the lens, in metres, the full, the middle and the coarse shape serve. */
const REACH = [10, 48, 480] as const;
/** For what has one shape only. */
const EVERY = 3;
/** Two rows of the table follow the joints: a camera held in both hands, a phone in the right palm. */
const [CAMERA, PHONE, BONES] = [62, 63, 64];
/** The seconds the crowd lives by. The rules need the same clock as the graphics card to know where a walker is. */
const clock = uniform(0);
/** Seconds that somebody films or scolds, and how long a turn on the spot takes. */
const ACT = { angry_stand: 5, film_bird: 6, turn: 0.45 } as const;
const CALLED: Record<(typeof KINDS)[number], string> = {
  auntie: "an auntie",
  girl: "a girl on holiday",
  guy: "a guy on holiday",
  officelady: "an office lady",
  officeman: "an office man",
  sporty: "a jogger",
  student: "a student",
  studentgirl: "a student",
  tourist: "a tourist",
  uncle: "an uncle",
};
const fraction = (v: number): number => v - Math.floor(v);

export interface IVisitor {
  kind: number;
  clip: Clip;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Walkers go there and back. */
  to?: readonly [number, number, number];
}

/** Everybody's place, drawn by lot where there is floor and nothing in the way. */
export function visitors(world: ISolids): IVisitor[] {
  const all: IVisitor[] = [];
  let n = 0;
  const luck = (): number => rand((n += 1), 41, 7);
  const kept = [
    ...ANCHORS.filter((a) => a.kind !== "bed").map((a) => [a.x, a.z, 2.6] as const),
    ...PIGEON_SPOTS.map((p) => [p.x, p.z, 4] as const),
    // The best spot for a picture of the Merlion.
    [6.5, -16.8, 3.2] as const,
    // Nobody stands between it and him.
    [5, -12, 2.8] as const,
    [3.6, -8, 2.8] as const,
    [2, -5, 3] as const,
    [0.5, -1.5, 3.4] as const,
    [7, -5, 3] as const,
    [-2.5, -1, 3] as const,
    [2.5, -13, 3] as const,
    [4.5, 1.5, 3] as const,
  ];
  const free = (x: number, z: number, room = 0.35, edge = 0.4): boolean =>
    [0, 1, 2, 3, 4].every((k) => {
      const [u, v] = [x + [0, 1, -1, 0, 0][k]! * edge, z + [0, 0, 0, 1, -1][k]! * edge];
      return !isWater(u, v) && !isRoad(u, v) && !isGrass(u, v);
    }) &&
    !insideSolid(world, x, 0.5, z, room) &&
    !insideSolid(world, x, 1.5, z, room) &&
    kept.every(([kx, kz, r]) => Math.hypot(x - kx, z - kz) > r);
  /** The spot by the water where everyone takes the picture stays open towards the statue. */
  const inView = (x: number, z: number): boolean =>
    z > -20 && z < 3 && Math.abs(x - 6.6 + (z + 19) * 0.33) < 2.8;
  const alone = (x: number, z: number): boolean =>
    !inView(x, z) && all.every((o) => Math.abs(o.x - x) > 0.62 || Math.abs(o.z - z) > 0.62);
  const kind = (): number => Math.floor(luck() ** 0.85 * KINDS.length);

  /** Groups of one to four in a rectangle, most of them turned to `look`. */
  const gather = (
    [x0, z0, x1, z1]: readonly [number, number, number, number],
    groups: number,
    look: readonly [number, number],
    photos: number,
  ): void => {
    for (let g = 0; g < groups; g += 1) {
      const [gx, gz] = [x0 + (x1 - x0) * luck(), z0 + (z1 - z0) * luck()];
      const size = 1 + Math.floor(luck() ** 1.4 * 4);
      const chat = size > 1 && luck() > 0.55;
      for (let k = 0; k < size; k += 1) {
        const a = (k / size) * Math.PI * 2 + luck() * 0.8;
        const r = size === 1 ? 0 : 0.5 + luck() * 0.35;
        const [x, z] = [gx + Math.cos(a) * r, gz + Math.sin(a) * r];
        if (!free(x, z, 0.35, 1.3) || !alone(x, z)) continue;
        const [tx, tz] = chat ? [gx, gz] : look;
        const yaw = Math.atan2(tx - x, tz - z) + (luck() - 0.5) * (chat ? 0.5 : 0.7);
        const pick = luck();
        const clip: Clip =
          chat || pick > photos
            ? "stand_idle"
            : pick < photos * 0.4
              ? "stand_camera"
              : "stand_phone";
        all.push({ clip, kind: kind(), x, y: 0, yaw, z });
      }
    }
  };
  const statue = [MERLION.x + 2, MERLION.z] as const;
  gather([0, -21, 37, 0], 330, statue, 0.62);
  gather([-22, -8, 6, 34], 130, statue, 0.5);
  gather([-28, 34, 14, 66], 110, statue, 0.3);
  // On the granite steps that go down into the bay beside him.
  for (const q of QUAYS)
    for (let i = 0; i + 3 < q.length; i += 2) {
      const [ax, az, bx, bz] = q.slice(i, i + 4) as [number, number, number, number];
      if ([ax, bx].some((x) => x < -1 || x > 14) || [az, bz].some((z) => z < -14 || z > 27))
        continue;
      const long = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      for (let k = 0; k < long * 3.2; k += 1) {
        const [t, step] = [luck() * long, Math.floor(luck() * 4)];
        const out = step * 0.85 + 0.45;
        const [x, z] = [ax + dx * t + dz * out, az + dz * t - dx * out];
        if (Math.hypot(x - MERLION.x, z - MERLION.z) < 6.4 || !alone(x, z)) continue;
        const clip: Clip = (["stand_idle", "stand_phone", "stand_camera"] as const)[k % 3]!;
        const yaw = Math.atan2(dz, -dx) + (luck() - 0.5) * 2;
        all.push({ clip, kind: kind(), x, y: -0.38 * (step + 1), yaw, z });
      }
    }
  gather([20, -245, 90, -205], 10, [60, -150], 0.35);
  gather([-375, 315, -320, 385], 12, [-346, 350], 0.1);
  // Guests on the roof terrace of the cricket club.
  for (let k = 0; k < 22; k += 1) {
    const [x, z] = [-42.5 + luck() * 16, -4.6 + luck() * 11];
    const [c, s] = [Math.cos(-0.518), Math.sin(-0.518)];
    const clip: Clip = luck() > 0.3 ? "stand_idle" : "stand_phone";
    const at = { x: -264 + x * c + z * s, y: 6.33, z: -234 - x * s + z * c };
    if (alone(at.x, at.z)) all.push({ ...at, clip, kind: kind(), yaw: luck() * 6.3 });
  }
  // Diners and passers-by among the sheds and the terrace houses of Boat Quay.
  gather([-578, -190, -561, -60], 34, [-540, -120], 0.15);
  gather([-578, -60, -545, 40], 22, [-530, 0], 0.15);

  // Up and down the raised walk across from there, on both sides of its trees.
  for (let k = 0; k < 22; k += 1) {
    const [from, d] = [12 + luck() * 88, k % 3 ? 1.2 + luck() * 2 : 7 + luck() * 2.5];
    const at = (s: number): readonly [number, number, number] => {
      const [x, z] = [WALK.x + WALK.dx * s - WALK.dz * d, WALK.z + WALK.dz * s + WALK.dx * d];
      return [x, rise(x, z), z];
    };
    const [x, y, z] = at(from);
    if (k % 4) all.push({ clip: "walk", kind: kind(), to: at(from + 16), x, y, yaw: 0, z });
    else all.push({ clip: "stand_phone", kind: kind(), x, y, yaw: luck() * 6.3, z });
  }

  /** Somebody who strolls from a to b and back, if the way is clear. */
  const stroll = (a: readonly [number, number], b: readonly [number, number]): boolean => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let s = 0; s <= long; s += 0.7)
      if (!free(a[0] + ((b[0] - a[0]) * s) / long, a[1] + ((b[1] - a[1]) * s) / long, 0.25))
        return false;
    all.push({ clip: "walk", kind: kind(), to: [b[0], 0, b[1]], x: a[0], y: 0, yaw: 0, z: a[1] });
    return true;
  };
  for (const q of QUAYS)
    for (let i = 0; i + 3 < q.length; i += 2) {
      const [ax, az, bx, bz] = q.slice(i, i + 4) as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      // Only round the bay and up the river.
      if (long < 9 || Math.abs((ax + bx) / 2) > 720 || Math.abs((az + bz) / 2) > 620) continue;
      for (let k = 0; k < Math.ceil(long / 9); k += 1)
        for (let tries = 0; tries < 8; tries += 1) {
          const walk = Math.min(long - 2, (8 + luck() * 24) * (1 - tries / 12));
          const [from, off] = [1 + luck() * (long - 2 - walk), 1.2 + luck() * 5.5];
          const at = (t: number): readonly [number, number] => [
            ax + dx * t - dz * off,
            az + dz * t + dx * off,
          ];
          if (stroll(at(from), at(from + walk))) break;
        }
      // And some who stop at the edge to look over the water.
      for (let k = 0; k < Math.floor(long / 34); k += 1) {
        const t = luck() * long;
        const [x, z] = [ax + dx * t - dz * 0.75, az + dz * t + dx * 0.75];
        const clip: Clip = luck() > 0.55 ? "stand_idle" : "stand_phone";
        if (free(x, z, 0.1) && alone(x, z))
          all.push({ clip, kind: kind(), x, y: 0, yaw: Math.atan2(dz, -dx) + luck() - 0.5, z });
      }
    }
  for (const w of BRIDGES)
    if (w.f === 1)
      for (let i = 0; i + 5 < w.p.length; i += 3) {
        const [ax, ay, az, bx, by, bz] = w.p.slice(i, i + 6) as [
          number,
          number,
          number,
          number,
          number,
          number,
        ];
        const long = Math.hypot(bx - ax, bz - az);
        if (long < 7 || Math.abs(ax) > 720 || Math.abs(az) > 620) continue;
        const side = (luck() - 0.5) * (w.w - 1);
        const [ox, oz] = [(-(bz - az) / long) * side, ((bx - ax) / long) * side];
        const to = [bx + ox, by + 0.03, bz + oz] as const;
        all.push({ clip: "walk", kind: kind(), to, x: ax + ox, y: ay + 0.03, yaw: 0, z: az + oz });
        // The footbridge beside the Merlion is never empty: people stop all along its rails.
        if (w.n !== "Jubilee Bridge") continue;
        for (let d = 0.4; d < long; d += 0.9 + luck() * 1.6) {
          const out = (luck() > 0.4 ? 1 : -1) * (w.w / 2 - 0.35 - luck() ** 2 * 1.3);
          const [nx, nz] = [-(bz - az) / long, (bx - ax) / long];
          const [x, z] = [
            ax + ((bx - ax) * d) / long + nx * out,
            az + ((bz - az) * d) / long + nz * out,
          ];
          if (!alone(x, z)) continue;
          const clip: Clip = (["stand_idle", "stand_camera", "stand_phone"] as const)[
            Math.floor(luck() * 3)
          ]!;
          const yaw = Math.atan2(nx * out, nz * out) + (luck() - 0.5) * 1.6;
          all.push({ clip, kind: kind(), x, y: ay + ((by - ay) * d) / long + 0.03, yaw, z });
        }
      }
  return all;
}

/** A float picture read texel by texel. */
function table(data: Float32Array, width: number): DataTexture {
  const t = new DataTexture(data, width, data.length / width / 4, RGBAFormat, FloatType);
  t.needsUpdate = true;
  return t;
}

/** Poses each kind through each clip and writes every joint down: three texels a joint, one row a moment. */
function writePoses(models: readonly IModel[]): {
  map: DataTexture;
  row(kind: number, clip: Clip): number;
} {
  const names = Object.keys(CLIPS) as Clip[];
  const rows = names.reduce((s, c) => s + CLIPS[c], 0);
  const data = new Float32Array(models.length * rows * BONES * 12);
  const m = new Matrix4();
  let at = 0;
  const write = (): void => {
    const e = m.elements;
    for (let r = 0; r < 3; r += 1)
      for (let c = 0; c < 4; c += 1) data[at++] = e[c * 4 + r] as number;
  };
  models.forEach((model, k) => {
    const root = cloneSkeleton(model.scene);
    let skin: SkinnedMesh | undefined;
    root.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh) skin ??= o as SkinnedMesh;
    });
    const hand = root.getObjectByName("hand_r");
    const rig = RIGS[KINDS[k] as string];
    if (skin === undefined || hand === undefined || rig === undefined)
      throw new Error(`Visitors: "${KINDS[k]}" has no skeleton.`);
    if (skin.skeleton.bones.length !== CAMERA)
      throw new Error(`Visitors: "${KINDS[k]}" has ${skin.skeleton.bones.length} joints.`);
    const mixer = new AnimationMixer(root);
    for (const name of names) {
      const clip = model.animations.find((a) => a.name === name);
      if (clip === undefined) throw new Error(`Visitors: "${KINDS[k]}" has no clip "${name}".`);
      const action = mixer.clipAction(clip as Parameters<AnimationMixer["clipAction"]>[0]);
      if (action === null) throw new Error(`Visitors: clip \"${name}\" will not play.`);
      action.play();
      for (let f = 0; f < CLIPS[name]; f += 1) {
        mixer.setTime((f / CLIPS[name]) * clip.duration);
        root.updateMatrixWorld(true);
        skin.skeleton.bones.forEach((bone, i) => {
          m.multiplyMatrices(bone.matrixWorld, skin?.skeleton.boneInverses[i] as Matrix4);
          m.multiply((skin as SkinnedMesh).bindMatrix);
          write();
        });
        for (const frame of [rig.camera, rig.palm.r]) {
          m.multiplyMatrices(hand.matrixWorld, new Matrix4().fromArray(frame));
          write();
        }
      }
      action.stop();
    }
  });
  return {
    map: table(data, BONES * 3),
    row: (kind, clip) =>
      kind * rows + names.slice(0, names.indexOf(clip)).reduce((s, c) => s + CLIPS[c], 0),
  };
}

/** Stands and walks figure number `who`: his place at this moment and which way he faces. */
function moment(people: DataTexture, who: Node<"float">) {
  const read = (i: number) => textureLoad(people, ivec2(int(i), int(who)));
  const [from, to, play, dye] = [read(0), read(1), read(2), read(3)];
  const way = to.xyz.sub(from.xyz);
  const long = way.length().max(0.001);
  const walks = step(0.01, to.w);
  // Along the way and back: s runs over both halves; he takes most of a second to turn round.
  const s = fract(clock.mul(to.w).div(long.mul(2)).add(play.w)).mul(long.mul(2));
  const go = float(1).sub(s.div(long).sub(1).abs());
  const turn = smoothstep(long.sub(0.4), long.add(0.4), s)
    .add(smoothstep(long.mul(2).sub(0.4), long.mul(2).add(0.4), s))
    .add(smoothstep(-0.4, 0.4, s))
    .sub(1);
  return {
    dye,
    place: from.xyz.add(way.mul(go.mul(walks))),
    play,
    yaw: from.w.add(turn.mul(Math.PI).mul(walks)),
  };
}

/** Hangs the table's poses and places on a material. */
function pose(material: MeshStandardNodeMaterial, bones: DataTexture, people: DataTexture): void {
  const who = attribute<"float">("who", "float");
  const now = moment(people, who);
  const [first, frames, rate, phase] = [now.play.x, now.play.y, now.play.z, now.play.w];
  const body = (point: boolean) =>
    Fn(() => {
      const f = mod(clock.mul(rate).add(phase.mul(97)), frames).toVar();
      const a = int(first.add(floor(f))).toVar();
      const b = int(first.add(mod(floor(f).add(1), frames))).toVar();
      const t = fract(f).toVar();
      const joints = attribute<"vec4">("joints", "vec4");
      const shares = attribute<"vec4">("shares", "vec4");
      const rows = [0, 1, 2].map((r) => {
        let sum: Node<"vec4"> = vec4(0);
        for (const c of ["x", "y", "z", "w"] as const) {
          const u = int(joints[c].add(0.5)).mul(3).add(r);
          const both = mix(textureLoad(bones, ivec2(u, a)), textureLoad(bones, ivec2(u, b)), t);
          sum = sum.add(both.mul(shares[c]));
        }
        return sum.toVar();
      }) as unknown as [Node<"vec4">, Node<"vec4">, Node<"vec4">];
      const [c, s] = [cos(now.yaw).toVar(), sin(now.yaw).toVar()];
      const face = (v: Node<"vec3">) =>
        vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s)));
      const apply = (v: Node<"vec4">) =>
        vec3(dot(rows[0], v), dot(rows[1], v), dot(rows[2], v)).toVar();
      return point
        ? face(apply(vec4(positionGeometry, 1)).mul(now.dye.w)).add(now.place)
        : face(apply(vec4(normalGeometry, 0)));
    })();
  material.positionNode = body(true);
  // The engine keeps its own normal to itself, so the posed one travels beside it, folds and all.
  let normal: Node<"vec3"> = varying(body(false)).normalize();
  if (material.normalMap !== null) {
    const fold = texture(material.normalMap).xyz.mul(2).sub(1);
    const [px, py] = [dFdx(positionWorld), dFdy(positionWorld)];
    const [ux, uy] = [dFdx(uv()), dFdy(uv())];
    const [qx, qy] = [cross(py, normal), cross(normal, px)];
    const t = qx.mul(ux.x).add(qy.mul(uy.x));
    const b = qx.mul(ux.y).add(qy.mul(uy.y));
    const scale = inverseSqrt(max(dot(t, t), dot(b, b)).max(1e-12));
    normal = t
      .mul(fold.x.mul(scale))
      .add(b.mul(fold.y.mul(scale)))
      .add(normal.mul(fold.z))
      .normalize();
    material.normalMap = null;
  }
  const facing = material.side === DoubleSide ? float(faceDirection) : float(1);
  material.normalNode = cameraViewMatrix.transformDirection(normal.mul(facing));
}

function dressed(
  source: MeshStandardMaterial,
  bones: DataTexture,
  people: DataTexture,
): MeshStandardNodeMaterial {
  const m = new MeshPhysicalNodeMaterial({ specularIntensity: 0.3 });
  m.name = `visitor ${source.name}`;
  m.map = source.map;
  m.normalMap = source.normalMap;
  m.roughnessMap = source.roughnessMap;
  m.color.copy(source.color);
  m.metalness = 0;
  m.roughness = source.roughnessMap === null ? source.roughness : 1;
  m.side = source.side;
  m.transparent = source.transparent;
  m.alphaTest = source.alphaTest;
  pose(m, bones, people);
  if (source.name === "person" && source.map !== null && source.roughnessMap !== null) {
    const dye = varying(moment(people, attribute<"float">("who", "float")).dye.rgb);
    // Cloth and skin in this sun: at the model's own brightness the crowd was bleached.
    m.colorNode = texture(source.map)
      .rgb.mul(0.62)
      .mul(mix(vec3(1, 1, 1), dye, texture(source.roughnessMap).r));
  }
  return m;
}

/** A thing in the hand: a box in the frame of joint row `bone`. */
function held(bone: number, boxes: readonly (readonly number[])[]): BufferGeometry {
  const g = mergeGeometries(
    boxes.map(([w, h, d, x, y, z]) =>
      new BoxGeometry(w, h, d).translate(x as number, y as number, z as number),
    ),
  );
  const count = g.getAttribute("position").count;
  const [joints, shares] = [new Float32Array(count * 4), new Float32Array(count * 4)];
  for (let i = 0; i < count; i += 1) {
    joints[i * 4] = bone;
    shares[i * 4] = 1;
  }
  g.setAttribute("joints", new Float32BufferAttribute(joints, 4));
  g.setAttribute("shares", new Float32BufferAttribute(shares, 4));
  return g;
}

/** Only the corners this shape uses, with joints as plain numbers: the engine packs a skin's own way. */
function plain(shape: BufferGeometry): BufferGeometry {
  const place = new Map<number, number>();
  const index = Array.from(shape.index?.array ?? [], (i) => {
    if (!place.has(i)) place.set(i, place.size);
    return place.get(i) as number;
  });
  const g = new BufferGeometry();
  for (const [to, from, size] of [
    ["position", "position", 3],
    ["normal", "normal", 3],
    ["uv", "uv", 2],
    ["joints", "skinIndex", 4],
    ["shares", "skinWeight", 4],
  ] as const) {
    const source = shape.getAttribute(from);
    const out = new Float32Array(place.size * size);
    for (const [i, k] of place)
      for (let c = 0; c < size; c += 1) out[k * size + c] = source.getComponent(i, c);
    g.setAttribute(to, new Float32BufferAttribute(out, size));
  }
  g.setIndex(index);
  return g;
}

/** Walkers' shadows: the cached ones of the city cannot follow somebody who moves. */
function soles(people: DataTexture): Material {
  const m = new MeshBasicNodeMaterial({ color: 0x0b0d10, side: DoubleSide });
  m.name = "visitor shadow";
  m.transparent = true;
  m.depthWrite = false;
  const now = moment(people, attribute<"float">("who", "float"));
  const a = (SUN.azimuth * Math.PI) / 180;
  const long = 1.62 / Math.tan((SUN.elevation * Math.PI) / 180);
  const away = vec3(-Math.sin(a), 0, Math.cos(a));
  const across = vec3(away.z, 0, away.x.negate());
  const at = uv();
  m.positionNode = now.place
    .add(away.mul(at.y.mul(long + 0.3).sub(0.15)))
    .add(across.mul(at.x.sub(0.5).mul(0.62)))
    .add(vec3(0, 0.02, 0));
  // Legs, then a body, then a head, each a little softer than the last.
  const width = mix(float(0.42), float(0.8), smoothstep(0.25, 0.55, at.y)).mul(
    mix(float(1), float(0.45), smoothstep(0.78, 0.86, at.y)),
  );
  const side = at.x.sub(0.5).abs().mul(2);
  m.opacityNode = saturate(width.sub(side).mul(mix(float(6), float(3), at.y)))
    .mul(smoothstep(0, 0.08, at.y))
    .mul(float(1).sub(smoothstep(0.9, 1, at.y)))
    .mul(0.55);
  return m;
}

/** The shadows of those who stand: their coarse shapes in one still pose, drawn once into the cached pages. */
function standing(
  all: readonly IVisitor[],
  models: readonly IModel[],
  poses: ReturnType<typeof writePoses>,
): Mesh[] {
  const table = poses.map.image.data as unknown as Float32Array;
  const look = new MeshStandardNodeMaterial();
  look.name = "visitor shade";
  const areas = new Map<string, { index: number[]; position: number[] }>();
  for (const v of all) {
    if (v.to !== undefined) continue;
    // Small patches: the engine draws a caster once for every page of the shadow map it touches. In the city's
    // large tiles these people alone made 100 million triangles of one redraw.
    const key = `visitors${Math.floor(v.x / 10)}_${Math.floor(v.z / 10)}`;
    const area = areas.get(key) ?? { index: [], position: [] };
    areas.set(key, area);
    const row = poses.row(v.kind, v.clip) * BONES * 12;
    const [c, s] = [Math.cos(v.yaw), Math.sin(v.yaw)];
    models[v.kind]?.scene.traverse((o) => {
      if (!(o instanceof Mesh) || !o.name.endsWith("_2")) return;
      const g = o.geometry as BufferGeometry;
      const [p, joints, shares] = ["position", "skinIndex", "skinWeight"].map((n) =>
        g.getAttribute(n),
      ) as [BufferAttribute, BufferAttribute, BufferAttribute];
      const seen = new Map<number, number>();
      for (const i of g.index?.array ?? []) {
        let to = seen.get(i);
        if (to === undefined) {
          const out = [0, 0, 0];
          const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
          for (let k = 0; k < 4; k += 1) {
            const share = shares.getComponent(i, k);
            const m = row + joints.getComponent(i, k) * 12;
            for (let r = 0; r < 3; r += 1) {
              const [a, b, d, e] = table.subarray(m + r * 4, m + r * 4 + 4) as unknown as number[];
              (out[r] as number) += share * (a! * x + b! * y + d! * z + e!);
            }
          }
          to = area.position.length / 3;
          seen.set(i, to);
          const [ox, oy, oz] = out as [number, number, number];
          area.position.push(v.x + ox * c + oz * s, v.y + oy, v.z + oz * c - ox * s);
        }
        area.index.push(to);
      }
    });
  }
  return [...areas].map(([name, { index, position }]) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(position, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    const mesh = new Mesh(g, look);
    mesh.name = name;
    mesh.layers.set(VIRTUAL_SHADOW_CASTER_LAYER);
    mesh.layers.enable(VIRTUAL_SHADOW_WIDE_CASTER_LAYER);
    mesh.castShadow = true;
    return mesh;
  });
}

export interface IVisitors {
  readonly meshes: readonly Object3D[];
  readonly pillars: readonly IPillar[];
  update(camera: Vector3, elapsed: number): void;
  film: ICity["film"];
  hit: ICity["hit"];
}

export async function createVisitors(source: IModelSource, world: ISolids): Promise<IVisitors> {
  const models = await Promise.all(KINDS.map((k) => source.model<IModel>(`people/${k}.glb`)));
  const all = visitors(world);
  const poses = writePoses(models);
  const data = new Float32Array(all.length * 16);
  const tint = new Color();
  all.forEach((v, i) => {
    const name = KINDS[v.kind] as string;
    const rig = RIGS[name];
    const tints = rig?.tints ?? [0xffffff];
    // Half of them in the plain strong colours people really wear here, the rest in the model's own.
    const own = rand(i, 9) < 0.45 && tints.length > 1;
    const dyes = own ? tints : CLOTHES;
    tint.set(dyes[Math.floor(rand(i, 3) * dyes.length)] ?? 0xffffff);
    const seconds = models[v.kind]?.animations.find((a) => a.name === v.clip)?.duration ?? 1;
    const natural = rig?.speed.walk ?? 0.85;
    // A stroll: a little faster than the clip, with feet that keep up.
    const pace = v.to === undefined ? 0 : 1 + rand(i, 5) * 0.35;
    const [x, y, z] = v.to ?? [v.x, v.y, v.z];
    const yaw = v.to === undefined ? v.yaw : Math.atan2(x - v.x, z - v.z);
    const rate = (CLIPS[v.clip] / seconds) * (pace === 0 ? 0.85 + rand(i, 6) * 0.3 : pace);
    data.set([v.x, v.y, v.z, yaw, x, y, z, natural * pace], i * 16);
    data.set([poses.row(v.kind, v.clip), CLIPS[v.clip], rate, rand(i, 4)], i * 16 + 8);
    data.set([tint.r, tint.g, tint.b, 0.95 + rand(i, 8) * 0.09], i * 16 + 12);
  });
  const people = table(data, 4);

  const groups: {
    members: number[];
    level: number;
    meshes: InstancedMesh[];
    who: InstancedBufferAttribute;
    /** Drawn only for those who are doing one of these. */
    clips: readonly Clip[] | undefined;
  }[] = [];
  const add = (
    members: number[],
    level: number,
    parts: readonly (readonly [BufferGeometry, Material])[],
    clips?: readonly Clip[],
  ): void => {
    if (members.length === 0) return;
    const who = new InstancedBufferAttribute(new Float32Array(members.length), 1);
    const meshes = parts.map(([shape, material]) => {
      const g = shape.clone();
      for (const key of Object.keys(shape.attributes)) g.setAttribute(key, shape.getAttribute(key));
      g.setAttribute("who", who);
      const mesh = new InstancedMesh(g, material, members.length);
      mesh.name = `visitors:${material.name}`;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      return mesh;
    });
    groups.push({ clips, level, members, meshes, who });
  };
  const pick = (test: (v: IVisitor) => boolean): number[] =>
    all.flatMap((v, i) => (test(v) ? [i] : []));
  KINDS.forEach((_, k) => {
    const looks = new Map<string, Material>();
    const parts: [BufferGeometry, Material][][] = [[], [], []];
    models[k]?.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const level = Number(/_([12])$/.exec(o.name)?.[1] ?? 0);
      const from = o.material as MeshStandardMaterial;
      if (from.name === "blanket") return;
      const look = looks.get(from.name) ?? dressed(from, poses.map, people);
      looks.set(from.name, look);
      parts[level]?.push([plain(o.geometry as BufferGeometry), look]);
    });
    parts.forEach((list, level) => {
      add(
        pick((v) => v.kind === k),
        level,
        list,
      );
    });
  });
  const black = new MeshStandardNodeMaterial({ color: 0x121316, roughness: 0.35 });
  black.name = "visitor camera";
  pose(black, poses.map, people);
  const camera = held(CAMERA, [
    [0.128, 0.082, 0.05, 0, 0, 0],
    [0.045, 0.026, 0.045, 0, 0.05, 0],
    [0.06, 0.06, 0.075, 0, -0.005, 0.06],
  ]);
  add(
    pick((v) => v.clip === "stand_camera"),
    EVERY,
    [[camera, black]],
    ["stand_camera"],
  );
  // Everybody has a phone; it comes out when there is something to film.
  add(
    pick(() => true),
    EVERY,
    [[held(PHONE, [[0.074, 0.154, 0.009, 0, 0.035, 0.012]]), black]],
    ["stand_phone", "film_bird"],
  );
  add(
    pick((v) => v.to !== undefined),
    EVERY,
    [[new PlaneGeometry(1, 1, 1, 8), soles(people)]],
  );

  const middle = all.map((v) => [
    (v.x + (v.to?.[0] ?? v.x)) / 2,
    v.y,
    (v.z + (v.to?.[2] ?? v.z)) / 2,
  ]) as [number, number, number][];
  const last = new Vector3(Number.NaN, 0, 0);
  let shown = 0;

  const doing = all.map((v) => v.clip);
  interface IAct {
    clip: "angry_stand" | "film_bird";
    from: number;
    until: number;
    /** What he looks at. */
    x: number;
    z: number;
    begun: boolean;
    yaw: number;
    turn: number;
    /** His row of the table before all this, and how far along his walk he stood. */
    row: Float32Array;
    along: number;
  }
  const acts = new Map<number, IAct>();
  /** What `moment` works out on the graphics card: his place, his heading and how far along his walk. */
  const now = (i: number): { x: number; y: number; z: number; yaw: number; along: number } => {
    const [x, y, z, yaw, tx, ty, tz, speed, , , , phase] = data.subarray(
      i * 16,
      i * 16 + 12,
    ) as unknown as number[] as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    if (speed < 0.01) return { along: 0, x, y, yaw, z };
    const round = 2 * Math.hypot(tx - x, ty - y, tz - z);
    const along = fraction((clock.value * speed) / round + phase);
    const go = 1 - Math.abs(along * 2 - 1);
    return {
      along,
      x: x + (tx - x) * go,
      y: y + (ty - y) * go,
      yaw: yaw + (along > 0.5 ? Math.PI : 0),
      z: z + (tz - z) * go,
    };
  };
  const act = (i: number, clip: IAct["clip"], x: number, z: number, wait: number): void => {
    const old = acts.get(i);
    const from = clock.value + wait;
    acts.set(i, {
      along: old?.begun ? old.along : -1,
      begun: false,
      clip,
      from,
      row: old?.row ?? data.slice(i * 16, i * 16 + 16),
      turn: 0,
      until: from + ACT[clip],
      x,
      yaw: 0,
      z,
    });
  };
  const perform = (): void => {
    if (acts.size === 0) return;
    const t = clock.value;
    for (const [i, a] of acts) {
      if (t < a.from) continue;
      const at = i * 16;
      if (!a.begun) {
        const me = now(i);
        a.begun = true;
        if (a.along < 0) a.along = me.along;
        a.yaw = me.yaw;
        const want = Math.atan2(a.x - me.x, a.z - me.z) - me.yaw;
        a.turn = Math.atan2(Math.sin(want), Math.cos(want));
        const seconds =
          a.clip === "film_bird"
            ? ACT.film_bird
            : (models[all[i]?.kind ?? 0]?.animations.find((c) => c.name === a.clip)?.duration ?? 1);
        const frames = CLIPS[a.clip];
        const rate = frames / seconds;
        data.set([me.x, me.y, me.z, me.yaw, me.x, me.y, me.z, 0], at);
        // The clip starts now: the phone goes up once and comes down once.
        const phase = ((frames - ((t * rate) % frames)) % frames) / 97;
        data.set([poses.row(all[i]?.kind ?? 0, a.clip), frames, rate, phase], at + 8);
        doing[i] = a.clip;
        last.setScalar(Number.NaN);
      }
      if (t < a.until) {
        const k = Math.min(1, (t - a.from) / ACT.turn, (a.until - t) / ACT.turn);
        data[at + 3] = a.yaw + a.turn * MathUtils.smoothstep(k, 0, 1);
        continue;
      }
      // Back to what he was doing, a walker from the spot where he stopped.
      data.set(a.row, at);
      const speed = a.row[7] as number;
      if (speed > 0.01) {
        const [x, y, z, , tx, ty, tz] = a.row as unknown as [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ];
        data[at + 11] = fraction(a.along - (t * speed) / (2 * Math.hypot(tx - x, ty - y, tz - z)));
      }
      doing[i] = all[i]?.clip ?? "stand_idle";
      last.setScalar(Number.NaN);
      acts.delete(i);
    }
    people.needsUpdate = true;
  };

  return {
    film(x, y, z, reach) {
      let count = 0;
      all.forEach((_, i) => {
        if (acts.has(i)) return;
        const me = now(i);
        const d = Math.hypot(me.x - x, me.y + 1.5 - y, me.z - z);
        if (d > reach) return;
        // The word goes round: the nearest first, nobody at quite the same moment.
        act(i, "film_bird", x, z, d * 0.025 + Math.random() * 0.6);
        count += 1;
      });
      return count;
    },
    hit(x, y, z, bird) {
      for (let i = 0; i < all.length; i += 1) {
        if (acts.get(i)?.clip === "angry_stand") continue;
        const me = now(i);
        const up = y - me.y;
        if (up < 1.2 || up > 1.85 || Math.hypot(me.x - x, me.z - z) > 0.4) continue;
        act(i, "angry_stand", bird.x, bird.z, 0);
        return {
          name: CALLED[KINDS[all[i]?.kind ?? 0] ?? "tourist"],
          x: me.x,
          y: me.y + 1.7,
          z: me.z,
        };
      }
      return undefined;
    },
    meshes: [...groups.flatMap((g) => g.meshes), ...standing(all, models, poses)],
    pillars: all
      .filter((v) => v.to === undefined)
      .map((v) => ({ maxY: v.y + 1.66, minY: v.y, radius: 0.2, x: v.x, z: v.z })),
    update(lens, elapsed) {
      clock.value = elapsed;
      perform();
      // The first pictures, behind the curtain, show one of every shape: a shape first drawn in flight would
      // stop the game while its shader is made.
      const start = (shown += 1) < 5;
      // Who is drawn in which shape only changes with a metre or two of flight.
      if (shown > 5 && last.distanceToSquared(lens) < 2.2) return;
      last.copy(lens);
      const far = middle.map(([x, y, z]) => Math.hypot(x - lens.x, y - lens.y, z - lens.z));
      for (const g of groups) {
        let count = 0;
        for (const i of g.members) {
          if (g.clips !== undefined && !g.clips.includes(doing[i] as Clip)) continue;
          const d = far[i] as number;
          const level = REACH.findIndex((reach) => d < reach);
          if (level >= 0 && (g.level === EVERY || g.level === level)) g.who.array[count++] = i;
        }
        if (start && count === 0) g.who.array[count++] = g.members[0] as number;
        g.who.needsUpdate = true;
        for (const mesh of g.meshes) {
          mesh.count = count;
          mesh.visible = count > 0;
        }
      }
    },
  };
}
