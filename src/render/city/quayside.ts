// The street level of the district: Boat Quay's terrace fronts with their awnings and parasols, lamps
// along the promenades and roads, shrubs in the parks, and the crow's nest.
import { Vector3 } from "three";
import { ANCHORS, CROW_NEST, FULLERTON, MERLION, PIGEON_SPOTS } from "../../world/layout.js";
import { BUILDINGS, PAINT, QUAYS, isGrass, isRoad, isWater } from "../../world/land.js";
import { inRing } from "../../world/solids.js";
import { shopSign, shutter, windowCell } from "./atlas.js";
import { rand } from "./builder.js";
import { type City, stool, table } from "./furniture.js";
import { outward } from "./shapes.js";
import { bicycle, lamp, shrub } from "./street.js";
import { tileOf } from "./towers.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const TAU = Math.PI * 2;
type P2 = readonly [number, number];

const houses = BUILDINGS.map((h) => {
  const p = h.p.map((v) => v / 10);
  const xs = p.filter((_, i) => i % 2 === 0);
  const zs = p.filter((_, i) => i % 2 === 1);
  return {
    h,
    p,
    x0: Math.min(...xs),
    x1: Math.max(...xs),
    z0: Math.min(...zs),
    z1: Math.max(...zs),
  };
});
/** Under open sky: no building over the point. */
const open = (x: number, z: number): boolean =>
  !houses.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && inRing(o.p, x, z));
/** Away from everybody's bench, table and breakfast. */
const free = (x: number, z: number, r: number): boolean =>
  ANCHORS.every((a) => a.kind === "bed" || Math.hypot(a.x - x, a.z - z) > r) &&
  PIGEON_SPOTS.every((a) => Math.hypot(a.x - x, a.z - z) > r + 1);

const TRIM = 0xfaf6ec;
const SHUTTERS = [0x2f7d74, 0x8c3b2e, 0x2f5d8a, 0x56743a, 0xd9a441, 0x256b8f, 0xf4f1e6] as const;
const CLOTH = [0xb8352b, 0x2f6d73, 0xe9e2d0, 0x35543f, 0xd58a2c] as const;

