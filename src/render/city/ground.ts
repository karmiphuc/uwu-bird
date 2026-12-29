// The ground: one lawn with holes cut for roads and floors, curved paths, kerbs. Everything people
// stand on is level with y = 0; the lawn lies 4 cm lower, so nothing shares a plane and flickers.
import { CatmullRomCurve3, Vector3 } from "three";
import { BLOCKS, HAWKER, PLAYGROUND } from "../../world/layout.js";
import type { City } from "./furniture.js";
import type { SurfaceKey } from "./materials.js";
import { CARPARK } from "./roadside.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
export const LAWN_Y = -0.04;

export interface IArea {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}
const area = (minX: number, maxX: number, minZ: number, maxZ: number): IArea => ({
  minX,
  maxX,
  minZ,
  maxZ,
});
const ROADS: readonly IArea[] = [area(-600, 600, -65.5, -58.5), area(114, 121, -58.5, 60)];
const PAVED: readonly IArea[] = [
  area(-600, 600, -58.5, -56.3),
  area(-600, 600, -67.7, -65.5),
  area(62, 111.8, -8.5, 60),
  area(-600, 600, 60, 80),
  area(111.8, 114, -56.3, 60),
];
/** Where nothing green grows, besides the paths. */
const BARE: readonly IArea[] = [
  area(CARPARK.minX - 0.2, CARPARK.maxX + 0.2, CARPARK.minZ - 0.2, -67.7),
  ...ROADS,
  ...PAVED,
  area(HAWKER.minX - 0.4, HAWKER.maxX + 0.4, HAWKER.minZ - 0.4, HAWKER.maxZ + 0.6),
  ...BLOCKS.map((b) => {
    const [hx, hz] = b.axis === "x" ? [b.length / 2 + 1.2, 7.1] : [7.1, b.length / 2 + 1.2];
    return area(b.x - hx, b.x + hx, b.z - hz, b.z + hz);
  }),
];

/** Walks through the green and the gardens: points on the centre line, and the width. */
const PATHS: readonly { width: number; points: readonly (readonly [number, number])[] }[] = [
  {
    width: 2.6,
    points: [
      [-28, -56.4],
      [-24, -44],
      [-15, -28],
      [-3, -14],
      [3, 0],
      [4, 14],
      [-2, 26],
      [-3, 44],
      [0, 60.2],
    ],
  },
  {
    width: 2.4,
    points: [
      [-60, -3],
      [-46, -6],
      [-26, -8],
      [-3, -14],
      [18, -7],
      [36, -1],
      [52, -5],
      [62.2, -4],
    ],
  },
  {
    width: 2.2,
    points: [
      [43, -56.4],
      [42, -46],
      [40, -38],
      [30, -19],
      [18, -7],
    ],
  },
  {
    width: 2,
    points: [
      [4, 14],
      [20, 14],
      [33, 6],
      [36, -1],
    ],
  },
  {
    width: 2,
    points: [
      [-46, -6],
      [-44, 10],
      [-40, 24],
      [-22, 31],
      [-2, 26],
    ],
  },
  {
    width: 3,
    points: [
      [-60, -3],
      [-76, -6],
      [-94, -14],
      [-104, 2],
      [-98, 22],
      [-82, 36],
      [-70, 48],
      [-66, 60.2],
    ],
  },
  {
    width: 2.4,
    points: [
      [-104, 2],
      [-130, -8],
      [-150, 6],
      [-158, 34],
      [-150, 60.2],
    ],
  },
];
const curves = PATHS.map((p) => {
  const curve = new CatmullRomCurve3(
    p.points.map(([x, z]) => V(x, 0, z)),
    false,
    "centripetal",
  );
  return { points: curve.getSpacedPoints(Math.ceil(curve.getLength() / 1.1)), width: p.width };
});

/** True where grass and shrubs may grow. */
export function isLawn(x: number, z: number, margin = 0): boolean {
  if (z > 60 || Math.hypot(x - PLAYGROUND.x, z - PLAYGROUND.z) < PLAYGROUND.radius + margin)
    return false;
  // The pavilion's floor.
  if (Math.hypot(x + 12, z - 24) < 4.6 + margin) return false;
  for (const a of BARE)
    if (x > a.minX - margin && x < a.maxX + margin && z > a.minZ - margin && z < a.maxZ + margin)
      return false;
  for (const c of curves) {
    const reach = c.width / 2 + 0.1 + margin;
    for (const p of c.points)
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < reach * reach + 0.3) return false;
  }
  return true;
}

