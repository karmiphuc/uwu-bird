// Everything people sit, lie or eat on. Sizes are the ones `AnchorKind` promises in layout.ts.
import { Vector3 } from "three";
import { ANCHORS, type IAnchor } from "../../world/layout.js";
import { type Builder, rand } from "./builder.js";
import type { SurfaceKey } from "./materials.js";

export type City = Builder<SurfaceKey>;
const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);

/** Seat 0.45 m high, 1.7 m wide, backrest 0.28 m behind the hips. */
export function bench(b: City, id: string): void {
  for (let i = 0; i < 4; i += 1)
    b.box("planks", 0, 0.41, 0.2 - i * 0.125, 1.7, 0.04, 0.108, { color: 0xd9b88c });
  for (let i = 0; i < 3; i += 1)
    b.box("planks", 0, 0.56 + i * 0.125, -0.29 - i * 0.02, 1.7, 0.1, 0.035, { color: 0xd9b88c });
  for (const x of [-0.72, 0.72]) {
    b.box("metal", x, 0.37, -0.02, 0.06, 0.04, 0.5, { color: 0x2c3532 });
    b.box("metal", x, -0.15, 0.17, 0.06, 0.54, 0.06, { color: 0x2c3532 });
    b.box("metal", x, -0.15, -0.25, 0.06, 0.54, 0.06, { color: 0x2c3532 });
    b.tube(
      "metal",
      [V(x, 0.38, -0.25), V(x, 0.62, -0.31), V(x, 0.92, -0.36)],
      0.024,
      6,
      0x2c3532,
      true,
    );
    b.tube(
      "metal",
      [
        V(x * 1.12, 0.4, 0.2),
        V(x * 1.12, 0.66, 0.2),
        V(x * 1.12, 0.68, -0.1),
        V(x * 1.12, 0.66, -0.32),
      ],
      0.02,
      6,
      0x2c3532,
    );
  }
  b.solid(0, 0, 0, 1.7, 0.45, 0.5);
  b.solid(0, 0.45, -0.31, 1.7, 0.47, 0.1);
  b.perch(`bench:${id}`, 0.55, 0.92, -0.33, 0);
}

export function stool(b: City, x: number, z: number, color: number): void {
  b.cylinder("gloss", x, 0.405, z, 0.165, 0.045, 22, color);
  b.lathe(
    "gloss",
    x,
    z,
    [
      [0.17, -0.02],
      [0.16, 0.03],
      [0.115, 0.14],
      [0.1, 0.21],
      [0.108, 0.3],
      [0.135, 0.405],
    ],
    20,
    color,
  );
}

