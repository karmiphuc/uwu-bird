// What stands on every street: lamps, bicycles, shrubs, and the shape of a car.
import { Vector3 } from "three";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const TAU = Math.PI * 2;
const LEAF = [0, 0, 1024, 1024] as const;

export function bicycle(
  b: City,
  x: number,
  y: number,
  z: number,
  yaw: number,
  color: number,
): void {
  b.at(x, y, z, yaw, () => {
    for (const wx of [-0.52, 0.52]) {
      const rim = (a: number, r: number): Vector3 =>
        V(wx + Math.cos(a) * r, 0.34 + Math.sin(a) * r, 0);
      b.tube(
        "gloss",
        Array.from({ length: 21 }, (_, n) => rim((n / 20) * Math.PI * 2, 0.32)),
        0.017,
        5,
        0x1d1d1d,
      );
      for (let s = 0; s < 8; s += 1)
        b.bar("steel", V(wx, 0.34, 0), rim(s * 0.785, 0.31), 0.003, 0xffffff, 3);
    }
    const frame: [Vector3, Vector3][] = [
      [V(-0.52, 0.34, 0), V(-0.18, 0.72, 0)],
      [V(-0.52, 0.34, 0), V(-0.05, 0.32, 0)],
      [V(-0.05, 0.32, 0), V(-0.2, 0.86, 0)],
      [V(-0.05, 0.32, 0), V(0.38, 0.74, 0)],
      [V(-0.18, 0.74, 0), V(0.38, 0.78, 0)],
      [V(0.36, 0.94, 0), V(0.52, 0.34, 0)],
    ];
    for (const [p, q] of frame) b.bar("gloss", p, q, 0.018, color);
    b.bar("steel", V(0.34, 0.96, -0.27), V(0.34, 0.96, 0.27), 0.013);
    b.box("gloss", -0.21, 0.86, 0, 0.24, 0.05, 0.14, { color: 0x2a211c });
    b.box("metal", 0.62, 0.7, 0, 0.26, 0.2, 0.32, { color: 0xb8b8b0 });
  });
}

/** A street lamp whose arm reaches toward local +Z. */
export function lamp(
  b: City,
  x: number,
  z: number,
  yaw = 0,
  height = 4.6,
  perch?: string,
  name?: string,
): void {
  b.at(x, 0, z, yaw, () => {
    const dark = 0x9ea3a2;
    b.lathe(
      "metal",
      0,
      0,
      [
        [0.17, -0.2],
        [0.15, 0.3],
        [0.075, 0.42],
        [0.055, height],
      ],
      10,
      dark,
    );
    b.tube(
      "metal",
      [
        V(0, height - 0.05, 0),
        V(0, height + 0.25, 0.12),
        V(0, height + 0.3, 0.55),
        V(0, height + 0.24, 0.8),
      ],
      0.035,
      8,
      dark,
    );
    b.box("metal", 0, height + 0.16, 0.95, 0.2, 0.09, 0.5, { color: dark });
    b.box("gloss", 0, height + 0.145, 0.95, 0.15, 0.016, 0.42, { color: 0xfff4da });
    b.pillar(0, 0, 0, 0.1, height + 0.2);
    if (perch !== undefined) b.perch(perch, 0, height + 0.26, 0.95, 0, name);
  });
}

/** A shrub: a few upright sprays leaning outward. */
export function shrub(
  b: City,
  x: number,
  y: number,
  z: number,
  size: number,
  color: number,
  seed: number,
): void {
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * TAU + seed;
    const s = size * (0.8 + rand(seed, k) * 0.45);
    b.panel(
      "broadLeaf",
      x + Math.cos(a) * size * 0.16,
      y + s * 0.44,
      z + Math.sin(a) * size * 0.16,
      s,
      s,
      LEAF,
      { color, yaw: a * 1.3 },
    );
  }
}

