// Lau Pa Sat: the old cast-iron market among the banks. An octagon of tiled roof in two tiers, green
// columns with lacework between them, a clock tower in the middle, hawker stalls back to back inside.
import { Vector3 } from "three";
import { LAU_PA_SAT } from "../../world/layout.js";
import { menu, stallSign } from "./atlas.js";
import { clockFace } from "./civic.js";
import { type City, dish, stool, table, tray } from "./furniture.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const TAU = Math.PI * 2;
const IRON = 0x2f5b45;
const TILES = 0xa8625a;

/** Local frame: counter at z = 0 facing +Z (the tables), kitchen behind. */
function stall(b: City, i: number, span: number): void {
  const tx = (i % 2) * 512;
  const ty = (Math.floor(i / 2) % 2) * 512;
  b.box("plaster", -span / 2, 0, -2, 0.12, 3.6, 3.9, { color: 0xeae5d9 });
  // Tiles 20 cm wide: the pattern is laid again and again, never stretched.
  const tiles = (
    cx: number,
    y0: number,
    z: number,
    w: number,
    rows: number,
    color?: number,
  ): void => {
    const n = Math.round(w / 0.82);
    for (let c = 0; c < n; c += 1)
      for (let r = 0; r < rows; r += 1)
        b.panel(
          "peranakan",
          cx - w / 2 + ((c + 0.5) * w) / n,
          y0 + 0.205 + r * 0.41,
          z,
          w / n,
          0.41,
          [tx, ty, 512, 256],
          { color },
        );
  };
  b.face(
    "plaster",
    V(-span / 2 + 0.07, 0, -3.87),
    V(span - 0.14, 0, 0),
    V(0, 3.6, 0),
    [0xd9e8e4, 0xf0e4c4, 0xe9d3cd, 0xd3dfec][i % 4],
  );
  tiles(0, 0.85, -3.86, span - 0.14, 4);
  b.box("steel", 0, 0, 0, span - 0.2, 0.9, 0.6);
  tiles(0, 0.04, 0.306, span - 0.22, 2);
  b.box("steel", 0, 0.9, 0.04, span - 0.16, 0.05, 0.76);
  // Display shelf with food, lit from its top rail.
  b.box("steel", -0.7, 1.55, -0.02, 1.75, 0.05, 0.5);
  b.box("lit", -0.7, 1.525, 0.05, 1.6, 0.02, 0.08);
  for (const x of [-1.55, 0.15]) b.box("steel", x, 0.95, 0.2, 0.03, 0.6, 0.03);
  b.box("steel", -0.7, 1.235, -0.1, 1.7, 0.012, 0.3);
  for (let k = 0; k < 4; k += 1) {
    dish(b, -1.35 + k * 0.42, 0.952, 0.02, k + i * 3);
    dish(b, -1.35 + k * 0.42, 1.248, -0.1, k * 2 + i);
  }
  tray(b, 0.75, 0.952, 0.1, 0, i * 2);
  b.box("gloss", 1.35, 0.95, 0.05, 0.26, 0.24, 0.24, { color: 0xc8352a });
  // Behind: hob, pots, a shelf of jars.
  b.box("steel", 0, 0, -3.3, span - 0.4, 0.85, 0.8);
  for (let k = 0; k < 3; k += 1)
    b.lathe(
      "steel",
      -1 + k,
      -3.3,
      [
        [0.24, 0.85],
        [0.26, 1.2],
        [0.25, 1.21],
        [0, 1.24],
      ],
      14,
      0xe8e8e4,
    );
  b.box("steel", 0, 2, -3.68, span - 0.5, 0.04, 0.34);
  for (let k = 0; k < 9; k += 1)
    b.cylinder(
      "gloss",
      -1.5 + k * 0.36,
      2.04,
      -3.68,
      0.07,
      0.2 + (k % 3) * 0.06,
      8,
      [0xc93a26, 0xe8d9a0, 0x7a4a2a, 0x3f7f5b][k % 4],
    );
  b.box("metal", 0, 2.55, 0.28, span - 0.1, 0.98, 0.22, { color: 0x4a4a46 });
  b.panel("signs", 0, 3.04, 0.396, span - 0.2, 0.9, stallSign(i));
  b.panel("signs", 0.95, 2.1, 0.3, 1.1, 0.82, menu(i), { both: true });
  b.box("lit", 0, 3.45, -1.6, 1.8, 0.05, 0.1);
  b.solid(0, 0, 0.05, span, 0.95, 0.76);
  b.solid(0, 2.55, 0.28, span, 0.98, 0.24);
  b.solid(0, 0, -2.3, span, 3.6, 3.4);
  if (i % 3 === 1)
    b.perch(`stall:${i}`, 0.4, 3.53, 0.28, 0, i === 4 ? "Top of the satay sign" : undefined);
}