const DISHES = [
  [0xe4bd74, 0xb5642c, 0x6f9a3f],
  [0xf0e6cf, 0xd8a25c, 0x7fae4b],
  [0xc7742c, 0xe9d9a0, 0xc23a24],
  [0x9b5427, 0xf2ead6, 0x5f8f3c],
  [0xefe7d2, 0xe08a4a, 0xc23a24],
] as const;
/** One plate or bowl with food on it. */
export function dish(b: City, x: number, y: number, z: number, kind: number): void {
  const [base, main, green] = DISHES[kind % DISHES.length] ?? DISHES[0];
  const bowl = kind % 3 === 2;
  const plateColour = [0xf4f1e8, 0xf08a3c, 0x9fd3c7][kind % 3] as number;
  b.lathe(
    "gloss",
    x,
    z,
    bowl
      ? [
          [0.045, y],
          [0.08, y + 0.03],
          [0.1, y + 0.065],
          [0.094, y + 0.065],
          [0.07, y + 0.03],
        ]
      : [
          [0.07, y],
          [0.12, y + 0.018],
          [0.128, y + 0.022],
          [0.1, y + 0.012],
          [0, y + 0.0121],
        ],
    14,
    plateColour,
  );
  const top = y + (bowl ? 0.045 : 0.012);
  b.lathe(
    "gloss",
    x,
    z,
    [
      [0.085, top],
      [0.06, top + (bowl ? 0.006 : 0.024)],
      [0, top + (bowl ? 0.008 : 0.034)],
    ],
    10,
    base,
  );
  for (let i = 0; i < 7; i += 1) {
    const a = i * 2.4 + kind;
    const r = 0.02 + 0.007 * i;
    b.box("gloss", x + Math.cos(a) * r, top + 0.012, z + Math.sin(a) * r, 0.034, 0.016, 0.018, {
      color: i % 3 === 2 ? green : main,
      yaw: a * 1.7,
    });
  }
}
/** A brown tray with two dishes, a drink and chopsticks. */
export function tray(b: City, x: number, y: number, z: number, yaw: number, kind: number): void {
  b.at(x, y, z, yaw, () => {
    b.box("gloss", 0, 0, 0, 0.42, 0.012, 0.3, { color: 0x7a4a2c });
    for (const [px, pz, sx, sz] of [
      [0, 0.148, 0.42, 0.012],
      [0, -0.148, 0.42, 0.012],
      [0.208, 0, 0.012, 0.3],
      [-0.208, 0, 0.012, 0.3],
    ] as const)
      b.box("gloss", px, 0.01, pz, sx, 0.014, sz, { color: 0x6a3d23 });
    dish(b, -0.08, 0.013, 0.01, kind);
    b.lathe(
      "gloss",
      0.13,
      0.05,
      [
        [0.026, 0.013],
        [0.035, 0.11],
        [0.031, 0.11],
        [0.028, 0.095],
        [0, 0.096],
      ],
      10,
      [0xe7c9a0, 0x6b3416, 0xd9e6d0][kind % 3],
    );
    b.box("wood", 0.12, 0.014, -0.07, 0.012, 0.008, 0.2, { color: 0xcaa26a, yaw: 0.2 });
    b.box("wood", 0.15, 0.014, -0.07, 0.012, 0.008, 0.2, { color: 0xcaa26a, yaw: 0.12 });
  });
}

/** Round table, top at 0.74 m. */
export function table(
  b: City,
  x: number,
  z: number,
  look: "stone" | "marble" | "hawker",
  seed = 0,
): void {
  const top = { hawker: 0xf3efe2, marble: 0xeceae4, stone: 0xc9c3b6 }[look];
  const r = look === "marble" ? 0.38 : 0.44;
  b.lathe(
    look === "stone" ? "concrete" : "gloss",
    x,
    z,
    [
      [r - 0.02, 0.69],
      [r, 0.7],
      [r, 0.735],
      [r - 0.01, 0.74],
      [0, 0.7401],
    ],
    36,
    top,
  );
  b.lathe(
    look === "stone" ? "concrete" : "gloss",
    x,
    z,
    [
      [0, 0.689],
      [r - 0.02, 0.69],
    ],
    24,
    top,
  );
  if (look === "hawker")
    b.lathe(
      "gloss",
      x,
      z,
      [
        [r + 0.001, 0.7],
        [r + 0.006, 0.718],
        [r + 0.001, 0.736],
      ],
      36,
      0xd0492e,
    );
  b.lathe(
    look === "stone" ? "concrete" : "metal",
    x,
    z,
    look === "stone"
      ? [
          [0.2, -0.1],
          [0.17, 0.3],
          [0.2, 0.69],
        ]
      : [
          [0.24, -0.02],
          [0.22, 0.03],
          [0.045, 0.06],
          [0.04, 0.69],
        ],
    20,
    look === "stone" ? 0xb8b1a2 : 0x3a3a38,
  );
  b.solid(x, 0.6, z, r * 1.5, 0.14, r * 1.5);
  b.pillar(x, 0, z, 0.2, 0.7);
  if (look === "hawker" || look === "marble") {
    tray(b, x - 0.17, 0.741, z + 0.02, 1.57 + rand(seed) * 0.3, Math.floor(rand(seed, 1) * 15));
    if (rand(seed, 2) > 0.35) dish(b, x + 0.2, 0.741, z - 0.12, Math.floor(rand(seed, 3) * 15));
    b.cylinder("gloss", x + 0.05, 0.741, z + 0.3, 0.032, 0.09, 10, 0xc93a26);
    b.box("gloss", x + 0.16, 0.741, z + 0.24, 0.12, 0.07, 0.07, { color: 0xf5f3ee, yaw: 0.5 });
  }
}