/** The street face of a terrace house. Local frame: the wall is z = 0 and faces +Z, `w` wide. */
function shopfront(b: City, w: number, eaves: number, i: number, paint: number, id: string): void {
  const louvre = SHUTTERS[i % SHUTTERS.length] as number;
  const cloth = CLOTH[(i * 3) % CLOTH.length] as number;
  const ground = 4;
  b.face("plaster", V(-w / 2, 0, 0.04), V(w, 0, 0), V(0, eaves, 0), paint);
  // The bar inside, behind open leaves.
  b.face("plain", V(-w / 2 + 0.45, 0.02, 0.06), V(w - 0.9, 0, 0), V(0, 3, 0), 0x2a221c);
  for (const s of [-1, 1])
    b.panel("shutters", s * (w / 2 - 1), 1.5, 0.1, 1.1, 2.95, shutter(7), { flip: s > 0 });
  b.box("wood", 0, 0.02, 0.35, w - 2.6, 1.05, 0.5, { color: 0x6b4730 });
  b.box("lit", 0, 2.75, 0.12, w - 2.8, 0.05, 0.08);
  for (let k = 0; k < 7; k += 1)
    b.cylinder("glass", -w / 2 + 1.6 + k * 0.32, 1.9, 0.14, 0.04, 0.26, 6, 0x6a8a5a, 0.02);
  for (const s of [-1, 1]) {
    b.box("plaster", s * (w / 2 - 0.2), 0, 0.12, 0.4, eaves, 0.18, { color: TRIM });
    b.box("plaster", s * (w / 2 - 0.2), 0, 0.14, 0.44, 0.5, 0.24, { color: paint });
  }
  b.box("wood", 0, ground - 0.8, 0.16, w - 1, 0.72, 0.08, { color: 0x4a3626 });
  b.panel("signs", 0, ground - 0.44, 0.21, Math.min(w - 1.2, 3), 0.64, shopSign(i));
  b.box("plaster", 0, ground, 0.12, w, 0.2, 0.26, { color: TRIM });
  // The awning, striped, on two thin arms.
  const stripes = Math.max(6, Math.round(w / 0.55));
  for (let k = 0; k < stripes; k += 1) {
    const [x0, x1] = [
      -w / 2 + 0.15 + ((w - 0.3) * k) / stripes,
      -w / 2 + 0.15 + ((w - 0.3) * (k + 1)) / stripes,
    ];
    const color = k % 2 ? 0xf3eee0 : cloth;
    const [y0, y1, z1] = [2.75, 3.5, 2.3];
    b.face("plain", V(x0, y0, z1), V(x1 - x0, 0, 0), V(0, y1 - y0, -z1 + 0.15), color);
    b.face("plain", V(x1, y0 - 0.015, z1), V(x0 - x1, 0, 0), V(0, y1 - y0, -z1 + 0.15), color);
    b.face("plain", V(x0, y0 - 0.25, z1), V(x1 - x0, 0, 0), V(0, 0.25, 0), color);
    b.face("plain", V(x1, y0 - 0.25, z1 - 0.01), V(x0 - x1, 0, 0), V(0, 0.25, 0), color);
  }
  b.solid(0, 2.6, 1.7, w - 0.3, 0.32, 1.2);
  b.solid(0, 2.9, 0.75, w - 0.3, 0.42, 1);
  if (i % 4 === 1) b.perch(`awning:${id}`, 0.3, 2.98, 1.7, 0);
  const floors = Math.max(1, Math.round((eaves - ground - 0.4) / 3));
  const tall = (eaves - ground - 0.4) / floors;
  const wins = w > 5.2 ? [-w * 0.3, 0, w * 0.3] : [-w * 0.22, w * 0.22];
  for (let f = 0; f < floors; f += 1) {
    const y = ground + 0.35 + f * tall;
    for (const [k, x] of wins.entries()) {
      const [ww, wh] = [1.02, Math.min(2.1, tall - 0.85)];
      const mid = y + 0.3 + wh / 2;
      b.panel("windows", x, mid, 0.07, ww, wh, windowCell(k + i * 3 + f), { color: 0x8a8a8a });
      if (rand(i, k, f) > 0.45) {
        for (const s of [-1, 1])
          b.panel(
            "shutters",
            x + s * (ww / 2 + 0.26),
            mid,
            0.17,
            0.54,
            wh,
            [((i + k) % 4) * 256 + (s < 0 ? 8 : 132), 10, 116, 492],
            { both: true, color: louvre, yaw: -s * 0.35 },
          );
      } else b.panel("shutters", x, mid, 0.09, ww, wh, shutter((i + k) % 4), { color: louvre });
      b.box("plaster", x, y + 0.16, 0.12, ww + 0.3, 0.12, 0.22, { color: TRIM });
      b.box("plaster", x, y + 0.34 + wh, 0.1, ww + 0.24, 0.14, 0.18, { color: TRIM });
      b.tube(
        "plaster",
        Array.from({ length: 7 }, (_, n) => {
          const a = (n / 6) * Math.PI;
          return V(x - Math.cos(a) * ww * 0.55, y + 0.48 + wh + Math.sin(a) * 0.24, 0.08);
        }),
        0.05,
        5,
        TRIM,
      );
    }
    b.box("plaster", 0, y + tall - 0.1, 0.1, w, 0.12, 0.2, { color: TRIM });
  }
  for (let s = 0; s < 3; s += 1)
    b.box("plaster", 0, eaves - 0.34 + s * 0.12, 0.12 + s * 0.08, w, 0.12, 0.2 + s * 0.16, {
      color: TRIM,
    });
}

/** A square parasol over a table and four stools. */
function parasol(b: City, x: number, z: number, yaw: number, i: number): void {
  b.at(x, 0, z, yaw, () => {
    const cloth = [0xe9e2d0, 0xa8322a, 0x2d5f52][i % 3] as number;
    const [r, y0, y1] = [1.45, 2.35, 3];
    const c = [V(-r, y0, r), V(r, y0, r), V(r, y0, -r), V(-r, y0, -r)] as const;
    const top = V(0, y1, 0);
    for (let k = 0; k < 4; k += 1) {
      const [p, q] = [c[k] as Vector3, c[(k + 1) % 4] as Vector3];
      const uv = [
        [0, 0],
        [1, 0],
        [0.5, 1],
        [0.5, 1],
      ] as const;
      b.quad("plain", [p, q, top, top], uv, cloth);
      b.quad("plain", [q, p, top, top], uv, cloth);
      const low = V(0, -0.22, 0);
      b.quad("plain", [p.clone().add(low), q.clone().add(low), q, p], uv, cloth);
      b.quad("plain", [q.clone().add(low), p.clone().add(low), p, q], uv, cloth);
    }
    b.cylinder("wood", 0.75, 0, 0.75, 0.04, 2.6, 8, 0x8a6240);
    b.pillar(0.75, 0, 0.75, 0.06, 2.4);
    b.solid(0, 2.3, 0, r * 1.7, 0.45, r * 1.7);
    table(b, 0, 0, "marble", i);
    for (const [dx, dz] of [
      [-0.62, 0.05],
      [0.62, -0.05],
      [0.04, 0.64],
      [-0.04, -0.64],
    ] as const)
      stool(b, dx, dz, 0x5a3b26);
  });
}