/** A point at distance `d` along the middle of side `k`, `s` metres to its right seen from outside. */
const on = (k: number, d: number, s: number, y: number): Vector3 => {
  const a = (k * TAU) / 8;
  return V(Math.sin(a) * d + Math.cos(a) * s, y, Math.cos(a) * d - Math.sin(a) * s);
};
const half = Math.tan(TAU / 16);

/** One ring of roof over all eight sides, from apothem `d0` at height `y0` in to `d1` at `y1`. */
function tier(b: City, d0: number, y0: number, d1: number, y1: number): void {
  const slope = Math.hypot(d0 - d1, y1 - y0);
  for (let k = 0; k < 8; k += 1) {
    const [p, q, r, s] = [
      on(k, d0, -d0 * half, y0),
      on(k, d0, d0 * half, y0),
      on(k, d1, d1 * half, y1),
      on(k, d1, -d1 * half, y1),
    ];
    const uv = [
      [(-d0 * half) / 2.6, 0],
      [(d0 * half) / 2.6, 0],
      [(d1 * half) / 2.6, slope / 2.6],
      [(-d1 * half) / 2.6, slope / 2.6],
    ] as const;
    b.quad("roof", [p, q, r, s], uv, TILES);
    const low = V(0, -0.14, 0);
    b.quad(
      "wood",
      [q.clone().add(low), p.clone().add(low), s.clone().add(low), r.clone().add(low)],
      uv.map(([u, v]) => [u * 1.8, v * 1.8] as const),
      0xd8c3a0,
    );
    // Hip tiles along the corner, and the carved fringe under the eaves.
    b.tube("roof", [q.clone().add(V(0, 0.08, 0)), r.clone().add(V(0, 0.08, 0))], 0.16, 7, TILES);
    const n = Math.round(d0 * half * 2);
    for (let i = 0; i < n; i += 1) {
      const a = p.clone().lerp(q, i / n);
      const c = p.clone().lerp(q, (i + 1) / n);
      const m = a
        .clone()
        .lerp(c, 0.5)
        .add(V(0, -0.42, 0));
      b.quad(
        "gloss",
        [m, c.clone().add(V(0, -0.1, 0)), c, a],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        0xe9e2cf,
      );
      b.quad(
        "gloss",
        [c.clone().add(V(0, -0.1, 0)), m, a, c],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        0xe9e2cf,
      );
    }
    const steps = Math.ceil((d0 - d1) / 2.2);
    for (let i = 0; i < steps; i += 1) {
      const [e0, e1] = [d0 + ((d1 - d0) * i) / steps, d0 + ((d1 - d0) * (i + 1)) / steps];
      const y = y0 + ((y1 - y0) * (i + 0.5)) / steps;
      b.prism(
        [
          on(k, e0, -e0 * half, 0),
          on(k, e0, e0 * half, 0),
          on(k, e1, e1 * half, 0),
          on(k, e1, -e1 * half, 0),
        ].map((v) => [v.x, v.z] as const),
        y - 0.35,
        y + 0.1,
      );
    }
  }
}

/** A cast-iron column with a ring at its neck and leaf brackets toward its neighbours. */
function column(b: City, at: Vector3, top: number, arms: readonly number[]): void {
  b.lathe(
    "metal",
    at.x,
    at.z,
    [
      [0.3, 0],
      [0.3, 0.5],
      [0.2, 0.62],
      [0.17, 1.4],
      [0.2, 1.46],
      [0.13, 1.6],
      [0.12, top - 0.9],
      [0.2, top - 0.75],
      [0.13, top - 0.62],
      [0.26, top - 0.05],
      [0.26, top],
    ],
    12,
    IRON,
  );
  b.pillar(at.x, 0, at.z, 0.22, top);
  for (const a of arms) {
    const d = V(Math.sin(a), 0, Math.cos(a));
    const p = (out: number, y: number): Vector3 => at.clone().addScaledVector(d, out).setY(y);
    b.tube(
      "metal",
      Array.from({ length: 8 }, (_, i) => {
        const w = (i / 7) * (Math.PI / 2);
        return p(1.6 * (1 - Math.cos(w)) + 0.1, top - 1.55 + 1.45 * Math.sin(w));
      }),
      0.045,
      5,
      IRON,
    );
    for (const [o, y, r] of [
      [0.34, 0.42, 0.24],
      [0.78, 0.27, 0.16],
      [1.1, 0.18, 0.1],
    ] as const)
      b.tube(
        "metal",
        Array.from({ length: 11 }, (_, i) =>
          p(o + Math.cos((i / 10) * TAU) * r, top - y + Math.sin((i / 10) * TAU) * r),
        ),
        0.022,
        4,
        IRON,
      );
  }
}

