// Where the river meets the bay: the Merlion, the Fullerton hotels, the Esplanade theatres, and the
// white and grey civic buildings round the Padang. Outlines are the surveyed ones; heights, columns
// and roofs follow photographs.
import type { Vector3 } from "three";
import { FULLERTON, MERLION, SLEEPER_WINDOWS } from "../../world/layout.js";
import { outline } from "../../world/land.js";
import { windowCell } from "./atlas.js";
import type { City } from "./furniture.js";
import {
  type Outline,
  TAU,
  V,
  arcade,
  around,
  ease,
  front,
  fronts,
  gable,
  lid,
  middle,
  mix,
  outward,
  rounded,
  skin,
  walls,
} from "./shapes.js";
import { NICHES, SMOKE } from "./looks.js";
import { inset } from "./towers.js";

type P2 = readonly [number, number];
const HALF = Math.PI / 2;
const GRANITE = 0xbfb8a8;
const TILE = 0xd07a54;
const grow = (ring: Outline, d: number): Outline => inset(ring as P2[], -d);

/** The lion with the fish's body, `k` times 8.6 m high, looking along local +Z. */
function merlion(b: City, k: number): void {
  const white = 0xf3f1ea;
  const P = (x: number, y: number, z: number): Vector3 => V(x * k, y * k, z * k);
  const ball = (
    x: number,
    y: number,
    z: number,
    r: number,
    color = white,
    tall = 1,
    seg = 16,
  ): void => b.ball("concrete", x * k, y * k, z * k, r * k, color, tall, seg);
  // The foot: a breaking wave laid in blue and white tiles.
  for (let i = 0; i < 34; i += 1) {
    const a = (i / 34) * TAU;
    const at = (t: number): Vector3 => {
      const r = mix(0.8, 2.75, t);
      const w = a + t * 0.7;
      return P(Math.sin(w) * r, 1.25 * (1 - t ** 2.2) + 0.12, Math.cos(w) * r * 0.92);
    };
    b.tube(
      "gloss",
      Array.from({ length: 9 }, (_, j) => at(j / 8)),
      (t) => mix(0.15, 0.31, t) * k,
      8,
      i % 3 === 0 ? 0xdfe8ec : [0x2c50a8, 0x4a72bf, 0x244393][i % 3 === 1 ? 0 : 1],
      true,
    );
  }
  b.lathe(
    "concrete",
    0,
    0,
    [
      [3.1 * k, 0],
      [3.1 * k, 0.14 * k],
      [0, 0.141 * k],
    ],
    40,
    0x8d8a83,
  );
  // The body: a column of scales, slimmest at the waist, with the tail folded up its back.
  const girth = (t: number): number =>
    1.12 - 0.24 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.05 * t;
  const low = 0.95;
  const high = 4.9;
  b.lathe(
    "concrete",
    0,
    0,
    Array.from({ length: 13 }, (_, i): [number, number] => [
      girth(i / 12) * k,
      mix(low, high, i / 12) * k,
    ]),
    28,
    white,
  );
  for (let row = 0; row < 17; row += 1) {
    const t = row / 17;
    const r = girth(t);
    const y = mix(low, high, t) + 0.16;
    for (let n = 0; n < 20; n += 1) {
      const a = ((n + (row % 2) / 2) / 20) * TAU;
      const out = V(Math.sin(a), 0, Math.cos(a));
      const side = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(r * 0.17 * k);
      const p = out
        .clone()
        .multiplyScalar(r * k)
        .setY(y * k);
      const tip = p
        .clone()
        .addScaledVector(out, 0.13 * k)
        .add(V(0, 0.05 * k, 0));
      // One scale: a rounded flake that curls away from the body at its upper edge.
      b.quad(
        "concrete",
        [
          p.clone().add(V(0, -0.2 * k, 0)),
          tip.clone().add(side),
          tip.clone().add(V(0, 0.17 * k, 0)),
          tip.clone().sub(side),
        ],
        [
          [0.5, 0],
          [1, 0.5],
          [0.5, 1],
          [0, 0.5],
        ],
        n % 4 ? white : 0xe4e1d8,
        Array(4).fill(
          out
            .clone()
            .add(V(0, 0.25, 0))
            .normalize(),
        ),
      );
    }
  }
  b.tube(
    "concrete",
    [P(0, 1.1, -0.9), P(0, 2, -1.35), P(0.05, 3, -1.45), P(0.1, 3.9, -1.3), P(0.15, 4.6, -1.5)],
    (t) => (0.5 - 0.2 * t) * k,
    12,
    white,
    true,
  );
  for (const s of [-1, 1])
    b.tube(
      "concrete",
      [P(0.1, 4.1, -1.35), P(s * 0.4, 4.6, -1.85), P(s * 0.95, 4.9, -2.1), P(s * 1.3, 5.3, -1.9)],
      (t) => 0.3 * Math.sin(Math.PI * (0.35 + 0.62 * t)) * k,
      8,
      white,
      true,
    );
  // The mane: one heavy cloth of hair from the crown to a zigzag hem, wider than the body.
  const hem = (a: number): number =>
    3.75 + 0.42 * Math.abs((((((a / TAU) * 9) % 1) + 1) % 1) - 0.5) * 2;
  const mane = (u: number, v: number): Vector3 => {
    const a = u * TAU;
    const y = mix(hem(a), 8.55, v);
    const shoulder = 1.34 * (1 - Math.max(0, (v - 0.66) / 0.34) ** 2.4) ** 0.5;
    const fold = 0.085 * (1 - v) ** 0.4 * Math.sin(a * 13 + 3 * v);
    // It parts under the chin.
    const open = Math.max(0, Math.cos(a)) ** 10 * 0.32 * (v < 0.6 ? 1 : 0.4);
    const r = shoulder * (1 + 0.1 * Math.sin(v * 5)) + fold * (shoulder / 1.34) - open;
    return P(Math.sin(a) * r, y, Math.cos(a) * r * 0.96 - 0.05);
  };
  skin(b, "concrete", mane, 104, 18, { color: white });
  skin(b, "concrete", (u, v) => mane(u, v * 0.3).multiply(V(0.94, 1, 0.94)), 52, 3, {
    color: 0xcfccc3,
    flip: true,
  });
  for (const s of [-1, 1]) {
    b.tube(
      "concrete",
      [
        P(s * 0.82, 6.75, 0.95),
        P(s * 0.74, 6, 1.22),
        P(s * 0.5, 5.1, 1.32),
        P(s * 0.26, 4.2, 1.2),
        P(s * 0.2, 3.7, 1.02),
      ],
      (t) => 0.27 * (1 - 0.72 * t) * k,
      10,
      white,
      true,
    );
    b.tube(
      "concrete",
      [P(s * 0.34, 6.05, 1.2), P(s * 0.28, 5.3, 1.4), P(s * 0.08, 4.5, 1.36)],
      (t) => 0.2 * (1 - 0.6 * t) * k,
      9,
      white,
      true,
    );
    b.tube(
      "concrete",
      [
        P(s * 1.08, 7.3, 0.55),
        P(s * 1.16, 6.3, 0.72),
        P(s * 1.05, 5.2, 0.92),
        P(s * 0.9, 4.1, 0.95),
      ],
      (t) => 0.24 * (1 - 0.6 * t) * k,
      9,
      white,
      true,
    );
    // Small round ears, brows, eyes under them, full cheeks.
    ball(s * 0.92, 8.12, 0.42, 0.31, white, 1.15);
    ball(s * 0.93, 8.12, 0.6, 0.19, 0xc9c4b8, 1.15, 12);
    b.tube(
      "concrete",
      [P(s * 0.12, 7.62, 1.36), P(s * 0.45, 7.78, 1.26), P(s * 0.82, 7.55, 0.95)],
      0.13 * k,
      9,
      white,
      true,
    );
    ball(s * 0.45, 7.5, 1.17, 0.18, white, 0.85);
    ball(s * 0.46, 7.49, 1.27, 0.1, 0x7a756c, 1, 10);
    ball(s * 0.35, 6.98, 1.5, 0.33, white, 0.88);
    ball(s * 0.72, 6.85, 1.0, 0.4, white, 1.1);
    ball(s * 0.17, 7.17, 1.78, 0.12, white, 0.8, 12);
  }
  ball(0, 7.25, 0.55, 1.02, white, 1.12, 26);
  // Nose bridge, broad nose, the open jaw with its teeth.
  b.tube(
    "concrete",
    [P(0, 7.72, 1.2), P(0, 7.42, 1.48), P(0, 7.2, 1.72)],
    (t) => (0.2 + 0.08 * t) * k,
    12,
    white,
    true,
  );
  ball(0, 7.2, 1.76, 0.21, 0xe9e5db, 0.75, 14);
  b.tube("plain", [P(0, 6.66, 0.95), P(0, 6.66, 1.58)], 0.36 * k, 16, 0x35302c, true);
  b.tube(
    "concrete",
    [P(0, 6.22, 0.7), P(0, 6.24, 1.3), P(0, 6.3, 1.62)],
    (t) => (0.44 - 0.1 * t) * k,
    14,
    white,
    true,
  );
  for (const s of [-1, 1])
    for (const [x, long] of [
      [0.09, 0.12],
      [0.24, 0.24],
    ] as const) {
      b.cylinder(
        "gloss",
        s * x * k,
        (6.88 - long) * k,
        1.62 * k,
        0.012 * k,
        long * k,
        7,
        0xfbfaf5,
        0.055 * k,
      );
      b.cylinder(
        "gloss",
        s * x * k,
        6.52 * k,
        1.66 * k,
        0.055 * k,
        long * 0.8 * k,
        7,
        0xfbfaf5,
        0.012 * k,
      );
    }
}
function merlionPark(b: City): void {
  b.district = "hero-merlion";
  b.at(MERLION.x, 0, MERLION.z, MERLION.yaw, () => {
    merlion(b, 1);
    b.pillar(0, 0, 0, 2.6, 1);
    b.pillar(0, 1, 0, 1.4, 5.4);
    b.solid(0, 5.9, 0.35, 2.7, 2.6, 2.6);
    b.perch("lion-head", 0, 8.56, 0.1, 0, "Head of the Merlion");
  });
  b.at(-27, 0, 7.3, HALF, () => {
    merlion(b, 0.24);
    b.pillar(0, 0, 0, 0.6, 2);
    b.perch("lion-cub", 0, 2.06, 0.02, 0);
  });
}

