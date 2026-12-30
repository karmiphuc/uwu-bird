// The street level of the district: Boat Quay's terrace fronts with their awnings and parasols, lamps
// along the promenades and roads, shrubs in the parks, and the crow's nest.
import { Vector3 } from "three";
import { ANCHORS, CROW_NEST, FULLERTON, MERLION, PIGEON_SPOTS, WATER } from "../../world/layout.js";
import { BUILDINGS, PAINT, QUAYS, isGrass, isRoad, isWater, rise } from "../../world/land.js";
import { inRing } from "../../world/solids.js";
import { laundry, shopSign, shutter, windowCell } from "./atlas.js";
import { rand } from "./builder.js";
import { type City, stool, table } from "./furniture.js";
import { flat } from "./logos.js";
import { housePaint } from "./looks.js";
import { mix, outward, skin } from "./shapes.js";
import { HATCH, SEDAN, bicycle, blossoms, car, lamp, shrub } from "./street.js";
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

const TRIM = 0xd3cfc3;
const SHUTTERS = [0x7da88f, 0x6e3b34, 0xdcd8cb, 0x8fb894, 0x4a6a62, 0xe9e6db, 0x7a8f96] as const;
const CLOTH = [0x3a2a2c, 0x2c3638, 0x4a2c30, 0x343638, 0x2b3a55] as const;

