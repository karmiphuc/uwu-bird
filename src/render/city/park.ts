// The green: playground, pavilion, lamps, signs, hedges; and the gardens west of it with the
// supertrees, their skyway and the glass conservatory.
import { MathUtils, Vector3 } from "three";
import { CROW_NEST, DOME, PLAYGROUND, SUPERTREES } from "../../world/layout.js";
import { plate } from "./atlas.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import { isLawn } from "./ground.js";
import { bicycle, lamp } from "./street.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const LEAF = [0, 0, 1024, 1024] as const;
const TAU = Math.PI * 2;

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

function playground(b: City): void {
  const { x, z, radius } = PLAYGROUND;
  b.at(x, 0, z, 0.35, () => {
    b.lathe(
      "plain",
      0,
      0,
      [
        [radius, -0.1],
        [radius, 0.01],
        [0, 0.0101],
      ],
      48,
      0xb5523a,
    );
    b.lathe(
      "plain",
      0,
      0,
      [
        [radius + 0.16, -0.1],
        [radius + 0.16, 0.05],
        [radius, 0.05],
        [radius, -0.05],
      ],
      48,
      0xd8d2c4,
    );
    for (const [cx, cz, r, c] of [
      [-3, 3, 2.2, 0x3f8c8a],
      [4, -3, 2.6, 0xe0b24a],
      [2.6, 4.6, 1.4, 0x5b9e57],
    ] as const)
      b.lathe(
        "plain",
        cx,
        cz,
        [
          [r, 0.0105],
          [0, 0.016],
        ],
        32,
        c,
      );
    // Slide tower.
    for (const px of [-1, 1])
      for (const pz of [-1, 1]) {
        b.cylinder("gloss", px * 0.75 - 2, -0.1, pz * 0.75 - 2, 0.06, 3.2, 10, 0x2f6fb0);
        b.pillar(px * 0.75 - 2, 0, pz * 0.75 - 2, 0.08, 3.1);
      }
    b.box("planks", -2, 1.45, -2, 1.6, 0.08, 1.6);
    b.solid(-2, 1.45, -2, 1.6, 0.08, 1.6);
    const roof = 3.1;
    for (let k = 0; k < 4; k += 1)
      b.at(-2, roof, -2, (k * Math.PI) / 2, () =>
        b.quad(
          "gloss",
          [V(-1.05, 0, 1.05), V(1.05, 0, 1.05), V(0, 0.95, 0), V(0, 0.95, 0)],
          [
            [0, 0],
            [1, 0],
            [0.5, 1],
            [0.5, 1],
          ],
          0xd9402f,
          Array(4).fill(V(0, 0.74, 0.67)),
        ),
      );
    b.solid(-2, roof, -2, 1.6, 0.6, 1.6);
    b.perch("slide-tower", -2, roof + 0.95, -2, 0, "Playground tower");
    for (const dz of [-0.78, 0.78])
      for (const h of [1.95, 2.3])
        b.bar("gloss", V(-2.75, h, -2 + dz), V(-1.25, h, -2 + dz), 0.028, 0xe8b93a);
    const slide = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8;
      return V(-1.2 + t * 3, 1.5 - 1.3 * MathUtils.smoothstep(t, 0, 1), -2);
    });
    for (let i = 0; i < 8; i += 1) {
      const p = slide[i] as Vector3;
      const q = slide[i + 1] as Vector3;
      for (const [z0, z1, up] of [
        [0.3, -0.3, 0],
        [0.34, 0.3, 0.2],
        [-0.3, -0.34, 0.2],
      ] as const)
        b.quad(
          "gloss",
          [
            V(p.x, p.y + up, p.z + z0),
            V(q.x, q.y + up, q.z + z0),
            V(q.x, q.y + up, q.z + z1),
            V(p.x, p.y + up, p.z + z1),
          ],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0xf0b429,
        );
      for (const s of [-1, 1]) {
        const o = s * 0.34;
        const low = [
          V(p.x, p.y - 0.05, p.z + o),
          V(q.x, q.y - 0.05, q.z + o),
          V(q.x, q.y + 0.2, q.z + o),
          V(p.x, p.y + 0.2, p.z + o),
        ] as const;
        b.quad(
          "gloss",
          s > 0 ? low : [low[1], low[0], low[3], low[2]],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0xf0b429,
        );
        const inner = [
          V(p.x, p.y, p.z + s * 0.3),
          V(q.x, q.y, q.z + s * 0.3),
          V(q.x, q.y + 0.2, q.z + s * 0.3),
          V(p.x, p.y + 0.2, p.z + s * 0.3),
        ] as const;
        b.quad(
          "gloss",
          s < 0 ? inner : [inner[1], inner[0], inner[3], inner[2]],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0xf0b429,
        );
      }
    }
    for (let k = 0; k < 5; k += 1)
      b.bar(
        "gloss",
        V(-3.2 + k * 0.1, 0.25 + k * 0.28, -2.3),
        V(-3.2 + k * 0.1, 0.25 + k * 0.28, -1.7),
        0.026,
        0x3f9e62,
      );
    for (const dz of [-0.3, 0.3])
      b.bar("gloss", V(-3.32, -0.05, -2 + dz), V(-2.72, 1.62, -2 + dz), 0.03, 0x3f9e62);
    // Swings.
    b.bar("gloss", V(1.4, 2.4, 2.6), V(5, 2.4, 2.6), 0.05, 0x2f6fb0, 10);
    for (const sx of [1.4, 5])
      for (const dz of [-0.8, 0.8])
        b.bar("gloss", V(sx, 2.4, 2.6), V(sx, -0.1, 2.6 + dz), 0.045, 0x2f6fb0, 8);
    for (const sx of [2.5, 3.9]) {
      for (const dx of [-0.22, 0.22])
        b.bar("metal", V(sx + dx, 2.4, 2.6), V(sx + dx, 0.5, 2.66), 0.008, 0x999999, 4);
      b.box("gloss", sx, 0.46, 2.66, 0.5, 0.035, 0.2, { color: 0x23272a });
    }
    b.solid(3.2, 2.35, 2.6, 3.7, 0.1, 0.1);
    for (const sx of [1.4, 5]) b.solid(sx, 0, 2.6, 0.1, 2.35, 0.5);
    b.perch("swing-bar", 3.2, 2.45, 2.6, 0);
    // Spring riders.
    for (const [sx, sz, c] of [
      [5.4, -4.4, 0xe0563a],
      [3.4, -5.4, 0x3a9bb5],
    ] as const) {
      b.cylinder("metal", sx, 0, sz, 0.09, 0.35, 10, 0x444444);
      b.at(sx, 0.62, sz, 0.6, () => {
        b.tube(
          "gloss",
          [V(0, -0.1, -0.42), V(0, 0, -0.2), V(0, 0.02, 0.15), V(0, 0.22, 0.36), V(0, 0.34, 0.5)],
          (t) => 0.1 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.25)),
          12,
          c,
          true,
        );
        b.bar("steel", V(-0.22, 0.3, 0.24), V(0.22, 0.3, 0.24), 0.016);
        for (const ex of [-0.07, 0.07]) b.ball("gloss", ex, 0.42, 0.46, 0.026, 0x111111, 1, 8);
      });
    }
  });
}