function bed(b: City, id: string): void {
  const linen =
    {
      "sleep-1": 0x9fb8c9,
      "sleep-2": 0xd9b7a6,
      "sleep-3": 0xaac0a0,
      "sleep-4": 0xc9b6d3,
      "sleep-5": 0xd8c58f,
      "sleep-6": 0x93b3ad,
    }[id] ?? 0xc9d2da;
  // Origin: the floor under the middle, head toward -Z.
  b.box("wood", 0, 0.08, 0, 1.24, 0.2, 2.04, { color: 0xb98d62 });
  for (const x of [-0.56, 0.56])
    for (const z of [-0.95, 0.95]) b.box("wood", x, 0, z, 0.07, 0.1, 0.07, { color: 0x8a6443 });
  b.box("wood", 0, 0.1, -1.04, 1.28, 0.95, 0.06, { color: 0xb98d62 });
  b.box("plain", 0, 0.28, 0, 1.18, 0.27, 1.98, { color: linen });
  // Woven stripes along the sheet, and a folded blanket at the foot.
  for (let i = 0; i < 7; i += 1)
    b.box("plain", -0.51 + i * 0.17, 0.5495, 0.02, 0.028, 0.002, 1.92, {
      color: 0xf0ebdf,
      skip: "y",
    });
  b.box("plain", 0.1, 0.26, 1, 1.1, 0.26, 0.03, { color: 0xf0ebdf });
  // Pillow: a soft cushion, not a box.
  // Two shells that meet in a seam, fat in the middle, hollowed where the head lies.
  const puff = (u: number, v: number, top: boolean): Vector3 => {
    const edge = (1 - Math.abs(u) ** 3.2) * (1 - Math.abs(v) ** 3.2);
    const hollow = top ? 0.03 * Math.exp(-(u * u * 5 + v * v * 6)) : 0;
    return V(
      u * 0.33 * (1 - 0.05 * v * v),
      0.605 + (top ? 0.085 : -0.05) * Math.max(0, edge) ** 0.55 - hollow,
      -0.72 + v * 0.2 * (1 - 0.07 * u * u),
    );
  };
  const n = 10;
  for (const top of [true, false])
    for (let i = 0; i < n; i += 1)
      for (let j = 0; j < n; j += 1) {
        const at = (di: number, dj: number): Vector3 =>
          puff(((i + di) / n) * 2 - 1, ((j + dj) / n) * 2 - 1, top);
        const slope = (di: number, dj: number): Vector3 => {
          const [u, v] = [((i + di) / n) * 2 - 1, ((j + dj) / n) * 2 - 1];
          const m = puff(u, v + 0.06, top)
            .sub(puff(u, v - 0.06, top))
            .cross(puff(u + 0.06, v, top).sub(puff(u - 0.06, v, top)))
            .normalize();
          return top ? m : m.negate();
        };
        type Corner = readonly [number, number];
        const ring: readonly [Corner, Corner, Corner, Corner] = top
          ? [
              [0, 1],
              [1, 1],
              [1, 0],
              [0, 0],
            ]
          : [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ];
        const [c0, c1, c2, c3] = ring;
        b.quad(
          "plain",
          [at(...c0), at(...c1), at(...c2), at(...c3)],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0xe4e1d8,
          [slope(...c0), slope(...c1), slope(...c2), slope(...c3)],
        );
      }
  // Bolster at the wall side.
  b.at(0.48, 0.63, 0.1, 0, () =>
    b.tube("plain", [V(0, 0, -0.5), V(0, 0, 0.5)], 0.085, 14, 0x7f9db3, true),
  );
}

