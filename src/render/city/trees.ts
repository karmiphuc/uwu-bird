// Trees grown by rule: a trunk that forks into limbs, limbs into boughs, boughs into twigs, and a
// clump of leaf cards on every twig. Leaves carry the crown's own normals, so a crown is lit as one
// round thing, and the sun shines through the far side of it.
import { VIRTUAL_SHADOW_CASTER_LAYER, VIRTUAL_SHADOW_WIDE_CASTER_LAYER } from "@threenative/core";
import { BufferAttribute, BufferGeometry, Color, Mesh, Vector3 } from "three";
import {
  attribute,
  normalLocal,
  positionLocal,
  sin,
  time,
  transformNormalToView,
  vec3,
} from "three/tsl";
import type { MeshStandardNodeMaterial } from "three/webgpu";
import {
  BLOCKS,
  type ITree,
  LOTUS,
  ROOST,
  SLEEPER_WINDOWS,
  THEATRE,
  TREES,
} from "../../world/layout.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import { isLawn } from "./ground.js";
import { type CityTextures, leafMaterial } from "./materials.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const TAU = Math.PI * 2;
const paint = new Color();

/** Leaf cards of one material: free quads with their own normal, colour and sway. */
class Leaves {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly uv: number[] = [];
  readonly color: number[] = [];
  readonly sway: number[] = [];