/** Giant columns before the wall from `p` to `q`: `out` metres off it, one at every bay. */
function colonnade(
  b: City,
  p: P2,
  q: P2,
  y0: number,
  y1: number,
  out: number,
  bay: number,
  r: number,
  color: number,
  solid = true,
): void {
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [dx, dz] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
  const n = Math.max(1, Math.round(long / bay));
  for (let i = 0; i <= n; i += 1) {
    const s = mix(r, long - r, i / n);
    const [x, z] = [p[0] + dx * s - dz * out, p[1] + dz * s + dx * out];
    const h = y1 - y0;
    b.lathe(
      "concrete",
      x,
      z,
      [
        [r * 1.3, y0],
        [r * 1.3, y0 + 0.3],
        [r * 1.12, y0 + 0.42],
        [r, y0 + 0.6],
        [r * 0.99, y0 + h * 0.4],
        [r * 0.83, y1 - 0.75],
        [r * 0.86, y1 - 0.6],
        [r * 0.83, y1 - 0.55],
        [r * 1.12, y1 - 0.3],
        [r * 1.14, y1 - 0.28],
      ],
      18,
      color,
    );
    b.box("concrete", x, y1 - 0.29, z, r * 2.4, 0.29, r * 2.4, {
      color,
      yaw: Math.atan2(-dz, dx),
    });
    if (solid) b.pillar(x, y0, z, r * 1.05, h);
  }
}
/** A slab that runs round an outline: cornice, ledge, rim. */
export function band(
  b: City,
  ring: Outline,
  y0: number,
  y1: number,
  color: number,
  solid = true,
): void {
  walls(b, "concrete", ring, y0, y1, color);
  lid(b, "concrete", ring, y1, color);
  lid(b, "concrete", ring, y0, 0xb7b3a9, true);
  if (solid) b.prism(ring, y0, y1);
}
/** Tiles that climb from one outline to a smaller one of as many corners. */
function skirt(b: City, low: Outline, y0: number, high: Outline, y1: number, color: number): void {
  low.forEach((p, i) => {
    const j = (i + 1) % low.length;
    const [q, r, s] = [low[j], high[j], high[i]] as [P2, P2, P2];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const up = Math.hypot(s[0] - p[0], s[1] - p[1], y1 - y0);
    b.quad(
      "roof",
      [V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(r[0], y1, r[1]), V(s[0], y1, s[1])],
      [
        [0, 0],
        [long / 2.6, 0],
        [long / 2.6, up / 2.6],
        [0, up / 2.6],
      ],
      color,
    );
  });
}

