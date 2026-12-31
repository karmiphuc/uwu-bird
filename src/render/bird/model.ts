// Builds a bird out of feathers. Every contour feather, covert and quill is its own little curved
// blade on one skeleton, so the plumage overlaps, lifts and folds the way it does on the animal.
//
// Bird space: +Z forward, +Y up, +X the bird's left. The origin is the middle of the body.
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  Skeleton,
  SkinnedMesh,
  Vector2,
  Vector3,
} from "three";
import {
  abs,
  attribute,
  dot,
  float,
  fwidth,
  mix,
  normalView,
  normalWorld,
  positionViewDirection,
  pow,
  saturate,
  smoothstep,
  uv,
  vec3,
} from "three/tsl";
import { MeshPhysicalNodeMaterial } from "three/webgpu";
import type { FeatherPart, IBirdLook, Rgb } from "./looks.js";

export interface IBirdPose {
  /** 0 spread .. 1 folded on the body. */
  fold: number;
  /** Wing angle at the shoulder in radians, up positive, and the extra bend of forearm and hand. */
  flap: number;
  bend: number;
  /** Nose-up twist of the wing, radians. */
  twist: number;
  /** 0 closed .. 1 wide open tail, and tail pitch. */
  tailFan: number;
  tailPitch: number;
  /** Rotation of neck+head: pitch up, yaw left, tilt. */
  headPitch: number;
  headYaw: number;
  headRoll: number;
  /** Neck stretched forward (metres) and throat puffed (0..1). */
  reach: number;
  puff: number;
  /** 0..1 open bill. */
  gape: number;
  /** 0 legs tucked for flight .. 1 standing; `stride` swings them against each other. */
  legs: number;
  stride: number;
  /** How far the body is tipped up, so the standing legs can stay upright. */
  bodyPitch: number;
}
export const REST: IBirdPose = {
  fold: 0,
  flap: 0.12,
  bend: 0,
  twist: 0,
  tailFan: 0.25,
  tailPitch: 0,
  headPitch: 0,
  headYaw: 0,
  headRoll: 0,
  reach: 0,
  puff: 0,
  gape: 0,
  legs: 0,
  stride: 0,
  bodyPitch: 0,
};

const PRIMARIES = 10;
const SECONDARIES = 9;
const TERTIALS = 4;
const TAIL = 10;
const QUILLS = PRIMARIES + SECONDARIES + TERTIALS;
const B = {
  body: 0,
  neck: 1,
  head: 2,
  jaw: 3,
  tail: 4,
  tailFeather: 5,
  legL: 15,
  footL: 16,
  legR: 17,
  footR: 18,
  wingL: 19,
} as const;
const WING_BONES = 3 + QUILLS;
const BONES = B.wingL + WING_BONES * 2;

const NECK = new Vector3(0, 0.004, 0.07);
const HEAD = new Vector3(0, 0.016, 0.106);
const JAW = new Vector3(0, 0.0135, 0.136);
const TAIL_ROOT = new Vector3(0, 0.005, -0.082);
const LEG = { x: 0.015, y: -0.026, z: -0.02 } as const;

/** z, centre height, half width, half height: the bird without its feathers. */
const RINGS: readonly (readonly [number, number, number, number])[] = [
  [-0.102, 0.006, 0.003, 0.003],
  [-0.088, 0.004, 0.013, 0.011],
  [-0.062, 0, 0.0245, 0.022],
  [-0.03, -0.004, 0.034, 0.032],
  [0, -0.006, 0.0385, 0.038],
  [0.03, -0.004, 0.038, 0.0385],
  [0.055, 0.001, 0.033, 0.034],
  [0.076, 0.008, 0.0262, 0.0275],
  [0.092, 0.0138, 0.0215, 0.0222],
  [0.107, 0.0178, 0.0206, 0.021],
  [0.121, 0.019, 0.0195, 0.0195],
  [0.132, 0.0184, 0.0155, 0.015],
  [0.14, 0.0172, 0.0098, 0.009],
  [0.145, 0.0165, 0.004, 0.004],
];

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, v: number): number => MathUtils.smoothstep(v, a, b);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const RAD = Math.PI / 180;
const random = (seed: number): (() => number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Grows typed vertex lists; every vertex knows up to two bones. */
class Builder {
  position: number[] = [];
  normal: number[] = [];
  uv: number[] = [];
  color: number[] = [];
  bones: number[] = [];
  weights: number[] = [];
  index: number[] = [];
  get count(): number {
    return this.position.length / 3;
  }
  vertex(p: Vector3, n: Vector3, u: number, v: number, c: Rgb, a: number, b = 0, wb = 0): number {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.color.push(c[0], c[1], c[2]);
    this.bones.push(a, b, 0, 0);
    this.weights.push(1 - wb, wb, 0, 0);
    return this.count - 1;
  }
  grid(first: number, rows: number, columns: number, flip = false): void {
    for (let r = 0; r < rows - 1; r += 1)
      for (let c = 0; c < columns - 1; c += 1) {
        const a = first + r * columns + c;
        const b = a + 1;
        const d = a + columns;
        const e = d + 1;
        if (flip) this.index.push(a, d, b, b, d, e);
        else this.index.push(a, b, d, b, e, d);
      }
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(this.bones), 4));
    g.setAttribute("skinWeight", new BufferAttribute(new Float32Array(this.weights), 4));
    g.setIndex(this.index);
    return g;
  }
}