/** A gabled way in, its fan of green glass over the door. */
function porch(b: City, k: number): void {
  const [d0, w, eave, peak] = [40, 6.2, 5, 10.2];
  // Its roof ends in the valley where it meets the lower tier (36.4 m out at 4.7 m, 20 m out at 10.4 m).
  const meets = (y: number): number => 36.4 - (y - 4.7) * (16.4 / 5.7);
  for (const s of [1, -1]) {
    const [a, c, e, f] = [
      on(k, d0, s * (w + 0.7), eave - 0.5),
      on(k, meets(eave - 0.5), s * (w + 0.7), eave - 0.5),
      on(k, meets(peak), 0, peak),
      on(k, d0, 0, peak),
    ];
    const uv = [
      [0, 0],
      [(d0 - meets(eave - 0.5)) / 2.6, 0],
      [(d0 - meets(peak)) / 2.6, 3],
      [0, 3],
    ] as const;
    b.quad("roof", s > 0 ? [a, c, e, f] : [c, a, f, e], uv, TILES);
    const low = V(0, -0.15, 0);
    const u = [a, c, e, f].map((v) => v.clone().add(low)) as [Vector3, Vector3, Vector3, Vector3];
    b.quad("wood", s > 0 ? [u[1], u[0], u[3], u[2]] : u, uv, 0xd8c3a0);
    b.tube(
      "gloss",
      [on(k, d0 + 0.05, s * (w + 0.8), eave - 0.6), on(k, d0 + 0.05, 0, peak - 0.02)],
      0.16,
      6,
      0xe9e2cf,
    );
    column(b, on(k, d0 - 0.8, s * w, 0), eave, [(k * TAU) / 8 + (s * -Math.PI) / 2]);
    for (let i = 0; i < 4; i += 1) {
      const [o, y] = [(s * w * (3.5 - i)) / 4, eave - 0.5 + ((peak - eave + 0.5) * (i + 0.5)) / 4];
      const d1 = meets(y);
      b.prism(
        [
          on(k, d0, o - w / 8, 0),
          on(k, d0, o + w / 8, 0),
          on(k, d1, o + w / 8, 0),
          on(k, d1, o - w / 8, 0),
        ].map((v) => [v.x, v.z] as const),
        y - 0.5,
        y + 0.3,
      );
    }
  }
  const fan = (a: number, r: number): Vector3 =>
    on(k, d0 - 0.4, -Math.cos(a) * r, eave + 0.05 + Math.sin(a) * r * 0.76);
  for (let i = 0; i < 12; i += 1) {
    const [a0, a1] = [(i / 12) * Math.PI, ((i + 1) / 12) * Math.PI];
    const q = [fan(a0, 1.1), fan(a1, 1.1), fan(a1, 5), fan(a0, 5)] as const;
    b.quad(
      "lit",
      [q[0], q[3], q[2], q[1]],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      i % 2 ? 0x8f9a4c : 0xb49a4a,
    );
    b.quad(
      "lit",
      [q[0], q[1], q[2], q[3]],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      i % 2 ? 0x8f9a4c : 0xb49a4a,
    );
    b.bar("metal", fan(a0, 1), fan(a0, 5.2), 0.05, IRON, 5);
  }
  for (const r of [1.1, 3, 5.1])
    b.tube(
      "metal",
      Array.from({ length: 25 }, (_, i) => fan((i / 24) * Math.PI, r)),
      0.06,
      5,
      IRON,
    );
  b.bar("metal", on(k, d0 - 0.4, -w, eave), on(k, d0 - 0.4, w, eave), 0.11, IRON, 6);
}