/** The old post office: granite, giant columns, a strip of tiles under white upper floors. */
function fullertonHotel(b: City): void {
  b.district = "hero-fullerton";
  const survey = outward(outline("The Fullerton Hotel"));
  const swap = (table: readonly (readonly [P2, P2])[]): Outline =>
    survey.map(
      (p) => table.find(([from]) => Math.hypot(from[0] - p[0], from[1] - p[1]) < 0.2)?.[1] ?? p,
    );
  // The two fronts with rooms behind them stand exactly on the planes of layout.ts.
  const ring = swap([
    [
      [-140.9, 17.4],
      [-140, 17.4],
    ],
    [
      [-140.1, 40.1],
      [-140, 40.1],
    ],
    [
      [-141.4, 90.1],
      [-141.2, 90.1],
    ],
    [
      [-143.4, 120.4],
      [-141.2, 120.6],
    ],
  ]);
  const deep = 3.8;
  const core = swap([
    [
      [-140.9, 17.4],
      [-140 - deep, 17.4],
    ],
    [
      [-140.1, 40.1],
      [-140 - deep, 40.1],
    ],
    [
      [-141.4, 90.1],
      [-141.2 - deep, 90.1],
    ],
    [
      [-143.4, 120.4],
      [-141.2 - deep, 120.6],
    ],
  ]);
  const [base, top] = [7, 19];
  b.prism(ring, 0, base - 0.2);
  b.prism(core, base - 0.2, top);
  fronts(b, ring, 0, 1.1, 15, 400, 1.1, 0xb9b5ab);
  fronts(b, ring, 1.1, base - 0.9, 12, 5, 4.9, 0xb9b2a2);
  band(b, grow(ring, 1.9), base - 0.9, base - 0.3, GRANITE);
  for (const [i, p] of ring.entries()) {
    const q = ring[(i + 1) % ring.length] as P2;
    const room = FULLERTON.fronts.findIndex(
      (f) => Math.abs(p[0] - f.x) < 0.01 && Math.abs(q[0] - f.x) < 0.01,
    );
    if (room >= 0)
      roomFront(b, room as 0 | 1, Math.min(p[1], q[1]), Math.max(p[1], q[1]), base, top);
    else front(b, p, q, base - 0.3, top, 12, 5, 4, GRANITE);
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 9 && room < 0)
      colonnade(b, p, q, base - 0.3, top - 0.6, 1.15, 5, 0.56, GRANITE);
  }
  for (const f of FULLERTON.fronts)
    colonnade(
      b,
      [f.x, f.from + f.bay * f.bays],
      [f.x, f.from],
      base - 0.3,
      top - 0.6,
      1.15,
      f.bay,
      0.5,
      GRANITE,
    );
  band(b, grow(ring, 1.8), top - 0.6, top + 1, GRANITE);
  band(b, grow(ring, 2.3), top + 1, top + 1.5, 0xccc6b8);
  // Above the cornice the plan is simpler.
  const upper = outward([
    [-200, 56],
    [-175, 9.5],
    [-169, 7.5],
    [-152.5, 8],
    [-142.5, 14],
    [-140, 40],
    [-127, 47],
    [-123.5, 62],
    [-127, 83],
    [-140, 91],
    [-143, 121],
    [-151, 128],
    [-169, 132],
    [-175, 128],
    [-199, 78],
  ]);
  // Three plain storeys carry the eaves to the 36.6 m the walls really have.
  const eaves = top + 12;
  fronts(b, upper, top + 1.5, eaves, 9, 3.4, 3.5, GRANITE);
  band(b, grow(upper, 0.9), eaves, eaves + 0.5, 0xccc6b8);
  b.prism(upper, top + 1.5, eaves + 0.5);
  const inner = inset(upper as P2[], 4.2);
  skirt(b, grow(upper, 0.6), eaves + 0.5, inner, eaves + 4.4, TILE);
  for (let s = 0; s < 4; s += 1)
    b.prism(inset(upper as P2[], s * 1.05), eaves + 0.5, eaves + 1.2 + s);
  // Dormers in the tiles.
  upper.forEach((p, i) => {
    const q = upper[(i + 1) % upper.length] as P2;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.floor(long / 5.5);
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      b.at(
        mix(p[0], q[0], t),
        eaves + 0.9,
        mix(p[1], q[1], t),
        Math.atan2(-(q[1] - p[1]), q[0] - p[0]),
        () => {
          b.box("plaster", 0, 0, -1.35, 1.7, 1.7, 2.2, { color: 0xf1eee6 });
          b.panel("windows", 0, 0.85, -0.24, 1.3, 1.2, windowCell(k + i), {
            color: 0x9aa0a0,
          });
          b.box("concrete", 0, 1.7, -1.25, 2.1, 0.18, 2.6, { color: 0xccc6b8 });
        },
      );
    }
  });
  const white = 0xddd9cd;
  fronts(b, inner, eaves + 4, eaves + 11, 6, 4, 3.5, white);
  band(b, grow(inner, 0.7), eaves + 11, eaves + 11.5, white);
  const last = inset(inner as P2[], 5);
  fronts(b, last, eaves + 11.5, eaves + 15, 9, 3.4, 3.5, white);
  band(b, grow(last, 0.6), eaves + 15, eaves + 15.5, white);
  b.prism(inner, eaves + 0.5, eaves + 11);
  b.prism(last, eaves + 11, eaves + 15);
  // The little lighthouse tower on the roof.
  b.at(-161, eaves + 15.5, 48, 0.35, () => {
    b.box("plaster", 0, 0, 0, 7.5, 8, 7.5, { color: white });
    for (const yaw of [0, HALF, Math.PI, -HALF])
      for (const x of [-2, 0, 2])
        b.panel(
          "windows",
          Math.cos(yaw) * x + Math.sin(yaw) * 3.78,
          4,
          -Math.sin(yaw) * x + Math.cos(yaw) * 3.78,
          1.1,
          3.4,
          windowCell(x + 5),
          { color: 0x8a9696, yaw },
        );
    b.box("plaster", 0, 8, 0, 8.6, 0.5, 8.6, { color: white });
    b.box("plaster", 0, 8.5, 0, 5, 2.4, 5, { color: white });
    b.box("plaster", 0, 10.9, 0, 5.8, 0.4, 5.8, { color: white });
    b.solid(0, 0, 0, 8, 11.3, 8);
    b.perch("fullerton-tower", 0, 11.32, 0, HALF, "Little white tower of the Fullerton");
  });
  b.perch("fullerton-ledge", -139, base - 0.28, 30, HALF);
}
/** One granite front whose windows are real holes; behind six of them are the sleepers' rooms. */
function roomFront(b: City, which: 0 | 1, z0: number, z1: number, base: number, top: number): void {
  const f = FULLERTON.fronts[which];
  b.at(f.x, 0, f.from, HALF, () => {
    const [x0, x1] = [f.from - z1, f.from - z0];
    b.wall("concrete", x0, x1, base - 0.3, base, 0, [], GRANITE);
    FULLERTON.floors.forEach((y, floor) => {
      const next = FULLERTON.floors[floor + 1] ?? top;
      const bays = Array.from({ length: f.bays }, (_, i) => -f.bay * (i + 0.5));
      b.wall(
        "concrete",
        x0,
        x1,
        y,
        next,
        0,
        bays.map((x) => ({ depth: 0.2, h: 1.5, w: 2.4, x, y: y + 0.6 })),
        GRANITE,
      );
      bays.forEach((x, bay) => {
        b.box("concrete", x, y + 2.22, 0.06, 2.9, 0.24, 0.16, {
          color: 0xcfc9bb,
        });
        for (const s of [-1, 1])
          b.box("concrete", x + s * 1.33, y + 0.5, 0.05, 0.22, 1.74, 0.12, {
            color: 0xcfc9bb,
          });
        const open = SLEEPER_WINDOWS.some(
          (w) => w.x === f.x && w.y === y && Math.abs(w.z - (f.from - x)) < 0.01,
        );
        if (open) {
          // The room has its own shell; this fills what is left of the bay round it.
          for (const s of [-1, 1]) b.solid(x + s * 2.35, y - 0.2, -1.9, 0.3, 4.2, 3.8);
          b.solid(x, y + 3, -1.9, 5, next - y - 3.2, 3.8);
          return;
        }
        b.solid(x, y - 0.2, -1.95, 5, next - y, 3.7);
        for (const s of [-1, 1])
          b.panel(
            "windows",
            x + s * 0.6,
            y + 1.35,
            -0.17,
            1.2,
            1.5,
            windowCell(bay * 5 + floor * 3 + s),
            { color: 0x9aa3a3 },
          );
        b.box("metal", x, y + 0.6, -0.13, 0.07, 1.5, 0.07, { color: 0xe8e6df });
        b.box("metal", x, y + 1.62, -0.13, 2.4, 0.06, 0.07, {
          color: 0xe8e6df,
        });
      });
    });
    for (const [a, c] of [
      [x0, -f.bay * f.bays],
      [0, x1],
    ] as const)
      b.solid((a + c) / 2, base - 0.2, -1.95, c - a, top - base + 0.2, 3.7);
  });
}