/** Which bones carry a point of the trunk. */
const trunk = (z: number): [number, number, number] => {
  if (z < 0.07) return [B.body, B.neck, smooth(0.045, 0.082, z)];
  return [B.neck, B.head, smooth(0.084, 0.108, z)];
};

interface IShape {
  rx(z: number): number;
  ry(z: number): number;
  cy(z: number): number;
}
function shapeOf(look: IBirdLook): IShape {
  const at = (z: number, k: 1 | 2 | 3): number => {
    let i = 1;
    while (i < RINGS.length - 1 && (RINGS[i]?.[0] ?? 0) < z) i += 1;
    const a = RINGS[i - 1] as (typeof RINGS)[number];
    const b = RINGS[i] as (typeof RINGS)[number];
    const t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
    // Catmull-Rom through the rings, so the outline has no corners.
    const before = RINGS[Math.max(0, i - 2)] as (typeof RINGS)[number];
    const after = RINGS[Math.min(RINGS.length - 1, i + 1)] as (typeof RINGS)[number];
    const m0 = ((b[k] - before[k]) / (b[0] - before[0])) * (b[0] - a[0]);
    const m1 = ((after[k] - a[k]) / (after[0] - a[0])) * (b[0] - a[0]);
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * a[k] +
      (t3 - 2 * t2 + t) * m0 +
      (-2 * t3 + 3 * t2) * b[k] +
      (t3 - t2) * m1
    );
  };
  const girth = (z: number): number => lerp(look.plump, look.head, smooth(0.05, 0.1, z));
  return {
    rx: (z) => Math.max(0.002, at(z, 2) * girth(z)),
    ry: (z) => Math.max(0.002, at(z, 3) * girth(z)),
    cy: (z) => at(z, 1),
  };
}

/** Outline of a feather: half width at `t`, 0 base .. 1 tip. */
const blade = (t: number, round: number): number =>
  Math.min(1, 0.32 + t * 2.6) *
  Math.sqrt(Math.max(0, 1 - Math.max(0, (t - round) / (1 - round)) ** 2.2));

/**
 * One feather. `origin`, `along` and `up` are its frame; `lead` widens one vane and narrows the
 * other, `droop` bends the tip along -up, `cup` curls the vanes down.
 */
function feather(
  out: Builder,
  o: {
    origin: Vector3;
    along: Vector3;
    up: Vector3;
    length: number;
    width: number;
    rows: number;
    columns: 3 | 5;
    droop: number;
    cup: number;
    lead: number;
    round: number;
    bone: number;
    bone2?: number;
    w2?: number;
    /** Normal the card borrows from the body under it, and how much of it. */
    ground?: Vector3;
    blend?: number;
    colour(t: number, u: number): Rgb;
  },
): void {
  const side = new Vector3().crossVectors(o.up, o.along).normalize();
  const first = out.count;
  const p = new Vector3();
  const n = new Vector3();
  for (let r = 0; r < o.rows; r += 1) {
    const t = r / (o.rows - 1);
    const half = r === o.rows - 1 ? o.width * 0.12 : blade(t, o.round) * o.width;
    for (let c = 0; c < o.columns; c += 1) {
      const u = (c / (o.columns - 1)) * 2 - 1;
      const wide = u * half * (1 + o.lead * Math.sign(u));
      p.copy(o.origin)
        .addScaledVector(o.along, t * o.length)
        .addScaledVector(side, wide)
        .addScaledVector(o.up, -o.droop * t * t * o.length - o.cup * u * u * half);
      n.copy(o.up)
        .addScaledVector(side, u * o.cup * 1.6)
        .addScaledVector(o.along, 2 * o.droop * t);
      if (o.ground !== undefined) n.lerp(o.ground, o.blend ?? 0.7);
      out.vertex(
        p,
        n.normalize(),
        (u + 1) / 2,
        t * o.length * 22,
        o.colour(t, u),
        o.bone,
        o.bone2 ?? 0,
        o.w2 ?? 0,
      );
    }
  }
  out.grid(first, o.rows, o.columns, true);
}

