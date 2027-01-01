// Trees grown by rule: a trunk that forks into limbs, limbs into boughs, boughs into twigs, and a
// clump of leaf cards on every twig. Leaves carry the crown's own normals, so a crown is lit as one
// round thing, and the sun shines through the far side of it.
import { VIRTUAL_SHADOW_CASTER_LAYER, VIRTUAL_SHADOW_WIDE_CASTER_LAYER } from "@threenative/core";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import {
  attribute,
  cameraPosition,
  float,
  mix,
  normalLocal,
  normalWorld,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  time,
  transformNormalToView,
  vec3,
} from "three/tsl";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { MeshStandardNodeMaterial } from "three/webgpu";
import { ANCHORS, FULLERTON, type ITree, ROOST, TREES } from "../../world/layout.js";
import { LAND, STREET_TREES, WOODS, isGrass, isWater, rise } from "../../world/land.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import { type CityTextures, leafMaterial } from "./materials.js";
import { tileOf } from "./towers.js";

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
    spray = false,
  ): void {
    paint.set(color).multiplyScalar(shade);
    // Shade under a crown is green light, not grey.
    paint.r *= 0.9 + 0.1 * Math.min(1.5, shade);
    paint.b *= 0.8 + 0.5 * Math.min(2.45, shade);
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
      // Repeat the fine sprays, ending in the leafy part below the empty tip.
      if (spray) this.uv.push(s * 1.9 + phase, u * 1.62);
      else this.uv.push(s + 0.5, u);
      this.color.push(paint.r, paint.g, paint.b);
      this.sway.push(phase, 0.25 + 0.75 * u, stiff);
    }
  }
  geometry(): BufferGeometry {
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
    return g;
  }
  mesh(material: MeshStandardNodeMaterial, name: string): Mesh {
    const mesh = new Mesh(this.geometry(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/**
 * A tuft of foliage: sprays laid like shingles over the upper side of a ball, so a crown is a heap of
 * round heads with shade between them, as real ones are, and not a stack of shelves.
 */
function puff(
  leaves: Leaves,
  at: Vector3,
  radius: number,
  cards: number,
  size: number,
  seed: number,
  crown: Vector3,
  color: number,
  shade: number,
  stiff = 1,
  thick = 1,
): void {
  for (let k = 0; k < cards; k += 1) {
    const a = k * 2.39996 + rand(seed, k) * 1.2;
    const e = Math.asin(1 - (1.45 * (k + 0.5)) / cards);
    const [sa, ca, se, ce] = [Math.sin(a), Math.cos(a), Math.sin(e), Math.cos(e)];
    const d = V(sa * ce, se, ca * ce);
    const long = size * (0.75 + 0.5 * rand(seed, k, 1));
    const turn = (rand(seed, k, 2) - 0.5) * 2.4;
    const rise = V(-sa * se, ce, -ca * se);
    const flat = V(ca, 0, -sa);
    const up = rise
      .clone()
      .multiplyScalar(Math.cos(turn))
      .addScaledVector(flat, Math.sin(turn))
      .addScaledVector(d, 0.3 * (rand(seed, k, 4) - 0.3))
      .normalize()
      .multiplyScalar(long);
    const side = flat
      .multiplyScalar(Math.cos(turn))
      .addScaledVector(rise, -Math.sin(turn))
      .addScaledVector(d, 0.5 * (rand(seed, k, 5) - 0.5))
      .normalize()
      .multiplyScalar(long);
    const o = at.clone().addScaledVector(d, radius * (0.72 + 0.35 * rand(seed, k, 3)));
    o.y = at.y + (o.y - at.y) * thick;
    // The whole tuft faces the same patch of sky, with a gentle roll at its edges.
    const n = crown.clone().addScaledVector(d, 0.23).normalize();
    o.addScaledVector(up, -0.5);
    leaves.card(o, side, up, [n, n], color, shade * (0.93 + 0.14 * se), stiff, true);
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
  // The small mip levels thin a spray out: far crowns would fall apart into floating tufts.
  if (material.map)
    material.opacityNode = texture(material.map).a.mul(
      smoothstep(60, 700, positionWorld.distance(cameraPosition)).mul(1.6).add(1),
    );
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
  /** How bright its leaves are beside those of the others. */
  glow?: number;
  /** Leaves lie in this many flat sheets over each other, drawn to them by so much. */
  tiers?: readonly [count: number, pull: number];
  /** Limbs leave a leader that runs to the top, so leaves hang loose from near the ground up. */
  leader?: boolean;
}
const CROWNS: Record<"rain" | "angsana" | "loose" | "lime", ICrown> = {
  angsana: {
    boughs: 5,
    cards: 11,
    colors: [0xcfb0ff, 0xc0a8d8, 0xb09cc4],
    glow: 2.2,
    fork: 0.22,
    limbs: 5,
    size: 1.05,
    twigs: 4,
    under: 0.28,
  },
  loose: {
    boughs: 5,
    cards: 4,
    colors: [0xd2c3ff, 0xd6bffc, 0xdeb9ed, 0xd6c9ff, 0xccbcf8, 0xe0d7ff, 0xd6cbdc],
    glow: 3.45,
    fork: 0.16,
    leader: true,
    limbs: 9,
    size: 1.12,
    twigs: 3,
    under: 0.12,
  },
  lime: {
    boughs: 5,
    cards: 8,
    colors: [0xffdce0, 0xf8d4e2, 0xffe5dc],
    glow: 3.3,
    fork: 0.2,
    limbs: 5,
    size: 0.72,
    tiers: [5, 0.45],
    twigs: 4,
    under: 0.2,
  },
  rain: {
    boughs: 6,
    cards: 11,
    colors: [0xecd6ff, 0xdeccee, 0xcec2de, 0xeedce6],
    glow: 1.5,
    fork: 0.24,
    limbs: 8,
    size: 1.2,
    tiers: [3, 0.6],
    twigs: 5,
    under: 0.45,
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
    0x9d9282,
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
      0x92887a,
    );
  }
  // A slim young tree has fewer limbs, shorter twigs and smaller sprays: with a full set it was a ball.
  const slim = look.leader ? Math.min(1, t.crown / 4) : 1;
  const spray = look.size * Math.sqrt(slim) * (0.94 + r(9) * 0.14);
  const light = (look.glow ?? 1.35) * (0.82 + r(8) * 0.42);
  const hue = look.colors[Math.floor(r(10) * look.colors.length)] ?? 0xffffff;
  const heart = V(t.x, t.height * (look.leader ? 0.5 : look.under), t.z);
  const crest = V(t.x + (r(6) - 0.5) * 1.6, t.height * 0.93, t.z + (r(7) - 0.5) * 1.6);
  /** Round a leader: a crown fullest at two fifths of its height, thin at the top. */
  const loose = (a: number, level: number, out: number): Vector3 => {
    const wide = t.crown * out * (level < 0.4 ? 0.75 + level * 0.62 : 1.2 - (level - 0.4) * 1.45);
    return V(
      t.x + Math.sin(a) * wide,
      t.height * (look.under + 0.06 + (0.9 - look.under) * level),
      t.z + Math.cos(a) * wide,
    );
  };
  /** The crown's outer skin: flat-topped for a rain tree, rounder for an angsana. */
  const skin = (a: number, out: number): Vector3 => {
    // Not one smooth dome: heads of leaves at several heights, with gaps of sky between them.
    const lump = Math.sin(a * 3 + seed * 1.7) * Math.sin(out * 6.5 + a * 2 + seed) * 0.13;
    const y =
      t.height * (look.under + (1 - look.under) * ((1 - out ** 2.4) ** 0.6 * 0.9 + 0.05 + lump));
    return V(t.x + Math.sin(a) * out * t.crown, y, t.z + Math.cos(a) * out * t.crown);
  };
  const clump = (at: Vector3, seedling: number): void => {
    const [count, pull] = look.tiers ?? [1, 0];
    const [low, tall] = [t.height * look.under, (t.height * (1 - look.under)) / count];
    const sheet = low + (Math.round((at.y - low) / tall - 0.3) + 0.3) * tall;
    at.y += (sheet - at.y) * pull;
    // Lean only the foliage. The points also set the lengths of the woody limbs.
    if (look.leader) {
      at = at.clone();
      at.x += (crest.x - t.x) * (at.y / t.height);
      at.z += (crest.z - t.z) * (at.y / t.height);
    }
    // Adjacent tufts share a lobe of the crown. Its underside gets little sky.
    const from = at.clone().sub(heart);
    const level = from.y / (t.height * (1 - look.under));
    const lobe = Math.sin(from.x * 0.87 + seed) * Math.cos(from.z * 0.92 - level * 3);
    const sky = Math.min(1, Math.max(0, level + (look.leader ? 0.52 : 0.1) + 0.32 * lobe));
    from.y = from.y * 1.25 + t.crown * (0.25 + lobe * 0.42);
    puff(
      leaves,
      at,
      spray * 0.72,
      look.cards,
      spray,
      seed * 131 + seedling,
      from.normalize(),
      hue,
      light * (0.31 + sky * 0.62),
      1,
      1 - pull * 0.75,
    );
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
      0x948978,
    );
    // Level where the koel sits, then it sinks a little, clear of the view to the Merlion.
    const climb = (d: number): number =>
      y - 0.03 * Math.max(0, -d) - 0.07 * Math.max(0, d - 0.5) ** 2;
    b.tube(
      "bark",
      Array.from({ length: 11 }, (_, i) => {
        const d = -0.75 + i * 0.365;
        return V(ROOST.x + ux * d, climb(d), ROOST.z + uz * d);
      }),
      (n) => 0.085 - 0.055 * n,
      10,
      0x948978,
    );
    // No leaves on it: at the height of the lens they would be seen edge-on, as streaks across the bay.
  }
  if (look.leader) {
    limb(b, fork, crest, V(0.2, 0, -0.2), girth * 0.6, girth * 0.1, 10, "bark", 0x4a443a);
    clump(crest, 5);
  }
  const limbs = Math.round(look.limbs * slim);
  for (let i = 0; i < limbs; i += 1) {
    const a = look.leader
      ? i * 2.39996 + r(i, 11) * 0.7
      : ((i + (r(i, 11) - 0.5) * 0.5) / limbs) * TAU;
    const level = (i + 0.5) / limbs;
    const out = i === 0 ? 0.12 : 0.62 + r(i, 12) * 0.22;
    const tip = look.leader ? loose(a, level, 0.5 + r(i, 12) * 0.72) : skin(a, out);
    tip.y -= 0.9;
    const limbAt = limb(
      b,
      look.leader ? fork.clone().lerp(crest, Math.max(0, level * 0.95 - 0.12)) : fork,
      tip,
      V(Math.sin(a) * t.crown * 0.04, t.height * 0.07, Math.cos(a) * t.crown * 0.04),
      girth * (look.leader ? 0.3 : 0.56),
      girth * (look.leader ? 0.08 : 0.15),
      9,
      "bark",
      look.leader ? 0x4a443a : 0x948978,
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
      const end = look.leader
        ? loose(
            a2,
            Math.min(1, Math.max(0, level + (r(i, j + 31) - 0.5) * 0.4)),
            0.35 + r(i, j + 32) * 0.7,
          )
        : skin(a2, out2);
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
        0x7d7364,
      );
      for (let k = 0; k < look.twigs; k += 1) {
        const g = i * 100 + j * 10 + k + 1000;
        const at = boughAt(0.45 + ((k + 0.5) / look.twigs) * 0.55);
        const w = r(g, 1) * TAU;
        const reach = (0.7 + r(g, 2) * 1.1) * slim;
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
          0x6e6558,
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
  fan = false,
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
  for (let k = 0; k < (fan ? 0 : 7); k += 1)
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
  if (fan) {
    fanLeaves(b, fronds, top, seed);
    return;
  }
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
/** Round pleated leaves on long stalks: the upper ones stand, the lower ones hang down the trunk. */
function fanLeaves(b: City, to: Leaves, top: Vector3, seed: number): void {
  const count = 34;
  for (let k = 0; k < count; k += 1) {
    const [a, t] = [k * 2.39996 + seed, k / count];
    const rise = 1.25 - t * 2.2;
    const dir = V(Math.sin(a) * Math.cos(rise), Math.sin(rise), Math.cos(a) * Math.cos(rise));
    const side = V(Math.cos(a), 0, -Math.sin(a));
    const face = side.clone().cross(dir).normalize();
    if (face.y < 0) face.negate();
    const heart = top.clone().addScaledVector(dir, 1.15 + rand(k, seed) * 0.35);
    b.tube("concrete", [top, heart], 0.014, 4, 0x33401f);
    for (let i = 0; i < 13; i += 1) {
      const c = ((i - 6) / 6) * 1.75;
      const finger = dir
        .clone()
        .multiplyScalar(Math.cos(c))
        .addScaledVector(side, Math.sin(c))
        .multiplyScalar(1.05 - Math.abs(i - 6) * 0.035);
      // The tips give way to their own weight.
      const parts = [
        [heart, finger.clone().multiplyScalar(0.62)],
        [
          heart.clone().addScaledVector(finger, 0.62),
          finger
            .clone()
            .multiplyScalar(0.4)
            .add(V(0, -0.2 - 0.14 * t, 0)),
        ],
      ] as const;
      const wide = finger.clone().cross(face).normalize();
      parts.forEach(([p, along], j) => {
        for (const s of [-1, 1])
          frond(
            to,
            p,
            along,
            wide
              .clone()
              .multiplyScalar(s * (j ? 0.07 : 0.11))
              .addScaledVector(face, -0.03),
            0.3 + j * 0.3,
            0.6 + j * 0.3,
            s * 0.55,
            face
              .clone()
              .addScaledVector(wide, s * 0.4)
              .normalize(),
            0.7 + 0.3 * rand(k, i),
            0.5 + j * 0.8,
          );
      });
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
  // Half way up the first bough, across it: in the fork a bird sits inside the wood.
  const a = rand(1, 4, seed) * 3;
  const seat = up
    .clone()
    .add(V(Math.sin(a) * 0.85, 0.12, Math.cos(a) * 0.85))
    .normalize()
    .multiplyScalar(t.height * 0.36 * 0.78 * 0.5)
    .add(crotch);
  b.perch(`frangipani:${seed}`, seat.x, seat.y + 0.12, seat.z, a + Math.PI / 2);
}

/** A crown for the thousands of street trees, 10 m tall, standing at the origin: a heap of tufts. */
function farTree(leaves: Leaves, seed: number, heads: number, cards: number, flat: number): void {
  const h = 10;
  const umbrella = flat > 0.4;
  const heart = V(0, h * 0.56, 0);
  const centre = V(0, heart.y - (umbrella ? 2 : 0), 0);
  const [wide, high] = [h * flat, h * (umbrella ? 0.36 : 0.4)];
  // The inner pads overlap above the fork of a rain tree.
  const radius = wide * (umbrella ? (heads > 8 ? 0.31 : 0.46) : heads > 8 ? 0.36 : 0.5);
  for (let k = 0; k < heads; k += 1) {
    const a = k * 2.39996 + rand(seed, k) * 0.5;
    const y = 0.95 - (k / heads) * (umbrella ? 1.48 : 1.3);
    const tier = umbrella ? Math.round(y * 2) * 0.46 : y;
    const out =
      Math.sqrt(Math.max(0.03, 1 - y * y)) * ((umbrella ? 0.52 : 0.62) + 0.34 * rand(seed, k, 6));
    const at = heart
      .clone()
      .add(
        V(Math.sin(a) * out * wide, tier * high * 0.7, Math.cos(a) * out * wide + y * wide * 0.31),
      );
    puff(
      leaves,
      at,
      radius,
      cards,
      radius * (cards > 16 ? 0.85 : cards > 9 ? (umbrella ? 1 : 0.95) : cards > 5 ? 1.35 : 1.75),
      seed * 100 + k,
      at.clone().sub(centre).normalize(),
      0xeee6f0,
      (0.57 + 0.31 * y) * (0.81 + 0.4 * rand(seed, k, 8)),
      1.2,
      // A rain tree spreads its leaves in pads, with its limbs in sight between them.
      umbrella ? 0.3 : 1,
    );
  }
}

const TILE = 128;
/** Tiles along the side of a block. Its simplest crowns are one draw, or they made a third of all draws. */
const BLOCK = 4;
/** What a tree is moved to while its tile shows a fuller crown. */
const AWAY = new Matrix4().makeScale(0, 0, 0);
/** Tufts in a crown, sprays on each, and up to how many metres from the lens that crown is drawn. */
const DETAIL = [
  { cards: 15, fronds: 1, heads: 16, until: 95 },
  { cards: 6, fronds: 2, heads: 11, until: 420 },
  { cards: 4, fronds: 3, heads: 6, until: 1700 },
] as const;
interface ITile {
  readonly x: number;
  readonly z: number;
  /** One list for each level of detail but the simplest. */
  readonly levels: readonly Mesh[][];
  /** Where this tile's trees stand in the blocks that draw the simplest level. */
  readonly far: {
    readonly from: number;
    readonly kind: number;
    readonly list: readonly Matrix4[];
  }[];
  readonly block: string;
  /** The level it shows, -1 for none. */
  shown: number;
}
export interface ITrees {
  readonly meshes: readonly Mesh[];
  /** Picks each tile's level of detail for this lens. */
  update(camera: PerspectiveCamera): void;
}

/** How one street tree's green differs from the next. */
const GREENS = [
  [1, 1, 1],
  [0.95, 1.06, 1.55],
  [1.3, 1.24, 0.9],
  [0.78, 0.84, 0.86],
  [1.12, 1.1, 1.3],
  [1.85, 1.56, 0.95],
  [1.2, 1.02, 0.95],
] as const;
/** The surveyed and planted trees of the real streets and parks. */
function streetTrees(
  b: City,
  looks: readonly { leaf: Material; still: Material }[],
  bark: readonly Material[],
): ITrees {
  const shapes = looks.map((_, kind) =>
    DETAIL.map((d) => {
      const to = new Leaves();
      if (kind === 1) smallPalm(to, d.fronds);
      else
        farTree(
          to,
          kind + 3,
          kind === 2 ? Math.round(d.heads * 1.4) : d.heads,
          // A rain tree is one dense roof of fine leaves.
          d.cards,
          kind === 2 ? 0.46 : 0.33,
        );
      return to.geometry();
    }),
  );
  const trunk = (r0: number, r1: number, h: number): BufferGeometry => {
    const g = new CylinderGeometry(r1, r0, h, 7, 1, true).translate(0, h / 2 - 0.3, 0);
    const n = g.getAttribute("position").count;
    g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3).fill(0.68), 3));
    const at = g.getAttribute("uv");
    for (let i = 0; i < n; i += 1) at.setY(i, (at.getY(i) * h) / 1.3);
    return g;
  };
  /** A trunk that forks low into limbs which reach under the whole crown. */
  const forked = (r0: number, fork: number, limbs: number, reach: number): BufferGeometry => {
    const parts = [trunk(r0, r0 * 0.72, fork + 0.3)];
    for (let k = 0; k < limbs; k += 1) {
      const a = (k / limbs) * TAU + (k % 2) * 0.4;
      const lean = reach * (k % 2 ? 0.75 : 1);
      const long = Math.hypot(lean, 7 - fork);
      const limb = trunk(r0 * 0.46, r0 * 0.14, long).translate(0, 0.3, 0);
      limb
        .rotateX(Math.atan2(lean, 7 - fork))
        .rotateY(a)
        .translate(0, fork - 0.25, 0);
      parts.push(limb);
    }
    return mergeGeometries(parts);
  };
  const trunks = [forked(0.21, 3.2, 5, 1.9), trunk(0.21, 0.13, 10.1), forked(0.29, 2.6, 7, 3.6)];
  const taken = [
    ...TREES.map((t) => [t.x, t.z, 6] as const),
    ...ANCHORS.map((a) => [a.x, a.z, 3] as const),
  ];
  const tiles = new Map<string, Matrix4[][]>();
  const up = V(0, 1, 0);
  for (let i = 0; i < STREET_TREES.length; i += 3) {
    const [x, z] = [(STREET_TREES[i] as number) / 10, (STREET_TREES[i + 1] as number) / 10];
    const kind = STREET_TREES[i + 2] as number;
    if (taken.some(([tx, tz, r]) => Math.abs(tx - x) < r && Math.abs(tz - z) < r)) continue;
    // Nothing tall before the hotel's open windows: the bird needs the way in.
    if (
      FULLERTON.fronts.some(
        (f) => x > f.x && x < f.x + 16 && z > f.from - 6 && z < f.from + f.bay * f.bays + 6,
      )
    )
      continue;
    // Young trees stand along the river across from Boat Quay.
    // Those by the bay's south shore were planted not long ago.
    const young = x > -560 && x < -440 && z > -262 && z < -100 ? 0.78 : z > 600 ? 0.62 : 1;
    // Two old giants stand before the museum, by the Padang.
    const giant = Math.hypot(x + 346.2, z + 231.4) < 1.5 ? 1.35 : 1;
    // Those on the raised walk are low and broad, but for one that looks over them all.
    const bank = rise(x, z);
    const lofty = Math.hypot(x + 502, z + 202.8) < 1.5;
    const tall =
      bank > 0
        ? lofty
          ? 1.75
          : 0.79 + rand(x, z) * 0.24
        : giant *
          young *
          (([0.62, 0.75, 1][kind] as number) + rand(x, z) * ([0.72, 0.55, 0.65][kind] as number));
    const wide =
      tall *
      (0.82 + rand(x, z, 2) * 0.4) *
      (bank > 0 ? (lofty ? 0.75 : 1.3) : kind === 2 ? 1.5 : 1.05);
    const foot = bank > 0 && !lofty ? bank - 1.3 : bank;
    const m = new Matrix4().compose(
      V(x, foot, z),
      new Quaternion().setFromAxisAngle(up, rand(x, z, 4) * TAU),
      V(wide, tall, wide * (kind === 1 ? 1 : 0.77 + 0.43 * rand(x, z, 3))),
    );
    const key = `${Math.floor((x - LAND.x) / TILE)}:${Math.floor((z - LAND.z) / TILE)}`;
    const lists = tiles.get(key) ?? [[], [], []];
    lists[kind]?.push(m);
    tiles.set(key, lists);
    b.pillar(x, bank, z, ([0.22, 0.2, 0.32][kind] as number) * wide, 6 * tall);
  }
  const out: Mesh[] = [];
  const placed: ITile[] = [];
  const blocks = new Map<string, { lists: Matrix4[][]; meshes: (InstancedMesh | undefined)[] }>();
  const put = (
    key: string,
    g: BufferGeometry,
    look: Material,
    list: Matrix4[],
    name: string,
    umbrella = false,
  ): InstancedMesh => {
    const mesh = new InstancedMesh(g, look, list.length);
    list.forEach((m, n) => {
      mesh.setMatrixAt(n, m);
      if (!name.startsWith("leaves")) return;
      // No two trees of a street are the same green: some are lime, some olive, some nearly blue.
      const luck = rand(m.elements[12] as number, m.elements[14] as number, 9);
      const hue = GREENS[Math.floor(luck * GREENS.length)] as readonly [number, number, number];
      const bank = rise(m.elements[12] as number, m.elements[14] as number) > 0;
      paint.setRGB(...hue).multiplyScalar(bank ? 3.05 : 1.5);
      if (bank) paint.r *= 1.42;
      if (umbrella) {
        paint.r *= 1.48;
        paint.g *= 0.98;
        paint.b *= 3.55;
        // Older, taller rain trees have darker crowns.
        paint.multiplyScalar(Math.min(1, (1.38 / (m.elements[5] as number)) ** 2));
      }
      // The south shore is a cooler blue-green.
      if ((m.elements[14] as number) > 600) {
        paint.r *= 0.41;
        paint.g *= 0.86;
        paint.b *= umbrella ? 1.25 : 2.6;
      }
      mesh.setColorAt(n, paint);
    });
    mesh.computeBoundingSphere();
    mesh.name = `${name}:${key}`;
    mesh.receiveShadow = true;
    out.push(mesh);
    return mesh;
  };
  for (const [key, lists] of tiles) {
    const [i, j] = key.split(":").map(Number) as [number, number];
    const levels: Mesh[][] = [[], []];
    const home = `${Math.floor(i / BLOCK)}:${Math.floor(j / BLOCK)}`;
    const block = blocks.get(home) ?? { lists: [[], [], []], meshes: [] };
    blocks.set(home, block);
    const far: ITile["far"] = [];
    lists.forEach((list, kind) => {
      if (list.length === 0) return;
      const look = looks[kind] as { leaf: Material; still: Material };
      levels.forEach((level, d) =>
        level.push(
          put(key, shapes[kind]?.[d] as BufferGeometry, look.leaf, list, "leaves:far", kind === 2),
        ),
      );
      const all = block.lists[kind] as Matrix4[];
      far.push({ from: all.length, kind, list });
      all.push(...list);
      const stem = put(key, trunks[kind] as BufferGeometry, bark[kind] as Material, list, "trunks");
      levels[0]?.push(stem);
      levels[1]?.push(stem);
      // The simplest crown is enough for a shadow: the fuller one made one picture in eight late.
      shadeOnly(put(key, shapes[kind]?.[2] as BufferGeometry, look.still, list, "leafshade:far"));
    });
    placed.push({
      block: home,
      far,
      levels,
      shown: DETAIL.length - 1,
      x: LAND.x + (i + 0.5) * TILE,
      z: LAND.z + (j + 0.5) * TILE,
    });
  }
  for (const [key, block] of blocks)
    block.meshes = block.lists.map((list, kind) =>
      list.length === 0
        ? undefined
        : put(
            key,
            shapes[kind]?.[DETAIL.length - 1] as BufferGeometry,
            (looks[kind] as { leaf: Material }).leaf,
            list,
            "leaves:block",
            kind === 2,
          ),
    );
  for (const tile of placed) for (const mesh of tile.levels.flat()) mesh.visible = false;
  return {
    meshes: out,
    update(camera) {
      for (const tile of placed) {
        const away = Math.max(
          Math.abs(tile.x - camera.position.x) - TILE / 2,
          Math.abs(tile.z - camera.position.z) - TILE / 2,
          camera.position.y * 0.7,
        );
        const pick = DETAIL.findIndex((d) => away < d.until);
        if (pick === tile.shown) continue;
        const simplest = DETAIL.length - 1;
        // Trunks are in two levels: off first, then on.
        for (const mesh of tile.levels[tile.shown] ?? []) mesh.visible = false;
        for (const mesh of tile.levels[pick] ?? []) mesh.visible = true;
        if ((pick === simplest) !== (tile.shown === simplest))
          for (const { from, kind, list } of tile.far) {
            const mesh = blocks.get(tile.block)?.meshes[kind];
            if (mesh === undefined) continue;
            list.forEach((m, n) => mesh.setMatrixAt(from + n, pick === simplest ? m : AWAY));
            mesh.instanceMatrix.needsUpdate = true;
          }
        tile.shown = pick;
      }
    },
  };
}
/** Turns a mesh into a caster that no camera draws. */
function shadeOnly(mesh: Mesh): void {
  mesh.layers.set(VIRTUAL_SHADOW_CASTER_LAYER);
  mesh.castShadow = true;
  mesh.receiveShadow = false;
}
/** The crowns of the city's far woods, parks and streets: lumps of a few triangles, by the thousand. */
function woods(t: CityTextures): Mesh[] {
  const lump = new IcosahedronGeometry(1, 1).toNonIndexed();
  const at = lump.getAttribute("position");
  const p = V(0, 0, 0);
  const keep: number[] = [];
  for (let i = 0; i < at.count; i += 3) {
    const face = [0, 1, 2].map((k) => {
      p.fromBufferAttribute(at, i + k);
      return p.clone().multiplyScalar(0.72 + 0.46 * rand(Math.round(p.x * 50), p.y, p.z));
    });
    // Nobody looks at a crown from below out there; its foot stands on the ground.
    if (face.every((c) => c.y < -0.1)) continue;
    for (const c of face) keep.push(c.x + c.y * 0.21, Math.max(0, c.y * 0.54 + 0.36), c.z);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(keep), 3));
  // Matching positions share a normal and a tint across the seams of the triangles.
  const colors: number[] = [];
  const out: number[] = [];
  for (let i = 0; i < keep.length; i += 3) {
    p.fromArray(keep, i);
    const light = 0.32 + 1.45 * rand(p.x, p.y, p.z);
    colors.push(light, light, light);
    p.y += (light - 1) * 0.44 - 0.1;
    p.normalize();
    out.push(p.x, p.y, p.z);
  }
  g.setAttribute("normal", new BufferAttribute(new Float32Array(out), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(colors), 3));
  // So each corner is worked out once, not once for every triangle that meets there.
  const joined = mergeVertices(g);
  const look = new MeshStandardNodeMaterial({ roughness: 1, vertexColors: true });
  look.name = "Woods";
  const spot = texture(t["grime.webp"], positionWorld.xz.add(positionWorld.y).div(11)).r;
  const patch = texture(t["grime.webp"], positionWorld.xz.div(310)).r;
  const leaf = texture(t["grime.webp"], positionWorld.xz.add(positionWorld.y.mul(1.7)).div(3.8)).r;
  const green = mix(vec3(0.021, 0.047, 0.066), vec3(0.064, 0.132, 0.17), spot).mul(
    mix(float(0.08), float(2.05), leaf),
  );
  look.colorNode = green
    .mul(mix(vec3(0.8, 0.85, 0.9), vec3(1.35, 1.2, 0.9), patch))
    .mul(smoothstep(-0.45, 0.85, normalWorld.y).mul(0.58).add(0.42));
  // Eight wedges round the bay, so that what lies behind the bird costs nothing.
  const wedges = Array.from({ length: 8 }, (): Matrix4[] => []);
  for (let i = 0; i < WOODS.length; i += 4) {
    const [x, z, r, h] = WOODS.slice(i, i + 4) as [number, number, number, number];
    const turn = new Quaternion().setFromAxisAngle(V(0, 1, 0), rand(x, z) * TAU);
    // The nearest woods are seen tree by tree: there each lump is four, or it looks like a pebble.
    const near = Math.hypot(x, z) < 1900;
    for (let k = 0; k < (near ? 4 : 1); k += 1) {
      const [a, s] = [rand(x, z) * 6 + k * 1.57, near ? 0.53 + 0.19 * rand(x, z, k) : 1];
      const wide = (h > 17 ? r * 1.35 : r) * s;
      const off = near ? r * 0.69 : 0;
      wedges[Math.min(7, Math.floor((Math.atan2(z, x) / TAU + 0.5) * 8))]?.push(
        // What is more than a tree's height is the hill under it; there the crowns close.
        new Matrix4().compose(
          V(x + Math.sin(a) * off, Math.max(0, h - 15), z + Math.cos(a) * off),
          turn,
          V(
            wide,
            Math.min(h, 15) * (near ? 0.58 + 0.47 * rand(z, x, k) : 1),
            wide * (0.73 + 0.44 * rand(z, k, x)),
          ),
        ),
      );
    }
  }
  return wedges.map((list, k) => {
    const mesh = new InstancedMesh(joined, look, list.length);
    list.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.computeBoundingSphere();
    mesh.name = `woods:${k}`;
    return mesh;
  });
}
/** A street palm, 10 m tall at the origin. */
function smallPalm(to: Leaves, step: number): void {
  const [count, n] = [step === 1 ? 17 : step === 2 ? 11 : 7, step === 1 ? 4 : 2];
  const wide = step === 1 ? 0.6 : step === 2 ? 0.8 : 1.1;
  for (let k = 0; k < count; k += 1) {
    const a = k * 2.39996;
    const rise = 1.1 - (k / count) * 1.4;
    const dir = V(Math.sin(a), 0, Math.cos(a));
    const across = V(Math.cos(a), 0, -Math.sin(a));
    const at = (t: number): Vector3 =>
      V(0, 9.8 + 3.1 * (rise * 0.62 * t - (0.62 + rise * 0.22) * t * t), 0).addScaledVector(
        dir,
        3.1 * t * (1 - 0.16 * t),
      );
    for (let i = 0; i < n; i += 1) {
      const p = at(i / n);
      const along = at((i + 1) / n).sub(p);
      const normal = across.clone().cross(along).normalize();
      if (normal.y < 0) normal.negate();
      for (const s of [-1, 1])
        frond(
          to,
          p,
          along,
          across
            .clone()
            .multiplyScalar(s * wide)
            .add(V(0, -0.3, 0)),
          i / n,
          (i + 1) / n,
          s,
          normal
            .clone()
            .addScaledVector(across, s * 0.35)
            .normalize(),
          0.9,
          0.8 + i / n,
        );
    }
  }
}

export function buildTrees(b: City, t: CityTextures): ITrees {
  const rain = windy(leafMaterial(t["leaf-rain.png"], 0x7f8c4c, 0.29));
  const broad = windy(leafMaterial(t["leaf-broad.png"], 0x6c7c48, 0.35));
  broad.color.set(0x8e9896);
  const frondLook = windy(leafMaterial(t["leaf-palm.png"], 0x8fa43a, 0.3));
  const flowerLook = windy(leafMaterial(t["leaf-frangipani.png"], 0x7f9a34, 0.4));
  const meshes: Mesh[] = [];
  const fronds = new Leaves();
  const rosettes = new Leaves();
  TREES.forEach((tree, i) => {
    // By area: one mesh over all the parks was drawn into every window of the shadow map.
    b.district = tileOf("trees", tree.x, tree.z, 128);
    if (tree.kind === "palm") palm(b, fronds, tree.x, tree.z, tree.height, i, 0, tree.fan);
    else if (tree.kind === "frangipani") frangipani(b, rosettes, tree, i);
    else {
      const leaves = new Leaves();
      broadTree(b, leaves, tree, CROWNS[tree.kind], i + 1);
      meshes.push(
        leaves.mesh(tree.kind === "rain" || tree.kind === "lime" ? rain : broad, `leaves:${i}`),
      );
    }
    if (tree.kind === "palm") b.pillar(tree.x, 0, tree.z, 0.24, tree.height);
  });
  // Fallen leaves in the grass and on the walks, thickest under the big crowns.
  for (const [i, tree] of TREES.entries()) {
    if (tree.kind === "palm" || tree.kind === "frangipani") continue;
    b.district = tileOf("shrubs", tree.x, tree.z);
    for (let k = 0; k < 90; k += 1) {
      const a = rand(i, k, 71) * TAU;
      const out = tree.crown * (0.15 + 1.05 * rand(i, k, 72));
      const [x, z] = [tree.x + Math.sin(a) * out, tree.z + Math.cos(a) * out];
      if (isWater(x, z)) continue;
      const s = 0.1 + rand(i, k, 73) * 0.1;
      const y = isGrass(x, z) ? 0.02 : 0.012;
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

  meshes.push(
    fronds.mesh(frondLook, "leaves:palms"),
    rosettes.mesh(flowerLook, "leaves:frangipani"),
  );
  const still = {
    broad: leafMaterial(t["leaf-broad.png"], 0, 0.35),
    flower: leafMaterial(t["leaf-frangipani.png"], 0, 0.4),
    frond: leafMaterial(t["leaf-palm.png"], 0, 0.3),
    rain: leafMaterial(t["leaf-rain.png"], 0, 0.29),
  };
  const pairs = [
    [rain, still.rain],
    [broad, still.broad],
    [frondLook, still.frond],
    [flowerLook, still.flower],
  ] as const;
  const twins = meshes.map((mesh) =>
    stillShadow(mesh, pairs.find(([look]) => look === mesh.material)?.[1] ?? still.rain),
  );
  const street = streetTrees(
    b,
    [
      { leaf: broad, still: still.broad },
      { leaf: frondLook, still: still.frond },
      { leaf: rain, still: still.rain },
    ],
    [b.surfaces.bark.material, b.surfaces.palmBark.material, b.surfaces.bark.material],
  );
  return {
    meshes: [...meshes, ...twins, ...street.meshes, ...woods(t)],
    update: street.update,
  };
}