/** A six-sided shelter with a clay roof. */
function pavilion(b: City): void {
  const [x, z] = [-12, 24];
  b.at(x, 0, z, 0, () => {
    b.lathe(
      "concrete",
      0,
      0,
      [
        [4.3, -0.2],
        [4.3, 0.16],
        [4.1, 0.16],
        [0, 0.161],
      ],
      6,
      0xcfc8ba,
    );
    const at = (a: number, r: number, y: number): Vector3 => V(Math.sin(a) * r, y, Math.cos(a) * r);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU;
      const next = ((k + 1) / 6) * TAU;
      const p = at(a, 3.5, 0);
      b.box("wood", p.x, 0.1, p.z, 0.22, 3, 0.22, { color: 0x7d4d30, yaw: a });
      b.pillar(p.x, 0, p.z, 0.16, 3.1);
      b.bar("wood", at(a, 3.5, 3), at(next, 3.5, 3), 0.1, 0x7d4d30);
      b.bar("wood", at(a, 4.5, 2.92), at(a, 0, 4.95), 0.07, 0x7d4d30);
      const [q0, q1, top] = [at(a, 4.7, 2.95), at(next, 4.7, 2.95), V(0, 5.05, 0)];
      const n = V(0, 0, 0)
        .subVectors(q1, q0)
        .cross(V(0, 0, 0).subVectors(top, q0))
        .normalize();
      b.quad(
        "roof",
        [q0, q1, top, top],
        [
          [k * 0.4, 0],
          [k * 0.4 + 1.8, 0],
          [k * 0.4 + 0.9, 1.9],
          [k * 0.4 + 0.9, 1.9],
        ],
        0xffffff,
        Array(4).fill(n),
      );
      const under = n.clone().negate();
      b.quad(
        "wood",
        [q1.clone().setY(2.92), q0.clone().setY(2.92), V(0, 5, 0), V(0, 5, 0)],
        [
          [0, 0],
          [3, 0],
          [1.5, 3],
          [1.5, 3],
        ],
        0xc79f73,
        Array(4).fill(under),
      );
      if (k === 0) continue;
      for (const h of [0.45, 0.9]) b.bar("wood", at(a, 3.4, h), at(next, 3.4, h), 0.045, 0x7d4d30);
    }
    b.ball("roof", 0, 5.16, 0, 0.18, 0xd8a080);
    b.solid(0, 0, 0, 7.4, 0.16, 7.4);
    b.solid(0, 2.92, 0, 7.6, 0.6, 7.6);
    b.solid(0, 3.52, 0, 5, 0.7, 5);
    b.solid(0, 4.2, 0, 2.2, 0.75, 2.2);
    b.perch("pavilion", 0, 5.34, 0, 0, "Pavilion finial");
  });
}