/** A tube along a list of rings; used for the skin under the feathers, the bill and the legs. */
function loft(
  out: Builder,
  rings: readonly {
    p: Vector3;
    right: Vector3;
    up: Vector3;
    rx: number;
    ry: number;
    bones: [number, number, number];
    c: Rgb;
  }[],
  around: number,
): void {
  const first = out.count;
  const p = new Vector3();
  const n = new Vector3();
  rings.forEach((ring, r) => {
    for (let s = 0; s <= around; s += 1) {
      const a = (s / around) * Math.PI * 2;
      const x = Math.cos(a);
      const y = Math.sin(a);
      p.copy(ring.p)
        .addScaledVector(ring.right, x * ring.rx)
        .addScaledVector(ring.up, y * ring.ry);
      n.set(0, 0, 0)
        .addScaledVector(ring.right, x / Math.max(ring.rx, 1e-4))
        .addScaledVector(ring.up, y / Math.max(ring.ry, 1e-4))
        .normalize();
      out.vertex(p, n, s / around, r, ring.c, ...ring.bones);
    }
  });
  out.grid(first, rings.length, around + 1);
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

function plumage(look: IBirdLook, fine: boolean): Builder {
  const out = new Builder();
  const shape = shapeOf(look);
  const rnd = random(7);
  // The skin under the feathers, in their colour, so no gap ever shows daylight.
  const zs = Array.from({ length: fine ? 26 : 14 }, (_, i, a = fine ? 25 : 13) =>
    lerp(-0.1, 0.1445, i / a),
  );
  loft(
    out,
    zs.map((z) => ({
      p: new Vector3(0, shape.cy(z), z),
      right: X,
      up: Y,
      rx: shape.rx(z) * 0.94,
      ry: shape.ry(z) * 0.94,
      bones: trunk(z),
      c: look.paint("contour", z, 0.2, 0.3, 0, 0.5),
    })),
    fine ? 20 : 12,
  );
  // Contour feathers in rings from the rump to the forehead, each ring half a step round.
  let z = -0.078;
  let row = 0;
  const p = new Vector3();
  const ground = new Vector3();
  const along = new Vector3();
  while (z < 0.1435) {
    const length = lerp(0.034, 0.008, smooth(-0.07, 0.112, z)) * (fine ? 1 : 1.5);
    const rx = shape.rx(z);
    const ry = shape.ry(z);
    const hair = smooth(0.06, 0.1, z);
    const width = length * lerp(0.46, 0.34, hair);
    const count = Math.max(6, Math.round((Math.PI * (rx + ry)) / (width * 1.35)));
    for (let i = 0; i < count; i += 1) {
      const a = ((i + (row % 2) * 0.5 + (rnd() - 0.5) * 0.25) / count) * Math.PI * 2;
      const e = 0.004;
      const at = (zz: number): Vector3 =>
        new Vector3(Math.cos(a) * shape.rx(zz), shape.cy(zz) + Math.sin(a) * shape.ry(zz), zz);
      p.copy(at(z));
      // No feathers on the bill's base or over the eye.
      if (Math.hypot(z - 0.1222, p.y - 0.0236) < 0.0056 && Math.abs(p.x) > 0.01) continue;
      along
        .copy(at(z - e))
        .sub(p)
        .normalize();
      ground.set(Math.cos(a) / rx, Math.sin(a) / ry, 0).normalize();
      ground.addScaledVector(along, -ground.dot(along)).normalize();
      const seed = rnd();
      const len = length * (0.85 + seed * 0.3);
      along
        .addScaledVector(ground, lerp(0.05, 0.03, hair) + rnd() * 0.045)
        .addScaledVector(X, (rnd() - 0.5) * lerp(0.08, 0.2, hair))
        .normalize();
      const up = ground.clone().addScaledVector(along, -ground.dot(along)).normalize();
      const [b1, b2, w] = trunk(z);
      const zz = z;
      const sideOf = Math.sin(a);
      feather(out, {
        origin: p.clone(),
        along: along.clone(),
        up,
        length: len,
        width,
        rows: fine ? 5 : 3,
        columns: 3,
        droop: 0.1,
        cup: 0.22,
        lead: 0,
        round: 0.5,
        bone: b1,
        bone2: b2,
        w2: w,
        ground: ground.clone(),
        blend: lerp(0.72, 0.9, hair),
        colour: (t, u) => look.paint("contour", zz, sideOf, t, u, seed),
      });
    }
    // Rows keep their distance along the skin, not along the axis: the face is steep.
    const slope = (shape.ry(z + 0.001) - shape.ry(z - 0.001)) / 0.002;
    z += (length * (fine ? 0.4 : 0.45)) / Math.hypot(1, slope);
    row += 1;
  }
  // Tail: ten quills, the middle pair on top, each on its own bone and pointing backward along -Z.
  const back = new Vector3(0, 0, -1);
  for (let i = 0; i < TAIL; i += 1) {
    const k = Math.abs(i - (TAIL - 1) / 2) / ((TAIL - 1) / 2);
    const seed = rnd();
    feather(out, {
      origin: new Vector3(0, (1 - k) * 0.0035, 0.012),
      along: back,
      up: Y,
      length: 0.185 * look.tail * (1 - k * k * 0.2),
      width: 0.0125,
      rows: fine ? 10 : 5,
      columns: fine ? 5 : 3,
      droop: 0.05,
      cup: 0.12,
      lead: (i < TAIL / 2 ? 1 : -1) * 0.22 * k,
      round: 0.86,
      bone: B.tailFeather + i,
      colour: (t, u) => look.paint("tail", k, 1, t, u, seed),
    });
  }
  for (const s of [1, -1] as const) wingFeathers(out, look, s, fine, rnd);
  return out;
}

const quillLength = (i: number): number => {
  if (i < PRIMARIES)
    return [0.112, 0.118, 0.126, 0.135, 0.145, 0.154, 0.159, 0.155, 0.139, 0.108][i] ?? 0.12;
  if (i < PRIMARIES + SECONDARIES) return 0.108 - (i - PRIMARIES) * 0.0012;
  return 0.088 - (i - PRIMARIES - SECONDARIES) * 0.012;
};
/** Quill `i`: 0..9 primaries from the wrist outward, then secondaries wrist to elbow, then tertials. */
function wingFeathers(
  out: Builder,
  look: IBirdLook,
  s: 1 | -1,
  fine: boolean,
  rnd: () => number,
): void {
  const base = B.wingL + (s === 1 ? 0 : WING_BONES);
  // A quill's own frame points along +X (left wing) or -X (right wing) before its bone turns it.
  const along = new Vector3(s, 0, 0);
  for (let i = 0; i < QUILLS; i += 1) {
    const part: FeatherPart =
      i < PRIMARIES ? "primary" : i < PRIMARIES + SECONDARIES ? "secondary" : "tertial";
    const inPart =
      part === "primary"
        ? i / 9
        : part === "secondary"
          ? (i - PRIMARIES) / 8
          : (i - PRIMARIES - SECONDARIES) / 3;
    const bone = base + 3 + i;
    const seed = rnd();
    const length = quillLength(i) * look.wing;
    feather(out, {
      origin: new Vector3(0, 0, 0),
      along,
      up: Y,
      length,
      width: part === "primary" ? lerp(0.0115, 0.0085, inPart) : 0.012,
      rows: fine ? 11 : 5,
      columns: fine ? 5 : 3,
      droop: 0.045,
      cup: 0.14,
      lead: -s * (part === "primary" ? 0.15 + inPart * 0.35 : 0.1),
      round: part === "primary" ? 0.72 : 0.84,
      bone,
      colour: (t, u) => look.paint(part, inPart, 1, t, u, seed),
    });
    // Coverts: rows over and under the quill's base, which open and close with it.
    const rows: [number, number, number, number][] = fine
      ? [
          [-0.004, 0.45, 0.011, 0.0019],
          [-0.009, 0.27, 0.0105, 0.0034],
          [-0.0135, 0.18, 0.0095, 0.0047],
          [-0.0175, 0.13, 0.0085, 0.0056],
        ]
      : [
          [-0.004, 0.45, 0.012, 0.002],
          [-0.013, 0.24, 0.0115, 0.0042],
        ];
    rows.forEach(([start, part2, width, lift], r) => {
      const short = part === "primary" ? 0.78 - inPart * 0.18 : 1;
      for (const under of fine && r < 3 ? [1, -1] : r === 0 ? [1, -1] : [1]) {
        const cs = rnd();
        feather(out, {
          origin: new Vector3(s * start, lift * under, (cs - 0.5) * 0.003),
          along,
          up: new Vector3(0, under, 0),
          length: 0.112 * part2 * short * look.wing + 0.012,
          width,
          rows: fine ? 6 : 3,
          columns: 3,
          droop: 0.07,
          cup: 0.24,
          lead: 0,
          round: 0.55,
          bone,
          colour: (t, u) => look.paint("covert", 1 - r / rows.length, under, t, u, cs),
        });
      }
    });
  }
  // The arm itself: a flat, feather-coloured sleeve along the leading edge.
  const c = look.paint("covert", 0.1, 1, 0.5, 0, 0.5);
  const segment = [0.045, 0.056, 0.036];
  for (let k = 0; k < 3; k += 1) {
    const l = (segment[k] ?? 0) * look.wing;
    loft(
      out,
      [-0.1, 0.12, 0.5, 0.88, 1.08].map((t) => ({
        p: new Vector3(s * l * t, 0.0004, 0.001),
        right: Z,
        up: s === 1 ? new Vector3(0, -1, 0) : Y,
        rx: (t < 0 || t > 1 ? 0.004 : 0.0095) * (1 - k * 0.2),
        ry: (t < 0 || t > 1 ? 0.002 : 0.0062) * (1 - k * 0.25),
        bones: [base + k, 0, 0] as [number, number, number],
        c,
      })),
      8,
    );
  }
}

/** Bill, legs and lids: everything horny. */
function hardParts(look: IBirdLook, fine: boolean): Builder {
  const out = new Builder();
  const { length, depth, hook, colour } = look.bill;
  const dark: Rgb = [colour[0] * 0.45, colour[1] * 0.45, colour[2] * 0.45];
  const L = 0.03 * length;
  const steps = fine ? 9 : 5;
  const sides = fine ? 12 : 7;
  for (const lower of [false, true]) {
    loft(
      out,
      Array.from({ length: steps }, (_, i) => {
        const t = i / (steps - 1);
        const taper = (1 - t) ** 0.72;
        const zz = 0.1345 + t * L * (lower ? 0.9 : 1);
        const drop = hook * 0.0052 * t ** 2.4;
        return {
          p: new Vector3(
            0,
            0.0165 - drop + (lower ? -0.0028 : 0.0014) * depth * (0.12 + 0.88 * taper),
            zz,
          ),
          right: X,
          up: Y,
          rx: Math.max(0.0003, 0.0062 * depth * taper),
          ry: Math.max(0.0003, (lower ? 0.0027 : 0.0047) * depth * taper),
          bones: [lower ? B.jaw : B.head, 0, 0] as [number, number, number],
          c:
            look.bill.base === undefined
              ? t < 0.12
                ? dark
                : colour
              : (colour.map((v, k) =>
                  lerp(look.bill.base?.[k] ?? v, v, smooth(0.1, 0.75, t)),
                ) as unknown as Rgb),
        };
      }),
      sides,
    );
    // The mouth inside: seen only when he sings.
    const first = out.count;
    for (let i = 0; i < 4; i += 1)
      for (let c = 0; c < 3; c += 1) {
        const t = i / 3;
        out.vertex(
          new Vector3(
            (c - 1) * 0.0052 * depth * (1 - t) ** 0.7,
            0.0165 - hook * 0.0052 * (t * 0.8) ** 2.4 + (lower ? -0.0006 : 0.0002),
            0.1325 + t * L * 0.8,
          ),
          new Vector3(0, lower ? 1 : -1, 0),
          0,
          0,
          [0.3, 0.035, 0.03],
          lower ? B.jaw : B.head,
        );
      }
    out.grid(first, 4, 3, lower);
  }
  // Legs hang from the leg bone along -Y; toes lie on the foot bone, two forward and two back.
  const ll = 0.034 * look.legLength;
  const grey = look.leg;
  for (const s of [1, -1] as const) {
    const leg = s === 1 ? B.legL : B.legR;
    const foot = s === 1 ? B.footL : B.footR;
    loft(
      out,
      [
        [0.006, 0.0075],
        [-0.008, 0.0058],
        [-0.014, 0.0026],
        [-ll * 0.7, 0.0021],
        [-ll, 0.0026],
      ]
        .map(([y, r], i) => ({
          p: new Vector3(0, y as number, 0),
          right: X,
          up: new Vector3(0, 0, -1),
          rx: r as number,
          ry: r as number,
          bones: [leg, 0, 0] as [number, number, number],
          c: i < 2 ? look.paint("contour", 0, 0, 0.5, 0, 0.5) : grey,
        }))
        .reverse(),
      7,
    );
    for (const [angle, len] of [
      [14 * s, 0.022],
      [-20 * s, 0.018],
      [152 * s, 0.017],
      [-158 * s, 0.012],
    ] as const) {
      const d = new Vector3(Math.sin(angle * RAD), 0, Math.cos(angle * RAD));
      const right = new Vector3(d.z, 0, -d.x);
      loft(
        out,
        [0, 0.35, 0.72, 0.86, 1].map((t, i) => ({
          p: new Vector3()
            .addScaledVector(d, t * len)
            .setY(0.0026 + Math.sin(t * 3) * 0.0011 - (i === 4 ? 0.0026 : 0)),
          right,
          up: Y,
          rx: [0.0021, 0.0019, 0.0018, 0.0012, 0.0002][i] ?? 0.001,
          ry: [0.0021, 0.0018, 0.0017, 0.0012, 0.0002][i] ?? 0.001,
          bones: [foot, 0, 0] as [number, number, number],
          c: i > 2 ? ([0.02, 0.02, 0.022] as Rgb) : grey,
        })),
        6,
      );
    }
  }
  return out;
}
function eyes(look: IBirdLook, fine: boolean): Builder {
  const out = new Builder();
  const n = fine ? 28 : 7;
  const k = look.head;
  for (const s of [1, -1]) {
    // Iris, then a pupil bulging a little further out along the same axis, then a dark lid ring.
    const axis = new Vector3(s * 0.93, 0.16, 0.33).normalize();
    const centre = new Vector3(s * 0.0139 * k, 0.0236, 0.1222);
    const up = new Vector3().crossVectors(axis, Z).normalize().multiplyScalar(-s);
    const right = new Vector3().crossVectors(up, axis);
    const cap = (
      radius: number,
      from: number,
      to: number,
      push: number,
      c: Rgb,
      shade = (_r: number, _j: number): number => 1,
    ): void => {
      const first = out.count;
      const rows = 7;
      for (let r = 0; r < rows; r += 1)
        for (let j = 0; j <= n; j += 1) {
          const a = lerp(from, to, r / (rows - 1));
          const b = (j / n) * Math.PI * 2;
          const d = new Vector3()
            .addScaledVector(axis, Math.cos(a))
            .addScaledVector(right, Math.sin(a) * Math.cos(b))
            .addScaledVector(up, Math.sin(a) * Math.sin(b));
          out.vertex(
            centre.clone().addScaledVector(axis, push).addScaledVector(d, radius),
            d,
            0,
            0,
            c.map((v) => v * shade(r / (rows - 1), j)) as unknown as Rgb,
            B.head,
          );
        }
      out.grid(first, rows, n + 1, true);
    };
    // The lid lies a little over the ball; the iris is streaked, and darkest where it goes under the lid.
    cap(0.0055, 1.08, 1.75, 0.0003, [0.02, 0.021, 0.023]);
    cap(
      0.0051,
      0,
      1.3,
      0.0006,
      look.eye,
      (r, j) => (r > 0.8 ? 0.25 : 1.15 - r * 0.6) * (j % 2 ? 0.8 : 1.1),
    );
    cap(0.0051, 0, 0.42, 0.0007, [0.002, 0.002, 0.002]);
  }
  return out;
}

/** Fine barbs either side of a shaft, as a tangent-space normal map. */
let barbs: DataTexture | undefined;
function barbTexture(): DataTexture {
  if (barbs !== undefined) return barbs;
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1)
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * 2 - 1;
      const v = y / size;
      const slope = Math.sin((v * 44 - Math.abs(u) * 12) * Math.PI * 2) * 0.24;
      const shaft = Math.abs(u) < 0.07 ? u * -9 : 0;
      const n = new Vector3(slope * -0.45 * Math.sign(u) + shaft, slope, 1).normalize();
      data.set(
        [
          Math.round((n.x * 0.5 + 0.5) * 255),
          Math.round((n.y * 0.5 + 0.5) * 255),
          Math.round((n.z * 0.5 + 0.5) * 255),
          255,
        ],
        (y * size + x) * 4,
      );
    }
  barbs = new DataTexture(data, size, size);
  barbs.wrapS = barbs.wrapT = RepeatWrapping;
  barbs.magFilter = LinearFilter;
  barbs.minFilter = LinearMipmapLinearFilter;
  barbs.generateMipmaps = true;
  barbs.anisotropy = 8;
  barbs.needsUpdate = true;
  return barbs;
}
export function birdMaterials(look: IBirdLook): {
  feathers: MeshPhysicalNodeMaterial;
  hard: MeshStandardMaterial;
  eye: MeshStandardMaterial;
} {
  // Plumage is mostly air: it throws back far less of the low sun than a solid of the same gloss.
  const feathers = new MeshPhysicalNodeMaterial({
    vertexColors: true,
    roughness: look.roughness,
    metalness: 0,
    specularIntensity: 0.2,
    side: 2,
    normalMap: barbTexture(),
    normalScale: new Vector2(0.55, 0.55),
  });
  feathers.name = "feathers";
  if (look.sheen !== undefined && look.sheen > 0) {
    // The colour of a glossy feather is in its build: bright blue to the lens and the open sky, violet as
    // it turns away. A dark hem round each one keeps them apart, until they are too small to see.
    const facing = saturate(dot(normalView, positionViewDirection));
    const sky = normalWorld.y.mul(0.5).add(0.5);
    const oil = mix(vec3(1.35, 1.1, 1.4), vec3(0.95, 1.4, 1.6), pow(facing, 1.6)).mul(
      sky.mul(sky).mul(1.5).add(0.5),
    );
    const across = uv().x;
    const hem = smoothstep(0.62, 0.95, abs(across.mul(2).sub(1))).mul(
      saturate(float(1).sub(fwidth(across).mul(3))),
    );
    // The vertex colour would be multiplied in once more on top of the node.
    feathers.vertexColors = false;
    feathers.colorNode = attribute("color", "vec3")
      .mul(mix(vec3(1), oil, look.sheen))
      .mul(float(1).sub(hem.mul(0.55)));
    // Against the low sun every edge mirrors it: a black bird turned white. Only the plain `specularIntensity`
    // above tames that; the engine leaves a node for it out at the edges.
    feathers.roughnessNode = mix(float(0.95), float(look.roughness), facing);
  }
  const hard = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: 2 });
  hard.name = "bill-and-legs";
  const eye = new MeshStandardMaterial({ vertexColors: true, roughness: 0.04 });
  eye.name = "eye";
  return { feathers, hard, eye };
}