/** Two glass storeys on the promenade under a roof of three long waves. */
function oneFullerton(b: City): void {
  b.district = "hero-one-fullerton";
  const ring = outward(outline("One Fullerton"));
  fronts(b, ring, 0, 8, SMOKE, 3, 4, 0x707b7e);
  b.prism(ring, 0, 8);
  b.at(-60.8, 0, 118, Math.atan2(-0.942, -0.334), () => {
    const [long, wide] = [170, 34];
    const wave = (u: number): number => {
      const t = (u * 3) % 1;
      return 7.9 + 4.6 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.1)) * (1 - 0.35 * t);
    };
    const at = (u: number, v: number, lift: number): Vector3 => {
      const x = (u - 0.5) * long;
      // The ends are cut round like the plan.
      const w =
        (wide / 2) *
        Math.min(1, Math.sqrt(Math.max(0.12, 1 - (Math.max(0, Math.abs(x) - 62) / 24) ** 2)));
      return V(x, wave(u) + lift + (v - 0.5) ** 2 * 1.4, (0.5 - v) * 2 * w);
    };
    skin(b, "metal", (u, v) => at(Math.min(0.99999, u), v, 0.3), 90, 6, {
      color: 0x8d979d,
    });
    skin(b, "metal", (u, v) => at(Math.min(0.99999, u), v, 0), 90, 6, {
      color: 0x6b7276,
      flip: true,
    });
    // The glass climbs to the roof between the storeys and the waves.
    for (const side of [1, -1])
      skin(
        b,
        "facade",
        (u, v) =>
          V(
            side * (u - 0.5) * 146,
            mix(7.9, Math.max(8, wave(0.5 + side * (u - 0.5) * (146 / long)) + 0.4), v),
            side * 14.3,
          ),
        90,
        1,
        { color: 0x7f8b8e, front: [14, 49, 1] },
      );
    for (const v of [0, 1])
      b.tube(
        "metal",
        Array.from({ length: 91 }, (_, i) => at(Math.min(0.99999, i / 90), v, 0.15)),
        0.2,
        6,
        0xdadfe0,
      );
    for (let i = 0; i < 34; i += 1) {
      const u = (i + 0.5) / 34;
      const y = wave(u);
      b.solid((u - 0.5) * long, 7.8, 0, long / 34, y - 7.5, wide * 0.92);
      for (const s of [-1, 1]) {
        const x = (u - 0.5) * long;
        if (Math.abs(x) < 72)
          b.bar("metal", V(x, 0, s * 15.4), V(x, y, s * 15.4), 0.12, 0xdadfe0, 8);
      }
    }
    const crest = at(0.5, 0.5, 0.3);
    b.perch("one-fullerton", crest.x, crest.y, crest.z, 0);
  });
}

function waterboatHouse(b: City): void {
  b.district = "hero-fullerton";
  const ring = outward(outline("The Fullerton Waterboat House"));
  const white = 0xf5f3ee;
  for (const [y0, y1] of [
    [0, 4.2],
    [4.7, 8.2],
    [8.7, 12],
  ] as const)
    fronts(b, ring, y0, y1, 11, 2.6, 3.8, white, y0 === 0);
  for (const y of [4.2, 8.2, 12]) band(b, grow(ring, 0.6), y, y + 0.5, white, false);
  b.prism(ring, 0, 12.5);
  b.cylinder("plaster", -109, 12.5, -25, 3.4, 4, 24, white);
  b.lathe(
    "plaster",
    -109,
    -25,
    [
      [3.9, 16.5],
      [3.9, 16.9],
      [0, 17],
    ],
    24,
    white,
  );
  b.pillar(-109, 12.5, -25, 3.7, 4.4);
}