/** Small flowers all over a shrub. */
export function blossoms(
  b: City,
  x: number,
  y: number,
  z: number,
  size: number,
  color: number,
  seed: number,
  count = 16,
  petal = 0.08,
): void {
  for (let k = 0; k < count; k += 1) {
    const [a, e] = [rand(seed, k, 6) * TAU, rand(seed, k, 7) * 1.35];
    const at = V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    const c = V(x, y + size * 0.42, z).addScaledVector(at, size * 0.5);
    const u = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(petal);
    const v = at.clone().cross(u).normalize().multiplyScalar(-petal);
    b.quad(
      "plain",
      [
        c.clone().sub(u).sub(v),
        c.clone().add(u).sub(v),
        c.clone().add(u).add(v),
        c.clone().sub(u).add(v),
      ],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      color,
      [at, at, at, at],
    );
  }
}

/** Stations from boot to bumper: z, half width, belt line, top, half width of the top. */
export type Station = readonly [number, number, number, number, number];
export const SEDAN: readonly Station[] = [
  [-2.16, 0.7, 0.72, 0.76, 0.6],
  [-2.1, 0.82, 0.88, 0.94, 0.72],
  [-1.62, 0.87, 0.94, 1.02, 0.77],
  [-0.95, 0.88, 0.95, 1.41, 0.6],
  [-0.2, 0.88, 0.94, 1.47, 0.62],
  [0.42, 0.88, 0.92, 1.43, 0.6],
  [1.18, 0.88, 0.9, 0.99, 0.77],
  [1.78, 0.86, 0.8, 0.87, 0.74],
  [2.08, 0.79, 0.66, 0.72, 0.66],
  [2.17, 0.68, 0.5, 0.55, 0.56],
];
export const HATCH: readonly Station[] = [
  [-1.86, 0.72, 0.8, 0.86, 0.62],
  [-1.8, 0.82, 0.96, 1.06, 0.72],
  [-1.5, 0.85, 0.98, 1.5, 0.62],
  [-0.8, 0.86, 0.97, 1.56, 0.63],
  [-0.1, 0.86, 0.96, 1.57, 0.63],
  [0.5, 0.86, 0.95, 1.5, 0.61],
  [1.2, 0.85, 0.93, 1.02, 0.74],
  [1.62, 0.82, 0.8, 0.88, 0.7],
  [1.86, 0.74, 0.64, 0.7, 0.62],
  [1.93, 0.64, 0.48, 0.53, 0.52],
];