  /** `o` is the stalk end; `up` runs along the picture, `side` across it. */
  card(
    o: Vector3,
    side: Vector3,
    up: Vector3,
    normals: readonly [Vector3, Vector3],
    color: number,
    shade: number,
    stiff: number,
    along = false,
  ): void {
    paint.set(color).multiplyScalar(shade);
    // Shade under a crown is green light, not grey.
    paint.r *= 0.85 + 0.15 * shade;
    paint.b *= 0.35 + 0.65 * shade;
    const phase = rand(o.x, o.y, o.z);
    const corners = [
      [-0.5, 0],
      [0.5, 0],
      [0.5, 1],
      [-0.5, 1],
    ] as const;
    for (const [s, u] of corners) {
      this.position.push(
        o.x + side.x * s + up.x * u,
        o.y + side.y * s + up.y * u,
        o.z + side.z * s + up.z * u,
      );
      const n = normals[u] as Vector3;
      this.normal.push(n.x, n.y, n.z);
      if (along) this.uv.push(u, s + 0.5);
      else this.uv.push(s + 0.5, u);
      this.color.push(paint.r, paint.g, paint.b);
      this.sway.push(phase, 0.25 + 0.75 * u, stiff);
    }
  }
  mesh(material: MeshStandardNodeMaterial, name: string): Mesh {
    const count = this.position.length / 12;
    const index = new Uint32Array(count * 6);
    for (let i = 0; i < count; i += 1)
      index.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute("normal", new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute("color", new BufferAttribute(new Float32Array(this.color), 3));
    g.setAttribute("sway", new BufferAttribute(new Float32Array(this.sway), 3));
    g.setIndex(new BufferAttribute(index, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    const mesh = new Mesh(g, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/**
 * Leaves that move would have their shadows redrawn in every frame (31 ms on the green). So the
 * windy mesh casts nothing, and a still twin on the engine's caster-only layers casts for it:
 * drawn once into the cached shadow pages, never by a camera.
 */
function stillShadow(leaves: Mesh, still: MeshStandardNodeMaterial): Mesh {
  const twin = new Mesh(leaves.geometry, still);
  twin.name = leaves.name.replace("leaves:", "leafshade:");
  twin.layers.set(VIRTUAL_SHADOW_CASTER_LAYER);
  twin.layers.enable(VIRTUAL_SHADOW_WIDE_CASTER_LAYER);
  twin.castShadow = true;
  twin.receiveShadow = false;
  return twin;
}

/** Slow swing of the whole bough, quick tremble of the single spray. */
function windy(material: MeshStandardNodeMaterial): MeshStandardNodeMaterial {
  const s = attribute("sway", "vec3");
  const p = positionLocal;
  const slow = sin(time.mul(0.8).add(p.x.mul(0.13)).add(p.z.mul(0.17)));
  const quick = sin(time.mul(2.7).add(s.x.mul(40))).mul(s.y);
  const amount = s.z;
  material.positionNode = p.add(
    vec3(
      slow.mul(0.07).add(quick.mul(0.035)).mul(amount),
      quick.mul(0.03).mul(amount),
      slow.mul(0.045).sub(quick.mul(0.03)).mul(amount),
    ),
  );
  material.normalNode = transformNormalToView(normalLocal);
  return material;
}

/** A limb from `a` to `c`, bowed upward or sideways, thinning as it goes. */
function limb(
  b: City,
  a: Vector3,
  c: Vector3,
  bow: Vector3,
  r0: number,
  r1: number,
  segments: number,
  key: "bark" | "palmBark" | "concrete",
  color: number,
): (t: number) => Vector3 {
  const mid = a.clone().add(c).multiplyScalar(0.5).add(bow);
  const at = (t: number): Vector3 =>
    a
      .clone()
      .multiplyScalar((1 - t) ** 2)
      .addScaledVector(mid, 2 * t * (1 - t))
      .addScaledVector(c, t * t);
  const n = Math.max(3, Math.round(a.distanceTo(c) / 0.9));
  b.tube(
    key,
    Array.from({ length: n + 1 }, (_, i) => at(i / n)),
    (t) => r0 + (r1 - r0) * t,
    segments,
    color,
  );
  return at;
}

interface ICrown {
  /** Share of the height where the trunk forks, and where the crown's underside sits. */
  fork: number;
  under: number;
  limbs: number;
  boughs: number;
  twigs: number;
  cards: number;
  size: number;
  colors: readonly number[];
}
const CROWNS: Record<"rain" | "angsana", ICrown> = {
  angsana: {
    boughs: 5,
    cards: 11,
    colors: [0xffffff, 0xe3f0c0, 0xcfe6a8],
    fork: 0.3,
    limbs: 5,
    size: 1.05,
    twigs: 4,
    under: 0.42,
  },
  rain: {
    boughs: 6,
    cards: 11,
    colors: [0xffffff, 0xeaf5c8, 0xd8ecb0, 0xf6f2b8],
    fork: 0.24,
    limbs: 7,
    size: 1.35,
    twigs: 5,
    under: 0.56,
  },
};

function broadTree(b: City, leaves: Leaves, t: ITree, look: ICrown, seed: number): void {
  const r = (n: number, k = 0): number => rand(seed * 7.13 + n, k, seed);
  const base = V(t.x, -0.35, t.z);
  const fork = V(t.x + (r(1) - 0.5) * 0.8, t.height * look.fork, t.z + (r(2) - 0.5) * 0.8);
  const girth = t.height * 0.036;
  limb(
    b,
    base,
    fork,
    V((r(3) - 0.5) * 0.5, 0, (r(4) - 0.5) * 0.5),
    girth,
    girth * 0.78,
    14,
    "bark",
    0xd8ccba,
  );
  b.pillar(t.x, 0, t.z, girth * 1.1, t.height * look.fork);
  // Roots that grip the ground.
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * TAU + r(5);
    limb(
      b,
      V(t.x + Math.sin(a) * girth * 0.5, 0.75, t.z + Math.cos(a) * girth * 0.5),
      V(t.x + Math.sin(a) * girth * 3, -0.25, t.z + Math.cos(a) * girth * 3),
      V(-Math.sin(a) * 0.25, -0.2, -Math.cos(a) * 0.25),
      girth * 0.42,
      girth * 0.16,
      7,
      "bark",
      0xc9bca8,
    );
  }
  const heart = V(t.x, t.height * look.under, t.z);
  /** The crown's outer skin: flat-topped for a rain tree, rounder for an angsana. */
  const skin = (a: number, out: number): Vector3 => {
    const y = t.height * (look.under + (1 - look.under) * (1 - out ** 2.4) ** 0.6 * 0.97);
    return V(t.x + Math.sin(a) * out * t.crown, y, t.z + Math.cos(a) * out * t.crown);
  };
  const clump = (at: Vector3, seedling: number): void => {
    for (let k = 0; k < look.cards; k += 1) {
      const p = r(seedling, k * 3) * TAU;
      const lift = r(seedling, k * 3 + 1);
      const spread = 0.15 + 0.75 * r(seedling, k * 3 + 2);
      const o = V(
        at.x + Math.sin(p) * spread,
        at.y + (lift - 0.5) * 0.7,
        at.z + Math.cos(p) * spread,
      );
      const up = V(Math.sin(p) * 0.85, 0.25 + lift * 0.55, Math.cos(p) * 0.85).normalize();
      const size = look.size * (0.75 + 0.5 * r(seedling, k + 90));
      const turn = (r(seedling, k + 40) - 0.5) * 1.6;
      const flat = V(Math.cos(p), 0, -Math.sin(p));
      const side = flat
        .multiplyScalar(Math.cos(turn))
        .add(V(0, Math.sin(turn), 0))
        .normalize()
        .multiplyScalar(size);
      const from = o.clone().sub(heart);
      from.y *= 1.6;
      const normal = from
        .normalize()
        .multiplyScalar(0.8)
        .add(up.clone().multiplyScalar(0.35))
        .add(V(0, 0.25, 0))
        .normalize();
      // Leaves deep inside and underneath get less sky.
      const deep = Math.min(
        1,
        Math.hypot(
          (o.x - t.x) / t.crown,
          (o.y - heart.y) / (t.height * (1 - look.under)),
          (o.z - t.z) / t.crown,
        ),
      );
      const color = look.colors[Math.floor(r(seedling, k + 60) * look.colors.length)] ?? 0xffffff;
      leaves.card(
        o,
        side,
        up.multiplyScalar(size),
        [normal, normal],
        color,
        (0.34 + 0.66 * deep ** 1.6) *
          (0.62 + 0.38 * Math.min(1, Math.max(0, (o.y - heart.y) / (t.height * 0.22)))),
        1,
      );
    }
  };
  if (seed === 1) {
    // The koel's roost: a bough of this tree that passes under the spot the map gives, then climbs on.
    const [dx, dz] = [ROOST.x - t.x, ROOST.z - t.z];
    const far = Math.hypot(dx, dz);
    const [ux, uz] = [dx / far, dz / far];
    const y = ROOST.y - 0.075;
    limb(
      b,
      V(fork.x, fork.y - 0.1, fork.z),
      V(ROOST.x - ux * 0.75, y - 0.03, ROOST.z - uz * 0.75),
      V(ux * far * 0.12, (y - fork.y) * 0.46, uz * far * 0.12),
      girth * 0.42,
      0.085,
      10,
      "bark",
      0xd3c6b2,
    );
    // Level where the koel sits, then an easy climb: no elbow.
    const climb = (d: number): number =>
      y - 0.03 * Math.max(0, -d) + 0.19 * Math.max(0, d - 0.5) ** 2;
    b.tube(
      "bark",
      Array.from({ length: 11 }, (_, i) => {
        const d = -0.75 + i * 0.365;
        return V(ROOST.x + ux * d, climb(d), ROOST.z + uz * d);
      }),
      (n) => 0.085 - 0.055 * n,
      10,
      0xd3c6b2,
    );
    for (let k = 0; k < 5; k += 1) {
      const s = 1.9 + k * 0.3;
      const from = V(ROOST.x + ux * s, climb(s), ROOST.z + uz * s);
      const w = Math.atan2(ux, uz) + (k % 2 ? 1 : -1) * (0.7 + r(k, 70) * 0.5);
      const end = V(from.x + Math.sin(w) * 1.2, from.y + 0.5, from.z + Math.cos(w) * 1.2);
      b.tube("bark", [from, end], (n) => 0.03 * (1 - 0.7 * n), 5, 0xb9ab95);
      clump(end, 5000 + k);
    }
  }
  for (let i = 0; i < look.limbs; i += 1) {
    const a = ((i + (r(i, 11) - 0.5) * 0.5) / look.limbs) * TAU;
    const out = i === 0 ? 0.12 : 0.62 + r(i, 12) * 0.22;
    const tip = skin(a, out);
    tip.y -= 0.9;
    const limbAt = limb(
      b,
      fork,
      tip,
      V(Math.sin(a) * t.crown * 0.04, t.height * 0.07, Math.cos(a) * t.crown * 0.04),
      girth * 0.56,
      girth * 0.15,
      9,
      "bark",
      0xd3c6b2,
    );
    if (i < 3 && i > 0) {
      const p = limbAt(0.55);
      b.perch(`branch:${seed}:${i}`, p.x, p.y + girth * 0.36, p.z, a + Math.PI / 2);
    }
    clump(tip, i * 100 + 7);
    for (let j = 0; j < look.boughs; j += 1) {
      const s = 0.42 + (j / look.boughs) * 0.58;
      const from = limbAt(s);
      const a2 = a + (j % 2 ? 1 : -1) * (0.28 + r(i, j + 20) * 0.55) * (1.35 - out * 0.6);
      const out2 = Math.min(
        0.99,
        Math.max(0.06, out * (0.55 + s * 0.45) + (r(i, j + 30) - 0.3) * 0.42),
      );
      const end = skin(a2, out2);
      end.y -= 0.35 + r(i, j + 35) * 0.7;
      const boughAt = limb(
        b,
        from,
        end,
        V(0, 0.45, 0),
        girth * 0.2,
        girth * 0.055,
        6,
        "bark",
        0xcdbfa9,
      );
      for (let k = 0; k < look.twigs; k += 1) {
        const g = i * 100 + j * 10 + k + 1000;
        const at = boughAt(0.45 + ((k + 0.5) / look.twigs) * 0.55);
        const w = r(g, 1) * TAU;
        const reach = 0.7 + r(g, 2) * 1.1;
        const end2 = V(
          at.x + Math.sin(w) * reach,
          at.y + 0.25 + r(g, 3) * 0.6,
          at.z + Math.cos(w) * reach,
        );
        const bend = at
          .clone()
          .lerp(end2, 0.5)
          .add(V(0, 0.14, 0));
        b.tube(
          "bark",
          [at, bend, end2.clone().add(V(0, 0.25, 0))],
          (n) => girth * 0.04 * (1 - 0.8 * n),
          4,
          0xb9ab95,
        );
        clump(end2, g);
      }
    }
  }
}

function palm(
  b: City,
  fronds: Leaves,
  x: number,
  z: number,
  height: number,
  seed: number,
  foot = 0,
): void {
  const r = (n: number): number => rand(seed, n, 3);
  const top = V(x + (r(1) - 0.5) * 1.3, foot + height, z + (r(2) - 0.5) * 0.9);
  limb(
    b,
    V(x, foot - 0.3, z),
    top,
    V((r(3) - 0.5) * 0.8, 0, (r(4) - 0.5) * 0.8),
    0.21,
    0.13,
    10,
    "palmBark",
    0xb5a68e,
  );
  b.cylinder("palmBark", x, foot - 0.2, z, 0.34, 0.5, 12, 0xa39478, 0.21);
  b.cylinder("plain", top.x, top.y - 0.7, top.z, 0.15, 0.95, 10, 0x7f9a4a, 0.1);
  for (let k = 0; k < 7; k += 1)
    b.ball(
      "gloss",
      top.x + Math.sin(k * 0.9) * 0.24,
      top.y - 0.25 - (k % 2) * 0.16,
      top.z + Math.cos(k * 0.9) * 0.24,
      0.12,
      0xb9a23c,
      1.15,
      8,
    );
  const count = 19;
  for (let k = 0; k < count; k += 1) {
    const a = k * 2.39996 + seed;
    const rise = 1.15 - (k / count) * 1.45;
    const length = 2.9 + r(k + 10) * 0.6;
    const n = 6;
    const dir = V(Math.sin(a), 0, Math.cos(a));
    const across = V(Math.cos(a), 0, -Math.sin(a));
    const at = (t: number): Vector3 =>
      top
        .clone()
        .add(V(0, 0.15, 0))
        .addScaledVector(dir, length * t * (1 - 0.16 * t))
        .add(V(0, length * (rise * 0.62 * t - (0.62 + rise * 0.22) * t * t), 0));
    for (let i = 0; i < n; i += 1) {
      const [p, q] = [at(i / n), at((i + 1) / n)];
      const along = q.clone().sub(p);
      const normal = across.clone().cross(along).normalize();
      if (normal.y < 0) normal.negate();
      // The two halves of a frond droop from its stalk like a roof.
      for (const s of [-1, 1]) {
        const wing = across
          .clone()
          .multiplyScalar(s * 0.62)
          .add(V(0, -0.3, 0));
        const lit = normal
          .clone()
          .addScaledVector(across, s * 0.35)
          .normalize();
        frond(
          fronds,
          p,
          along,
          wing,
          i / n,
          (i + 1) / n,
          s,
          lit,
          0.85 + 0.15 * r(k),
          0.6 + (i / n) * 1.6,
        );
      }
    }
  }
}
/** Half a frond's step: from the stalk (picture's middle) out to its edge. */
function frond(
  to: Leaves,
  p: Vector3,
  along: Vector3,
  wing: Vector3,
  u0: number,
  u1: number,
  s: number,
  n: Vector3,
  shade: number,
  stiff: number,
): void {
  paint.set(0xffffff).multiplyScalar(shade);
  const phase = rand(p.x, p.y, p.z);
  const edge = s > 0 ? 0.99 : 0.01;
  const q = p.clone().add(along);
  const corners = [
    [p, u0, 0.5],
    [q, u1, 0.5],
    [q.clone().add(wing), u1, edge],
    [p.clone().add(wing), u0, edge],
  ] as const;
  for (const [c, u, v] of corners) {
    to.position.push(c.x, c.y, c.z);
    to.normal.push(n.x, n.y, n.z);
    to.uv.push(u, v);
    to.color.push(paint.r, paint.g, paint.b);
    to.sway.push(phase * 0.05, 0.3, stiff);
  }
}

function frangipani(b: City, leaves: Leaves, t: ITree, seed: number): void {
  const grow = (
    from: Vector3,
    dir: Vector3,
    length: number,
    radius: number,
    depth: number,
    id: number,
  ): void => {
    const to = from.clone().addScaledVector(dir, length);
    limb(
      b,
      from,
      to,
      V((rand(id, 1, seed) - 0.5) * 0.2, 0, (rand(id, 2, seed) - 0.5) * 0.2),
      radius,
      radius * 0.72,
      9,
      "concrete",
      0xa39a88,
    );
    if (depth === 0) {
      for (let k = 0; k < 4; k += 1) {
        const a = rand(id, k + 5, seed) * TAU;
        const size = 0.95 + rand(id, k + 9, seed) * 0.35;
        const tilt = 0.15 + k * 0.22;
        const side = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(size);
        const up = V(
          Math.sin(a) * Math.cos(tilt),
          Math.sin(tilt),
          Math.cos(a) * Math.cos(tilt),
        ).multiplyScalar(size);
        const o = to
          .clone()
          .addScaledVector(up, -0.5)
          .add(V(0, 0.08 + k * 0.05, 0));
        const n = V(dir.x * 0.5, 1, dir.z * 0.5).normalize();
        leaves.card(o, side, up, [n, n], 0xffffff, 0.9, 0.5);
      }
      return;
    }
    const forks = depth > 2 ? 3 : 2 + Math.floor(rand(id, 3, seed) * 2);
    for (let k = 0; k < forks; k += 1) {
      const a = (k / forks) * TAU + rand(id, 4, seed) * 3;
      grow(
        to,
        dir
          .clone()
          .add(V(Math.sin(a) * 0.85, 0.12, Math.cos(a) * 0.85))
          .normalize(),
        length * 0.78,
        radius * 0.68,
        depth - 1,
        id * 3 + k + 1,
      );
    }
  };
  const up = V((rand(seed, 1) - 0.5) * 0.25, 1, (rand(seed, 2) - 0.5) * 0.25).normalize();
  grow(V(t.x, -0.2, t.z), up, t.height * 0.36, 0.17, 4, 1);
  const crotch = V(t.x, -0.2, t.z).addScaledVector(up, t.height * 0.36);
  b.pillar(t.x, 0, t.z, 0.2, t.height * 0.35);
  b.perch(`frangipani:${seed}`, crotch.x, crotch.y + 0.1, crotch.z, seed);
}

/** Distant trees: a short trunk and a heap of large sprays. */
function farTree(
  b: City,
  leaves: Leaves,
  x: number,
  z: number,
  h: number,
  seed: number,
  cards = 46,
): void {
  b.bar("bark", V(x, -0.3, z), V(x, h * 0.6, z), h * 0.03, 0xb7aa96, 5);
  const heart = V(x, h * 0.62, z);
  for (let k = 0; k < cards; k += 1) {
    const a = k * 2.39996;
    const y = 1 - (k / cards) * 1.5;
    const out = Math.sqrt(Math.max(0.05, 1 - y * y));
    const n = V(Math.sin(a) * out, y, Math.cos(a) * out);
    const o = heart.clone().add(V(n.x * h * 0.34, n.y * h * 0.27, n.z * h * 0.34));
    const size = h * (0.26 + rand(seed, k) * 0.12);
    const up = V(n.x * 0.7, 0.55, n.z * 0.7)
      .normalize()
      .multiplyScalar(size);
    const side = V(Math.cos(a), (rand(seed, k, 2) - 0.5) * 0.8, -Math.sin(a))
      .normalize()
      .multiplyScalar(size * 1.25);
    leaves.card(
      o,
      side,
      up,
      [n, n],
      k % 3 ? 0xffffff : 0xe2edbe,
      0.62 + 0.38 * Math.max(0, y),
      1.2,
    );
  }
}

export function buildTrees(b: City, t: CityTextures): Mesh[] {
  b.district = "trees";
  const rain = windy(leafMaterial(t["leaf-rain.png"], 0x9bb52e, 0.35));
  const broad = windy(leafMaterial(t["leaf-broad.png"], 0x86a52a, 0.35));
  const frondLook = windy(leafMaterial(t["leaf-palm.png"], 0x8fa43a, 0.3));
  const flowerLook = windy(leafMaterial(t["leaf-frangipani.png"], 0x7f9a34, 0.4));
  const meshes: Mesh[] = [];
  const fronds = new Leaves();
  const rosettes = new Leaves();
  TREES.forEach((tree, i) => {
    if (tree.kind === "palm") palm(b, fronds, tree.x, tree.z, tree.height, i);
    else if (tree.kind === "frangipani") frangipani(b, rosettes, tree, i);
    else {
      const leaves = new Leaves();
      broadTree(b, leaves, tree, CROWNS[tree.kind], i + 1);
      meshes.push(leaves.mesh(tree.kind === "rain" ? rain : broad, `leaves:${i}`));
    }
    if (tree.kind === "palm") b.pillar(tree.x, 0, tree.z, 0.24, tree.height);
  });
  // Fallen leaves in the grass and on the walks, thickest under the big crowns.
  b.district = "shrubs";
  for (const [i, tree] of TREES.entries()) {
    if (tree.kind === "palm" || tree.kind === "frangipani") continue;
    for (let k = 0; k < 90; k += 1) {
      const a = rand(i, k, 71) * TAU;
      const out = tree.crown * (0.15 + 1.05 * rand(i, k, 72));
      const [x, z] = [tree.x + Math.sin(a) * out, tree.z + Math.cos(a) * out];
      if (z > 60 || Math.abs(z + 62) < 6) continue;
      const s = 0.1 + rand(i, k, 73) * 0.1;
      const y = isLawn(x, z, 0) ? -0.015 : 0.012;
      const turn = rand(i, k, 74) * TAU;
      const [u, w] = [
        V(Math.cos(turn) * s, 0.01, -Math.sin(turn) * s),
        V(Math.sin(turn) * s, 0.012, Math.cos(turn) * s),
      ];
      const o = V(x, y, z);
      const hue = [0x9a6a2c, 0xb98a35, 0x7d4a22, 0xa89a44][k % 4] as number;
      // A folded lozenge: cheaper than a cut-out and just as leaf-like at this size.
      b.quad(
        "plain",
        [
          o,
          o.clone().add(u).addScaledVector(w, 0.35),
          o.clone().addScaledVector(u, 0.1).add(w),
          o.clone().addScaledVector(u, -0.55).addScaledVector(w, 0.5),
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        hue,
        Array(4).fill(V(0, 1, 0)),
      );
    }
  }
  b.perch("roost", ROOST.x, ROOST.y, ROOST.z, ROOST.yaw, "The old roost");

  b.district = "fartrees";
  const near = new Leaves();
  const far = new Leaves();
  let seed = 0;
  const put = (x: number, z: number, h: number, to: Leaves, cards?: number): void => {
    seed += 1;
    farTree(b, to, x, z, h, seed, cards);
  };
  // Street trees along the road, a wood round the gardens, green between the far flats.
  for (let x = -250; x < 250; x += 13) {
    const at = x + rand(x, 1) * 4;
    // In front of a block they stay small, and never before a low sleeper's window.
    const block = BLOCKS.some((c) => c.axis === "x" && Math.abs(at - c.x) < c.length / 2 + 4);
    const window = SLEEPER_WINDOWS.some((w) => w.floor < 4 && Math.abs(w.x - at) < 5);
    if (Math.abs(x + 27.5) > 6 && !window)
      put(at, -69, block ? 5.6 + rand(x, 3) * 1.1 : 7.5 + rand(x, 3) * 3, near, 70);
    if ((x < -62 || x > 124) && isLawn(x, -54, 1)) put(x + 3, -54, 8 + rand(x, 4) * 3, near, 70);
  }
  for (let i = 0; i < 46; i += 1) {
    const z = -130 + i * 4.2;
    put(-172 - rand(i, 31) * 30, z, 11 + rand(i, 32) * 7, near, 60);
    if (Math.abs(z + 62) > 7 && z < 56)
      put(130 + rand(i, 33) * 34, z, 9 + rand(i, 34) * 6, near, 60);
  }
  for (let i = 0; i < 90; i += 1) {
    const [x, z] = [-320 + rand(i, 41) * 640, -118 - rand(i, 42) * 230];
    if (isLawn(x, z, 3)) put(x, z, 9 + rand(i, 43) * 7, far, 34);
  }
  for (let i = 0; i < 80; i += 1) {
    const x = -330 + i * 8.3;
    if (
      Math.abs(x - LOTUS.x) < LOTUS.radius * 1.5 ||
      Math.abs(x - THEATRE.x) < THEATRE.radius * 2.4
    )
      continue;
    if (Math.abs(x - 50) < 56 || Math.abs(x + 26) < 30 || Math.abs(x + 104) < 48) {
      if (i % 2) put(x, 204 + rand(i, 51) * 3, 6 + rand(i, 52) * 2, far, 26);
    } else put(x, 206 + rand(i, 51) * 60, 9 + rand(i, 52) * 8, far, 32);
  }
  meshes.push(
    fronds.mesh(frondLook, "leaves:palms"),
    rosettes.mesh(flowerLook, "leaves:frangipani"),
    near.mesh(broad, "leaves:near"),
    far.mesh(rain, "leaves:far"),
  );
  const still = {
    broad: leafMaterial(t["leaf-broad.png"], 0, 0.35),
    flower: leafMaterial(t["leaf-frangipani.png"], 0, 0.4),
    frond: leafMaterial(t["leaf-palm.png"], 0, 0.3),
    rain: leafMaterial(t["leaf-rain.png"], 0, 0.35),
  };
  const pairs = [
    [rain, still.rain],
    [broad, still.broad],
    [frondLook, still.frond],
    [flowerLook, still.flower],
  ] as const;
  const twins = meshes
    .filter((mesh) => mesh.name !== "leaves:far")
    .map((mesh) =>
      stillShadow(mesh, pairs.find(([look]) => look === mesh.material)?.[1] ?? still.rain),
    );
  return [...meshes, ...twins];
}