/** A theatre under a shell of glass and thousands of folded aluminium shades, on V-shaped legs. */
function shell(b: City, name: string, high: number, perch: string, label: string): void {
  b.district = `hero-${perch}`;
  const ring = rounded(outward(outline(name)), 2);
  const line = around(ring);
  const [cx, cz] = middle(ring);
  const rim = 8.4;
  const at = (u: number, v: number, lift = 0): Vector3 => {
    const [x, z] = line(u);
    const c = Math.cos(v * HALF) ** 0.62 * (1 + 0.07 * Math.sin(Math.PI * Math.min(1, v * 1.7)));
    const [dx, dz] = [x - cx, z - cz];
    const l = Math.hypot(dx, dz) || 1;
    const out = c + (lift * Math.cos(v * HALF)) / l;
    return V(
      cx + dx * out,
      rim + high * Math.sin(v * HALF) ** 0.9 + lift * Math.sin(v * HALF),
      cz + dz * out,
    );
  };
  skin(b, "facade", (u, v) => at(u, v * 0.995), 72, 18, {
    color: 0x8fa9a6,
    front: [14, 118, 24],
  });
  const rows = 22;
  for (let j = 0; j < rows; j += 1) {
    const v0 = 0.05 + (j / rows) * 0.93;
    const dv = 0.93 / rows;
    const n = Math.max(6, Math.round(92 * Math.cos(v0 * HALF) ** 0.62));
    for (let i = 0; i < n; i += 1) {
      const u = (i + (j % 2) / 2) / n;
      // Toward the bay and near the rim the shades stand open; on the roof and against the west sun they close.
      const [x, z] = line(u);
      const sunny = ((x - cx) * -0.8 + (z - cz) * -0.3) / Math.hypot(x - cx, z - cz);
      const s = Math.min(1, 0.36 + 0.5 * ease(Math.min(1, v0 * 1.5)) + 0.34 * Math.max(0, sunny));
      const [l, r, t] = [
        at(u - (0.5 * s) / n, v0),
        at(u + (0.5 * s) / n, v0),
        at(u, v0 + dv * 1.25 * s),
      ];
      const p = at(u, v0 + dv * 0.95 * s, 0.5 + 0.75 * s);
      const color = (i + j) % 5 ? 0xcdc3aa : 0xb9ae94;
      const uv = [
        [0, 0],
        [1, 0],
        [0.5, 1],
        [0.5, 1],
      ] as const;
      b.quad("metal", [l, r, p, p], uv, color, facing(l, r, p));
      b.quad("metal", [r, t, p, p], uv, 0xe0d8c4, facing(r, t, p));
      b.quad("metal", [t, l, p, p], uv, 0xe0d8c4, facing(t, l, p));
    }
  }
  // Rim, legs and foyer.
  const edge = (u: number, d: number): P2 => {
    const [x, z] = line(u);
    const l = Math.hypot(x - cx, z - cz);
    return [cx + (x - cx) * (1 + d / l), cz + (z - cz) * (1 + d / l)];
  };
  const pink = 0xe6d2c8;
  const lip = (u: number, v: number): Vector3 => {
    const w = v * TAU;
    const [x, z] = edge(u, 0.9 - 1.5 * Math.cos(w));
    return V(x, rim + 0.1 - 0.95 * Math.sin(w) + 0.25 * Math.cos(w), z);
  };
  skin(b, "gloss", lip, 90, 10, { color: pink });
  const legs = Math.round(
    ring.reduce(
      (s, p, i) =>
        s +
        Math.hypot(
          (ring[(i + 1) % ring.length] as P2)[0] - p[0],
          (ring[(i + 1) % ring.length] as P2)[1] - p[1],
        ),
      0,
    ) / 11,
  );
  for (let i = 0; i < legs; i += 1) {
    const u = i / legs;
    const [x, z] = edge(u, -0.6);
    for (const s of [-1, 1]) {
      const [tx, tz] = edge(u + (s * 0.42) / legs, 1);
      b.tube(
        "gloss",
        [V(x, -0.2, z), V(mix(x, tx, 0.05), 1.6, mix(z, tz, 0.05)), V(tx, rim - 0.5, tz)],
        (t) => 0.42 - 0.12 * t,
        10,
        pink,
      );
    }
    b.pillar(x, 0, z, 0.5, 4);
  }
  const foyer = Array.from({ length: 48 }, (_, i) => edge(i / 48, -3.6));
  fronts(b, outward(foyer), 0, rim, 14, 2.2, 4.2, 0x9fb1b0, true);
  b.prism(foyer, 0, rim);
  for (let j = 0; j < 9; j += 1) {
    const [v0, v1] = [j / 9, (j + 1) / 9];
    b.prism(
      Array.from({ length: 24 }, (_, i) => {
        const p = at(i / 24, v0, 0.5);
        return [p.x, p.z] as const;
      }),
      at(0, v0).y - 0.6,
      at(0, v1).y,
    );
  }
  b.lathe(
    "metal",
    cx,
    cz,
    [
      [1.2, rim + high + 0.2],
      [1, rim + high + 0.9],
      [0, rim + high + 1],
    ],
    18,
    0xcdc3aa,
  );
  b.perch(perch, cx, rim + high + 1.02, cz, 0, label);
}
const facing = (a: Vector3, c: Vector3, p: Vector3): Vector3[] =>
  Array(4).fill(c.clone().sub(a).cross(p.clone().sub(a)).normalize());

/** White sails over the stage at the water, and the steps that face it. */
function outdoorTheatre(b: City): void {
  b.district = "hero-esplanade-stage";
  const sail = (
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    rise: number,
    peaks: number,
  ): void => {
    b.at(x, 0, z, 0, () => {
      const f = (u: number, v: number): Vector3 => {
        const pinch = 1 - 0.16 * Math.sin(Math.PI * v);
        return V(
          (u - 0.5) * w * pinch,
          y +
            rise * (2 * v - 1) ** 2 * 0.5 +
            rise * 0.8 * Math.abs(Math.sin(Math.PI * peaks * u)) ** 1.6 * (1 - 0.5 * v),
          (0.5 - v) * d * (1 - 0.3 * (2 * u - 1) ** 2),
        );
      };
      skin(b, "plain", f, 48, 10, { color: 0xf7f7f3 });
      skin(b, "plain", (u, v) => f(u, v).add(V(0, -0.06, 0)), 48, 10, {
        color: 0xe4e4de,
        flip: true,
      });
      for (let i = 0; i < 12; i += 1) {
        const p = f((i + 0.5) / 12, 0.5);
        b.solid(p.x, p.y - 0.4, 0, w / 12, 0.6, d * 0.7);
      }
      for (let i = 0; i <= peaks; i += 1) {
        const p = f(i / peaks, 0);
        b.tube("metal", [V(p.x * 1.02, 0, p.z + 1.2), p], 0.16, 8, 0xf2f2ee);
        b.pillar(p.x * 1.02, 0, p.z + 1.2, 0.2, 5);
      }
    });
  };
  sail(165, -231, 46, 20, 9, 4.4, 4);
  sail(166, -212, 30, 14, 7.5, 3.6, 3);
  for (const [x, z, lean] of [
    [146, -217, -2.6],
    [186, -217, 2.6],
  ] as const) {
    b.bar("metal", V(x, 0, z), V(x + lean, 24, z + 1), 0.28, 0xf5f5f1, 12);
    for (const [ex, ez] of [
      [150, -230],
      [180, -230],
      [166, -219],
    ] as const)
      b.bar("steel", V(x + lean * 0.96, 23, z + 1), V(ex, 12, ez), 0.03, 0xdedede, 4);
    b.pillar(x, 0, z, 0.35, 23);
  }
  b.cylinder("planks", 166, 0, -212, 12, 0.9, 40, 0xc9a882);
  b.pillar(166, 0, -212, 12, 0.9);
  for (let r = 0; r < 5; r += 1)
    b.box("concrete", 165, 0, -227 - r * 2.2, 30 + r * 2, 0.4 + r * 0.42, 2.2, {
      color: 0xd3cbbf,
    });
  for (let r = 0; r < 5; r += 1) b.solid(165, 0, -227 - r * 2.2, 30 + r * 2, 0.4 + r * 0.42, 2.2);
}

/** A tiled roof with four slopes; its ridge runs along local X. */
function hipped(
  b: City,
  x: number,
  z: number,
  yaw: number,
  long: number,
  wide: number,
  y: number,
  rise: number,
  color: number,
): void {
  b.at(x, 0, z, yaw, () => {
    const [l, w] = [long / 2, wide / 2];
    const low = outward([
      [-l, -w],
      [l, -w],
      [l, w],
      [-l, w],
    ]);
    const k = Math.max(0.1, l - w);
    const high = low.map(([px]) => [Math.sign(px) * k, 0] as const);
    skirt(b, low, y, high, y + rise, color);
    b.tube("roof", [V(-k, y + rise, 0), V(k, y + rise, 0)], 0.16, 7, color);
    for (let s = 0; s < 4; s += 1)
      b.solid(0, y + (s * rise) / 4, 0, long - s * w * 0.5, rise / 4, wide - s * w * 0.5 - 0.6);
  });
}