export function buildMarket(b: City): void {
  b.district = "hero-market";
  const { apothem, eaves, stall: row, tables, x, z, yaw } = LAU_PA_SAT;
  b.at(x, 0, z, yaw, () => {
    const floor = Array.from({ length: 8 }, (_, k) => on(k, apothem, apothem * half, 0.015));
    b.poly("floor", floor, 0xe6d9c6);
    tier(b, 36.4, eaves + 0.1, 20, 10.4);
    // A band of louvres lets the heat out between the two roofs.
    for (let k = 0; k < 8; k += 1) {
      const [p, q] = [on(k, 19.6, -19.6 * half, 9.9), on(k, 19.6, 19.6 * half, 9.9)];
      b.face("gloss", p, q.clone().sub(p), V(0, 2.1, 0), 0xe5dfcd);
      b.face("gloss", q, p.clone().sub(q), V(0, 2.1, 0), 0xe5dfcd);
      for (let i = 0; i < 9; i += 1)
        b.bar(
          "metal",
          p
            .clone()
            .lerp(q, i / 8)
            .setY(9.9),
          p
            .clone()
            .lerp(q, i / 8)
            .setY(12),
          0.09,
          IRON,
          5,
        );
      b.prism(
        [p, q, on(k, 19.2, 19.2 * half, 0), on(k, 19.2, -19.2 * half, 0)].map(
          (v) => [v.x, v.z] as const,
        ),
        9.9,
        12,
      );
    }
    tier(b, 21.4, 11.7, 3.2, 16.2);
    for (const k of [0, 2, 4, 6]) porch(b, k);
    // Columns in three rings.
    for (let k = 0; k < 8; k += 1) {
      const side = (k * TAU) / 8 + Math.PI / 2;
      for (const s of k % 2 ? [-1, -0.33, 0.33, 1] : [-1, -0.55, 0.55])
        column(b, on(k, 33, s * 33 * half, 0), eaves + 0.9, [side, side + Math.PI]);
      for (const s of [-1, 0])
        column(b, on(k, 19.8, s * 19.8 * half, 0), 9.9, [side, side + Math.PI]);
      column(b, on(k, 27, -27 * half, 0), 7.3, [
        (k * TAU) / 8 - TAU / 16,
        (k * TAU) / 8 - TAU / 16 + Math.PI,
      ]);
      b.bar("metal", on(k, 19.8, -19.8 * half, 9.8), on(k, 19.8, 19.8 * half, 9.8), 0.14, IRON, 6);
      b.bar(
        "metal",
        on(k, 33, -33 * half, eaves + 0.9),
        on(k, 33, 33 * half, eaves + 0.9),
        0.12,
        IRON,
        6,
      );
      b.bar("metal", on(k, 3, 3 * half, 15.8), on(k, 33, 33 * half, eaves + 0.9), 0.1, IRON, 5);
      // Strings of small lamps under the eaves.
      const n = 26;
      const lamp = (i: number): Vector3 =>
        on(
          k,
          34.6,
          (i / n - 0.5) * 2 * 34.6 * half,
          3.75 + 0.35 * Math.abs(Math.cos((i / n) * Math.PI * 4)),
        );
      b.tube(
        "metal",
        Array.from({ length: n + 1 }, (_, i) => lamp(i)),
        0.012,
        3,
        0x222222,
      );
      for (let i = 0; i < n; i += 1) {
        const p = lamp(i);
        b.ball("lit", p.x, p.y - 0.06, p.z, 0.045, 0xffffff, 1, 6);
      }
    }
    // The clock tower over the crossing.
    b.box("plaster", 0, 15.6, 0, 4.4, 3.2, 4.4, { color: 0xf2eee2 });
    b.box("plaster", 0, 18.8, 0, 5.1, 0.35, 5.1, { color: 0xfbf8ef });
    b.box("plaster", 0, 19.1, 0, 3.5, 3.4, 3.5, { color: 0xf2eee2 });
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        b.cylinder("plaster", s * 1.75, 19.1, t * 1.75, 0.24, 3.4, 10, 0xfbf8ef);
    for (let w = 0; w < 4; w += 1)
      b.at(0, 0, 0, (w * Math.PI) / 2, () => clockFace(b, 0, 20.8, 1.78, 1.2));
    b.box("plaster", 0, 22.5, 0, 4.5, 0.35, 4.5, { color: 0xfbf8ef });
    b.lathe(
      "metal",
      0,
      0,
      [
        [1.9, 22.85],
        [1.85, 23.4],
        [1.4, 24.4],
        [0.7, 25],
        [0.65, 25.9],
        [0.9, 26],
        [0.3, 26.8],
        [0.06, 27.2],
        [0.04, 29],
        [0, 29.01],
      ],
      20,
      0xb9c1bb,
    );
    b.solid(0, 15.6, 0, 5, 3.5, 5);
    b.solid(0, 19.1, 0, 4.2, 3.75, 4.2);
    b.pillar(0, 22.8, 0, 1.5, 4);
    b.perch("market-clock", 1.95, 22.86, 1.95, 0.8, "Clock tower of Lau Pa Sat");
    b.perch(
      "market-ridge",
      ...(on(0, 12, 0, 14.05).toArray() as [number, number, number]),
      0,
      "Roof of the old market",
    );
    b.perch("market-beam", ...(on(0, 19.8, 3.5, 9.95).toArray() as [number, number, number]), 0);

    // Stalls back to back, a store room between them.
    for (const [n, turn] of [
      [0, 0],
      [1, Math.PI],
    ] as const)
      b.at(0, 0, 0, turn, () => {
        for (let i = 0; i < 4; i += 1)
          b.at((i - 1.5) * row.span, 0, row.front, 0, () => stall(b, n * 4 + i, row.span));
      });
    const wide = row.span * 4;
    b.box("plaster", 0, 0, 0, wide, 3.6, 8.2, { color: 0xeae5d9 });
    b.box("concrete", 0, 3.6, 0, wide + 0.3, 0.1, 16.4, { color: 0x8c877b });
    for (const s of [-1, 1])
      b.box("plaster", s * (wide / 2 + 0.06), 0, 0, 0.14, 3.6, 15.8, { color: 0xeae5d9 });
    b.solid(0, 0, 0, wide + 0.2, 3.7, 15.8);

    // Tables: the ones the game uses get two more stools; the rest is the morning crowd's clutter.
    for (const tz of tables.zs)
      for (const tx of tables.xs) for (const dz of [-0.64, 0.64]) stool(b, tx, tz + dz, 0xd0492e);
    const more: [number, number][] = [];
    for (const tz of tables.zs) for (const s of [-1, 1]) more.push([s * 16.5, tz - 2]);
    for (const tz of [-14, -19.5, -25]) for (const tx of [-16, -8, 0, 8, 16]) more.push([tx, tz]);
    for (const tx of [-28, -22, 22, 28]) for (const tz of [-7, 0, 7]) more.push([tx, tz]);
    more.forEach(([tx, tz], i) => {
      table(b, tx, tz, "hawker", i + 30);
      for (const [dx, dz] of [
        [-0.62, 0.05],
        [0.62, -0.04],
        [0.03, 0.64],
        [-0.05, -0.65],
      ] as const)
        stool(b, tx + dx, tz + dz, [0x2f8a82, 0xe0a02f, 0xd0492e][i % 3] as number);
    });
    // Slow fans and lamps on long rods.
    for (const s of [-1, 1])
      for (const fx of [-9, 0, 9]) {
        const fz = s * 17.5;
        b.bar("metal", V(fx, 10.4, fz), V(fx, 4.3, fz), 0.025, 0xdedede);
        b.cylinder("metal", fx, 4.15, fz, 0.16, 0.2, 12, 0xe8e6de);
        for (let n = 0; n < 4; n += 1) {
          const a = n * 1.571 + fx;
          b.box("metal", fx + Math.cos(a) * 0.75, 4.2, fz - Math.sin(a) * 0.75, 1.2, 0.02, 0.2, {
            color: 0x6a4a30,
            yaw: a,
          });
        }
        b.cylinder("lit", fx + 4.5, 4.1, fz, 0.2, 0.1, 14);
        b.lathe(
          "metal",
          fx + 4.5,
          fz,
          [
            [0.34, 4.18],
            [0.1, 4.5],
            [0.02, 4.55],
            [0.02, 9],
          ],
          14,
          IRON,
        );
      }
    // Tray return.
    b.at(12.6, 0, 11.6, -Math.PI / 2, () => {
      for (const dz of [-1.08, 1.08]) b.box("steel", 0, 0, dz, 0.7, 1.5, 0.04);
      for (let k = 0; k < 5; k += 1) b.box("steel", 0, 0.05 + k * 0.36, 0, 0.68, 0.025, 2.12);
      for (let k = 0; k < 4; k += 1)
        tray(b, 0, 0.076 + k * 0.36, -0.5 + (k % 2) * 0.9, Math.PI / 2, k);
      b.solid(0, 0, 0, 0.7, 1.52, 2.2);
      b.perch("market-return", 0, 1.52, 0.6, Math.PI / 2);
    });
  });
}