function boatQuay(b: City): void {
  let i = 0;
  for (const { h, p, x0, z0 } of houses) {
    if (h.old !== 1 || x0 < -640 || x0 > -535 || z0 < -185 || z0 > 80) continue;
    const ring = outward(
      Array.from({ length: p.length / 2 }, (_, k) => [p[k * 2], p[k * 2 + 1]] as P2),
    );
    ring.forEach((a, k) => {
      const c = ring[(k + 1) % ring.length] as P2;
      const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (long < 3.4 || long > 9) return;
      const [nx, nz] = [-(c[1] - a[1]) / long, (c[0] - a[0]) / long];
      const [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (!open(mx + nx * 1.5, mz + nz * 1.5) || !open(mx + nx * 5, mz + nz * 5)) return;
      i += 1;
      b.district = tileOf("near", mx, mz, 128);
      b.at(mx, 0, mz, Math.atan2(nx, nz), () => shopfront(b, long, h.t, i, h.c, String(i)));
      // The riverside: parasols where there is paving in front.
      const [px, pz] = [mx + nx * 6.4, mz + nz * 6.4];
      const clear = [0, 1.6, -1.6].every(
        (d) =>
          !isRoad(px + nz * d, pz - nx * d) &&
          !isWater(px + nx * 1.8 + nz * d, pz + nz * 1.8 - nx * d),
      );
      if (clear && i % 3 !== 0 && open(px, pz) && free(px, pz, 4.5))
        parasol(b, px, pz, Math.atan2(nx, nz), i);
      else if (i % 7 === 3)
        bicycle(b, mx + nx * 0.9, 0, mz + nz * 0.9, Math.atan2(nx, nz), SHUTTERS[i % 7] as number);
    });
  }
}

/** The dark dining sheds that stand shoulder to shoulder on the river's edge of Boat Quay. */
function sheds(b: City): void {
  let i = 0;
  for (const line of QUAYS)
    for (const [x, z, dx, dz] of along(line, 5.6)) {
      if (x < -640 || x > -470 || z < -170 || z > 90) continue;
      // The land lies on the side away from (dz, -dx).
      const at = (d: number, s = 0): P2 => [x - dz * d + dx * s, z + dx * d + dz * s];
      const [px, pz] = at(2.6);
      const clear = [-2.4, 0, 2.4].every((s) =>
        [0.6, 2.6, 4.6].every((d) => {
          const [qx, qz] = at(d, s);
          return open(qx, qz) && !isRoad(qx, qz) && !isWater(qx, qz) && !isGrass(qx, qz);
        }),
      );
      // Only where the terrace houses stand behind.
      const houses = [12, 17, 22].some((d) => !open(...at(d)));
      if (!clear || !free(px, pz, 5) || !houses) continue;
      i += 1;
      b.district = tileOf("near", px, pz, 128);
      const roof = [0x3a3432, 0x4b2f33, 0x2f3331, 0x57504a][i % 4] as number;
      b.at(px, 0, pz, Math.atan2(-dz, dx), () => {
        b.box("metal", 0, 2.85, 0, 5.5, 0.12, 3.7, { color: roof });
        b.box("plain", 0, 2.45, 1.86, 5.4, 0.42, 0.06, { color: roof });
        for (const sx of [-2.6, 2.6])
          for (const sz of [-1.7, 1.7])
            b.box("metal", sx, 0, sz, 0.1, 2.85, 0.1, { color: 0x2b2b2b });
        // A rail and planters on the water's side.
        b.box("metal", 0, 0.95, -1.8, 5.5, 0.07, 0.07, { color: 0x2f2f2f });
        b.box("plain", 0, 0, -1.8, 5.2, 0.5, 0.3, { color: 0x4f4640 });
        b.solid(0, 2.8, 0, 5.5, 0.2, 3.7);
        for (const tx of [-1.5, 1.2]) {
          table(b, tx, 0, "hawker", i);
          for (const s of [-0.75, 0.75]) stool(b, tx + s, 0.1, 0x3a2a20);
        }
        shrub(b, i % 2 ? -1.6 : 1.4, 0.4, -1.8, 0.7, 0x7f8f58, i);
        if (i % 5 === 0) b.perch(`shed:${i}`, 0, 2.98, 0.4, 0);
      });
    }
}

/** Points every `step` metres along a line x, z, x, z ... with the direction there. */
function* along(
  line: readonly number[],
  step: number,
): Generator<readonly [number, number, number, number]> {
  let next = step / 2;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, cx, cz] = line.slice(i, i + 4) as [number, number, number, number];
    const long = Math.hypot(cx - ax, cz - az);
    for (; next < long; next += step)
      yield [
        ax + ((cx - ax) * next) / long,
        az + ((cz - az) * next) / long,
        (cx - ax) / long,
        (cz - az) / long,
      ];
    next -= long;
  }
}
const inTown = (x: number, z: number): boolean => x > -660 && x < 1300 && z > -640 && z < 900;