/** The two grey courts that face the Padang behind their Corinthian columns. */
function courts(b: City): void {
  for (const [name, top] of [
    ["Old City Hall", 19],
    ["Old Supreme Court", 18],
  ] as const) {
    b.district = `hero-${name.split(" ")[1]?.toLowerCase()}`;
    const ring = outward(outline(name));
    fronts(b, ring, 0, 5.4, 12, 4.4, 5.4, 0xc6c2b6);
    fronts(b, ring, 5.4, top, 12, 4.4, 4.5, 0xd2cec2);
    band(b, grow(ring, 0.7), 5, 5.5, 0xdcd8cd, false);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length] as P2;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const east = (-(q[1] - p[1]) * 0.87 + (q[0] - p[0]) * 0.49) / long;
      if (long > 8 && east > 0.8) colonnade(b, p, q, 5.5, top, 1.3, 4.6, 0.62, 0xdad6ca);
    });
    band(b, grow(ring, 2), top, top + 2.2, 0xd8d4c8, false);
    band(b, grow(ring, 2.6), top + 2.2, top + 2.8, 0xe0dcd1, false);
    const attic = inset(ring as P2[], 1.5);
    fronts(b, attic, top + 2.8, top + 6, 12, 4.4, 3.2, 0xd2cec2);
    lid(b, "concrete", attic, top + 6, 0xb9b5ac);
    b.prism(ring, 0, top + 2.8);
    b.prism(attic, top + 2.8, top + 6);
  }
  // Red tiles on the four wings round the dome's court.
  const [across, along] = [Math.atan2(-0.49, 0.872), Math.atan2(-0.872, -0.49)];
  for (const [rx, rz, yaw, long] of [
    [-347.5, -313.5, along, 72],
    [-385.5, -335, along, 72],
    [-378.5, -300.5, across, 44],
    [-353.5, -346.5, across, 44],
  ] as const)
    hipped(b, rx, rz, yaw, long, 14, 24, 4.6, 0xc07a5c);
  // The green dome of the Supreme Court on its drum of columns.
  const [x, z] = [-364, -327];
  const y = 24;
  const copper = 0x86ab9b;
  b.cylinder("concrete", x, y, z, 12.5, 3, 40, 0xcfcbc0);
  b.cylinder("concrete", x, y + 3, z, 8.6, 8, 40, 0xd8d4c9);
  for (let i = 0; i < 20; i += 1) {
    const a = (i / 20) * TAU;
    b.cylinder(
      "concrete",
      x + Math.sin(a) * 9.8,
      y + 3,
      z + Math.cos(a) * 9.8,
      0.42,
      7,
      10,
      0xe0dcd1,
      0.36,
    );
    b.at(x, 0, z, a + TAU / 40, () =>
      b.panel("windows", 0, y + 6.4, 8.64, 1.1, 3, windowCell(i), {
        color: 0x8f9896,
      }),
    );
  }
  b.lathe(
    "concrete",
    x,
    z,
    [
      [10.5, y + 10],
      [10.8, y + 10.4],
      [10.8, y + 11],
      [9.4, y + 11.1],
    ],
    40,
    0xe0dcd1,
  );
  b.lathe(
    "metal",
    x,
    z,
    Array.from({ length: 13 }, (_, i): [number, number] => [
      9.2 * Math.cos((i / 12) * 1.42),
      y + 11 + 10 * Math.sin((i / 12) * 1.42),
    ]),
    40,
    copper,
  );
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU;
    b.tube(
      "metal",
      Array.from({ length: 9 }, (_, k) => {
        const w = (k / 8) * 1.42;
        return V(
          x + Math.sin(a) * 9.3 * Math.cos(w),
          y + 11 + 10.1 * Math.sin(w),
          z + Math.cos(a) * 9.3 * Math.cos(w),
        );
      }),
      0.14,
      5,
      0x9dbdae,
    );
  }
  b.cylinder("concrete", x, y + 20.7, z, 1.5, 3, 14, 0xe0dcd1);
  b.lathe(
    "metal",
    x,
    z,
    [
      [1.9, y + 23.7],
      [1.3, y + 24.9],
      [0.12, y + 26],
      [0.06, y + 28.4],
      [0, y + 28.41],
    ],
    14,
    copper,
  );
  b.pillar(x, y, z, 12.5, 3);
  b.pillar(x, y + 3, z, 10.4, 8);
  for (const [r, h] of [
    [9.2, 3],
    [7.8, 6],
    [5, 8.6],
    [2, 13],
  ] as const)
    b.pillar(x, y + 11, z, r, h);
  b.perch("court-dome", x, y + 23.72, z + 1.7, 1.05, "Green dome of the old Supreme Court");
}