function slab(b: City, key: SurfaceKey, a: IArea, y: number, color = 0xffffff, turn = false): void {
  b.face(
    key,
    V(a.minX, y, a.maxZ),
    V(a.maxX - a.minX, 0, 0),
    V(0, 0, a.minZ - a.maxZ),
    color,
    turn,
  );
}
/** What is left of `whole` once every hole is cut out of it. */
function subtract(whole: IArea, holes: readonly IArea[]): IArea[] {
  let parts = [whole];
  for (const h of holes)
    parts = parts.flatMap((p) => {
      if (h.minX >= p.maxX || h.maxX <= p.minX || h.minZ >= p.maxZ || h.maxZ <= p.minZ) return [p];
      const z0 = Math.max(p.minZ, h.minZ);
      const z1 = Math.min(p.maxZ, h.maxZ);
      return [
        area(p.minX, p.maxX, p.minZ, z0),
        area(p.minX, p.maxX, z1, p.maxZ),
        area(p.minX, Math.max(p.minX, h.minX), z0, z1),
        area(Math.min(p.maxX, h.maxX), p.maxX, z0, z1),
      ].filter((r) => r.maxX - r.minX > 0.01 && r.maxZ - r.minZ > 0.01);
    });
  return parts;
}

function ribbon(
  b: City,
  key: SurfaceKey,
  points: readonly Vector3[],
  from: number,
  to: number,
  y: number,
  color: number,
): void {
  const t = b.surfaces[key].tile;
  const side = (i: number, off: number): Vector3 => {
    const a = points[Math.max(0, i - 1)] as Vector3;
    const c = points[Math.min(points.length - 1, i + 1)] as Vector3;
    const p = points[i] as Vector3;
    const len = Math.hypot(c.x - a.x, c.z - a.z);
    return V(p.x + ((c.z - a.z) / len) * off, y, p.z - ((c.x - a.x) / len) * off);
  };
  for (let i = 0; i < points.length - 1; i += 1) {
    const q = [side(i, to), side(i, from), side(i + 1, from), side(i + 1, to)] as const;
    b.quad(
      key,
      q,
      q.map((p) => [p.x / t, -p.z / t] as const),
      color,
    );
  }
}

export function buildGround(b: City): void {
  b.district = "ground";
  for (const part of subtract(area(-600, 600, -520, 80), [...ROADS, ...PAVED]))
    slab(b, "grassGround", part, LAWN_Y);
  // Land out to where the haze takes it, or the sea shows behind the void decks.
  for (const far of [
    area(-3600, 3600, -3600, -520),
    area(-3600, -600, -520, 80),
    area(600, 3600, -520, 80),
  ])
    slab(b, "grassGround", far, LAWN_Y);
  for (const r of ROADS) slab(b, "asphalt", r, -0.12);
  for (const [i, p] of PAVED.entries())
    slab(b, "paving", p, 0, [0xd9d2c4, 0xd9d2c4, 0xe3d6c2, 0xe6dccb, 0xd9d2c4][i], i === 2);
  // A darker granite strip down the shophouse street, set a hair above the paving.
  slab(b, "paving", area(83.4, 92.6, 4, 58), 0.006, 0xa9a59d);
  for (const x of [83.3, 92.7])
    b.box("concrete", x, -0.05, 31, 0.2, 0.062, 54, { color: 0x8f8a80 });
  // Kerbs and road paint.
  for (const [z, x0, x1] of [
    [-58.55, -600, 114],
    [-58.55, 121, 600],
    [-65.45, -600, 600],
  ] as const)
    b.box("concrete", (x0 + x1) / 2, -0.2, z, x1 - x0, 0.205, 0.16, { color: 0xc4beb1 });
  for (const x of [114.05, 120.95])
    b.box("concrete", x, -0.2, 0.75, 0.16, 0.205, 118.3, { color: 0xc4beb1 });
  for (let x = -300; x < 300; x += 6)
    slab(b, "plain", area(x, x + 2.6, -62.06, -61.94), -0.112, 0xe9e6da);
  for (let z = -54; z < 58; z += 6)
    slab(b, "plain", area(117.44, 117.56, z, z + 2.6), -0.112, 0xe9e6da);
  for (const z of [-65.1, -58.9])
    for (const dz of [0, 0.2])
      slab(
        b,
        "plain",
        area(-300, 113, z - 0.05 + (z < -62 ? dz : -dz), z + 0.05 + (z < -62 ? dz : -dz)),
        -0.112,
        0xe2b93c,
      );
  for (let i = 0; i < 8; i += 1)
    slab(b, "plain", area(-29.6, -25.6, -65.2 + i * 0.86, -64.75 + i * 0.86), -0.11, 0xf0eee4);
  for (const c of curves) {
    const w = c.width / 2;
    ribbon(b, "paving", c.points, -w, w, 0, 0xddd0ba);
    ribbon(b, "concrete", c.points, -w - 0.12, -w, 0.004, 0xb7b0a3);
    ribbon(b, "concrete", c.points, w, w + 0.12, 0.004, 0xb7b0a3);
  }
  // Seawall down into the bay.
  b.face("stone", V(-3600, -4, 80), V(7200, 0, 0), V(0, 4, 0), 0xb9b0a0);
}