function lamps(b: City): void {
  let n = 0;
  const taken: P2[] = [];
  const put = (x: number, z: number, yaw: number, height: number): void => {
    if (!inTown(x, z) || isWater(x, z) || isRoad(x, z) || !open(x, z) || !free(x, z, 2.2)) return;
    // No lamp post before the Merlion's face.
    if (Math.hypot(x - MERLION.x, z - MERLION.z) < 16) return;
    if (taken.some((t) => Math.hypot(t[0] - x, t[1] - z) < 14)) return;
    if (
      FULLERTON.fronts.some(
        (f) => x > f.x && x < f.x + 12 && z > f.from - 4 && z < f.from + f.bay * f.bays + 4,
      )
    )
      return;
    taken.push([x, z]);
    n += 1;
    b.district = tileOf("near", x, z);
    lamp(b, x, z, yaw, height, n % 9 === 0 ? `streetlamp:${n}` : undefined);
  };
  for (const q of QUAYS)
    for (const [x, z, dx, dz] of along(q, 27))
      for (const s of [1, -1])
        if (!isWater(x - dz * 3.2 * s, z + dx * 3.2 * s) && isWater(x + dz * 2 * s, z - dx * 2 * s))
          put(x - dz * 3.2 * s, z + dx * 3.2 * s, Math.atan2(-dz * s, dx * s) + Math.PI, 4.4);
  for (const way of PAINT)
    for (const [x, z, dx, dz] of along(way.p, 36)) {
      const off = (way.l * 3.3) / 2 + 1.3;
      put(x - dz * off, z + dx * off, Math.atan2(dz, -dx), 8.5);
    }
}

function planting(b: City): void {
  // Beds in the parks nearest to the roost, and round the feet of the supertrees.
  const beds: [number, number, number, number, number][] = [
    [-40, 14, 26, 90, 1],
    [-150, -200, 55, 190, 2],
    [-215, -70, 30, 60, 3],
    [1050, 535, 75, 330, 4],
    [-345, 340, 26, 50, 5],
  ];
  for (const [cx, cz, r, count, seed] of beds)
    for (let i = 0; i < count; i += 1) {
      const a = rand(i, seed, 1) * TAU;
      const d = Math.sqrt(rand(i, seed, 2)) * r;
      const [x, z] = [cx + Math.sin(a) * d, cz + Math.cos(a) * d];
      if (!isGrass(x, z, 0.5) || !free(x, z, 3) || !open(x, z)) continue;
      b.district = tileOf("shrubs", x, z);
      const color = [0xffffff, 0xd9ecb4, 0xf0b0a0, 0xe9d27a, 0xc8dca0][
        Math.floor(rand(i, seed, 3) * 5)
      ] as number;
      shrub(b, x, 0, z, 0.7 + rand(i, seed, 4) * 0.7, color, i);
    }
}

function crowNest(b: City): void {
  b.district = tileOf("trees", CROW_NEST.x, CROW_NEST.z, 128);
  const { x, y, z } = CROW_NEST;
  for (let i = 0; i < 70; i += 1) {
    const a = rand(i, 7) * TAU;
    const r = 0.2 + rand(i, 8) * 0.14;
    const h = y - 0.22 + rand(i, 9) * 0.24;
    const tilt = (rand(i, 10) - 0.5) * 0.12;
    b.bar(
      "bark",
      V(x + Math.cos(a - 0.7) * r, h - tilt, z + Math.sin(a - 0.7) * r),
      V(x + Math.cos(a + 0.7) * r, h + tilt, z + Math.sin(a + 0.7) * r),
      0.007,
      0xb89a78,
      4,
    );
  }
  b.lathe(
    "bark",
    x,
    z,
    [
      [0, y - 0.24],
      [0.24, y - 0.16],
      [0.32, y],
      [0.3, y],
      [0.2, y - 0.12],
      [0, y - 0.14],
    ],
    12,
    0x8f755a,
  );
  b.perch("crow-nest", x, y, z, 0, "The crow's nest");
}

export function buildQuayside(b: City): void {
  boatQuay(b);
  sheds(b);
  lamps(b);
  planting(b);
  crowNest(b);
}