export function car(
  b: City,
  x: number,
  z: number,
  yaw: number,
  paint: number,
  shape: readonly Station[],
  taxi: boolean,
): void {
  const roof0 = shape.findIndex((s) => s[3] > 1.3);
  const roof1 = roof0 + shape.filter((s) => s[3] > 1.3).length - 1;
  b.at(x, 0, z, yaw, () => {
    /** One side's outline at a station, from the sill to the middle of the top. */
    const row = (s: Station): Vector3[] => {
      const [d, w, belt, top, wr] = s;
      const low = Math.min(0.3, belt - 0.15);
      return [
        V(w * 0.9, 0.2, d),
        V(w, low, d),
        V(w * 1.015, (low + belt) / 2, d),
        V(w * 0.985, belt, d),
        V(wr, top - 0.045, d),
        V(wr * 0.84, top - 0.005, d),
        V(0, top + 0.02, d),
      ];
    };
    const rows = shape.map(row);
    const normal = (i: number, j: number): Vector3 => {
      const at = (p: number, q: number): Vector3 =>
        rows[Math.max(0, Math.min(rows.length - 1, p))]?.[Math.max(0, Math.min(6, q))] as Vector3;
      const n = at(i, j + 1)
        .clone()
        .sub(at(i, j - 1))
        .cross(
          at(i + 1, j)
            .clone()
            .sub(at(i - 1, j)),
        );
      if (j === 6) n.x = 0;
      return n.normalize();
    };
    const out = (i: number, j: number): Vector3 => {
      const n = normal(i, j);
      const p = rows[i]?.[j] as Vector3;
      return n.dot(V(p.x, p.y - 0.6, p.z * 0.1)) < 0 ? n.negate() : n;
    };
    const uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const;
    for (let i = 0; i < rows.length - 1; i += 1)
      for (let j = 0; j < 6; j += 1) {
        const cabin = i >= roof0 && i < roof1;
        const screen = i === roof0 - 1 || i === roof1;
        const glazed = (j === 3 && cabin) || (j >= 4 && screen);
        const p = [rows[i]?.[j], rows[i + 1]?.[j], rows[i + 1]?.[j + 1], rows[i]?.[j + 1]] as [
          Vector3,
          Vector3,
          Vector3,
          Vector3,
        ];
        const n = [out(i, j), out(i + 1, j), out(i + 1, j + 1), out(i, j + 1)] as const;
        for (const s of [1, -1]) {
          const q = p.map((v) => V(v.x * s, v.y, v.z)) as [Vector3, Vector3, Vector3, Vector3];
          const m = n.map((v) => V(v.x * s, v.y, v.z)) as [Vector3, Vector3, Vector3, Vector3];
          const face = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0]));
          const flip = face.dot(m[0]) < 0;
          const order = flip ? [1, 0, 3, 2] : [0, 1, 2, 3];
          b.quad(
            glazed ? "glass" : "gloss",
            order.map((k) => q[k]) as unknown as typeof q,
            uv,
            glazed ? 0x8fa3a6 : paint,
            order.map((k) => m[k]) as unknown as typeof m,
          );
        }
      }
    const [tail, nose] = [shape[0] as Station, shape.at(-1) as Station];
    // Pillar between the doors, bumpers, lamps, plates, mirrors.
    for (const s of [1, -1]) {
      b.bar("gloss", V(s * 0.89, 0.93, -0.22), V(s * 0.635, 1.45, -0.22), 0.035, 0x22262a, 4);
      b.box("gloss", s * 0.98, 0.93, 0.92, 0.17, 0.12, 0.1, { color: paint });
      b.box("gloss", s * 0.55, 0.56, nose[0] - 0.09, 0.3, 0.12, 0.14, { color: 0xf4f7f8 });
      b.box("gloss", s * 0.6, 0.68, tail[0] + 0.04, 0.24, 0.14, 0.1, { color: 0xb01c1c });
      b.box("gloss", s * 0.9, 0.74, -0.45, 0.02, 0.025, 0.16, { color: 0xd8dcdc });
    }
    b.box("plain", 0, 0.2, nose[0] - 0.06, 1.15, 0.2, 0.14, { color: 0x24282a });
    b.box("plain", 0, 0.2, tail[0] + 0.05, 1.25, 0.16, 0.12, { color: 0x24282a });
    for (const d of [nose[0] + 0.012, tail[0] - 0.012])
      b.box("plain", 0, 0.46, d, 0.46, 0.11, 0.012, { color: 0x15181a });
    b.box("plain", 0, 0.18, 0, 1.5, 0.12, 3.4, { color: 0x15181a });
    for (const s of [1, -1])
      for (const d of [-1.28, 1.32]) {
        b.tube("plain", [V(s * 0.68, 0.31, d), V(s * 0.895, 0.31, d)], 0.315, 18, 0x1a1c1d, true);
        b.tube("steel", [V(s * 0.89, 0.31, d), V(s * 0.902, 0.31, d)], 0.2, 14, 0xc4c9ca, true);
      }
    if (taxi) b.box("lit", 0, 1.49, -0.1, 0.62, 0.15, 0.18, { color: 0xbfe8c0 });
    b.solid(0, 0, 0, 1.8, 1, shape === SEDAN ? 4.3 : 3.8);
    b.solid(0, 1, -0.2, 1.3, 0.47, 1.6);
  });
}
