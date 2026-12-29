// Gardens by the Bay on its real ground: the supertrees with their skyway, and the two glass houses.
import { CatmullRomCurve3, Color, type Vector3 } from "three";
import { BUILDINGS, outline } from "../../world/land.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import { type Outline, TAU, V, around, lid, mix, outward, skin } from "./shapes.js";
import { inset } from "./towers.js";

const WHITE = 0xf1f1ed;
/** Middle, height and crown radius, as surveyed. */
const SUPERTREES = [
  [1047.6, 542.8, 50, 17],
  [1025.2, 582.3, 42, 13],
  [1073.1, 500.3, 42, 13],
  [1069.3, 574.3, 37, 10.5],
  [1017.2, 613.2, 33, 9.5],
  [1108.2, 515.2, 37, 10.5],
  [1091.6, 535.9, 35, 10],
  [1037.4, 488.6, 35, 10],
  [1009.3, 503.5, 38, 11],
  [995.6, 536.4, 34, 9.5],
  [1100.5, 481.5, 32, 9],
  [1101.3, 564, 34, 9.5],
  [1238, 472, 30, 9],
  [1256, 502, 37, 10.5],
  [1276, 481, 27, 8.5],
] as const;
const SKYWAY = 22;

function supertree(b: City, x: number, z: number, h: number, r: number, i: number): void {
  const waist = h * 0.052;
  const neck = h * 0.62;
  b.at(x, 0, z, i * 1.3, () => {
    // Trunk: a concrete core under a skin of plants that thins out toward the neck.
    const trunk = (y: number): number => waist * (1 + 0.55 * (1 - y / neck) ** 3);
    b.lathe(
      "concrete",
      0,
      0,
      Array.from({ length: 9 }, (_, k): [number, number] => [
        trunk((k / 8) * neck) * 0.8,
        (k / 8) * neck,
      ]).concat([
        [waist * 0.8, h * 0.93],
        [0, h * 0.931],
      ]),
      16,
      0x9a9488,
    );
    for (let k = 0; k < h * 13; k += 1) {
      const y = 0.5 + rand(i, k, 1) ** 1.15 * (neck - 0.5);
      const a = rand(i, k, 2) * TAU;
      const s = 0.8 + rand(i, k, 3) * 0.9;
      const o = trunk(y) + 0.1;
      const hue = [0xffffff, 0xd8e6b0, 0xf0a9b8, 0xc4e09a, 0xffffff, 0xe7b46a][k % 6] as number;
      b.panel("broadLeaf", Math.sin(a) * o, y, Math.cos(a) * o, s, s, [0, 0, 1024, 1024], {
        color: hue,
        yaw: a + (rand(i, k, 4) - 0.5) * 1.2,
      });
    }
    // The crown: rods climb the trunk, sweep out like a funnel, and fork twice on the way.
    const rod = [0x7d3a68, 0x6f2f5e, 0x8a4776][i % 3] as number;
    const n = Math.round(r * 2.1);
    const flare = (a: number, t: number): Vector3 => {
      const out = trunk(neck) + 0.25 + (r - trunk(neck)) * t ** 2.1;
      const y = mix(neck * 0.72, h, t ** 0.72);
      return V(Math.sin(a) * out, y, Math.cos(a) * out);
    };
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * TAU;
      b.tube(
        "gloss",
        Array.from({ length: 9 }, (_, j) => flare(a, (j / 8) * 0.72)),
        0.13,
        6,
        rod,
      );
      for (const s of [-1, 1]) {
        const fork = (t: number): number => a + (s * ((t - 0.5) * 1.05 * TAU)) / n;
        b.tube(
          "gloss",
          Array.from({ length: 7 }, (_, j) =>
            flare(fork(0.5 + (j / 6) * 0.36), 0.5 + (j / 6) * 0.36),
          ),
          0.09,
          5,
          rod,
        );
        for (const s2 of [-1, 1])
          b.tube(
            "gloss",
            Array.from({ length: 5 }, (_, j) => {
              const t = 0.8 + (j / 4) * 0.2 + (k % 3) * 0.006 * j;
              return flare(fork(t) + (s2 * (t - 0.8) * 0.9 * TAU) / n, t);
            }),
            0.06,
            4,
            rod,
          );
      }
    }
    for (const t of [0.34, 0.5, 0.64, 0.76, 0.88])
      b.tube(
        "gloss",
        Array.from({ length: 41 }, (_, j) => flare((j / 40) * TAU, t)),
        0.06,
        4,
        rod,
      );
    // Solar disc on its spokes.
    const top = h * 0.965;
    const disc = r * 0.34;
    for (const q of [1, 0.55, 0.12])
      b.tube(
        "metal",
        Array.from({ length: 33 }, (_, j) =>
          V(Math.sin((j / 32) * TAU) * disc * q, top, Math.cos((j / 32) * TAU) * disc * q),
        ),
        0.12,
        5,
        WHITE,
      );
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * TAU;
      b.bar("metal", V(0, top, 0), V(Math.sin(a) * disc, top, Math.cos(a) * disc), 0.08, WHITE, 5);
    }
    b.pillar(0, 0, 0, waist * 1.35, neck);
    b.pillar(0, neck, 0, waist, h * 0.93 - neck);
    b.pillar(0, h * 0.95, 0, disc, 0.3);
    if (i === 0) {
      // The tallest carries a round terrace.
      b.lathe(
        "metal",
        0,
        0,
        [
          [4, h * 0.9],
          [9.5, h * 0.925],
          [9.8, h * 0.95],
          [0, h * 0.951],
        ],
        40,
        0xe9e6de,
      );
      b.lathe(
        "glass",
        0,
        0,
        [
          [8.6, h * 0.95],
          [8.6, h * 0.95 + 1.1],
        ],
        40,
        0xc9dadb,
      );
      b.pillar(0, h * 0.9, 0, 9.8, h * 0.05);
      b.perch("supertree-top", 0, h * 0.965 + 0.12, 0, -1.2, "Crown of the tallest supertree");
    }
  });
}