function signpost(
  b: City,
  x: number,
  z: number,
  yaw: number,
  which: number,
  perch?: string,
  name?: string,
): void {
  b.at(x, 0, z, yaw, () => {
    b.cylinder("metal", 0, -0.2, 0, 0.035, 2.3, 8, 0x66706c);
    b.box("metal", 0, 1.3, 0.045, 0.72, 0.72, 0.02, { color: 0xb5bab6 });
    b.panel("signs", 0, 1.66, 0.057, 0.7, 0.7, plate(which));
    b.pillar(0, 0, 0, 0.05, 2.1);
    if (perch !== undefined) b.perch(perch, 0, 2.11, 0, 0, name);
  });
}

export function buildGreen(b: City): void {
  b.district = "green";
  playground(b);
  pavilion(b);
  const lamps: [number, number, number][] = [
    [-20, -33, 1],
    [-9, -16.5, 0.6],
    [6.4, 4, -1.5],
    [0, 20, 1.5],
    [-5.4, 38, 1.5],
    [26, -9.5, 0],
    [44, 1, 3.1],
    [-36, -5, 3.1],
    [-46.5, 14, 1.5],
    [33, -44, 2],
    [26, 16.6, 3.1],
  ];
  for (const [i, [x, z, yaw]] of lamps.entries())
    lamp(b, x, z, yaw, 4.2, i % 2 ? undefined : `parklamp:${i}`);
  signpost(b, 58.8, -19, -Math.PI / 2, 3, "no-feeding-sign", "The 'do not feed the birds' sign");
  signpost(b, 12, -44, 0.3, 4, "no-ball-sign");
  signpost(b, -23, -52, 0.2, 5, "park-sign");
  signpost(b, 3.4, 57, 0, 5);
  for (const [x, z] of [
    [-15.6, -31.5],
    [5.6, 9.2],
    [31, 1],
    [-7.5, 45],
  ] as const) {
    b.cylinder("gloss", x, -0.1, z, 0.25, 0.95, 14, 0x2f6b46, 0.28);
    b.cylinder("gloss", x, 0.85, z, 0.29, 0.06, 14, 0x24303a);
    b.pillar(x, 0, z, 0.29, 0.91);
  }
  // Hedges along the walks and flower beds near the void decks: planted only where there is lawn.
  b.district = "shrubs";
  const flower = [0xffffff, 0xd9f0b0, 0xffd6e0, 0xe9ffd0];
  for (let i = 0; i < 170; i += 1) {
    const x = -52 + i * 0.66;
    if (isLawn(x, -54.8, 0.4))
      shrub(b, x, LOW, -54.8, 0.95, flower[Math.floor(i / 14) % 4] as number, i);
  }
  for (let i = 0; i < 330; i += 1) {
    const x = -56 + rand(i, 1) * 112;
    const z = -52 + rand(i, 2) * 108;
    // Near a walk but off it.
    if (!isLawn(x, z, 0.55) || isLawn(x, z, 1.9)) continue;
    if (
      Math.hypot(x + 14, z - 9) < 2.4 ||
      Math.hypot(x - 10, z + 22) < 2.4 ||
      Math.hypot(x - 30, z - 6) < 2.4
    )
      continue;
    shrub(b, x, LOW, z, 0.55 + rand(i, 3) * 0.6, flower[i % 4] as number, i);
  }
  // The crow's nest: a rough bowl of sticks in the big tree's crown.
  b.district = "green";
  for (let i = 0; i < 70; i += 1) {
    const a = rand(i, 7) * TAU;
    const r = 0.2 + rand(i, 8) * 0.14;
    const y = CROW_NEST.y - 0.22 + rand(i, 9) * 0.24;
    const tilt = (rand(i, 10) - 0.5) * 0.12;
    b.bar(
      "bark",
      V(CROW_NEST.x + Math.cos(a - 0.7) * r, y - tilt, CROW_NEST.z + Math.sin(a - 0.7) * r),
      V(CROW_NEST.x + Math.cos(a + 0.7) * r, y + tilt, CROW_NEST.z + Math.sin(a + 0.7) * r),
      0.007,
      0xb89a78,
      4,
    );
  }
  b.lathe(
    "bark",
    CROW_NEST.x,
    CROW_NEST.z,
    [
      [0, CROW_NEST.y - 0.24],
      [0.24, CROW_NEST.y - 0.16],
      [0.32, CROW_NEST.y],
    ],
    12,
    0x8f755a,
  );
  b.lathe(
    "bark",
    CROW_NEST.x,
    CROW_NEST.z,
    [
      [0.3, CROW_NEST.y],
      [0.2, CROW_NEST.y - 0.12],
      [0, CROW_NEST.y - 0.14],
    ],
    12,
    0x8f755a,
  );
  b.perch("crow-nest", CROW_NEST.x, CROW_NEST.y, CROW_NEST.z, 0, "The crow's nest");
}
const LOW = -0.06;