/** The street face of a terrace house. Local frame: the wall is z = 0 and faces +Z, `w` wide. */
function shopfront(
  b: City,
  w: number,
  eaves: number,
  i: number,
  paint: number,
  id: string,
  louvre = SHUTTERS[i % SHUTTERS.length] as number,
  trim = TRIM,
): void {
  const cloth = CLOTH[(i * 3) % CLOTH.length] as number;
  const bend = eaves === 5.5 || eaves === 8.5;
  const ground = eaves === 5.5 ? 3.2 : 4;
  b.face("plaster", V(-w / 2, 0, 0.04), V(w, 0, 0), V(0, eaves, 0), paint);
  // The bar inside, behind open leaves.
  b.face(
    "plain",
    V(-w / 2 + 0.45, 0.02, 0.08),
    V(w - 0.9, 0, 0),
    V(0, 3, 0),
    bend ? 0x948574 : 0x2a221c,
  );
  for (const s of [-1, 1])
    b.panel("shutters", s * (w / 2 - 1), 1.5, 0.12, 1.1, 2.95, shutter(7), { flip: s > 0 });
  b.box("wood", 0, 0.02, 0.35, w - 2.6, 1.05, 0.5, { color: 0x6b4730 });
  b.box("lit", 0, 2.75, 0.12, w - 2.8, 0.05, 0.08);
  for (let k = 0; k < 7; k += 1)
    b.cylinder("glass", -w / 2 + 1.6 + k * 0.32, 1.9, 0.14, 0.04, 0.26, 6, 0x6a8a5a, 0.02);
  for (const s of [-1, 1]) {
    b.box("plaster", s * (w / 2 - 0.2), 0, 0.12, 0.4, eaves, 0.18, { color: trim });
    b.box("plaster", s * (w / 2 - 0.2), 0, 0.14, 0.44, 0.5, 0.24, { color: paint });
  }
  b.box("wood", 0, ground - 0.8, 0.16, w - 1, 0.72, 0.08, { color: 0x4a3626 });
  // Use only the blank upper-left corner inside the painted border.
  const [u, v] = shopSign(i);
  b.panel("signs", 0, ground - 0.44, 0.24, Math.min(w - 1.2, 3), 0.64, [u + 40, v + 26, 72, 14]);
  b.box("plaster", 0, ground, 0.12, w, 0.2, 0.26, { color: trim });
  if (!bend) {
    const width = w - 0.3;
    b.face("plain", V(-width / 2, 2.75, 2.3), V(width, 0, 0), V(0, 0.75, -2.15), cloth);
    b.face("plain", V(width / 2, 2.71, 2.3), V(-width, 0, 0), V(0, 0.75, -2.15), cloth);
    b.box("plain", 0, 2.5, 2.28, width, 0.25, 0.04, { color: cloth });
    b.solid(0, 2.6, 1.7, width, 0.32, 1.2);
    b.solid(0, 2.9, 0.75, width, 0.42, 1);
    if (i % 4 === 1) b.perch(`awning:${id}`, 0.3, 2.98, 1.7, 0);
  }
  const floors = eaves >= 9.5 ? 2 : 1;
  const tall = (eaves - ground - 0.4) / floors;
  const wins = w > 5.2 ? [-w * 0.3, 0, w * 0.3] : [-w * 0.22, w * 0.22];
  for (let f = 0; f < floors; f += 1) {
    const y = ground + 0.35 + f * tall;
    for (const [k, x] of wins.entries()) {
      const [ww, wh] = [1.02, Math.min(2.1, tall - 0.85)];
      const mid = y + 0.3 + wh / 2;
      b.face(
        "plaster",
        V(x - ww / 2 - 0.07, mid - wh / 2 - 0.07, 0.08),
        V(ww + 0.14, 0, 0),
        V(0, wh + 0.14, 0),
        trim,
      );
      b.panel("windows", x, mid, 0.12, ww, wh, windowCell(k + i * 3 + f), { color: 0x343736 });
      const angle = bend && k === 0 ? 0.25 : mix(0.9, 1.45, rand(i, k, f));
      for (const s of [-1, 1])
        b.panel(
          "shutters",
          x + s * (ww / 2 + 0.07 + 0.26 * Math.cos(angle)),
          mid,
          0.16 + 0.26 * Math.sin(angle),
          0.52,
          wh,
          [((i + k) % 4) * 256 + (s < 0 ? 8 : 132), 10, 116, 492],
          { both: true, color: louvre, yaw: -s * angle },
        );
      b.box("plaster", x, y + 0.16, 0.12, ww + 0.3, 0.12, 0.22, { color: TRIM });
      b.box("plaster", x, y + 0.34 + wh, 0.1, ww + 0.24, 0.14, 0.18, { color: TRIM });
      if (tall > 3.1 && !bend)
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
  if (bend) return;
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

/** The houses at the river's bend: grey, with green shutters. */
const nearEnd = (p: readonly number[]): boolean =>
  (p[1] as number) < -174 && (p[1] as number) > -205;
/** Four storeys over two plots, brown on its long side, white bands and red-brown windows in front. */
function tallHouse(b: City): void {
  const ring = outward([
    [-584.1, -176.1],
    [-581.7, -165.8],
    [-608.1, -159.1],
    [-609.3, -169.5],
  ]);
  // The adjoining 12.6 m ridge meets the wall three fifths of the way up.
  const top = 21;
  b.district = tileOf("near", -596, -168, 128);
  ring.forEach((p, k) => {
    const q = ring[(k + 1) % ring.length] as P2;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    b.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      const w = long / 2;
      const broad = long > 15;
      b.face(
        broad ? "plain" : "plaster",
        V(-w, 0, 0),
        V(long, 0, 0),
        V(0, top, 0),
        broad ? 0x5c4a46 : 0xe9e7e2,
      );
      if (broad) {
        if (q[0] < p[0]) flat(b, "heritage", 3.3 - w, top - 2.4, 0.1, 5);
        return;
      }
      for (let f = 0; f < 3; f += 1) {
        const y = 5.1 + f * 4.8;
        b.face("plain", V(0.11 - w, y - 0.18, 0.05), V(long - 0.22, 0, 0), V(0, 0.31, 0), 0x999895);
        b.box("wood", 0, y + 0.13, 0.04, long - 0.22, 0.13, 0.16, { color: 0x392021 });
        for (const x of [-w * 0.48, w * 0.48]) {
          b.box("wood", x, y + 0.26, 0.04, w * 0.9, 2.16, 0.12, { color: 0x602724, skip: "y" });
          for (let n = 0; n < 4; n += 1)
            b.panel(
              "windows",
              x + (n - 1.5) * w * 0.2,
              y + 1.35,
              0.14,
              w * 0.18,
              1.8,
              windowCell(n + f * 4),
              { color: 0x79504b },
            );
          b.box("wood", x, y + 1.65, 0.21, w * 0.9, 0.07, 0.07, { color: 0x602724 });
        }
      }
      for (const x of [-w, w]) b.box("metal", x, 0, 0.1, 0.22, top, 0.3, { color: 0x171416 });
    });
  });
  b.poly(
    "concrete",
    ring.map(([x, z]) => V(x, top, z)),
    0x8d8a86,
  );
  // A dark roof terrace under its own shade.
  b.at(-598, top, -166.5, 0.25, () => {
    b.box("metal", 0, 2.6, 0, 19, 0.25, 9.4, { color: 0x3a3d3c });
    b.box("concrete", 3, 0, 0, 10, 2.6, 7, { color: 0x2b2624 });
    for (const x of [-9, 0, 9])
      for (const z of [-4.4, 4.4]) b.box("metal", x, 0, z, 0.16, 2.6, 0.16, { color: 0x3a3d3c });
  });
  b.prism(ring, 0, top + 2.8);
}

function boatQuay(b: City): void {
  tallHouse(b);
  // Sunlit sprays on the river side of the surveyed street-tree crowns.
  for (const [x, z, y] of [
    [-573.3, -72.1, 7.8],
    [-572.5, -62.1, 7.3],
    [-570.4, -41.3, 5.5],
    [-564.8, -20.5, 8.3],
    [-561.4, -11.1, 7.8],
  ] as const) {
    b.district = tileOf("near", x, z, 128);
    for (let k = 0; k < 6; k += 1) {
      const a = (k * TAU) / 6;
      shrub(
        b,
        x + 1.2 + Math.cos(a) * 1.7,
        y + rand(x, k) * 1.2 - 1.5,
        z + Math.sin(a) * 2.2,
        2.6,
        k % 2 ? 0xe5ed87 : 0xc9d873,
        z + k,
      );
    }
  }
  let i = 0;
  for (const { h, p, x0, z0 } of houses) {
    if (h.old !== 1 || x0 < -640 || x0 > -535 || z0 < -210 || z0 > 80) continue;
    const ring = outward(
      Array.from({ length: p.length / 2 }, (_, k) => [p[k * 2], p[k * 2 + 1]] as P2),
    );
    // A long wall at the river's bend is a row of fronts.
    const fronts = ring.flatMap((a, k): [P2, P2, number][] => {
      const c = ring[(k + 1) % ring.length] as P2;
      const n = nearEnd(p) ? Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 6)) : 1;
      const at = (t: number): P2 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
      return Array.from({ length: n }, (_, j) => [at(j / n), at((j + 1) / n), k]);
    });
    fronts.forEach(([a, c, edge]) => {
      const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (long < 3.4 || long > 9) return;
      const [nx, nz] = [-(c[1] - a[1]) / long, (c[0] - a[0]) / long];
      const [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (!open(mx + nx * 1.5, mz + nz * 1.5) || !open(mx + nx * 5, mz + nz * 5)) return;
      i += 1;
      b.district = tileOf("near", mx, mz, 128);
      const river = ring.length === 4 && nx > 0.8 && mx > -591 && mz < 40 && (mz < 0 || mx > -570);
      // Count from the tall house, in street order rather than map order.
      const plot = Math.round((mz + 163.2) / 5.1);
      const bend = river && mz < -176 && mz > -191.1;
      const low = bend && mz > -181.5;
      const gable = river && (plot === 0 || plot === 1);
      const flat = river && plot === 3;
      const paint = river
        ? ([0xb4b4ae, 0xa9adb0, 0xc2b9a4][Math.abs(plot) % 3] as number)
        : housePaint(h);
      const cross = river && plot > 5 && h.t < 8 && i % 5 === 0;
      const height = mz < -191.1 ? h.t + 0.5 : [10.4, 11.7, 9.8, 13, 12][plot];
      const ordinary = cross ? 12.7 : h.t + 0.5 + Math.abs(plot % 3) * 0.5;
      const eaves = bend ? (low ? 5.5 : 8.5) : river ? (height ?? ordinary) : h.t;
      const yaw = Math.atan2(nx, nz);
      const tile = 0xb4603c;
      // Carry the roof forward over the low street rooms, clearing the mapped ridge behind.
      const run = bend ? 3.4 : 0;
      const join = bend ? h.t + 0.18 : eaves;
      const shutters = river ? [0x8fb89f, 0x798558, 0xd4d2c8][Math.abs(plot) % 3] : undefined;
      b.at(mx, 0, mz, yaw, () => {
        b.at(0, 0, run, 0, () =>
          shopfront(b, long, eaves, i, paint, String(i), shutters, bend ? paint : undefined),
        );
        if (!bend) return;
        const half = long / 2;
        b.face(
          "roof",
          V(-half, eaves, run + 0.3),
          V(long, 0, 0),
          V(0, join - eaves, -run - 0.26),
          tile,
        );
        b.box("wood", 0, eaves - 0.14, run + 0.29, long, 0.14, 0.12, { color: 0x50352b });
        for (const side of [-1, 1]) {
          const x = side * (half - 0.04);
          const p = V(x, 0, side > 0 ? run : 0);
          const q = V(x, 0, side > 0 ? 0 : run);
          b.quad(
            "plaster",
            [
              p,
              q,
              q.clone().setY(side > 0 ? join : eaves),
              p.clone().setY(side > 0 ? eaves : join),
            ],
            [
              [0, 0],
              [1, 0],
              [1, 2],
              [0, 2],
            ],
            paint,
          );
        }
        b.solid(0, 0, run / 2, long, eaves, run);
      });
      if (river) {
        const ridge = cross
          ? 14
          : mz < -191.1
            ? h.t + 4.4
            : bend
              ? h.t + 5.2
              : h.t + 5.6 + (i % 4) * 0.12;
        const outline = [a, c, ring[(edge + 2) % 4] as P2, ring[(edge + 3) % 4] as P2];
        b.prism(outline, h.t, join);
        const back = mz < -176 ? h.t + 3.4 : eaves;
        const corners = outline.map(([px, pz], j) => {
          const side = j === 1 || j === 2 ? 0.05 : -0.05;
          const out = j < 2 ? 0.04 : -0.08;
          return V(px + nz * side + nx * out, j < 2 ? join : back, pz - nx * side + nz * out);
        });
        // Three plots taper at the back. Keep the ridge over the mapped roof on the short side.
        const split = [0.61, 0.65, 0.74][-plot - 4] ?? 0.5;
        const peaks = corners.map((p, j) =>
          p
            .clone()
            .lerp(corners[(j + 1) % 4] as Vector3, j === 1 ? split : 0.5)
            .setY(ridge),
        );
        const uv = [
          [0, 0],
          [3, 0],
          [3, 1],
          [0, 1],
        ] as const;
        for (let j = 0; j < 4; j += 1) {
          const p = corners[j] as Vector3;
          const q = corners[(j + 1) % 4] as Vector3;
          const wall = plot === 1 && j === 1 ? 0x55565a : paint;
          if (j !== 0)
            b.quad("plaster", [p.clone().setY(h.t), q.clone().setY(h.t), q, p], uv, wall);
          if (flat) continue;
          if (j % 2 === (cross ? 0 : 1)) {
            const peak = peaks[j] as Vector3;
            b.quad("plaster", [p, q, peak, peak], uv, wall);
            if ((gable && j === 1) || (cross && j === 0)) {
              b.bar("plaster", p, peak, 0.14, 0xede8de, 5);
              b.bar("plaster", peak, q, 0.14, 0xede8de, 5);
              b.box("plaster", peak.x, ridge - 0.5, peak.z, 0.44, 1.25, 0.78, {
                color: 0xe8e4da,
                yaw,
              });
            }
          } else {
            const l = peaks[(j + 3) % 4] as Vector3;
            const r = peaks[(j + 1) % 4] as Vector3;
            skin(b, "roof", (u, v) => p.clone().lerp(q, u).lerp(l.clone().lerp(r, u), v), 1, 1, {
              color: tile,
            });
          }
        }
        if (flat) b.poly("concrete", corners, 0x888681);
        return;
      }
      // Parasols on the paved side streets, away from the dining sheds.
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

/** How high the lowest of these roofs lies. */
const HIGH = 3.35;
/** The dark dining sheds that stand shoulder to shoulder on the river's edge of Boat Quay. */
function sheds(b: City): void {
  let i = 0;
  for (const line of QUAYS)
    for (const [x, z, dx, dz] of along(line, 5.6)) {
      if (x < -640 || x > -470 || z < -212 || z > 90) continue;
      // The land lies on the side away from (dz, -dx).
      const at = (d: number, s = 0): P2 => [x - dz * d + dx * s, z + dx * d + dz * s];
      const [px, pz] = at(2);
      const clear = [-2.4, 0, 2.4].every((s) =>
        [0.6, 2.6, 4.6].every((d) => {
          const [qx, qz] = at(d, s);
          return open(qx, qz) && !isRoad(qx, qz) && !isWater(qx, qz) && !isGrass(qx, qz);
        }),
      );
      // The hand-built Heritage Collection is absent from the mapped house footprints.
      const houses =
        (x < -570 && z > -179 && z < -168) || [12, 17, 22].some((d) => !open(...at(d)));
      if (!clear || !free(px, pz, 5) || !houses || rise(px, pz) > 0) continue;
      i += 1;
      b.district = tileOf("near", px, pz, 128);
      b.at(px, 0, pz, Math.atan2(-dz, dx), () => {
        const lift = HIGH + (i % 2) * 0.45;
        b.box("plain", 0, lift, 0, 5.56, 0.12, 4.1, { color: i % 2 ? 0x302420 : 0x1d1b1c });
        b.box("plain", 0, lift - 0.24, -2.06, 5.48, 0.4, 0.12, { color: 0x191819 });
        b.face("plain", V(2.76, 1.9, 2), V(-5.52, 0, 0), V(0, lift - 1.9, 0), 0x211916);
        // Leave the street and the bars visible between the posts.
        if (i % 6 === 0) b.box("plaster", -1.4, 0.12, 1.62, 1.8, 2.05, 0.06, { color: 0xb4ada1 });
        if (i % 4 === 2 || i % 7 === 0) {
          // Three folds, with a short hanging hem.
          for (let k = 0; k < 3; k += 1) {
            const x = 2.7 - k * 1.8;
            const y = 2.43 + (k % 2) * 0.09;
            b.face("plain", V(x, y, -2.78), V(-1.76, 0, 0), V(0, lift - y, 0.84), 0x612731);
            b.face("plain", V(x, y - 0.16, -2.78), V(-1.76, 0, 0), V(0, 0.16, 0), 0x461b24);
          }
        }
        if (i % 5 === 0)
          b.panel("cloth", -1.86, 0.53, -2.06, 1.16, 0.8, laundry(6), {
            both: true,
            color: 0x73323a,
          });
        for (const x of [-1.5, 1.2]) {
          b.box("metal", x, lift - 0.62, -0.8, 0.04, 0.62, 0.04, { color: 0x545356 });
          b.box("gloss", x, lift - 0.8, -0.8, 0.18, 0.18, 0.18, { color: 0xc2af95 });
        }
        if (i % 3 === 1) {
          b.box("wood", 0.62, 0, -1.43, 0.84, 1.4, 0.1, { color: 0x5d4433 });
          b.face("plain", V(0.97, 0.35, -1.52), V(-0.7, 0, 0), V(0, 0.96, 0), 0x292a26);
        }
        b.box("wood", 1.4, 0, 1.3, 1.9, 1.1, 0.6, { color: 0x4a332a });
        for (const sx of [-2.6, 2.6])
          for (const sz of [-1.7, 1.7])
            b.box("metal", sx, 0, sz, 0.12, lift, 0.12, { color: 0x282322 });
        for (const y of [0.48, 0.88])
          b.box("metal", 0, y, -1.98, 5.56, 0.055, 0.055, { color: 0x514b48 });
        for (const sx of [-2.52, 0, 2.52])
          b.box("metal", sx, 0, -1.98, 0.08, 1.03, 0.08, { color: 0x514b48 });
        b.box("plain", i % 2 ? -1.6 : 1.4, 0, -1.68, 1.1, 0.5, 0.36, { color: 0x4f4640 });
        b.solid(0, lift, 0, 5.5, 0.12, 4.1);
        for (const tx of [-1.5, 1.2]) {
          table(b, tx, 0, "hawker", i);
          for (const [cx, cz] of [
            [-0.75, 0.35],
            [0.75, 0.35],
            [-0.75, -0.5],
            [0.75, -0.5],
          ] as const) {
            const red = (i + (tx > 0 ? 1 : 0)) % 4 === 0 ? 0x4a302a : 0x79232a;
            const side = Math.sign(cx);
            b.box("plain", tx + cx, 0.44, cz, 0.42, 0.05, 0.42, { color: red });
            b.box("plain", tx + cx + side * 0.18, 0.49, cz, 0.05, 0.41, 0.42, {
              color: red,
              skip: "y",
            });
            for (const [lx, lz] of [
              [-0.18, -0.18],
              [0.18, -0.18],
              [-0.18, 0.18],
              [0.18, 0.18],
            ] as const)
              b.box("metal", tx + cx + lx, 0, cz + lz, 0.035, 0.44, 0.035, { color: 0x2b2b2b });
          }
        }
        shrub(b, i % 2 ? -1.6 : 1.4, 0.4, -1.68, 0.9, 0x62623e, i);
        shrub(b, i % 2 ? -1.25 : 1.75, 0.45, -1.69, 1.1, 0x53583b, i + 11);
        if (i % 5 === 0) b.perch(`shed:${i}`, 0, lift + 0.12, 0.4, 0);
      });
    }
  // Upstream they end at an old wall that carries the way up to the bridge, with a white stair to it.
  b.district = tileOf("near", -585, -209, 128);
  b.at(-587, 0, -208.7, Math.atan2(0.971, -0.238), () => {
    b.box("stone", 0, 0, 0, 10, 3.1, 3.6, { color: 0x77706a });
    b.solid(0, 0, 0, 10, 3.1, 3.6);
    // The stair: down along the wall's face, on the side of the sheds.
    for (let k = 0; k < 12; k += 1)
      b.box("concrete", -2.4 - k * 0.34, 0, 2.5, 0.34, 3.1 - k * 0.25, 1.3, { color: 0x9a968c });
    for (const y of [0.45, 0.8, 1.1])
      b.bar("steel", V(-2.2, 3.1 + y, 3.1), V(-6.5, y, 3.1), 0.035, 0xeceae4, 5);
    for (const x of [-2.2, -3.6, -5, -6.5]) {
      const foot = (3.1 * (6.5 + x)) / 4.3;
      b.box("steel", x, foot, 3.1, 0.06, 1.12, 0.06, { color: 0xeceae4 });
    }
    for (const y of [3.5, 3.85, 4.2])
      b.box("steel", 0, y, 1.7, 10, 0.05, 0.05, { color: 0xeceae4 });
    for (let x = -5; x <= 5; x += 1.25)
      b.box("steel", x, 3.1, 1.7, 0.06, 1.12, 0.06, { color: 0xeceae4 });
  });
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

/** The bay's western walk, from Merlion Park to Clifford Pier. */
const promenade = (x: number, z: number): boolean => x > -120 && x < 10 && z > 18 && z < 330;
/** There: white masts that carry two flat wings of light. */
function mast(b: City, x: number, z: number, yaw: number, n: number): void {
  b.at(x, 0, z, yaw, () => {
    const white = 0xd9dbda;
    b.cylinder("metal", 0, 0, 0, 0.11, 6.3, 10, white, 0.06);
    b.box("metal", 0, 5.9, 0, 3, 0.09, 0.42, { color: white });
    b.box("gloss", 0, 5.87, 0, 2.7, 0.03, 0.34, { color: 0xfff4da });
    b.pillar(0, 0, 0, 0.12, 6.3);
    if (n % 5 === 0) b.perch(`mast:${n}`, 0.9, 6, 0, 0);
  });
}
/** Clipped hedges between that walk and the shops. */
function hedges(b: City): void {
  for (const q of QUAYS) {
    let k = 0;
    for (const [x, z, dx, dz] of along(q, 0.75)) {
      k += 1;
      const [px, pz] = [x - dz * 7.4, z + dx * 7.4];
      if (!promenade(px, pz) || pz < 62 || k % 18 > 12 || isWater(px, pz) || !free(px, pz, 1.6))
        continue;
      if (!open(px, pz)) continue;
      b.district = tileOf("shrubs", px, pz);
      for (const s of [-0.45, 0.45])
        shrub(b, px - dz * s, 0, pz + dx * s, 1, k % 3 ? 0xe6e88a : 0xd8dc84, k + s);
    }
  }
}

function lamps(b: City): void {
  // Two masts stand beside the kiosk, as photographs show them.
  b.district = "near-landing";
  mast(b, -0.6, 47, 1.9, 1);
  mast(b, -8, 43, 1.9, 2);
  let n = 0;
  const taken: P2[] = [];
  const put = (x: number, z: number, yaw: number, height: number): void => {
    if (!inTown(x, z) || isWater(x, z) || isRoad(x, z) || !open(x, z) || !free(x, z, 2.2)) return;
    // No lamp post before the Merlion's face.
    if (Math.hypot(x - MERLION.x, z - MERLION.z) < 16) return;
    // A photograph of the bay from the Esplanade side shows none here either.
    if (Math.hypot(x - 347, z + 184) < 12) return;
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
    if (promenade(x, z)) {
      if (z > 62) mast(b, x, z, yaw, n);
    } else
      b.at(0, rise(x, z), 0, 0, () =>
        lamp(b, x, z, yaw, height, n % 9 === 0 ? `streetlamp:${n}` : undefined),
      );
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

/** Flat paint on the ground: a car park, a line, an arrow. */
function marking(b: City, ring: readonly P2[], y: number, color: number): void {
  b.poly(
    "paint",
    outward(ring).map(([x, z]) => V(x, y, z)),
    color,
  );
}
/** A clipped hedge along a line of points. */
function hedge(b: City, line: readonly P2[], wide: number, high: number): void {
  for (const [i, p] of line.slice(0, -1).entries()) {
    const q = line[i + 1] as P2;
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    const long = Math.hypot(dx, dz);
    b.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), () => {
      // Adjacent runs overlap under the foliage at each turn.
      b.box("plain", 0, 0, 0, long, high * 0.86 - (i % 2) * 0.04, wide * 0.8, {
        color: 0x2f3d1a,
        skip: "y",
      });
      b.solid(0, 0, 0, long, high, wide);
      const n = Math.ceil(long / 0.55);
      for (let k = 0; k < n; k += 1)
        for (const side of wide < 1 ? [0] : [-1, 1])
          shrub(
            b,
            ((k + 0.5) / n - 0.5) * long,
            high * 0.14,
            side * wide * 0.24,
            high * 0.92,
            [0xb9c98a, 0xa9bb78, 0xc6cf92][(k + i) % 3] as number,
            k * 2 + side + i * 31,
          );
    });
  }
}
/** The Padang's near corner, measured from a photograph: the club's car park between hedges, white
 * frangipani beds along the road, arrows on it, and tall lamps. */
function padang(b: City): void {
  b.district = "near-padang";
  // The bowling green follows the club's pitch axis. Keep the path clear at the porch steps.
  b.at(-264, 0, -234, -0.518, () => {
    const strip = 35 / 20;
    for (let i = 0; i < 20; i += 1)
      b.face(
        "plain",
        V(-62 + i * strip, 0.05, -18),
        V(strip, 0, 0),
        V(0, 0, -30),
        i % 2 ? 0x525c45 : 0x555f48,
      );
    for (const side of [-1, 1]) {
      b.box("concrete", -44.5, 0, -33 + side * 15.09, 35.36, 0.13, 0.18, {
        color: 0xcac8bf,
        skip: "y",
      });
      b.box("concrete", -44.5 + side * 17.59, 0, -33, 0.18, 0.13, 30, {
        color: 0xcac8bf,
        skip: "y",
      });
      b.face(
        "paving",
        V(-64.18, 0.04, -33 + side * 16.18 + 1),
        V(39.36, 0, 0),
        V(0, 0, -2),
        0xbdbbb6,
      );
      b.face(
        "paving",
        V(-45.5 + side * 18.68, 0.04, -17.82),
        V(2, 0, 0),
        V(0, 0, -30.36),
        0xbdbbb6,
      );
    }
    hedge(
      b,
      [
        [-40.8, -15.4],
        [-64.6, -15.4],
        [-64.6, -50.6],
        [-24.4, -50.6],
        [-24.4, -15.4],
        [-36.6, -15.4],
      ],
      0.72,
      0.78,
    );
  });
  hedge(
    b,
    [
      [-307.2, -273.2],
      [-311.2, -267.6],
      [-311.9, -259.5],
    ],
    1.1,
    1.15,
  );
  const lot: P2[] = [
    [-306.6, -271.4],
    [-295, -263.4],
    [-303.6, -247.6],
    [-300.6, -236],
    [-306.5, -234],
    [-311, -247],
    [-311, -266],
  ];
  marking(b, lot, 0.04, 0x4b4c4e);
  // Nose to tail with the wall of the club.
  const yaw = Math.atan2(-0.869, -0.495);
  for (const [i, [x, z, paint]] of (
    [
      [-297.4, -263.2, 0x9fb0b8],
      [-300.6, -259.6, 0xeceeee],
      [-302.6, -256.6, 0x1d2022],
      [-309, -256.6, 0x22262a],
      [-309.2, -260.2, 0x5a5f63],
      [-309.4, -263, 0xe7e9ea],
      [-304.2, -268.4, 0xdfe2e3],
      [-307.2, -269.2, 0x1f2528],
      [-302.6, -238.4, 0xe9ebeb],
      [-303.6, -241.2, 0xd5d8d9],
      [-304.6, -244, 0x9a8a72],
      [-308.6, -250.2, 0x23272b],
    ] as const
  ).entries())
    car(b, x, z, yaw + (i % 3 === 1 ? Math.PI : 0), paint, i % 4 === 2 ? HATCH : SEDAN, false);
  // Before the gallery across the road: grey and blue slabs, laid in rows.
  const court: P2[] = [
    [-322.9, -277.4],
    [-326.2, -272.2],
    [-329.7, -269.3],
    [-340.3, -263.3],
    [-344.6, -261.6],
    [-352, -281],
    [-323, -283],
  ];
  marking(b, court, 0.08, 0x474d51);
  for (let k = 0; k < 90; k += 1) {
    const [x, z] = [-325 - (k % 10) * 2.1, -264.5 - Math.floor(k / 10) * 2];
    if (!inRing(court.flat(), x, z)) continue;
    b.box("concrete", x, 0, z, 1.5, 0.12, 0.7, { color: k % 3 ? 0x6f777b : 0x4a5d68, yaw: 0.5 });
  }
  // Four staggered rows narrow on the inside of the bend.
  const bed: P2[] = [
    [-325.6, -234],
    [-324.7, -238],
    [-324.8, -244],
    [-325.7, -251],
    [-327.6, -255.4],
    [-332, -258.1],
    [-338, -258.5],
    [-346.5, -257.6],
  ];
  const back: P2[] = [
    [-330, -236.5],
    [-329.4, -239],
    [-329.5, -244],
    [-330.3, -249.5],
    [-331.4, -252],
    [-333.6, -253.4],
    [-338, -253.7],
    [-346, -252.8],
  ];
  let n = 0;
  for (let row = 0; row < 4; row += 1) {
    const line = bed.flatMap(([x, z], i) => {
      const [bx, bz] = back[i] as P2;
      return [mix(x, bx, row / 3), mix(z, bz, row / 3)];
    });
    for (const [px, pz, dx, dz] of along(line, 1.25)) {
      n += 1;
      const shift = (row % 2) * 0.58;
      const [x, z] = [px + dx * shift, pz + dz * shift];
      const size = 1.24 + rand(n, 5) * 0.36;
      const color = [0xe6e89b, 0xced98f, 0xdce4a8][n % 3] as number;
      shrub(b, x, 0.04, z, size, color, n);
      blossoms(b, x, 0.04, z, size, 0xfffcf1, n, 5, 0.055);
      b.solid(x, 0, z, 1.25, size * 0.9, 1.25);
    }
  }
  hedge(
    b,
    [
      [-329, -230.6],
      [-337.6, -235.4],
    ],
    1.4,
    0.9,
  );
  // White gate posts before the museum's lawn.
  for (const [x, z] of [
    [-339.9, -239],
    [-346.2, -237],
  ] as const) {
    b.box("plaster", x, 0, z, 1.1, 2, 1.1, { color: 0xf1efe8 });
    b.box("plaster", x, 2, z, 1.4, 0.2, 1.4, { color: 0xf1efe8 });
    b.solid(x, 0, z, 1.2, 2.2, 1.2);
  }
  b.box("plaster", -343, 0, -238, 5.2, 0.9, 0.35, { color: 0xeeebe3, yaw: 0.31 });
  for (const x of [-317.45, -321.45])
    marking(
      b,
      [
        [x - 0.1, -270.2],
        [x + 0.1, -270.2],
        [x + 0.1, -272.3],
        [x + 0.38, -272.3],
        [x, -273.5],
        [x - 0.38, -272.3],
        [x - 0.1, -272.3],
      ],
      0.08,
      0xe4e1d6,
    );
  marking(
    b,
    [
      [-318.7, -251.6],
      [-318.5, -251.6],
      [-318.5, -250],
      [-317.8, -249.3],
      [-317.6, -249.5],
      [-317.15, -248.5],
      [-318.2, -248.9],
      [-317.97, -249.13],
      [-318.7, -249.9],
    ],
    0.08,
    0xe4e1d6,
  );
  for (const [x, z, h, yawTo] of [
    [-311.6, -274.6, 9, -1.4],
    [-314.8, -259.8, 8.5, -1.4],
    [-303.6, -273.2, 7, 0],
    [-294, -266.6, 6.4, 0],
    [-284.5, -260.2, 6.4, 0],
    [-328.8, -277, 8.5, 1.5],
  ] as const)
    lamp(b, x, z, yawTo, h);
}

/** A wooden river boat with a roof on posts, tyres along its sides and eyes on its bow (local +Z). */
function bumboat(b: City, x: number, z: number, yaw: number, paint: number, stretch = 0): void {
  b.at(x, WATER.level, z, yaw, () => {
    // The bay's longer boats have a cabin.
    const cabin = stretch > 0;
    const g = stretch || 1;
    const long = 6.4 * g;
    const beam = (t: number): number => 1.65 * (1 - Math.abs(t) ** 3.2) ** 0.7 + 0.08;
    const sheer = (t: number): number =>
      0.95 + 0.75 * Math.max(0, t) ** 2.4 + 0.3 * Math.max(0, -t) ** 2;
    for (const s of [-1, 1])
      for (const [v0, v1, color] of [
        [-0.4, 0.62, paint],
        [0.62, 0.8, 0xd9a02c],
        [0.8, 1, 0x3a1712],
      ] as const)
        skin(
          b,
          "gloss",
          (u, v) => {
            const t = s * (1 - 2 * u);
            const h = v0 + (v1 - v0) * v;
            return V(
              s * beam(t) * (0.78 + 0.22 * Math.max(0, h)),
              h * sheer(t),
              t * long * (0.93 + 0.07 * h),
            );
          },
          18,
          1,
          { color },
        );
    b.box("wood", 0, 0.5, 0, 3, 0.08, 10.6 * g, { color: 0x6d4a34 });
    b.box("plain", 0, 2.55, -0.6, 3.3, 0.12, 9.2 * g, { color: 0x5a2219 });
    b.box("plain", 0, 2.67, -0.6, 2.5, 0.12, 8.8 * g, { color: 0x64281c });
    b.box("plain", 0, 2.38, -0.6, 3.34, 0.17, 9.24 * g, { color: cabin ? 0x3a1a14 : 0xd9a02c });
    for (let k = 0; k < 7; k += 1)
      for (const s of [-1, 1]) {
        const at = (-5 + k * 1.47) * g;
        b.bar("gloss", V(s * 1.5, 0.8, at), V(s * 1.5, 2.5, at), 0.05, 0x5a2418, 5);
        if (k < 6) b.box("wood", s * 0.85, 0.58, at + 0.75, 1, 0.42, 0.4, { color: 0x8a5a3a });
      }
    for (const s of [-1, 1])
      for (const at of [-3.4, -1, 1.4]) {
        const c = V(s * (beam(at / long) + 0.09), 0.5, at);
        for (let k = 0; k < 8; k += 1) {
          const [p, q] = [(k / 8) * TAU, ((k + 1) / 8) * TAU];
          b.bar(
            "plain",
            c.clone().add(V(0, Math.sin(p) * 0.27, Math.cos(p) * 0.27)),
            c.clone().add(V(0, Math.sin(q) * 0.27, Math.cos(q) * 0.27)),
            0.1,
            0x17181a,
            6,
          );
        }
        for (const [r, color] of [
          [0.2, 0xf4f1ea],
          [0.1, 0x121212],
        ] as const)
          if (at > 1) b.ball("gloss", s * (beam(0.86) + 0.02), 1.05, 0.86 * long, r, color);
      }
    if (cabin) {
      // The bay's boats: dark timber to the sill, orange rings on the side.
      for (const s of [-1, 1]) {
        b.box("wood", s * 1.52, 0.85, -0.6, 0.08, 0.7, 8.9 * g, { color: 0x3a1a14 });
        b.box("wood", s * 1.52, 2.05, -0.6, 0.08, 0.34, 8.9 * g, { color: 0x3a1a14 });
        for (const at of [-2.2, 2.4])
          for (let k = 0; k < 10; k += 1) {
            const [p, q] = [(k / 10) * TAU, ((k + 1) / 10) * TAU];
            b.bar(
              "plain",
              V(s * 1.66, 1.2 + Math.sin(p) * 0.3, at + Math.cos(p) * 0.3),
              V(s * 1.66, 1.2 + Math.sin(q) * 0.3, at + Math.cos(q) * 0.3),
              0.07,
              0xe05a22,
              5,
            );
          }
      }
      b.box("wood", 0, 2.79, -0.6, 3.1, 0.07, 9 * g, { color: 0x4a231b });
    }
    b.solid(0, 0, 0, 3.4, 2.8, 12 * g);
  });
}
/** The landing beside the Merlion: a white kiosk and the boats that wait there; others lie at Boat Quay. */
function landings(b: City): void {
  b.district = "near-landing";
  b.at(3.9, 0, 42.6, Math.atan2(-0.94, -0.34), () => {
    // White louvred walls under a deep flat edge, a door in the narrow end.
    b.box("plaster", 0, 0, 0, 13, 3.1, 3, { color: 0xe6e5de });
    b.box("metal", 0, 2.95, 0, 14.4, 0.12, 4.4, { color: 0xd6d8d6 });
    b.box("metal", 0, 3.07, 0, 13.6, 0.5, 3.6, { color: 0xeceeec });
    b.box("plain", 4.6, 3.62, -1.2, 3.4, 0.5, 0.16, { color: 0xb02a2e });
    const slat = { color: 0xdfe1dd };
    for (const s of [-1, 1]) {
      for (let k = 0; k < 9; k += 1) {
        const x = -5.6 + k * 1.4;
        if (k % 4 === 2) {
          b.box("metal", x, 0.1, s * 1.52, 1.1, 2.3, 0.05, { color: 0x3b464b });
          continue;
        }
        b.box("metal", x, 0.3, s * 1.51, 1.16, 2.3, 0.03, { color: 0x8d918f });
        for (let y = 0.34; y < 2.5; y += 0.17)
          b.box("metal", x, y, s * 1.54, 1.16, 0.1, 0.07, slat);
      }
      b.box("metal", s * 6.51, 0.05, -0.2, 0.05, 2.2, 0.95, { color: 0x4a5355 });
      for (const z of [-1.08, 0.86])
        for (let y = 0.34; y < 2.5; y += 0.17) b.box("metal", s * 6.54, y, z, 0.07, 0.1, 0.7, slat);
    }
    b.solid(0, 0, 0, 13.2, 3.55, 3.2);
    b.perch("kiosk", 0, 3.64, 0.4, 0);
  });
  const yaw = Math.atan2(-0.337, 0.941);
  bumboat(b, -10.3, 73.4, yaw, 0x2a1210, 1.15);
  bumboat(b, -18.8, 97, yaw, 0x2a1210, 1.9);
}

export function buildQuayside(b: City): void {
  landings(b);
  padang(b);
  boatQuay(b);
  sheds(b);
  lamps(b);
  hedges(b);
  planting(b);
  crowNest(b);
}