function skyway(b: City): void {
  const [from, to] = [SUPERTREES[1], SUPERTREES[2]];
  // It bends round the tallest tree on its outer side.
  const path = new CatmullRomCurve3(
    [
      [from[0], from[1]],
      [1006, 566],
      [1004, 540],
      [1018, 516],
      [1043, 502],
      [to[0], to[1]],
    ].map(([x, z]) => V(x as number, SKYWAY, z as number)),
  );
  const n = 64;
  const at = (i: number, o: number, y: number): Vector3 => {
    const p = path.getPointAt(i / n);
    const d = path.getTangentAt(i / n);
    return V(p.x - d.z * o, SKYWAY + y, p.z + d.x * o);
  };
  for (let i = 0; i < n; i += 1) {
    const uv = [
      [0, i],
      [1, i],
      [1, i + 1],
      [0, i + 1],
    ] as const;
    b.quad(
      "planks",
      [at(i, 1.2, 0), at(i, -1.2, 0), at(i + 1, -1.2, 0), at(i + 1, 1.2, 0)],
      uv,
      0xbcb09c,
    );
    b.quad(
      "metal",
      [at(i, -1.2, -0.35), at(i, 1.2, -0.35), at(i + 1, 1.2, -0.35), at(i + 1, -1.2, -0.35)],
      uv,
      0xd8b64a,
    );
    for (const s of [1, -1]) {
      const f = [
        at(i, 1.25 * s, -0.35),
        at(i + 1, 1.25 * s, -0.35),
        at(i + 1, 1.25 * s, 0.12),
        at(i, 1.25 * s, 0.12),
      ] as const;
      b.quad("metal", s > 0 ? f : [f[1], f[0], f[3], f[2]], uv, 0xe2bd48);
      b.bar("steel", at(i, 1.2 * s, 1.25), at(i + 1, 1.2 * s, 1.25), 0.035, 0xe6e6e0, 5);
      b.bar("steel", at(i, 1.2 * s, 0), at(i, 1.2 * s, 1.25), 0.02, 0xe6e6e0, 4);
    }
    if (i % 4 === 0) {
      const p = path.getPointAt(i / n);
      const tall = SUPERTREES[0];
      const away = Math.hypot(p.x - tall[0], p.z - tall[1]);
      for (const s of [1, -1])
        b.bar(
          "steel",
          at(i, 1.2 * s, 0),
          V(mix(p.x, tall[0], 0.4 + 6 / away), 36, mix(p.z, tall[1], 0.4 + 6 / away)),
          0.025,
          0xc9cccb,
          4,
        );
    }
    b.prism(
      [at(i, 1.25, 0), at(i, -1.25, 0), at(i + 1, -1.25, 0), at(i + 1, 1.25, 0)].map(
        (p) => [p.x, p.z] as const,
      ),
      SKYWAY - 0.35,
      SKYWAY,
    );
  }
  const m = at(32, 1.2, 1.29);
  b.perch("skyway-rail", m.x, m.y, m.z, 2.4, "Rail of the skyway");
}