function supertree(b: City, t: { x: number; z: number; height: number }, i: number): void {
  const h = t.height;
  const r = h * 0.055;
  const crown = h * 0.36;
  b.at(t.x, 0, t.z, i, () => {
    b.lathe(
      "concrete",
      0,
      0,
      [
        [r * 1.5, -0.3],
        [r * 1.15, h * 0.12],
        [r * 0.85, h * 0.45],
        [r * 0.95, h * 0.72],
        [r * 1.3, h * 0.82],
      ],
      18,
      0x8d8579,
    );
    b.pillar(0, 0, 0, r * 1.5, h * 0.82);
    // Living skin: bromeliads and ferns in bands of green, wine and pink.
    const skin = [0xb9d98a, 0xe08aa8, 0x9ed0a0, 0xc77a6a, 0xd9e08a];
    const sprays = Math.round(h * 13);
    for (let k = 0; k < sprays; k += 1) {
      const a = k * 2.39996;
      const y = 0.3 + rand(k, i, 1) * h * 0.72;
      const at = r * (1.4 - 0.5 * Math.min(1, y / (h * 0.45)));
      const s = 1.1 + rand(k, i, 2) * 1.1;
      b.panel(
        "broadLeaf",
        Math.sin(a) * (at + s * 0.12),
        y + s * 0.25,
        Math.cos(a) * (at + s * 0.12),
        s,
        s,
        LEAF,
        {
          color: skin[Math.floor(rand(Math.floor(y / 2.2), Math.floor(a), i) * 5)],
          yaw: a + (rand(k, i, 3) - 0.5) * 1.6,
        },
      );
    }
    // Steel branches: they rise with the trunk, then open like a funnel; two families cross.
    const steel = [0x9c5a86, 0x8d4f7c, 0xa8688f][i % 3] as number;
    const ribs = 28;
    const rib = (u: number, twist: number, k: number): Vector3 => {
      const open = u ** 2.6;
      const a = (k / ribs) * TAU + twist * u;
      const rr = r * 1.25 + (crown - r * 1.25) * open;
      return V(Math.sin(a) * rr, h * (0.42 + 0.58 * u ** 0.72), Math.cos(a) * rr);
    };
    for (let k = 0; k < ribs; k += 1)
      for (const twist of [-0.5, 0.5])
        b.tube(
          "metal",
          Array.from({ length: 9 }, (_, n) => rib(n / 8, twist, k)),
          (u) => 0.11 * (1 - 0.6 * u) + h * 0.0006,
          5,
          steel,
        );
    for (const u of [0.62, 0.8, 0.92, 1])
      b.tube(
        "metal",
        Array.from({ length: 41 }, (_, n) => {
          const p = rib(u, 0, 0);
          const a = (n / 40) * TAU;
          const rr = Math.hypot(p.x, p.z);
          return V(Math.sin(a) * rr, p.y, Math.cos(a) * rr);
        }),
        0.06,
        5,
        steel,
      );
    // A round deck hangs in the funnel, planted at its rim.
    const deck = crown * 0.42;
    b.lathe(
      "metal",
      0,
      0,
      [
        [0, h * 0.925],
        [deck * 0.8, h * 0.93],
        [deck, h * 0.95],
        [deck, h * 0.965],
        [0, h * 0.966],
      ],
      28,
      0xd8d2c6,
    );
    for (let k = 0; k < 14; k += 1)
      b.panel(
        "broadLeaf",
        Math.sin(k * 0.449) * deck * 0.86,
        h * 0.966 + 0.4,
        Math.cos(k * 0.449) * deck * 0.86,
        1.1,
        1,
        LEAF,
        { yaw: k * 0.449 },
      );
    b.solid(0, h * 0.925, 0, deck * 1.6, h * 0.041, deck * 1.6);
    b.perch(
      `supertree:${i}`,
      0,
      h * 0.97,
      0,
      0,
      i === 0 ? "Crown of the tallest supertree" : undefined,
    );
    b.perch(`supertree-rim:${i}`, 0, h + 0.06, crown * 0.998, 0);
  });
}