/** The skeleton and the one function that poses it. */
export class BirdRig {
  readonly root = new Group();
  readonly bones: Bone[] = [];
  readonly skeleton: Skeleton;
  readonly #q = new Quaternion();
  readonly #q2 = new Quaternion();
  readonly #shape: IShape;
  constructor(private readonly look: IBirdLook) {
    this.#shape = shapeOf(look);
    for (let i = 0; i < BONES; i += 1) this.bones.push(new Bone());
    const parent = (child: number, to: number): void => void this.bone(to).add(this.bone(child));
    this.root.add(this.bone(B.body));
    parent(B.neck, B.body);
    parent(B.head, B.neck);
    parent(B.jaw, B.head);
    parent(B.tail, B.body);
    for (let i = 0; i < TAIL; i += 1) parent(B.tailFeather + i, B.tail);
    parent(B.legL, B.body);
    parent(B.legR, B.body);
    parent(B.footL, B.legL);
    parent(B.footR, B.legR);
    for (let i = B.wingL; i < BONES; i += 1) parent(i, B.body);
    // Trunk vertices live in bird space, everything else in its own bone's space.
    const inverse = this.bones.map((_, i) => {
      const at = i === B.neck ? NECK : i === B.head ? HEAD : i === B.jaw ? JAW : undefined;
      return at === undefined ? new Matrix4() : new Matrix4().makeTranslation(-at.x, -at.y, -at.z);
    });
    this.skeleton = new Skeleton(this.bones, inverse);
    this.pose(REST);
  }
  get head(): Bone {
    return this.bone(B.head);
  }
  bone(i: number): Bone {
    return this.bones[i] as Bone;
  }