/** White walls, orange roofs, and the clock tower between the two halls. */
function victoria(b: City): void {
  b.district = "hero-victoria";
  const ring = outward(outline("Victoria Theatre and Concert Hall"));
  const white = 0xf3f1ea;
  fronts(b, ring, 0, 6.5, 12, 4, 6.5, white);
  fronts(b, ring, 6.5, 14.5, NICHES, 3.6, 8, white);
  band(b, grow(ring, 0.5), 6.2, 6.7, 0xfbf9f3, false);
  band(b, grow(ring, 0.9), 14.5, 15.3, 0xfbf9f3, false);
  b.prism(ring, 0, 15.3);
  const yaw = -0.607;
  // Two halls side by side: a high roof over each, a pointed front at every end, and round
  // fronts over the two bays that step out toward the Padang.
  b.at(-319, 0, -178.5, yaw, () => {
    for (const [x, z, long, wide, rise] of [
      [1, -6.6, 40, 18, 6.6],
      [1, 34, 44, 25, 7],
      [1.6, -6.6, 62, 13, 4.2],
      [1.3, 34, 62, 14, 4.2],
    ] as const)
      gable(b, x, z, 0, long, wide, 15.3, rise, TILE, white);
    for (const x of [-18, 21]) {
      gable(b, x, -21.6, HALF, 2.6, 10, 15.3, 4.4, white, white, true);
      gable(b, x, -15, HALF, 11, 7.6, 15.3, 3, TILE, white);
    }
    gable(b, 21, 49, HALF, 7, 9, 15.3, 3.4, TILE, white);
  });
  b.at(-307, 0, -153, yaw, () => {
    b.box("plaster", 0, 0, 0, 8.6, 33, 8.6, { color: white });
    for (const y of [15.5, 23, 31.5])
      b.box("concrete", 0, y, 0, 9.8, 0.7, 9.8, { color: 0xfbf9f3 });
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        b.box("concrete", s * 3.95, 16.2, t * 3.95, 1.1, 15.3, 1.1, {
          color: 0xfbf9f3,
        });
    b.box("plaster", 0, 33, 0, 7.2, 7, 7.2, { color: white });
    b.box("concrete", 0, 40, 0, 8.4, 0.6, 8.4, { color: 0xfbf9f3 });
    for (const w of [0, HALF, Math.PI, -HALF])
      b.at(0, 0, 0, w, () => {
        b.panel("windows", 0, 19.4, 4.32, 1.9, 4.6, windowCell(3), {
          color: 0x8a9494,
        });
        b.panel("windows", 0, 27, 4.32, 2.4, 5.4, windowCell(5), {
          color: 0x8a9494,
        });
        clockFace(b, 0, 36.4, 3.62, 1.75);
      });
    b.cylinder("plaster", 0, 40.6, 0, 2.9, 4.2, 8, white);
    for (let i = 0; i < 8; i += 1)
      b.cylinder(
        "concrete",
        Math.sin((i * TAU) / 8) * 3.3,
        40.6,
        Math.cos((i * TAU) / 8) * 3.3,
        0.3,
        4,
        8,
        0xfbf9f3,
      );
    b.lathe(
      "metal",
      0,
      0,
      [
        [3.9, 44.8],
        [3.7, 45.2],
        [3.3, 47],
        [2.2, 49],
        [0.8, 50],
        [0.6, 51.4],
        [0.2, 52],
        [0.06, 54.5],
        [0, 54.51],
      ],
      24,
      0x9aa79f,
    );
    b.solid(0, 0, 0, 9.2, 33, 9.2);
    b.solid(0, 33, 0, 8, 7.6, 8);
    b.pillar(0, 40.6, 0, 3.6, 7);
    b.perch("clock-tower", 3.6, 40.62, 3.6, 0.8, "Clock tower of the Victoria Theatre");
  });
}
/** A white dial with its hands at five to nine. */
export function clockFace(b: City, x: number, y: number, z: number, r: number): void {
  b.at(x, y, z, 0, () => {
    b.tube("gloss", [V(0, 0, -0.1), V(0, 0, 0.06)], r, 32, 0xf8f6ee, true);
    b.tube(
      "gloss",
      Array.from({ length: 33 }, (_, i) =>
        V(Math.sin((i / 32) * TAU) * r, Math.cos((i / 32) * TAU) * r, 0.07),
      ),
      r * 0.07,
      6,
      0x2c302e,
    );
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      b.bar(
        "plain",
        V(Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.74, 0.075),
        V(Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9, 0.075),
        r * 0.025,
        0x1c1f1e,
        4,
      );
    }
    for (const [a, l, w] of [
      [(8.9 / 12) * TAU, 0.5, 0.05],
      [(55 / 60) * TAU, 0.78, 0.032],
    ] as const)
      b.bar(
        "plain",
        V(0, 0, 0.1),
        V(Math.sin(a) * r * l, Math.cos(a) * r * l, 0.1),
        r * w,
        0x1c1f1e,
        4,
      );
  });
}

/** Saint Andrew's: white Gothic, a long nave with a crossing, and a tall spire at its south-west end. */
function cathedral(b: City): void {
  b.district = "hero-cathedral";
  const white = 0xf6f5f0;
  const lead = 0x8f9391;
  const ring = outward(outline("Saint Andrew's Cathedral"));
  walls(b, "plaster", ring, 0, 8, white);
  lid(b, "metal", ring, 8, lead);
  b.prism(ring, 0, 8);
  /** A pointed window with a thin frame, on the plane z = 0. */
  const lancet = (x: number, y: number, z: number, w: number, h: number): void => {
    const arch = (t: number, s: number, g: number): Vector3 =>
      V(x + s * (w / 2 + g) * (1 - t ** 1.7), y + h * 0.66 + (h * 0.34 + g) * t, z);
    b.box("glass", x, y, z, w, h * 0.66, 0.06, {
      color: 0x5b6b74,
      skip: "yYz",
    });
    for (let i = 0; i < 5; i += 1) {
      const [t0, t1] = [i / 5, (i + 1) / 5];
      const off = V(0, 0, 0.03);
      b.quad(
        "glass",
        [
          arch(t0, -1, 0).add(off),
          arch(t0, 1, 0).add(off),
          arch(t1, 1, 0).add(off),
          arch(t1, -1, 0).add(off),
        ],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        0x5b6b74,
      );
    }
    for (const s of [-1, 1])
      b.tube(
        "plaster",
        [
          V(x + s * (w / 2 + 0.08), y, z + 0.05),
          ...Array.from({ length: 6 }, (_, i) => arch(i / 5, s, 0.08).add(V(0, 0, 0.05))),
        ],
        0.09,
        5,
        0xffffff,
      );
    b.bar("plaster", V(x, y, z + 0.05), V(x, y + h * 0.92, z + 0.05), 0.05, 0xffffff, 4);
  };
  const pinnacle = (x: number, y: number, z: number, h: number, r: number): void => {
    b.box("plaster", x, y, z, r * 1.7, h * 0.45, r * 1.7, { color: white });
    b.lathe(
      "plaster",
      x,
      z,
      [
        [r * 1.05, y + h * 0.45],
        [0.04, y + h],
        [0, y + h + 0.01],
      ],
      8,
      white,
    );
  };
  const block = (
    x: number,
    z: number,
    long: number,
    wide: number,
    y0: number,
    eave: number,
    rise: number,
  ): void => {
    // Ridge along local X.
    b.box("plaster", x, y0, z, long, eave - y0, wide, {
      color: white,
      skip: "yY",
    });
    const [l, w] = [long / 2, wide / 2];
    const flat = [
      [0, 0],
      [1, 0],
      [0.5, 1],
      [0.5, 1],
    ] as const;
    for (const s of [1, -1]) {
      b.face(
        "metal",
        V(x - s * l, eave, z + s * (w + 0.4)),
        V(s * long, 0, 0),
        V(0, rise, -s * (w + 0.4)),
        lead,
      );
      const [p, q, r] = [
        V(x + s * l, eave, z + s * w),
        V(x + s * l, eave, z - s * w),
        V(x + s * l, eave + rise, z),
      ];
      b.quad("plaster", [p, q, r, r], flat, white, Array(4).fill(V(s, 0, 0)));
    }
    b.solid(x, y0, z, long, eave - y0, wide);
    for (let s = 0; s < 3; s += 1)
      b.solid(x, eave + (s * rise) / 3, z, long, rise / 3, wide * (0.8 - s * 0.28));
  };
  // Local X runs up the nave, from the spire to the choir.
  b.at(-269, 0, -574, 1.134, () => {
    block(35, 0, 58, 11, 8, 15, 6.5);
    b.at(43, 0, 0, HALF, () => block(0, 0, 58, 10, 0, 14, 6));
    for (const s of [0, Math.PI])
      b.at(35, 0, 0, s, () => {
        for (let i = 0; i < 9; i += 1) {
          const x = -26 + i * 6.4;
          if (Math.abs((s ? -x : x) - 8) < 6) continue;
          lancet(x, 9.6, 5.52, 1.7, 4.6);
          pinnacle(x + 3.2, 14.8, 5.4, 3.4, 0.4);
        }
      });
    for (const s of [0, Math.PI])
      b.at(43, 0, 0, HALF + s, () =>
        b.at(29, 0, 0, HALF, () => {
          for (const x of [-2.7, 0, 2.7]) lancet(x, 3, 0.03, 1.8, x === 0 ? 11 : 8.5);
          for (const x of [-5, 5]) pinnacle(x, 13.6, -0.3, 5.5, 0.6);
        }),
      );
    b.at(3.5, 0, 0, 0, () => {
      b.box("plaster", 0, 0, 0, 9, 35, 9, { color: white });
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          b.box("plaster", s * 4.4, 0, t * 4.4, 1.7, 33.6, 1.7, {
            color: white,
          });
          pinnacle(s * 4.4, 33.6, t * 4.4, 9, 0.85);
        }
      for (const y of [12, 22, 34.4]) b.box("plaster", 0, y, 0, 9.7, 0.5, 9.7, { color: 0xffffff });
      for (const w of [0, HALF, Math.PI, -HALF])
        b.at(0, 0, 0, w, () => {
          lancet(0, 2.2, 4.52, 2.6, 8.4);
          for (const x of [-1.6, 1.6]) lancet(x, 24, 4.52, 1.6, 8.6);
          lancet(0, 14, 4.52, 1.8, 6.4);
        });
      b.lathe(
        "plaster",
        0,
        0,
        [
          [4.2, 34.9],
          [3.4, 40],
          [0.16, 62.4],
          [0.05, 65],
          [0, 65.01],
        ],
        8,
        white,
      );
      b.solid(0, 0, 0, 10, 35, 10);
      for (let i = 0; i < 6; i += 1) b.pillar(0, 35 + i * 4.6, 0, 3.7 - i * 0.6, 4.6);
      b.perch("cathedral-tower", 0, 34.92, 4.7, 0, "Tower of Saint Andrew's");
    });
  });
}