function dome(b: City): void {
  const { x, z, radiusX, radiusZ, height } = DOME;
  const at = (a: number, e: number, grow = 1): Vector3 => {
    const c = Math.cos(e) * grow;
    return V(
      x + Math.sin(a) * radiusX * c,
      Math.sin(e) * height * grow,
      z + Math.cos(a) * radiusZ * c,
    );
  };
  const normal = (p: Vector3): Vector3 =>
    V((p.x - x) / radiusX ** 2, p.y / height ** 2, (p.z - z) / radiusZ ** 2).normalize();
  const around = 48;
  const rise = 12;
  for (let i = 0; i < around; i += 1)
    for (let j = 0; j < rise; j += 1) {
      const a0 = (i / around) * TAU;
      const a1 = ((i + 1) / around) * TAU;
      const e0 = (j / rise) * (Math.PI / 2);
      const e1 = ((j + 1) / rise) * (Math.PI / 2);
      const q = [at(a0, e0), at(a1, e0), at(a1, e1), at(a0, e1)] as const;
      // Panes sit a touch differently, so the sky breaks up in them the way it does on real glazing.
      const lean = V(rand(i, j) - 0.5, rand(i, j, 1) - 0.5, rand(i, j, 2) - 0.5).multiplyScalar(
        0.05,
      );
      const shade = [0xb7d2cb, 0x9dbdb4, 0xcfe2dc, 0x86a79b][Math.floor(rand(i, j, 4) * 4)];
      b.quad(
        "glass",
        q,
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        shade,
        q.map((p) => normal(p).add(lean).normalize()),
      );
    }
  for (let i = 0; i < 24; i += 1)
    b.tube(
      "metal",
      Array.from({ length: 13 }, (_, j) => at((i / 24) * TAU, (j / 12) * (Math.PI / 2), 1.012)),
      0.13,
      6,
      0xe6e6e0,
    );
  for (let j = 0; j < rise; j += 1)
    b.tube(
      "metal",
      Array.from({ length: 49 }, (_, i) => at((i / 48) * TAU, (j / rise) * (Math.PI / 2), 1.006)),
      0.055,
      5,
      0xe6e6e0,
    );
  b.lathe(
    "concrete",
    x,
    z,
    [
      [radiusX + 0.8, -0.3],
      [radiusX + 0.8, 0.5],
      [radiusX - 0.5, 0.5],
    ],
    48,
    0xd8d2c4,
    radiusZ / radiusX,
  );
  for (let j = 0; j < 6; j += 1) {
    const y0 = (j / 6) * height;
    const c = Math.sqrt(1 - ((j + 0.45) / 6) ** 2);
    for (let k = -3; k <= 3; k += 1) {
      const half = (radiusX * c) / 7;
      const cx = k * half * 2;
      const deep =
        radiusZ * c * Math.sqrt(Math.max(0.05, 1 - (Math.max(0, Math.abs(k) - 0.3) / 3.6) ** 2));
      b.solid(x + cx, y0, z, half * 2, height / 6, deep * 2);
    }
  }
  b.lathe(
    "metal",
    x,
    z,
    [
      [1.3, height * 1.012 - 0.1],
      [0.9, height * 1.012 + 0.14],
      [0, height * 1.012 + 0.2],
    ],
    20,
    0xe6e6e0,
  );
  b.perch("dome-top", x, height * 1.012 + 0.2, z, 0, "Top of the glass dome");
}