  pose(p: IBirdPose): void {
    const q = this.#q;
    const { look } = this;
    const neck = this.bone(B.neck);
    neck.position.set(0, NECK.y + p.reach * 0.25, NECK.z + p.reach * 0.55);
    neck.rotation.set(-p.headPitch * 0.5, p.headYaw * 0.4, 0);
    neck.scale.setScalar(1 + p.puff * 0.22);
    const head = this.bone(B.head);
    head.position.set(0, HEAD.y - NECK.y, HEAD.z - NECK.z + p.reach * 0.45);
    head.rotation.set(-p.headPitch * 0.5, p.headYaw * 0.6, p.headRoll);
    head.scale.setScalar(1 / neck.scale.x);
    const jaw = this.bone(B.jaw);
    jaw.position.copy(JAW).sub(HEAD);
    jaw.rotation.set(p.gape * 0.62, 0, 0);
    const tail = this.bone(B.tail);
    tail.position.copy(TAIL_ROOT);
    tail.rotation.set(p.tailPitch, 0, 0);
    for (let i = 0; i < TAIL; i += 1) {
      const k = (i - (TAIL - 1) / 2) / ((TAIL - 1) / 2);
      const b = this.bone(B.tailFeather + i);
      b.position.set(k * 0.007, (1 - Math.abs(k)) * 0.0012, 0);
      b.rotation.set(0, -k * lerp(0.035, 0.62, p.tailFan), k * -0.1);
    }
    for (const s of [1, -1] as const) {
      const leg = this.bone(s === 1 ? B.legL : B.legR);
      const foot = this.bone(s === 1 ? B.footL : B.footR);
      const girth = look.plump;
      leg.position.set(s * LEG.x * girth, LEG.y * girth - 0.002, LEG.z);
      // Tucked: laid back under the tail. Standing: straight down whatever the body does.
      leg.rotation.set(lerp(1.75, p.bodyPitch + p.stride * s * 0.5, p.legs), 0, s * 0.06);
      foot.position.set(0, -0.034 * look.legLength, 0);
      foot.rotation.set(lerp(0.9, -p.stride * s * 0.5, p.legs), 0, 0);
      this.#wing(s, p, q);
    }
    this.root.scale.setScalar(look.size);
  }