function mat(b: City, id: string): void {
  const picnic = id === "lovers-3";
  const colours = picnic ? [0xd8483b, 0xf6efe2] : [0x3d7f86, 0x3d7f86];
  if (!picnic) {
    b.box("plain", 0, 0.004, 0, 0.7, 0.014, 1.75, {
      color: { "zen-1": 0x7a4f9a, "zen-2": 0x3d7f86, "zen-3": 0xc0567a }[id] ?? 0x3d7f86,
    });
    b.cylinder("gloss", 0.55, 0, 0.5, 0.036, 0.24, 10, 0x4aa3c7);
    return;
  }
  for (let i = 0; i < 9; i += 1)
    for (let j = 0; j < 8; j += 1)
      b.box("plain", -0.8 + i * 0.2, 0.004, -0.7 + j * 0.2, 0.2, 0.012, 0.2, {
        color: (i + j) % 2 ? colours[0] : i % 2 ? 0xe99a90 : colours[1],
        skip: "y",
      });
  // The basket and what came out of it, off to the side of the couple.
  b.box("wood", 1.15, 0, 0.15, 0.42, 0.24, 0.3, { color: 0xb98a52, yaw: 0.3 });
  b.tube(
    "wood",
    [V(0.98, 0.22, 0.15), V(1.02, 0.42, 0.15), V(1.28, 0.42, 0.15), V(1.32, 0.22, 0.15)],
    0.016,
    6,
    0x9c7140,
  );
  dish(b, 0.55, 0.018, 0.52, 1);
  dish(b, 0.28, 0.018, 0.6, 3);
  b.cylinder("gloss", 0.72, 0.016, 0.3, 0.036, 0.2, 10, 0x3f7f4b, 0.03);
}

/** Tables wait at both seats' shared centre, so each pair builds one. */
export function furnish(b: City, district: (a: IAnchor) => string): void {
  const tables = new Set<string>();
  for (const a of ANCHORS) {
    b.district = district(a);
    b.at(a.x, a.y, a.z, a.yaw, () => {
      if (a.kind === "bench") bench(b, a.id);
      if (a.kind === "bed") bed(b, a.id);
      if (a.kind === "mat") mat(b, a.id);
      if (a.kind === "stool") {
        const stone = !a.id.startsWith("hawker");
        stool(b, 0, 0, stone ? 0xb9b2a4 : 0xd0492e);
        const [x, , z] = b.world(0, 0, 0.62);
        const key = `${x.toFixed(2)}:${z.toFixed(2)}`;
        if (tables.has(key)) return;
        tables.add(key);
        table(b, 0, 0.62, stone ? "stone" : "hawker", x * 3 + z);
        if (a.id.startsWith("chess")) {
          for (let i = 0; i < 8; i += 1)
            for (let j = 0; j < 8; j += 1) {
              b.box("gloss", -0.175 + i * 0.05, 0.741, 0.445 + j * 0.05, 0.05, 0.003, 0.05, {
                color: (i + j) % 2 ? 0x5a3a24 : 0xe9d8b4,
                skip: "yxXzZ",
              });
              if (rand(i, j, 5) > 0.68)
                b.cylinder(
                  "gloss",
                  -0.175 + i * 0.05,
                  0.744,
                  0.445 + j * 0.05,
                  0.018,
                  0.014,
                  10,
                  (i + j) % 3 ? 0xb8281e : 0x1f1f1f,
                );
            }
        }
        if (a.id.startsWith("study")) {
          b.box("plain", 0, 0.741, 0.5, 0.42, 0.022, 0.29, { color: 0xfbfaf4 });
          b.box("plain", 0.27, 0.741, 0.72, 0.2, 0.07, 0.27, { color: 0x2f6f9f, yaw: 0.2 });
          b.box("plain", 0.27, 0.811, 0.72, 0.19, 0.05, 0.26, { color: 0xd28a2f, yaw: 0.05 });
          b.cylinder("gloss", -0.28, 0.741, 0.66, 0.036, 0.13, 10, 0x35454f);
        }
      }
    });
  }
}