export function buildGardens(b: City): void {
  b.district = "gardens";
  SUPERTREES.forEach((t, i) => supertree(b, t, i));
  dome(b);
  // The skyway hangs in an arc between two supertrees.
  const [from, to] = [SUPERTREES[0], SUPERTREES[4]];
  const y = 17;
  const walk = Array.from({ length: 25 }, (_, n) => {
    const t = n / 24;
    const bow = Math.sin(t * Math.PI) * 9;
    return V(from.x + (to.x - from.x) * t + bow, y, from.z + (to.z - from.z) * t + bow);
  });
  for (let i = 0; i < 24; i += 1) {
    const p = walk[i] as Vector3;
    const q = walk[i + 1] as Vector3;
    const mid = V((p.x + q.x) / 2, y, (p.z + q.z) / 2);
    const yaw = Math.atan2(-(q.z - p.z), q.x - p.x);
    const len = p.distanceTo(q) + 0.12;
    b.box("metal", mid.x, y - 0.22, mid.z, len, 0.22, 1.7, { color: 0xe2b53c, yaw });
    b.solid(mid.x, y - 0.22, mid.z, len, 0.22, 1.7);
    b.at(mid.x, y, mid.z, yaw, () => {
      for (const s of [-0.82, 0.82]) {
        b.bar("steel", V(-len / 2, 1.05, s), V(len / 2, 1.05, s), 0.03, 0xffffff, 5);
        for (let k = 0; k < 5; k += 1)
          b.bar(
            "steel",
            V(-len / 2 + (k * len) / 5, 0, s),
            V(-len / 2 + (k * len) / 5, 1.05, s),
            0.012,
            0xffffff,
            4,
          );
      }
      if (i === 12) b.perch("skyway", 0, 1.08, 0.82, 0, "Skyway between the supertrees");
    });
  }
  for (const [i, [x, z]] of (
    [
      [-72, -10],
      [-91, -17.5],
      [-98, 12],
      [-87, 35],
      [-122, -2],
      [-148, 22],
    ] as const
  ).entries())
    lamp(b, x, z, i, 4.2, i % 2 ? `gardenlamp:${i}` : undefined);
  bicycle(b, -68.5, 0, 20, 2.1, 0x2f6fb0);
  b.district = "shrubs";
  for (let i = 0; i < 260; i += 1) {
    const x = -160 + rand(i, 21) * 100;
    const z = -48 + rand(i, 22) * 105;
    if (
      !isLawn(x, z, 0.6) ||
      isLawn(x, z, 2.6) ||
      ((x - DOME.x) / 28) ** 2 + ((z - DOME.z) / 17) ** 2 < 1
    )
      continue;
    shrub(
      b,
      x,
      LOW,
      z,
      0.7 + rand(i, 23) * 0.8,
      [0xffffff, 0xffc2d4, 0xe5ffb8, 0xf7d0ff][i % 4] as number,
      i,
    );
  }
  for (let i = 0; i < 90; i += 1) {
    const a = (i / 90) * TAU;
    const [x, z] = [DOME.x + Math.sin(a) * 28, DOME.z + Math.cos(a) * 17];
    if (isLawn(x, z, 0.4)) shrub(b, x, LOW, z, 1.1, i % 3 ? 0xffffff : 0xffc2d4, i + 500);
  }
}