  /** Lays out arm and quills in the plane of the wing, then bends that plane. */
  #wing(s: 1 | -1, p: IBirdPose, q: Quaternion): void {
    const { look } = this;
    const base = B.wingL + (s === 1 ? 0 : WING_BONES);
    const f = p.fold;
    const w = look.wing;
    const arm = [lerp(24, 96, f), lerp(-20, -83, f), lerp(6, 86, f)];
    const long = [0.045 * w, 0.056 * w, 0.036 * w];
    // Folded, the wing's plane turns on edge and lies along the flank.
    const roll = lerp(0, -68 * RAD, smooth(0, 1, f));
    const flap = p.flap * (1 - f);
    const bend = [flap, flap + p.bend * 0.55 * (1 - f), flap + p.bend * (1 - f)];
    const x0 = 0.024 * look.plump + f * 0.0085;
    const at = new Vector3(x0, lerp(0.017, 0.014, f), lerp(0.048, 0.02, f));
    const quat = (
      angle: number,
      k: number,
      twist: number,
      out: Quaternion,
      lean = roll,
    ): Quaternion => {
      // Local +X runs along the feather: turn it back in the plane, twist it, then flap the plane.
      out.setFromAxisAngle(Z, (bend[k] ?? 0) + lean);
      out.multiply(this.#q2.setFromAxisAngle(Y, angle * RAD));
      return out.multiply(this.#q2.setFromAxisAngle(X, twist));
    };
    const direction = new Vector3();
    const joints: Vector3[] = [at.clone()];
    // Folded, everything lies on the flank: this is how far out the flank is.
    const flank = (z: number, y: number): number => {
      const zz = clamp(z, -0.1, 0.13);
      const h = clamp((y - this.#shape.cy(zz)) / this.#shape.ry(zz), -0.92, 0.92);
      return Math.max(0.0045, this.#shape.rx(zz) * Math.sqrt(1 - h * h));
    };
    const hug = (pos: Vector3, out: number): Vector3 => {
      pos.x = lerp(pos.x, flank(pos.z, pos.y) + out, f * f);
      return pos;
    };
    const place = (i: number, pos: Vector3): void => {
      const b = this.bone(base + i);
      b.position.set(pos.x * s, pos.y, pos.z);
      // The mirror image of a rotation, for the right wing.
      if (s === 1) b.quaternion.copy(q);
      else b.quaternion.set(q.x, -q.y, -q.z, q.w);
    };
    for (let k = 0; k < 3; k += 1) {
      quat(arm[k] ?? 0, k, 0, q);
      const from = joints[k] as Vector3;
      // Folded, the bare arm sinks into the flank feathers.
      place(k, hug(from.clone(), -0.005));
      direction.set(1, 0, 0).applyQuaternion(q);
      joints.push(from.clone().addScaledVector(direction, long[k] ?? 0));
    }
    const [shoulder, elbow, wrist, tip] = joints as [Vector3, Vector3, Vector3, Vector3];
    const pos = new Vector3();
    const normal = new Vector3();
    for (let i = 0; i < QUILLS; i += 1) {
      let angle: number;
      let k: number;
      let layer: number;
      if (i < PRIMARIES) {
        const t = i / 9;
        pos.copy(wrist).lerp(tip, 0.08 + t * 0.95);
        angle = lerp(lerp(80, 9, t ** 0.85), lerp(93, 87.5, t), f);
        k = 2;
        layer = (1 - t) * 0.0035;
      } else if (i < PRIMARIES + SECONDARIES) {
        const t = (i - PRIMARIES) / 8;
        pos.copy(wrist).lerp(elbow, 0.05 + t * 0.95);
        angle = lerp(lerp(83, 95, t), lerp(90, 95, t), f);
        k = 1;
        layer = 0.0042 + t * 0.003;
      } else {
        const t = (i - PRIMARIES - SECONDARIES) / 3;
        pos.copy(elbow).lerp(shoulder, 0.15 + t * 0.75);
        angle = lerp(lerp(96, 100, t), lerp(95, 99, t), f);
        k = 0;
        layer = 0.0078 + t * 0.0025;
      }
      // Folded, primaries lie low on the flank, secondaries over them, tertials roof the back, and
      // each lies flat on the body where it happens to be.
      const fy =
        i < PRIMARIES
          ? 0.004
          : i < PRIMARIES + SECONDARIES
            ? lerp(0.007, 0.02, (i - PRIMARIES) / 8)
            : lerp(0.0235, 0.03, (i - PRIMARIES - SECONDARIES) / 3);
      pos.y = lerp(pos.y, fy * look.plump, f * f);
      const zz = clamp(pos.z - 0.02, -0.1, 0.13);
      const h = clamp((pos.y - this.#shape.cy(zz)) / this.#shape.ry(zz), -0.92, 0.92);
      const lean = -Math.atan2(Math.sqrt(1 - h * h) / this.#shape.rx(zz), h / this.#shape.ry(zz));
      // Tucked quills draw in toward the tail; spread ones carry the twist to the tip.
      quat(angle, k, p.twist * (k === 2 ? 1.2 : 0.5) * (1 - f), q, lerp(0, lean, smooth(0, 1, f)));
      if (f > 0) {
        // The wrist slips in under the feathers of the breast.
        hug(pos, 0.0015 - 0.0115 * smooth(-0.022, 0.018, pos.z));
        const reach = quillLength(i) * w * 0.8;
        const inward = Math.atan2(flank(pos.z, pos.y) - flank(pos.z - reach, pos.y + 0.004), reach);
        q.premultiply(this.#q2.setFromAxisAngle(Y, clamp(inward, 0, 0.35) * f));
      }
      normal.set(0, 1, 0).applyQuaternion(q);
      pos.addScaledVector(normal, layer * (0.35 - f * 0.1));
      place(3 + i, pos);
    }
  }
}

/** The player's bird: one skeleton, three skinned meshes. */
export function createBird(look: IBirdLook): { root: Group; rig: BirdRig; meshes: SkinnedMesh[] } {
  const rig = new BirdRig(look);
  const materials = birdMaterials(look);
  const meshes = [
    [plumage(look, true), materials.feathers] as const,
    [hardParts(look, true), materials.hard] as const,
    [eyes(look, true), materials.eye] as const,
  ].map(([builder, material]) => {
    const mesh = new SkinnedMesh(builder.geometry(), material);
    mesh.name = `bird-${material.name}`;
    mesh.frustumCulled = false;
    mesh.castShadow = material.name !== "eye";
    mesh.receiveShadow = true;
    mesh.bind(rig.skeleton, new Matrix4());
    rig.root.add(mesh);
    return mesh;
  });
  return { root: rig.root, rig, meshes };
}

/** Freezes poses into plain geometry, for flocks drawn by the dozen. One mesh, one material. */
export function bakeBird(look: IBirdLook, poses: readonly IBirdPose[]): BufferGeometry[] {
  const rig = new BirdRig(look);
  const parts = [plumage(look, false), hardParts(look, false), eyes(look, false)];
  return poses.map((pose) => {
    rig.pose(pose);
    rig.root.rotation.x = -pose.bodyPitch;
    rig.root.updateMatrixWorld(true);
    const matrices = rig.bones.map((b, i) =>
      new Matrix4().multiplyMatrices(b.matrixWorld, rig.skeleton.boneInverses[i] as Matrix4),
    );
    const position: number[] = [];
    const normal: number[] = [];
    const uv: number[] = [];
    const color: number[] = [];
    const index: number[] = [];
    const p = new Vector3();
    const n = new Vector3();
    const v = new Vector3();
    for (const part of parts) {
      const first = position.length / 3;
      for (let i = 0; i < part.count; i += 1) {
        p.set(0, 0, 0);
        n.set(0, 0, 0);
        for (let j = 0; j < 2; j += 1) {
          const w = part.weights[i * 4 + j] ?? 0;
          if (w === 0) continue;
          const m = matrices[part.bones[i * 4 + j] ?? 0] as Matrix4;
          v.set(
            part.position[i * 3] ?? 0,
            part.position[i * 3 + 1] ?? 0,
            part.position[i * 3 + 2] ?? 0,
          ).applyMatrix4(m);
          p.addScaledVector(v, w);
          v.set(
            part.normal[i * 3] ?? 0,
            part.normal[i * 3 + 1] ?? 0,
            part.normal[i * 3 + 2] ?? 0,
          ).transformDirection(m);
          n.addScaledVector(v, w);
        }
        n.normalize();
        position.push(p.x, p.y, p.z);
        normal.push(n.x, n.y, n.z);
      }
      uv.push(...part.uv);
      color.push(...part.color);
      for (const i of part.index) index.push(first + i);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute("color", new BufferAttribute(new Float32Array(color), 3));
    g.setIndex(index);
    return g;
  });
}
/** Height of the body's middle over the ground when a bird stands with this pitch. */
export const standHeight = (look: IBirdLook, pitch: number): number =>
  look.size *
  ((-LEG.y * look.plump + 0.002) * Math.cos(pitch) +
    -LEG.z * Math.sin(pitch) +
    0.034 * look.legLength);