function cliffordPier(b: City): void {
  b.district = "hero-clifford";
  const ring = outward(outline("Clifford Pier"));
  const white = 0xf0ece2;
  const salmon = 0xc4685e;
  fronts(b, inset(ring as P2[], 0.9), 0, 6.6, SMOKE, 1.6, 6.6, 0x4a5052, true);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length] as P2;
    arcade(b, p, q, 0, 7, 5.4, white);
  });
  band(b, grow(ring, 0.7), 7, 7.8, 0xe4dfd4, false);
  lid(b, "concrete", inset(ring as P2[], 0.3), 7.83, 0x7a7876);
  b.prism(ring, 0, 7.8);
  // The long hall stands higher than its aisles; its white front looks over the bay.
  b.at(-108, 0, 323.2, -0.03, () => {
    b.box("plaster", 1, 7.8, -1.2, 76, 1.2, 15, { color: white, skip: "yY" });
    b.solid(1, 7.8, -1.2, 76, 1.2, 15);
    gable(b, 1, -1.2, 0, 78, 17, 8.9, 5, salmon, white, false, "metal");
    gable(b, 41.4, -1.2, 0, 0.9, 25, 7.8, 6.6, white, white);
    b.bar("plain", V(41.4, 14, -1.2), V(41.4, 19, -1.2), 0.07, white, 5);
  });
  // The slim white control tower of the customs house, and its cab of glass.
  const [x, z] = middle(outward(outline("Clifford Pier Lighthouse")));
  const turn = (key: "plaster" | "glass", color: number, ...at: P2[]): void =>
    b.lathe(key, x, z, at, 8, color);
  turn("plaster", 0xf5f3ec, [2.1, 0], [1.8, 13], [3.6, 14], [3.6, 14.9]);
  turn("glass", 0x55666c, [3.4, 14.9], [3.8, 17]);
  turn("plaster", 0xf5f3ec, [4.4, 17], [4.4, 17.5], [0, 18]);
  b.pillar(x, 0, z, 2, 14);
  b.pillar(x, 14, z, 4.2, 4);
}

/** The clubhouse on the Padang: tiled roofs in three tiers between two low terraces. */
function cricketClub(b: City): void {
  b.district = "hero-cricket";
  const cream = 0xe6dfcf;
  const tile = 0xc8704e;
  b.at(-264, 0, -234, -0.518, () => {
    const block = (x0: number, z0: number, x1: number, z1: number, top: number): Outline => {
      const ring = outward([
        [x0, z0],
        [x1, z0],
        [x1, z1],
        [x0, z1],
      ]);
      fronts(b, ring, 0, top, 12, 3.4, top > 7 ? top / 2 : top, cream);
      b.prism(ring, 0, top);
      return ring;
    };
    for (const [x0, x1] of [
      [-43, -18],
      [9, 36],
    ] as const) {
      const ring = block(x0, -11.5, x1, 6.6, 5.4);
      band(b, grow(ring, 0.5), 5.2, 5.6, 0xd6d0c2, false);
      band(b, grow(ring, 0.15), 5.6, 6.3, 0xd6d0c2);
      lid(b, "concrete", inset(ring as P2[], 0.4), 6.33, 0x7d6558);
      // Green blinds under a lean-to of tin.
      const [m, long] = [(x0 + x1) / 2, x1 - x0 - 4];
      b.box("plain", m, 2, -14, long, 2.1, 0.12, { color: 0x2c5145 });
      b.face("metal", V(m - long / 2, 4.1, -14.3), V(0, 1, 2.9), V(long, 0, 0), 0xa9aba6);
      for (let k = 0; k <= 5; k += 1)
        b.box("plain", x0 + 2 + (long * k) / 5, 0, -14, 0.2, 4.1, 0.2, { color: 0x2c5145 });
    }
    block(-18, -4, 12, 18, 10);
    block(-21.4, 2.4, -18, 11.6, 10);
    gable(b, -19, 7, 0, 5, 9.8, 10, 2.8, tile, cream);
    // The veranda toward the pitch.
    for (let k = 0; k <= 6; k += 1)
      b.box("plain", -17.6 + k * 4.4, 0, -9.4, 0.3, 5.6, 0.3, { color: 0x35564a });
    b.box("plain", -4.4, 3.6, -9.4, 26.4, 1.7, 0.1, { color: 0x2c5145 });
    b.face("roof", V(-18.4, 5.5, -10.4), V(0, 2.6, 6.6), V(28, 0, 0), tile, true);
    hipped(b, -3, 7, 0, 34, 25, 10, 5, tile);
    b.box("plaster", -3, 12, 7, 20, 1.8, 10, { color: cream, skip: "yY" });
    gable(b, -3, 7, 0, 23, 12.6, 13.6, 3.8, tile, cream);
  });
}

export function buildCivic(b: City): void {
  merlionPark(b);
  fullertonHotel(b);
  oneFullerton(b);
  waterboatHouse(b);
  shell(b, "Esplanade Concert Hall", 24, "concert-hall", "Spiky shell of the concert hall");
  shell(b, "Esplanade Theatre", 25, "theatre-shell", "Spiky shell of the theatre");
  outdoorTheatre(b);
  courts(b);
  victoria(b);
  cathedral(b);
  cliffordPier(b);
  cricketClub(b);
}