/** A glass house: a shell that rises steeply at one end and runs out to a point at the other, under white ribs. */
function glassHouse(
  b: City,
  name: string,
  open: readonly [number, number],
  tip: readonly [number, number],
  high: number,
  ribs: number,
  perch: readonly [string, string],
): void {
  b.district = `hero-${perch[0]}`;
  const ring = outward(outline(name));
  const line = around(ring);
  const nearest = (p: readonly [number, number]): number => {
    let best = 0;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 400; i += 1) {
      const [x, z] = line(i / 400);
      const d = (x - p[0]) ** 2 + (z - p[1]) ** 2;
      if (d < least) [least, best] = [d, i / 400];
    }
    return best;
  };
  const [a, c] = [nearest(open), nearest(tip)];
  const one = (c - a + 1) % 1;
  const left = (u: number): readonly [number, number] => line(a + one * u);
  const right = (u: number): readonly [number, number] => line(a - (1 - one) * u);
  const rise = (u: number): number =>
    high * Math.max(0, Math.sin(Math.PI * Math.min(1, u) ** 0.58)) ** 0.72;
  /** u runs from the open end to the tip, w over the back from one side to the other. */
  const at = (u: number, w: number, off = 0): Vector3 => {
    const e = mix(0.0001, 0.9999, u);
    const [[lx, lz], [rx, rz]] = [left(e), right(e)];
    const k = -Math.cos(w * Math.PI);
    const half = Math.hypot(rx - lx, rz - lz) / 2 || 1;
    const grow = 1 + off / Math.max(6, half);
    return V(
      (lx + rx) / 2 + ((rx - lx) / 2) * k * grow,
      rise(e) * Math.sin(w * Math.PI) ** 0.86 + off * Math.sin(w * Math.PI),
      (lz + rz) / 2 + ((rz - lz) / 2) * k * grow,
    );
  };
  skin(b, "facade", (u, v) => at(v, 1 - u), 40, 40, { color: 0x9fc4cc, front: [14, 44, 60] });
  for (let i = 1; i < ribs; i += 1) {
    const w = i / ribs;
    const pts = Array.from({ length: 31 }, (_, j) => at(0.012 + (j / 30) * 0.975, w, 2));
    // At the open end each rib flies on past the glass.
    const first = pts[0] as Vector3;
    const out = first
      .clone()
      .sub(pts[2] as Vector3)
      .setY(-0.6)
      .normalize();
    pts.unshift(
      first
        .clone()
        .addScaledVector(out, 5)
        .setY(Math.max(0.2, first.y - 4)),
    );
    b.tube("metal", pts, (t) => mix(0.72, 0.34, t), 8, WHITE, true);
    for (let j = 3; j < 29; j += 5)
      b.bar("metal", pts[j] as Vector3, at(0.012 + ((j - 1) / 30) * 0.975, w), 0.12, WHITE, 4);
  }
  // Solids in slices: walls at the foot, an arch of steps above.
  for (let i = 0; i < 12; i += 1) {
    const [u0, u1] = [i / 12, (i + 1) / 12];
    const m = (u0 + u1) / 2;
    for (const w of [0.02, 0.14, 0.26, 0.38]) {
      const [p, q, r, s] = [at(u0, w), at(u1, w), at(u1, 1 - w), at(u0, 1 - w)];
      const y0 = w === 0.02 ? 0 : at(m, w - 0.12).y;
      const y1 = at(m, w + 0.06).y;
      if (y1 - y0 > 0.3)
        b.prism(
          [p, q, r, s].map((v) => [v.x, v.z] as const),
          y0,
          y1,
        );
    }
  }
  // On the middle rib.
  const crest = at(0.32, Math.floor(ribs / 2) / ribs, 2.7);
  b.perch(perch[0], crest.x, crest.y, crest.z, 0, perch[1]);
}

export function buildGardens(b: City): void {
  SUPERTREES.forEach(([x, z, h, r], i) => {
    b.district = `hero-supertrees${i < 6 ? "" : i < 12 ? "-low" : "-gold"}`;
    supertree(b, x, z, h, r, i);
  });
  b.district = "hero-supertrees";
  skyway(b);
  glassHouse(b, "Flower Dome", [1052, 224], [1209, 283], 38, 15, [
    "flower-dome",
    "Back of the great glass shell",
  ]);
  glassHouse(b, "Cloud Forest", [1236, 292], [1332, 366], 56, 12, [
    "cloud-dome",
    "Highest rib of the cloud house",
  ]);
  // Between them, long pale roofs like leaves laid over one another.
  b.district = "hero-canopy";
  const canopy = BUILDINGS.find((h) => h.n === "The Canopy");
  if (canopy === undefined) throw new Error("No canopy between the glass houses in city.json");
  const ring: Outline = outward(
    Array.from(
      { length: canopy.p.length / 2 },
      (_, i) => [(canopy.p[i * 2] as number) / 10, (canopy.p[i * 2 + 1] as number) / 10] as const,
    ),
  );
  const roof = new Color(0xdfe2e2).getHex();
  lid(b, "metal", ring, 9.8, roof);
  lid(b, "metal", ring, 9.2, 0xc9cccb, true);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length] as readonly [number, number];
    b.face("metal", V(p[0], 9.2, p[1]), V(q[0] - p[0], 0, q[1] - p[1]), V(0, 0.6, 0), WHITE);
  });
  b.prism(ring, 9.2, 9.8);
  inset(ring, 2.5).forEach(([x, z], i) => {
    if (i % 4 === 0) b.cylinder("metal", x, 0, z, 0.22, 9.2, 8, WHITE);
  });
}
