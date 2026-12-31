// The tops, terraces and frames that make a tower itself and that no outline on a map can say.
// Shapes read off photographs; places from the map. looks.ts leaves out the parts rebuilt here.
import { Vector3 } from "three";
import { BRIDGES, BUILDINGS, type IBridge, type IBuilding, isWater } from "../../world/land.js";
import { WATER } from "../../world/layout.js";
import { rand } from "./builder.js";
import { band } from "./civic.js";
import { ALOFT, STRIDE, STYLES, glaze } from "./facade.js";
import type { City } from "./furniture.js";
import {
  BANK,
  BLANK,
  BLUE_BANDS,
  BOC_SCREEN,
  BOC_SMALL,
  BOC_TALL,
  CLEAR,
  COPPER,
  CREAM,
  FAIRMONT,
  FINANCIAL,
  FINANCIAL_DEEP,
  FINS,
  GRID,
  LINES,
  LOUNGE,
  METAL_GRID,
  NOTCHES,
  navy,
  OFFICE,
  PAIRS,
  PANELS,
  PIER,
  PLAZA,
  QUAY_BOW,
  QUAY_DARK,
  QUAY_GRID,
  RAFFLES,
  RAFFLES_CROWN,
  SINGTEL,
  SMOKE,
  STAMFORD,
  STRIPES,
  oceanSide,
  sailWest,
  uob,
  verdant,
  TRIPLES,
} from "./looks.js";
import {
  type Outline,
  TAU,
  V,
  front,
  fronts,
  lid,
  middle,
  mix,
  outward,
  skin,
  walls,
} from "./shapes.js";
import { buildLogos, flat, logo } from "./logos.js";
import { blossoms, shrub } from "./street.js";
import { inset, tileOf } from "./towers.js";

type P2 = readonly [number, number];
const ringOf = (h: IBuilding): Outline =>
  outward(
    Array.from(
      { length: h.p.length / 2 },
      (_, i): P2 => [(h.p[i * 2] as number) / 10, (h.p[i * 2 + 1] as number) / 10],
    ),
  );
/** The part of a building that `test` picks, as an outline in metres. */
function part(owner: string, test: (h: IBuilding) => boolean = () => true): Outline {
  const h = BUILDINGS.find((a) => (a.n === owner || a.o === owner) && test(a));
  if (h === undefined) throw new Error(`No such part of "${owner}" on the map`);
  return ringOf(h);
}
const edges = (ring: Outline): [P2, P2, number][] =>
  ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length] as P2;
    return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])];
  });
/** Points about `step` metres apart round an outline, with the outward direction there. */
const round = (
  ring: Outline,
  step: number,
): { p: P2; along: P2; out: P2; k: number; n: number }[] =>
  edges(ring).flatMap(([p, q, l]) => {
    const n = Math.max(1, Math.round(l / step));
    const along: P2 = [(q[0] - p[0]) / (l || 1), (q[1] - p[1]) / (l || 1)];
    return Array.from({ length: n }, (_, k) => ({
      along,
      k,
      n,
      out: [-along[1], along[0]] as P2,
      p: [mix(p[0], q[0], (k + 0.5) / n), mix(p[1], q[1], (k + 0.5) / n)] as P2,
    }));
  });
/** Wall and roof over an outline, and the solid the bird meets. */
function block(b: City, ring: Outline, y0: number, y1: number, s: number, color: number): void {
  const look = STYLES[s] as (typeof STYLES)[number];
  fronts(b, ring, y0, y1, s, look.bay, look.floor, color, y0 < 1);
  lid(b, "concrete", ring, y1, 0xa4aaad);
  if (y0 > 1) lid(b, "concrete", ring, y0, 0x9a968e, true);
  b.prism(ring, y0, y1);
}
/** An open frame standing on an outline: posts and rails, as high as `top` says at each place. */
function frame(
  b: City,
  ring: Outline,
  y0: number,
  top: (x: number, z: number) => number,
  step: number,
  rails: number,
  r: number,
  color: number,
): void {
  const at = round(ring, step).map(({ p }) => p);
  at.forEach((p, i) => {
    const q = at[(i + 1) % at.length] as P2;
    const [hp, hq] = [top(...p), top(...q)];
    b.bar("metal", V(p[0], y0, p[1]), V(p[0], hp, p[1]), r, color, 4);
    for (let k = 1; k <= rails; k += 1)
      b.bar(
        "metal",
        V(p[0], mix(y0, hp, k / rails), p[1]),
        V(q[0], mix(y0, hq, k / rails), q[1]),
        r * 0.8,
        color,
        4,
      );
  });
}
/** Dark or light bands of any colour, `out` metres proud of the wall. */
function pilaster(
  b: City,
  at: P2,
  along: P2,
  out: P2,
  y0: number,
  y1: number,
  w: number,
  d: number,
  color: number,
  key: "plain" | "glass" | "metal" = "plain",
): void {
  b.box(key, at[0] + (out[0] * d) / 2, y0, at[1] + (out[1] * d) / 2, w, y1 - y0, d, {
    color,
    yaw: Math.atan2(-along[1], along[0]),
  });
}

/** Glass cage round a roof garden, and the red and white petals that catch the wind. */
function capitaGreen(b: City): void {
  const ring = part("CapitaGreen", (h) => h.t > 200);
  const neck = 228;
  const cage = neck - 37;
  const steel = 0xb4cbd6;
  const rim = inset(ring, -0.85);
  const floors = Math.round(cage / 4.4);
  fronts(b, ring, 0, cage, verdant, 1.5, 4.4, 0x8cabad);
  b.prism(ring, 0, cage);
  for (let i = 1; i <= floors; i += 1) {
    const y = (i * cage) / floors;
    band(b, rim, y - 0.72, y, steel, false);
  }
  for (const [p, q, l] of edges(rim)) {
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      for (let i = 1; i < floors; i += 1) {
        const y = (i * cage) / floors;
        if (rand(i, p[0]) > 0.3) continue;
        const w = l * (0.24 + 0.36 * rand(i, p[1]));
        const x0 = (l - w) * rand(i, l);
        b.box("plain", x0 + w / 2, y, -0.29, w, 0.55, 0.24, { color: 0x354c34, skip: "y" });
        for (let dx = 1; dx < w; dx += 3.2)
          b.panel(
            "broadLeaf",
            x0 + dx,
            y + 1.15,
            -0.12,
            3.1,
            1.4 + rand(dx, i),
            [0, 0, 1024, 1024],
            {
              color: 0x779c63,
            },
          );
      }
      const bays = Math.round(l / 5.6);
      for (let i = 0; i < bays; i += 1) {
        const x = (i * l) / bays;
        b.box("plain", x, 0, -0.37, 0.14, cage, 0.9, { color: 0x819fa3, skip: "yYz" });
        b.box("plain", x, cage, -0.1, 0.32, neck - cage - 0.1, 0.42, {
          color: 0x577177,
          skip: "y",
        });
        b.box("plain", x + l / (2 * bays), cage, -0.05, 0.14, neck - cage - 0.1, 0.22, {
          color: 0x577177,
          skip: "y",
        });
      }
      // Glass is opaque here. Catch the light at the pane edges and leave the garden in view.
      for (let i = 1; i <= 8; i += 1) {
        const y = mix(cage, neck, i / 8);
        b.face("glass", V(0, y - 0.95, -0.2), V(l, 0, 0), V(0, 0.73, 0), 0xd8ebee);
        b.box("plain", l / 2, y - 0.22, 0.16, l, 0.22, 0.32, { color: 0x526870, skip: "xX" });
      }
    });
  }
  for (const step of [0, 1, 2]) {
    const y = cage + 6 * step;
    const setback = 7 + 4 * step;
    const garden = inset(ring, setback);
    fronts(b, garden, y, y + 5.5, verdant, 2.4, 3.5, 0x657375);
    band(b, inset(ring, setback - 0.5), y + 5.5, y + 6, 0x9aa3a2, false);
    b.prism(garden, y, y + 6);
    for (const { p, k } of round(inset(ring, setback + 1.5), 5))
      shrub(b, p[0], y + 6, p[1], 1.6 + rand(k), k % 3 ? 0xc6d6a0 : 0xaec088, k);
  }
  const [x, z] = middle(ring);
  for (let k = 0; k < 4; k += 1) {
    const a = 1.95 + ((k + 0.5) / 4) * TAU;
    b.bar(
      "plain",
      V(x + Math.sin(a) * 9, cage + 17.5, z + Math.cos(a) * 9),
      V(x + Math.sin(a) * 3, neck - 1, z + Math.cos(a) * 3),
      0.76,
      0x932338,
      8,
    );
  }
  b.lathe(
    "plain",
    x,
    z,
    [
      [0, neck - 3],
      [3.8, neck - 3],
      [1.45 * 3.3, neck],
    ],
    24,
    0x992336,
  );
  // Split the bell on the axis towards the bay. Each half arches gently up at its rim.
  for (const side of [-1, 1]) {
    const petal = (u: number, v: number, depth = 0): Vector3 => {
      const a = 1.95 + (side < 0 ? u - 1 : u) * Math.PI;
      const r = 1.45 * (3.3 + 2 * v + 5.7 * v ** 2.6) - depth;
      const h = neck + v * (13 + Math.sin(Math.PI * u));
      return V(x + Math.sin(a) * r, h, z + Math.cos(a) * r);
    };
    const color = side < 0 ? 0xb5243a : 0xe6cecd;
    skin(b, "plain", petal, 16, 8, { color });
    skin(b, "plain", (u, v) => petal(u, v, 0.14), 16, 8, { color, flip: true });
    skin(b, "plain", (u, v) => petal(u, 1, v * 0.14), 16, 1, { color: 0x442c30 });
    b.tube(
      "plain",
      Array.from({ length: 17 }, (_, i) => petal(i / 16, 1)),
      0.13,
      5,
      0x442c30,
    );
  }
}

/** Silver fins that bend apart: four storeys of garden in the middle, another on the roof. */
function capitaSpring(b: City): void {
  const ring = part("CapitaSpring", (h) => h.t > 200);
  const [low, high] = [86, 108];
  block(b, ring, 32, low, FINS, 0x96938f);
  block(b, ring, high, 276, FINS, 0x96938f);
  const core = inset(ring, 6);
  fronts(b, core, low, high, OFFICE, 3, 5.5, 0x44494d);
  b.prism(core, low, high);
  const deck = (low + high) / 2;
  band(b, inset(ring, 2), deck - 0.45, deck, 0xa9a69e);
  for (const { p, k } of round(inset(ring, 4.2), 4.2))
    shrub(b, p[0], k % 2 ? deck : low, p[1], 5.6 + rand(k) * 2, 0xc8ed8e, k);
  // Groups of three spread from close feet to evenly spaced heads.
  for (const { p, along, k } of round(inset(ring, 0.55), 3.4)) {
    const lean = (1 - (k % 3)) * 1.1;
    b.bar(
      "plain",
      V(p[0] + along[0] * lean, low - 0.1, p[1] + along[1] * lean),
      V(p[0], high + 0.1, p[1]),
      0.29,
      0x687680,
      5,
    );
  }
  for (const { p, k } of round(inset(ring, 5) as Outline, 5))
    shrub(b, p[0], 276, p[1], 3.5 + rand(k, 9) * 2.5, 0x9aab72, k);
  const fins = (y0: number, y1: number, wide: number): void => {
    for (const { p, along, out, k, n } of round(ring, 1.6)) {
      // Open each group about its centre, keeping the outermost fins straight.
      const c = (k % 10) - 4.5;
      const swing = k < n - (n % 10) ? Math.sign(c) * (1 - Math.abs(c) / 4.5) * wide : 0;
      b.tube(
        "metal",
        Array.from({ length: 5 }, (_, i) => {
          const s = Math.sin((i / 4) * Math.PI) ** 2 * swing;
          return V(
            p[0] + along[0] * s + out[0] * 0.25,
            mix(y0, y1, i / 4),
            p[1] + along[1] * s + out[1] * 0.25,
          );
        }),
        0.21,
        3,
        0xbac3c3,
      );
    }
  };
  fins(low - 5, high + 5, 4.2);
  fins(274, 284, 2);
}

/** The square glass lantern in steps, and the round corners below it. */
function milleniaTower(b: City): void {
  const ring = part("Millenia Tower");
  for (const [k, p] of ring.entries()) {
    const [x, z] = middle(ring);
    const l = Math.hypot(p[0] - x, p[1] - z);
    const c: P2 = [p[0] - ((p[0] - x) / l) * 5.6, p[1] - ((p[1] - z) / l) * 5.6];
    const corner = Array.from({ length: 16 }, (_, i): P2 => {
      const a = (i / 16) * TAU;
      return [c[0] + Math.cos(a) * 7.4, c[1] + Math.sin(a) * 7.4];
    });
    block(b, outward(corner), 0, 190, GRID, k % 2 ? 0xb39a8e : 0xb59c90);
  }
  [0, 5, 10, 15].forEach((d, i) => {
    const step = inset(ring, 2.5 + d) as Outline;
    const [y0, y1] = [188 + i * 8.6, 196.6 + i * 8.6];
    fronts(b, step, y0, y1, SMOKE, 1.5, 4.3, 0xd9cba0);
    lid(b, "glass", step, y1, 0xe6dcb8);
    frame(b, step, y0, () => y1 + 1.4, 3.2, 2, 0.14, 0xe2d8b6);
    b.prism(step, y0, y1);
  });
}

/** Two crowns of bare lattice, one a blade and one a cone. */
function oneShenton(b: City): void {
  const one = part("One Shenton Tower 1");
  const [x1, z1] = middle(one);
  frame(
    b,
    inset(one, 0.4) as Outline,
    192,
    (x, z) => 204 + ((x - x1) * 0.45 - (z - z1)) * 0.75,
    2.2,
    5,
    0.12,
    0xc9ccca,
  );
  const two = part("One Shenton Tower 2");
  const [x2, z2] = middle(two);
  const hoops = Array.from({ length: 7 }, (_, i) => ({
    k: 1 - (i / 6) ** 1.8 * 0.72,
    y: 158 + i * 3.3,
  }));
  const points = round(two, 2.6).map(({ p }) => p);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length] as P2;
    const at = (a: P2, h: { k: number; y: number }): Vector3 =>
      V(x2 + (a[0] - x2) * h.k, h.y, z2 + (a[1] - z2) * h.k);
    hoops.slice(1).forEach((h, j) => {
      b.bar("metal", at(p, hoops[j] as typeof h), at(q, h), 0.11, 0xcfc39a, 4);
      b.bar("metal", at(p, h), at(q, h), 0.1, 0xcfc39a, 4);
    });
  });
}

/** The old revolving restaurant behind Clifford Pier: a grey drum with a ring of windows, a smaller
 * ring under it and a cylinder on top, on one stout stem among slim columns. Heights from a photograph. */
function oueTower(b: City): void {
  const [x, z] = middle(part("OUE Tower"));
  const lathe = (key: "plaster" | "glass" | "concrete", color: number, ...p: P2[]): void =>
    b.lathe(key, x, z, p, 48, color);
  const [pale, worn, pane] = [0xc4c2ba, 0x9a9890, 0x2b3539];
  lathe("plaster", 0xdedbd2, [13.6, 0], [13.6, 1]);
  lathe("glass", 0x8a979c, [13.2, 1], [13.2, 9]);
  lathe("plaster", pale, [13.2, 9], [14.4, 9.6], [14.4, 11], [2.9, 11.3], [2.7, 26]);
  lathe("concrete", worn, [2.7, 25.6], [11.6, 25.9], [12.6, 26.6]);
  lathe("plaster", pale, [12.6, 26.6], [12.6, 27.4], [10.6, 27.5]);
  lathe("glass", pane, [10.6, 27.4], [10.6, 29.4]);
  lathe("concrete", worn, [10.4, 29.3], [14.6, 30.4], [16.1, 32]);
  lathe("plaster", pale, [16.1, 32], [16.2, 32.8], [15.5, 32.9]);
  lathe("glass", pane, [15.5, 32.8], [15.5, 35.2]);
  lathe("plaster", pale, [15.6, 35.1], [16.5, 35.6], [16.5, 36.7], [13, 37.1], [6.3, 37.3]);
  lathe("plaster", 0xd8d6cf, [6.3, 37], [6.3, 42], [5.8, 42.2], [0, 42.4]);
  for (let k = 0; k < 40; k += 1) {
    const a = (k / 40) * TAU;
    const at = (r: number, y: number): Vector3 => V(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    b.bar("plaster", at(15.8, 32.6), at(15.8, 35.4), 0.17, pale, 4);
    if (k % 2 === 0) b.bar("plaster", at(13.7, 0), at(13.9, 9.4), 0.26, 0xe4e2da, 5);
    if (k % 8 === 0) b.bar("plaster", at(5.6, 11), at(5.6, 26), 0.3, 0xd2d0c8, 8);
  }
  b.pillar(x, 0, z, 14, 11);
  b.pillar(x, 11, z, 5.5, 14.6);
  b.pillar(x, 25.6, z, 12.6, 4.4);
  b.pillar(x, 30, z, 16.5, 7);
  b.pillar(x, 37, z, 6.3, 5.4);
}

/** A flat wall that leans: the picture of the front stays upright on it. */
function sheet(
  b: City,
  [p, q, r, s]: readonly [Vector3, Vector3, Vector3, Vector3],
  look: number,
  color: number,
): void {
  const { bay, floor } = STYLES[look] as (typeof STYLES)[number];
  // One edge may have shrunk to a point: take the way along from the longer one.
  const along = (
    p.distanceTo(q) > s.distanceTo(r) ? q.clone().sub(p) : r.clone().sub(s)
  ).normalize();
  const n = along.clone().cross(s.clone().add(r).sub(p).sub(q)).normalize();
  const on = (c: Vector3): [number, number] => [
    look * STRIDE + 40 + c.clone().sub(p).dot(along) / bay,
    ALOFT + (c.y - p.y) / floor,
  ];
  b.quad("facade", [p, q, r, s], [on(p), on(q), on(r), on(s)], color, [n, n, n, n]);
}

/** The steel-blue windows and beige bands fold outwards beneath Maybank's dark sign storey. */
function maybank(b: City): void {
  const [a, w, n, d] = [
    [-214.3, 119.2],
    [-224.6, 124.1],
    [-240.9, 90.5],
    [-230.6, 85.6],
  ] as [P2, P2, P2, P2];
  // At the foot a narrow third side stands out over the water; at the top it is the whole front.
  const foot: P2[] = [d, [-215, 93.6], [-211.1, 101.9], a, w, n];
  const head: P2[] = [d, d, a, a, w, n];
  const [y0, y1] = [19, 178.6];
  const at = (i: number, y: number): Vector3 => {
    const [p, q, t] = [foot[i % 6] as P2, head[i % 6] as P2, (y - y0) / (y1 - y0)];
    return V(mix(p[0], q[0], t), y, mix(p[1], q[1], t));
  };
  const flip = outward(foot) !== foot;
  for (let i = 0; i < 6; i += 1) {
    for (const [low, high, look, color] of [
      [y0, 157.6, i === 3 ? BLANK : BLUE_BANDS, i === 3 ? 0xd6e0ea : 0xa2a4a3],
      [157.6, y1, PANELS, 0x7b8086],
    ] as const) {
      const [m, k] = flip ? [i + 1, i] : [i, i + 1];
      sheet(b, [at(m, low), at(k, low), at(k, high), at(m, high)], look, color);
    }
  }
  lid(b, "concrete", outward([a, w, n, d]), y1 - 0.8, 0x9d9a94);
  b.prism(outward(foot), y0, y1);
  for (const i of [1, 4, 5]) {
    const [p, q] = [at(i, 160), at(i + 1, 160)];
    const c = p.clone().lerp(q, 0.5);
    const width = i === 5 ? 10 : 22;
    const across = q.sub(p).setLength(flip ? -width : width);
    const up = at(i, 165)
      .lerp(at(i + 1, 165), 0.5)
      .sub(c);
    const out = across.clone().cross(up).normalize();
    b.face(
      "plain",
      c.addScaledVector(across, -0.5).addScaledVector(out, 0.1),
      across,
      up,
      0xae7413,
    );
    const mid = c.addScaledVector(across, 0.5).addScaledVector(up, 0.5).addScaledVector(out, 0.2);
    logo(b, "maybank", mid, i === 5 ? 9 : 18, across, up);
  }
}

/** Open floors between two blocks of a tower: a dark core set back, a pale edge and columns. */
function openFloors(
  b: City,
  ring: Outline,
  y0: number,
  y1: number,
  back: number,
  core: number,
  frame: number,
  step: number,
): void {
  fronts(b, inset(ring, back) as Outline, y0, y1, BLANK, 1.5, y1 - y0, core);
  band(b, inset(ring, -0.12), y0 - 0.45, y0 + 0.08, frame, false);
  for (const [p, q, l] of edges(ring)) {
    if (l < 6) continue;
    const yaw = Math.atan2(p[1] - q[1], q[0] - p[0]);
    const fin = Math.abs(q[0] - p[0]) > 0.8 * l;
    const n = Math.max(1, Math.round(l / (fin ? 3.6 : step)));
    const depth = fin ? 0.9 : 1.3;
    b.at(p[0], y0, p[1], yaw, () => {
      for (let k = 0; k < n; k += 1)
        b.box("plain", ((k + 0.5) * l) / n, 0, -depth / 2, fin ? 0.45 : 1.3, y1 - y0, depth, {
          color: frame,
          skip: "yY",
        });
    });
  }
}
/** Two gardens in the air between the glass blocks of the MYP Centre. */
function mypGardens(b: City): void {
  const top = part("MYP Centre", (h) => h.t === 148);
  for (const [ring, y0, y1, bay, north] of [
    [part("MYP Centre", (h) => h.t === 69), 63.6, 72.6, 3, 6],
    [top, 104, 113, 1, 2],
  ] as const) {
    // Keep the fins in shadow at the back of the terrace, clear of the white columns.
    openFloors(b, inset(ring, 3.3), y0, y1, 1.4, 0x2c3a48, 0x6d6f71, 7.2);
    band(b, inset(ring, -0.35), y0 - 0.36, y0, 0x536575, false);
    // Three columns across the bay front and two around the corner towards the Fullerton.
    for (const [i, [p, q, l]] of edges(ring).entries()) {
      if (i !== bay && i !== north) continue;
      const n = i === bay ? 3 : 2;
      b.at(p[0], y0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
        for (let k = 0; k < n; k++)
          b.box("plain", ((k + 0.5) * l) / n, 0, -0.9, 0.68, y1 - y0, 0.8, {
            color: 0xc6c5bf,
            skip: "yY",
          });
      });
    }
    b.prism(ring, y0, y1);
    for (const [p, q, l] of edges(inset(ring, 2.5)))
      if (l > 12)
        shrub(
          b,
          (p[0] + q[0]) / 2,
          y0 + 0.08,
          (p[1] + q[1]) / 2,
          1 + rand(l, y0) * 0.5,
          0x8f9f68,
          l,
        );
  }
  fronts(b, inset(top, -0.1), 138, 144, PANELS, 1.6, 4.5, 0x6d7c89);
}

/** The north and bay fronts meet in a quarter cylinder of glass. */
function glassCorner(b: City): void {
  const ring = part("HSBC", (h) => h.t === 95);
  const [east, corner, north] = ring.slice(2) as [P2, P2, P2];
  const [x, z] = inset(ring, 3)[3] as P2;
  const a = Math.atan2(corner[0] - east[0], east[1] - corner[1]);
  const end = Math.atan2(north[0] - corner[0], corner[1] - north[1]);
  const arc = (u: number): P2 => [
    x + 3 * Math.cos(mix(a, end, u)),
    z + 3 * Math.sin(mix(a, end, u)),
  ];
  const curve = Array.from({ length: 6 }, (_, i) => arc(i / 5));
  const rounded = [...ring.slice(0, 3), ...curve, north];
  const pale = 0xa3b1b0;
  walls(b, "plain", rounded, 12, 14, pale);
  walls(b, "gloss", rounded, 14, 19, 0x1c2932);
  for (const [p, q, l] of edges(rounded)) {
    if (l < 1) continue; // The curved skin joins the two straight walls.
    front(b, p, q, 19, 90, BANK, 1.5, 3.9, pale);
    const bays = Math.round(l / 5.8);
    const columns = q === curve[0] ? bays + 1 : bays;
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      for (let i = 0; i < columns; i++)
        b.box("plain", (i * l) / bays, 14, 0.12, 0.85, 5, 0.48, { color: pale, skip: "z" });
    });
  }
  skin(
    b,
    "facade",
    (u, v) => {
      const [px, pz] = arc(u);
      return V(px, 19 + 71 * v, pz);
    },
    5,
    1,
    { color: pale, front: [BANK, 3, 18] },
  );
  walls(b, "gloss", rounded, 90, 96, 0x839b9f);
  lid(b, "concrete", rounded, 96, 0xb9c1c7);
  b.prism(rounded, 12, 96);
  b.at(north[0], 0, north[1], Math.atan2(north[1] - corner[1], corner[0] - north[0]), () => {
    b.box("concrete", 20, 96, 13, 12, 4, 8, { color: 0xb4b9ba, skip: "y" });
    b.solid(20, 96, 13, 12, 4, 8);
    for (const [cx, cz, w, d] of [
      [6, 0.5, 13.2, 2.7],
      [0.7, 6.5, 2.5, 9],
    ] as const) {
      b.box("glass", cx, 12, cz, w, 1.9, d, { skip: "y" });
      b.solid(cx, 12, cz, w, 1.9, d);
    }
  });
}

/** Central window strips in white stone, a stepped crown and the old corner block. */
function bankOfChina(b: City): void {
  const ring = part("BOC", (h) => h.t > 100);
  const white = 0xced5d8;
  // The crown steps in once behind the signs.
  const crown = inset(ring, 4.5) as Outline;
  fronts(b, crown, 164, 177.5, BLANK, 6, 4, white);
  lid(b, "concrete", crown, 177.5, 0xcfcdc6);
  b.prism(crown, 164, 177.5);
  for (const [p, q, l] of edges(ring)) {
    if (l < 2.5) continue;
    const yaw = Math.atan2(p[1] - q[1], q[0] - p[0]);
    b.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, yaw, () => {
      if (l > 10) {
        // The jambs stand proud of both the central glazing and the punched windows.
        b.box("gloss", 0, 39, 0.5, 3.4, 121, 0.4, { color: 0x23292f, skip: "zxX" });
        for (const x of [-0.85, 0, 0.85])
          b.box("metal", x, 39, 0.95, 0.13, 121, 0.3, { color: 0x343c43, skip: "zyY" });
        for (const side of [-1, 1]) {
          const x = side * 3.2;
          front(b, [x - 1.5, 0.75], [x + 1.5, 0.75], 39, 160, BOC_TALL, 3, 4.1, white);
          b.box("plain", side * 1.95, 39, 0.75, 0.5, 121, 1.3, { color: white, skip: "z" });
        }
        front(b, [-4.5, 0.75], [4.5, 0.75], 160, 164, BOC_SMALL, 3, 4, white);
        const w = Math.max(l, 11.4);
        b.box("plain", 0, 164, -1.4, w, 9, 3, { color: white });
        b.solid(0, 168, -1.4, w, 5, 3);
        flat(b, "china", 0, 170.5, 0.21, 11.4);
      } else if (l > 5.8) {
        // The north cut continues between the two podium blocks, behind the lower sign.
        const north = yaw < -2.6;
        if (north)
          for (const side of [-1, 1])
            for (const x of [5, 8.6, 12.2])
              b.face("plain", V(side * x - 1.15, 31.8, 0.15), V(2.3, 0, 0), V(0, 2.3, 0), 0xbcbab4);
        b.box("gloss", 0, 4, 0.5, 2.3, 156, 0.4, { color: 0x23292f, skip: "z" });
        for (const x of [-0.68, 0, 0.68])
          b.box("metal", x, 4, 0.95, 0.16, 156, 0.3, { color: 0x343c43, skip: "zyY" });
        if (north) b.face("plain", V(-2, 34.8, 1.2), V(4, 0, 0), V(0, 3.6, 0), white);
        front(b, [-1.5, 0.75], [1.5, 0.75], 160, 164, BOC_SMALL, 3, 4, white);
        b.box("plain", 0, 164, -2.4, l, 11.5, 5, { color: white });
        b.solid(0, 168, -2.4, l, 7.5, 5);
        b.box("plain", 0, 175.5, -4.4, l - 1, 4, 7, { color: white, skip: "y" });
        b.solid(0, 175.5, -4.4, l - 1, 4, 7);
      } else {
        front(b, [-l / 2, 0.6], [l / 2, 0.6], 39, 160, BOC_SMALL, 3, 4.1, white);
      }
    });
  }
  const low = part("BOC", (h) => h.t === 60.8);
  for (const y of [48.6, 60.1]) {
    band(b, inset(low, -0.36), y - 0.5, y - 0.2, 0xd4d1ca, false);
    band(b, inset(low, -0.72), y, y + 0.55, 0xe1e7e9, false);
  }
  for (const [p, q, l] of edges(low)) {
    if (l < 7.5 || q[0] - p[0] < -0.8 * l) continue;
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      const n = Math.round((l - 2) / 4.2);
      front(b, [1, 0.08], [l - 1, 0.08], 5, 48.1, TRIPLES, 4.2, 4.1, 0xd9dedc);
      front(b, [1, 0.08], [l - 1, 0.08], 49.15, 56.35, PAIRS, 3.2, 3.6, white);
      front(b, [1, 0.08], [l - 1, 0.08], 56.35, 59.5, BOC_SCREEN, 2.4, 3, white);
      b.face("plain", V(1, 57.7, 0.14), V(l - 2, 0, 0), V(0, 0.18, 0), white);
      for (let k = 0; k <= n; k += 1)
        pilaster(b, [mix(1, l - 1, k / n), -0.06], [1, 0], [0, 1], 4.8, 48.2, 0.65, 0.38, 0xe1e7e9);
    });
  }
  // The two outward faces of the rooftop sign box sit behind the attic cornice.
  b.at(-237.5, 0, 136.6, 1.4, () => {
    b.box("plain", 2.5, 60.8, 0, 14, 8.8, 8, { color: white, skip: "y" });
    b.solid(2.5, 60.8, 0, 14, 8.8, 8);
    // A projecting fascia lets the two 10 m signs meet without crossing at the corner.
    b.box("plain", 2.5, 64.4, 0, 15.2, 4.6, 10.2, { color: white });
    b.solid(2.5, 64.4, 0, 15.2, 4.6, 10.2);
    flat(b, "boc", 2.5, 66.7, 5.2, 14);
    b.at(10.2, 0, 0, Math.PI / 2, () => flat(b, "boc", 0, 66.7, 0, 10));
  });
}

/** Three steps of dark glass close the Republic Plaza; pink granite follows the setbacks. */
function republicPlaza(b: City): void {
  const ring = part("Republic Plaza", (h) => h.t === 275);
  const [x, z] = middle(ring);
  const slate = 0x435b63;
  const scaled = (k: number): Outline => ring.map(([px, pz]): P2 => [mix(x, px, k), mix(z, pz, k)]);
  for (const [k, y0, y1] of [
    [0.82, 262, 267],
    [0.73, 267, 274],
    [0.65, 274, 280],
  ] as const) {
    const step = scaled(k);
    walls(b, "plain", step, y0, y0 + 0.85, slate);
    fronts(b, step, y0 + 0.85, y1, PLAZA, 3.1, 4.2, slate);
    lid(b, "metal", step, y1, slate);
    b.prism(step, y0, y1);
  }
  for (const [p, q, l] of edges(ring)) {
    if (l > 12) continue; // The long sides are plain glass; a copper bay fills each cut corner.
    b.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      const depth = 1.2;
      const wide = l * 0.42;
      const color = 0x766b69;
      b.box("plain", 0, 22, depth / 2, wide * 2, 240, depth, { color, skip: "zZyY" });
      front(b, [-wide, depth], [wide, depth], 22, 262, COPPER, wide * 2, 4.2, color);
      // A shallow hip with a flat top.
      const h = 3.4;
      const cap = (v: number): Outline => {
        const w = wide + 0.4 - v;
        const d = depth + 0.3 - h * v;
        return [
          [-w, d],
          [w, d],
          [w, -4],
          [-w, -4],
        ];
      };
      const high = cap(1);
      for (const [i, [a, c]] of edges(cap(0)).entries()) {
        const [d, e] = [high[i], high[(i + 1) % 4]] as [P2, P2];
        b.quad(
          "plain",
          [V(a[0], 262, a[1]), V(c[0], 262, c[1]), V(e[0], 262 + h, e[1]), V(d[0], 262 + h, d[1])],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0xa39594,
        );
      }
      lid(b, "plain", high, 262 + h, 0xa39594);
    });
  }
}

/** The two folds of the stone podium face the bay, from the residences towards Tower 1. */
function financialPodium(b: City): void {
  const plan = part("Marina Bay Financial Centre Tower 3", (h) => h.t === 19);
  const east: P2 = [83.2, 771.3];
  const fold: P2 = [34, 737];
  const stone = 0x878c96;
  const white = 0xbcbfc0;
  const rim = plan.flatMap((p) => (p[0] === east[0] ? [east, fold] : [p]));
  lid(b, "concrete", rim, 21.5, stone);
  lid(b, "concrete", rim, -0.2, 0xb7b3a9, true);
  b.prism(rim, -0.2, 21.5);
  for (const [p, q, length] of edges(rim)) {
    if (p !== east && p !== fold) {
      b.face("concrete", V(p[0], -0.2, p[1]), V(q[0] - p[0], 0, q[1] - p[1]), V(0, 21.7, 0), stone);
      continue;
    }
    // A single glass storey under a projecting fascia. Both folds share the same offset at the join.
    front(b, p, q, -0.2, 10, QUAY_GRID, 2.4, 10, 0x293641);
    const out = V(0.45, 0, -0.8);
    const a = V(p[0], 10, p[1]);
    const c = V(q[0], 10, q[1]);
    const high = V(p[0], p === east ? 21.6 : 22.8, p[1]);
    const end = V(q[0], p === east ? 22.8 : 24.2, q[1]);
    b.quad(
      "plain",
      [a.clone().add(out), c.clone().add(out), end.clone().add(out), high.clone().add(out)],
      [],
      stone,
    );
    // Fine courses follow the slight rise across the fold.
    for (let i = 1; i <= 6; i++) {
      const u = a
        .clone()
        .lerp(high, i / 12)
        .addScaledVector(out, 1.06);
      const v = c
        .clone()
        .lerp(end, i / 12)
        .addScaledVector(out, 1.06);
      b.face("plain", u, v.sub(u), V(0, 0.065, 0), 0x47474c);
    }
    b.face("plain", a, c.clone().sub(a), out, 0x777f87);
    b.face("plain", high, out, end.clone().sub(high), stone);
    b.quad("plain", [V(q[0], 21.5, q[1]), V(p[0], 21.5, p[1]), high, end], [], stone);
    if (p === east) b.face("plain", a, out, V(0, high.y - 10, 0), stone);
    else b.face("plain", c, V(0, end.y - 10, 0), out, stone);
    // Follow the parapet slope within 18 cm along both folds.
    for (let i = 0; i < 4; i++) {
      const u = high.clone().lerp(end, i / 4);
      const v = high.clone().lerp(end, (i + 1) / 4);
      b.prism(
        [
          [u.x, u.z],
          [v.x, v.z],
          [v.x + out.x, v.z + out.z],
          [u.x + out.x, u.z + out.z],
        ],
        10,
        (u.y + v.y) / 2,
      );
    }
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      if (p === east) {
        // The three-storey garden terrace stands forward of the long wall.
        front(b, [1, 0], [1, 6], 0, 18, QUAY_BOW, 2, 6, 0x4a6a86);
        front(b, [1, 6], [40, 6], 0, 18, QUAY_BOW, 2, 6, 0x4a6a86);
        for (let x = 3; x < 40; x += 2)
          b.box("plain", x, 0, 6.2, 0.11, 18, 0.4, { color: 0x969fa3, skip: "zyY" });
        for (const y of [6, 12])
          b.box("plain", 20.75, y, 3.25, 38.5, 0.25, 6.5, { color: white, skip: "zxX" });
        b.box("plain", 1.2, 0, 6.1, 0.8, 18, 1, { color: white, skip: "yY" });
        b.box("plain", 40.5, 0, 3.3, 1, 18, 6.6, { color: white, skip: "yYz" });
        b.box("plain", 20.9, 18, 3.3, 40.2, 1, 6.6, { color: white, skip: "z" });
        b.solid(20.5, 0, 3, 39, 18, 6);
        b.solid(40.5, 0, 3.3, 1, 18, 6.6);
        b.solid(20.9, 18, 3.3, 40.2, 1, 6.6);
        b.box("concrete", 20.9, 19, 4.7, 39, 0.5, 2.2, { color: stone, skip: "y" });
        b.solid(20.9, 19, 4.7, 39, 0.5, 2.2);
        for (let x = 2; x < 40; x += 1.2) shrub(b, x, 19.5, 4.7, 2 + rand(x) * 1.1, 0x91ab73, x);
        // The portal stands clear of the smaller stone block behind it.
        b.box("plain", 49, 0, 2, 7, 9, 4, { color: 0xaaa6a0, skip: "yz" });
        b.solid(49, 0, 2, 7, 9, 4);
        for (const x of [42.75, 55.25]) {
          b.box("plain", x, 0, 7, 1.5, 10.5, 1.5, { color: white, skip: "yY" });
          b.solid(x, 0, 7, 1.5, 10.5, 1.5);
        }
        b.box("plain", 49, 10.5, 7, 14, 1.5, 1.5, { color: white });
        b.solid(49, 10.5, 7, 14, 1.5, 1.5);
      } else {
        for (const x of [10, 27]) {
          b.cylinder("plain", x, 0, 6, 0.33, 19, 8, white, 0.19);
          b.pillar(x, 0, 6, 0.33, 19);
          for (const side of [-1, 1])
            b.bar("plain", V(x, 13.5, 6), V(x + side * 8, 0, 8), 0.085, 0xbccbd1, 5);
        }
      }
      const start = p === east ? 41 : 1;
      b.box("concrete", (start + length) / 2, 21.5, -1.5, length - start, 0.6, 2, {
        color: stone,
        skip: "y",
      });
      b.solid((start + length) / 2, 21.5, -1.5, length - start, 0.6, 2);
      for (let x = start; x < length; x += 1.3)
        shrub(b, x, 22.1, -1.5, 2.6 + rand(x) * 0.9, 0x819e70, x);
    });
  }
  // The grey frame that stands up from the podium between the towers.
  b.at(7, 21.5, 762, Math.PI + 0.35, () => {
    const frame = 0x9ea4ae;
    b.box("concrete", 0, 0, 0, 35, 15.4, 22, { color: frame, skip: "yZ" });
    b.wall(
      "concrete",
      -17.5,
      17.5,
      0,
      15.4,
      11,
      [{ x: 1.9, y: 1.2, w: 28.8, h: 10.2, depth: 1.2 }],
      frame,
    );
    front(b, [-12.5, 9.8], [16.3, 9.8], 1.2, 11.4, LOUNGE, 4.8, 5.1, 0x273544);
    for (let x = -10.9; x < 16; x += 1.6)
      b.box("plain", x, 1.2, 10, 0.09, 10.2, 0.4, { color: 0x515b65, skip: "zyY" });
    b.solid(0, 0, -0.6, 35, 15.4, 20.8);
    b.solid(-15, 1.2, 10.4, 5, 10.2, 1.2);
    b.solid(16.9, 1.2, 10.4, 1.2, 10.2, 1.2);
    b.solid(0, 0, 10.4, 35, 1.2, 1.2);
    b.solid(0, 11.4, 10.4, 35, 4, 1.2);
  });
}

/** Broken runs of balcony edges above the open storey on the podium roof. */
function marinaResidences(b: City): void {
  const ring = part("Marina Bay Residences", (h) => h.t <= 210);
  const back = inset(ring, 4);
  const deck = 21.5;
  const base = deck + 9;
  walls(b, "plain", back, 0, base, 0x101d2a);
  b.prism(back, 0, base);
  const shades = [0x4a6d92, 0x5f84a8, 0x7196b8, 0x87aac6, 0x9dbbcf];
  for (const [p, q, l] of edges(ring)) {
    const bay = l > 30;
    if (!bay && q[0] >= p[0]) continue;
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      if (bay && q[0] < p[0]) {
        for (let i = 0; i < 5; i += 1) {
          const x = mix(1.5, l - 1.5, i / 4);
          b.box("plain", x, deck, -0.8, 1.4, 9, 1.4, { color: 0xd0d1cd, skip: "yY" });
          b.solid(x, deck, -0.8, 1.4, 9, 1.4);
        }
      }
      // The roof rises six metres towards the rear. Bow the glazing and slabs together.
      const top = q[0] > p[0] ? 206.9 : 200.9;
      const floors = Math.round((top - base) / 3.48);
      const runs = bay ? 11 : 1;
      const arc = Array.from({ length: runs + 1 }, (_, k): P2 => {
        const x =
          mix(0.08, l - 0.08, k / runs) + (k > 0 && k < runs ? rand(k, p[0]) * 1.8 - 0.9 : 0);
        return [x, 0.1 + 1.15 * (1 - ((2 * x) / l - 1) ** 2)];
      });
      const glass: Outline = [[0.08, -0.06], ...arc, [l - 0.08, -0.06]];
      fronts(b, glass, base - 0.06, top, navy, 4.4, 3.48, 0x6996b5);
      lid(b, "plain", glass, top, 0x46586a);
      lid(b, "plain", glass, base - 0.06, 0x253543, true);
      b.prism(glass, base - 0.06, top);
      for (let k = 0; k < runs; k++) {
        const [x, z] = arc[k] as P2;
        const [end, depth] = arc[k + 1] as P2;
        const width = Math.hypot(end - x, depth - z);
        for (let i = 1; i <= floors; i += 1) {
          // Under the plain glass crown every storey has its rail, some of them in the shade.
          if (i > floors - 1) continue;
          const shade = Math.floor(
            (0.28 * rand(i, p[1]) + 0.72 * rand(i, k, p[1])) * (i <= 8 ? 2 : shades.length),
          );
          const y = mix(base, top, i / floors) - 0.06;
          b.box("plain", (x + end) / 2, y - 0.45, (z + depth) / 2 + 0.34, width + 0.02, 0.62, 0.8, {
            color: shades[shade] as number,
            yaw: Math.atan2(z - depth, end - x),
            skip: "z",
          });
        }
      }
    });
  }
}

/** The Sail: the loggias at the join and the shallow arch over the west tower. */
function theSail(b: City): void {
  const ring = part("Marina Bay Tower", (h) => h.t < 240);
  const [p, q] = ring as [P2, P2, ...P2[]];
  b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
    b.box("plain", 0, 0, 0.08, 6.16, 226.8, 0.4, { color: 0x3b4349, skip: "zy" });
    b.solid(0, 0, 0.08, 6.16, 226.8, 0.4);
    b.box("plain", 0, 0, 1.65, 0.56, 226.9, 0.55, { color: 0x9a9d9d, skip: "y" });
    b.solid(0, 0, 1.65, 0.56, 226.9, 0.55);
    for (let i = 1; i <= 67; i++) {
      const y = Math.min(i * 3.4 - 0.27, 226.2);
      b.box("plain", 0, y, 0.9, 6, 0.54, 1.5, { color: 0x868989, skip: "z" });
      b.solid(0, y, 0.9, 6, 0.54, 1.5);
    }
  });

  // Fractional corner indices along the bay and the street, starting at the join.
  const at = (i: number, y: number): Vector3 => {
    const a = ring[Math.floor(i)] as P2;
    const c = ring[Math.ceil(i)] as P2;
    const t = i - Math.floor(i);
    return V(mix(a[0], c[0], t), y, mix(a[1], c[1], t));
  };
  const strips = [
    [0, 10, 226.8],
    [0.2, 9.92, 227.9],
    [0.5, 9.82, 228.55],
    [1, 9.63, 228.9],
    [2, 9.22, 229],
    [2.55, 9, 228.9],
    [2.8, 8, 228.75],
    [3, 7, 228.55],
    [3.4, 6, 228],
    [4, 5, 226.9],
  ] as const;
  const roof = strips.map(([a, c, y]) => [at(a, y), at(c, y)] as const);
  const base = 224.4;
  const side = (a: Vector3, c: Vector3): void =>
    sheet(b, [V(a.x, base, a.z), V(c.x, base, c.z), c, a], sailWest, 0xafada7);
  roof.forEach(([a, c], i) => {
    const next = roof[i + 1];
    if (!next) return side(a, c);
    const [d, e] = next;
    side(a, d);
    side(e, c);
    const strip = [a, d, e, c];
    b.poly("metal", strip, 0xb9c0c2);
    b.prism(
      strip.map(({ x, z }): P2 => [x, z]),
      base,
      Math.max(a.y, d.y),
    );
  });
  b.tube(
    "metal",
    roof.map(([a]) => a),
    0.22,
    6,
    0xbcb8b0,
    true,
  );
}

/** An open strip below the slanting glass crown of the first Marina Bay tower. */
function financialTerrace(b: City): void {
  financialPodium(b);
  const ring = part("Marina Bay Financial Centre Tower 1", (h) => h.b > 100);
  // Four glazed bays of a sky lobby on the bay front; the other sides are closed.
  fronts(b, ring, 154, 160, BLANK, 6, 6, 0x5d7d92);
  const [p, q, l] = edges(ring).reduce((a, e) => (e[0][1] + e[1][1] < a[0][1] + a[1][1] ? e : a));
  const face: P2 = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  const from = p[0] > q[0] ? 0.05 : 0.21;
  for (let k = 0; k < 4; k += 1) {
    const t = from + (k + 0.5) * 0.185;
    const m: P2 = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    const out: P2 = [-face[1], face[0]];
    pilaster(b, m, face, out, 154, 160, 0.185 * l, 0.7, 0xdfe5e6);
    pilaster(b, m, face, out, 154.7, 159.5, 0.165 * l, 1.4, 0x7f929b);
    pilaster(b, m, face, out, 156.6, 159.3, 0.15 * l, 2.1, 0xaab6ba);
  }
  // Two seams that lean: the front block is a slab laid against the tower behind it, and the third
  // tower's wall widens to its foot. All these fronts look north, over the bay.
  const lean = (
    p: P2,
    q: P2,
    s: number,
    color: number,
    y1: number,
    top: number,
    foot: number,
    fin: number,
  ): void => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [dx, dz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    // Well before the wall: seen from across the bay, a smaller gap tears.
    const off = dx > 0 ? 1.6 : -1.6;
    const at = (t: number, y: number, out = off): Vector3 =>
      V(p[0] + dx * t + dz * out, y, p[1] + dz * t - dx * out);
    const look = STYLES[s] as (typeof STYLES)[number];
    const u = (t: number): number => s * STRIDE + 1 + t / look.bay;
    const rise = ALOFT + Math.round(y1 / look.floor);
    // From the seam to the wall's end at q.
    const [ring, uv]: [[Vector3, Vector3, Vector3, Vector3], [number, number][]] = [
      [at(foot, 0), at(l, 0), at(l, y1), at(top, y1)],
      [
        [u(foot), ALOFT],
        [u(l), ALOFT],
        [u(l), rise],
        [u(top), rise],
      ],
    ];
    if (dx > 0) {
      ring.reverse();
      uv.reverse();
    }
    b.quad("facade", ring, uv, color);
    b.bar("metal", at(top, y1, off * 1.05), at(foot, 0, off * 1.05), 0.32, fin, 4);
    // The slab's own thickness, back to the wall behind it.
    const [a, c] = [at(top, y1), at(foot, 0)];
    const [d, e] = [at(top, y1, off * -8), at(foot, 0, off * -8)];
    for (const side of [
      [a, c, e, d],
      [d, e, c, a],
    ] as const)
      b.poly("gloss", [...side], 0x1d3a55);
  };
  lean([-42.5, 704.2], [-0.5, 718.3], FINANCIAL, 0x426a8a, 138, 6.3, 0, 0x31506c);
  lean([20.5, 817.7], [-30.4, 804.8], FINANCIAL, 0x4a7192, 236, 12.6, 0, 0xa9c0cf);
  // Pairs of vents on DBS and Tower 1. The lower pair on Tower 1 sits on the projecting slab.
  for (const [a, c, x, depth, y] of [
    [[20.5, 817.7], [-30.4, 804.8], 44, 1.9, 240 * 0.9],
    [[20.5, 817.7], [-30.4, 804.8], 44, 1.9, 240 * 0.62],
  ] as const) {
    b.at(a[0], 0, a[1], Math.atan2(a[1] - c[1], c[0] - a[0]), () => {
      for (const bottom of [y - 1.95, y + 0.75])
        b.face("plain", V(x - 7, bottom, depth), V(14, 0, 0), V(0, 1.2, 0), 0x2b5681);
    });
  }
  // The west end of the second tower looks at its neighbours and is dark up to their roofs.
  b.at(-83.9, 0, 749, Math.atan2(-20.4, -18.7), () => {
    front(b, [0, 0.5], [27.67, 0.5], 0, 172.2, FINANCIAL_DEEP, 1.5, 4.2, 0x122c48);
  });
  // Short silver louvres cluster at the left of Tower 2's lower front.
  const lower = part("Marina Bay Financial Centre Tower 2", (h) => h.t === 163);
  for (const [a, c, width] of edges(lower)) {
    if (c[0] >= a[0]) continue;
    b.at(a[0], 0, a[1], Math.atan2(a[1] - c[1], c[0] - a[0]), () => {
      for (let k = 1; k < 39; k += 1) {
        const y = (k * 162.6) / 39;
        b.face("metal", V(0, y, 0.2), V(width, 0, 0), V(0, 0.16, 0), 0x98acbb);
        const x = rand(k, width) ** 2 * (width - 8);
        b.face("metal", V(x, y - 0.75, 0.2), V(3 + rand(k) * 5, 0, 0), V(0, 0.34, 0), 0xabbcc6);
      }
    });
  }
  // A narrow blue seam down the west end of the first tower.
  const [sx, sz] = [-10.4 / 23.2, 20.7 / 23.2];
  b.at(-50 + sx * 6.5, 0, 701.2 + sz * 6.5, Math.atan2(-sz, sx), () => {
    b.box("plain", 5, 0, 0.1, 22.6, 187, 0.3, { color: 0x1b3856 });
    for (let y = 3; y < 186; y += 2.1)
      b.box("plain", 3.4, y, 0.5, 19.4, 0.4, 0.7, { color: 0x7f97ac, skip: "y" });
  });
  // Flagpoles round the point of the lawn before the towers, some with long white banners.
  for (let k = 0; k < 9; k += 1) {
    const t = k / 8;
    const [x, z] =
      t < 0.5
        ? [mix(-72, -27, t * 2), mix(541, 532, t * 2)]
        : [mix(-22, 10, t * 2 - 1), mix(536, 588, t * 2 - 1)];
    b.cylinder("metal", x, 0, z, 0.09, 12, 8, 0xe6e8e8, 0.06);
    if (k % 3 === 0) b.box("plaster", x + 0.75, 6.5, z, 1.4, 5, 0.04, { color: 0xeceae4 });
  }
  // Up the seam of the two blocks of the homes by the bay run white balconies, one at every storey.
  for (let y = 8; y < 226; y += 3.4)
    b.box("plaster", -170.6, y, 610.2, 2.6, 0.9, 1.4, { color: 0xc9cdcb, yaw: 0.6 });
}

/** The gridded wing of Tung Centre meets its glass bow at a narrow recessed seam. */
function collyerQuay(b: City): void {
  const ring = part("Tung Centre");
  const tower: Outline = [
    ...ring.slice(0, 2),
    [-183.2, 248.45],
    [-183.55, 247.6],
    [-182.77, 247.1],
    ...ring.slice(3),
  ];
  for (const [i, [p, q]] of edges(tower).entries()) {
    if (i === 2 || i === 3) {
      b.face("gloss", V(p[0], 24, p[1]), V(q[0] - p[0], 0, q[1] - p[1]), V(0, 71, 0), 0x13242c);
    } else if (i < 2 || i === tower.length - 1)
      front(b, p, q, 24, 95, QUAY_DARK, 1.4, 3.8, 0x213138);
    else if (i === 7) front(b, p, q, 24, 95, QUAY_GRID, 1.4, 3.8, 0x344a53);
    else front(b, p, q, 24, 95, QUAY_BOW, 1.4, 3.8, 0x2e4756);
  }
  lid(b, "concrete", tower, 95, 0xb4baba);
  // A white plant room and a pale rim on the roof.
  walls(b, "plain", inset(tower, 0.8), 95, 96.1, 0x8d9aa1);
  b.box("plaster", -200, 95, 240, 15, 4.4, 9, { color: 0x8d9aa1, yaw: 0.2 });
  b.solid(-200, 95, 240, 13, 4.4, 8);
  b.prism(tower, 24, 95);
  fronts(b, ring, 0, 17, QUAY_BOW, 1.4, 3.8, 0x243d45, true);
  b.prism(ring, 0, 17);

  // The podium projects farther toward the bay under the cooling plant, just left of the sign.
  const podium: Outline = [
    [-221.8, 269.1],
    [-196.04, 278.16],
    [-192.4, 279.82],
    [-183.96, 261.36],
    [-187.6, 259.7],
    [-179.45, 241.87],
    ...inset(ring, -0.65).slice(4),
  ];
  walls(b, "gloss", podium, 17, 24, 0x1d2b36);
  lid(b, "concrete", podium, 17, 0xa5a9aa, true);
  lid(b, "concrete", podium, 24, 0x868f92);
  b.prism(podium, 17, 24);
  b.at(-184.5, 0, 251, 1.142, () => {
    flat(b, "bnp", 0, 22.3, 0.95, 18);
    for (const x of [-26, -19.35, -12.7]) {
      b.box("plain", x, 24, 2.5, 6, 3.5, 4, { color: 0xb9c4b4, skip: "y" });
      b.solid(x, 24, 2.5, 6, 3.5, 4);
    }
  });
}

/** White slabs over ribbons of glass, with extra piers at the double storeys. */
function framedTower(b: City): void {
  const white = 0x9eb2c1;
  const [drum, tall, low] = [158, 100, 70].map((t) => part("Hitachi Tower", (h) => h.t === t)) as [
    Outline,
    Outline,
    Outline,
  ];
  // The east front continues across the step between the two blocks.
  const width = [...edges(tall), ...edges(low)]
    .filter(([p, q, l]) => (p[1] - q[1]) / l > 0.9)
    .reduce((sum, [, , l]) => sum + l, 0);
  for (const [ring, top] of [
    [tall, 147],
    [low, 99.36],
  ] as const) {
    const floors = Math.round((top - 16) / 3.95);
    const storey = (top - 16) / floors;
    for (const [p, q, l] of edges(ring)) {
      if (l < 7 || (ring === tall && p === tall[0]) || (ring === low && p === low[3])) continue;
      const base = ring === tall && p === tall[6] ? 99.36 : 16;
      const bay = (p[1] - q[1]) / l > 0.9;
      const start = bay && ring === low ? width - l : 0;
      const span = bay ? width : l;
      const left = 0.55 * span - start;
      const right = 0.85 * span - start;
      b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
        for (const x of bay ? [0.22 - start, left] : [0.22, left, right])
          if (x >= 0 && x < l)
            b.box("plain", x, base, 0.21, 0.36, top - base, 0.5, { color: white, skip: "z" });
        // The shader starts the glass 42% of the way through the solid part of a storey.
        for (let i = Math.round((base - 16) / storey); i < floors; i++) {
          const y = 16 + (i + 1 + 0.57 * 0.42) * storey;
          if (i % 10 < 2 || i < 17) {
            const edge = i < 17 ? 0.92 : 0.5;
            b.box("plain", l / 2, y - edge, 0.18, l, edge, 0.36, { color: white, skip: "z" });
          }
          if (i % 10 === 0 && i + 2 < floors)
            for (const x of bay ? [0.275] : [0.275, 0.7, 0.925]) {
              const at = x * span - start;
              if (at >= 0 && at < l)
                b.box("plain", at, y - 0.2, 0.15, 0.24, 2 * storey, 0.32, {
                  color: white,
                  skip: "z",
                });
            }
        }
      });
    }
  }
  block(b, inset(drum, 1.2) as Outline, 147, 158, STRIPES, white);

  // Singapore Land Tower: pairs of projecting fins run past the sign storey.
  b.district = tileOf("town", -306, 233);
  const land = part("Singapore Land Tower", (h) => h.t > 100);
  fronts(b, land, 174, 190, PANELS, 3, 4, white);
  lid(b, "concrete", land, 190, 0x969fa6);
  b.prism(land, 174, 190);
  for (const [p, q, l] of edges(land)) {
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      for (const t of [0.04, 0.36])
        b.face("plain", V(l * t + 1, 179.5, 0.5), V(0.32 * l - 2, 0, 0), V(0, 3.4, 0), 0x313942);
      for (const t of [0.04, 0.36, 0.68, 0.96]) {
        const h = t > 0.1 && t < 0.9 ? 193 : 190;
        b.box("plain", l * t, 15.2, 0.65, 1.05, h - 15.2, 1.3, { color: white, skip: "yz" });
        b.solid(l * t, 15.2, 0.65, 1.05, h - 15.2, 1.3);
      }
    });
  }
}

/** Jointed metal walls and paired window fields on the taller tower of One Raffles Place. */
function rafflesPlace(b: City): void {
  const metal = 0xa8afb1;
  // The same metal where it is drawn without the panels' joints and dirt.
  const flush = 0x9da9a9;
  const { bay, floor } = STYLES[METAL_GRID] as (typeof STYLES)[number];
  for (const height of [215, 283]) {
    const ring = part("One Raffles Place", (h) => h.t === height);
    // The map breaks the long wall in two: join what runs straight on.
    const all = edges(ring);
    const turns = all.filter(([p, q, l], i) => {
      const [m, n, k] = all[(i + all.length - 1) % all.length] as [P2, P2, number];
      const dot = ((q[0] - p[0]) * (n[0] - m[0]) + (q[1] - p[1]) * (n[1] - m[1])) / l / k;
      return dot < 0.99;
    });
    const tall = height === 283;
    // The terrace clears all thirteen rows of the top field.
    const top = tall ? height : 205;
    // Meet the straightened diagonal of the tall slab at the inner corner of the terrace.
    const roof = turns.map(([p]): P2 => (!tall && p[0] === -372.4 ? [p[0], 234.1] : p));
    const fields = [
      [13, 69],
      [77, 133],
      [141, tall ? 197 : 189],
      [tall ? 205 : 193, tall ? 261 : 201],
    ] as const;
    for (const [p, q, length] of edges(roof)) {
      const broad = length > 50;
      // The back of the lower step is buried in the tall slab.
      if (!tall && length > 40) continue;
      b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
        const panel = tall && !broad ? 0x979b97 : metal;
        const mid = length * (broad ? 0.41 : 0.53);
        const half = broad ? 13 : tall ? 9 : length * 0.29;
        const left = mid - half;
        const right = mid + half;
        const slots = broad ? 2 : 1;
        const start = length * 0.8 - slots * 0.7;
        const end = start + slots * 1.4;
        const pane = (a: number, c: number, y0: number, y1: number): void =>
          front(b, [a, 0], [c, 0], y0, y1, PANELS, bay / 4, floor / 2, panel);
        pane(0, left, 0, top);
        pane(right, tall ? start : length, 0, top);
        if (tall) pane(end, length, 0, top);
        let y = 0;
        for (const [y0, y1] of fields) {
          pane(left, right, y, y0);
          if (tall) {
            pane(start, end, y, y0);
            front(b, [start, 0], [end, 0], y0, y1, BOC_TALL, 1.4, 4.3, panel);
          }
          if (broad && y0 === 205) {
            // Ten lights across a single recess. Continuous piers and sills share the reveals.
            const pitch = (y1 - y0) / 13;
            const base = y0 + (pitch - 2.95) / 2;
            const h = 12 * pitch + 2.95;
            b.wall(
              "plain",
              left,
              right,
              y0,
              y1,
              0,
              [{ x: mid, y: base, w: 2 * half, h, depth: 0.45 }],
              flush,
            );
            b.face("plain", V(left, base, -0.45), V(2 * half, 0, 0), V(0, h, 0), 0x161b1c);
            for (let k = 1; k < 10; k++)
              b.box("plain", left + k * (half / 5), base, -0.225, 0.84, h, 0.45, {
                color: flush,
                skip: "zyY",
              });
            for (let k = 0; k < 12; k++)
              b.box("plain", mid, base + k * pitch + 2.95, -0.2, 2 * half, pitch - 2.95, 0.5, {
                color: flush,
                skip: "zxX",
              });
          } else {
            front(
              b,
              [left, 0],
              [right, 0],
              y0,
              y1,
              PIER,
              broad ? 2.1 : tall ? 3 : 2.4,
              tall ? 4.3 : floor,
              panel,
            );
          }
          y = y1;
        }
        if (tall) {
          pane(start, end, y, top);
          const holes = Array.from({ length: broad ? 9 : 6 }, (_, k) => ({
            x: mid + (broad ? (k - 4) * 2.7 : (k - 2.5) * 3),
            y: 265,
            w: broad ? 1.6 : 2,
            h: 8,
            depth: 0.45,
          }));
          b.wall("plain", left, right, y, top, 0, holes, broad ? flush : 0x8c928f);
          b.face("plain", V(left, 265, -0.45), V(2 * half, 0, 0), V(0, 8, 0), 0x161b1c);
          if (broad) {
            flat(b, "raffles", mid, 277.4, 0.35, 23);
            for (const [x, w, h] of [
              [16, 6, 2],
              [27, 9, 2.8],
              [40, 5, 2.4],
            ] as const) {
              b.box("concrete", x, top, -5, w, h, 4, { color: 0xa4a39d, skip: "y" });
              b.solid(x, top, -5, w, h, 4);
            }
            for (let x = 32; x < 38; x += 1.4) shrub(b, x, top, -3, 3.3, 0x9eaf78, x);
          }
        } else {
          pane(left, right, y, top);
          for (let x = left; x < right; x += 1.6)
            b.face("gloss", V(x, top - 2.5, 0.05), V(0.6, 0, 0), V(0, 0.6, 0), 0x33383c);
          b.box("plain", mid, top, -1.5, 2 * half, 0.65, 2, { color: metal, skip: "y" });
          b.solid(mid, top, -1.5, 2 * half, 0.65, 2);
          for (let x = left; x < right; x += 1.4) shrub(b, x, top + 0.65, -1.5, 2, 0xa0b67a, x);
        }
      });
    }
    lid(b, "concrete", roof, top, 0xb9b5ac);
    if (tall) {
      const outer = inset(roof, 1);
      const inner = inset(roof, 1.5);
      walls(b, "plain", outer, top, top + 1, metal);
      walls(b, "plain", [...inner].reverse(), top, top + 1, metal);
      edges(outer).forEach(([p, q], i) => {
        const strip = [p, q, inner[(i + 1) % inner.length] as P2, inner[i] as P2];
        lid(b, "plain", strip, top + 1, metal);
        b.prism(strip, top, top + 1);
      });
    }
    b.prism(roof, 0, top);
  }

  // Tower 2 stands clear of the west wall. Two triangular roofs meet at a glazed diagonal.
  b.at(-429, 0, 232.5, Math.PI - 0.1, () => {
    const base: Outline = [
      [-20, 20],
      [20, 20],
      [20, -20],
      [-20, -20],
    ];
    const silver = 0x72746b;
    front(b, [20, 20], [20, -20], 0, 152, RAFFLES, 8, 4, silver);
    front(b, [20, -20], [-20, -20], 0, 152, RAFFLES, 8, 4, silver);
    b.prism(base, 0, 152);
    const a = V(-20, 152, 20);
    const c = V(20, 175, -20);
    const d = V(-20, 175, -20);
    const tip = V(-20, 214, 20);
    // The creases run from alternate ends of the wall. Keep the joints level across each fold.
    const left = V(-20, 40, 21.2);
    const right = V(20, 64, 20);
    const mid = V(-20, 92, 20);
    const high = V(20, 124, 20);
    const ridge = V(-20, 148, 21.2);
    const eave = V(20, 152, 20);
    sheet(b, [V(-20, 0, 20), V(20, 0, 20), left, left], RAFFLES, silver);
    sheet(b, [left, V(20, 0, 20), right, right], RAFFLES, 0x6d7068);
    sheet(b, [left, right, mid, mid], RAFFLES, 0x74766d);
    sheet(b, [mid, right, high, high], RAFFLES, silver);
    sheet(b, [mid, high, ridge, ridge], RAFFLES, 0x6f726a);
    sheet(b, [ridge, high, eave, eave], RAFFLES, 0x777971);
    sheet(b, [ridge, eave, a, a], RAFFLES, silver);
    // Dark return with projecting horizontal blades and a corner post closing the folded edge.
    b.face("plain", V(-20, 0, -20), V(0, 0, 40), V(0, 152, 0), 0x172533);
    b.box("plain", -20.15, 0, 20.5, 0.5, 152, 1.6, { color: 0x253847, skip: "y" });
    for (let y = 3; y < 152; y += 3)
      b.box("metal", -20.24, y, -0.2, 0.48, 0.36, 39.6, { color: 0x546e81, skip: "X" });
    b.poly("gloss", [a, eave, c], 0x30373b);
    b.poly("gloss", [tip, c, d], 0x53585a);
    sheet(b, [eave, V(20, 152, -20), c, eave], RAFFLES, silver);
    sheet(b, [V(20, 152, -20), V(-20, 152, -20), d, c], RAFFLES, silver);
    sheet(b, [V(-20, 152, -20), a, tip, d], RAFFLES, 0x4f5456);
    sheet(b, [a, c, c, tip], RAFFLES_CROWN, 0x6c6d62);
    // Horizontal slices follow both pitches without blocking flight over the low roof.
    for (let y = 152; y < 214; y += 2) {
      const z = y < 175 ? mix(20, -20, (y + 1 - 152) / 23) : mix(-20, 20, (y + 1 - 175) / 39);
      const slice: P2[] = [
        [-20, 20],
        [-z, z],
      ];
      if (y + 1 < 175) slice.push([20, z], [20, -20], [-20, -20]);
      else slice.push([-20, z]);
      b.prism(slice, y, y + 2);
    }
    b.bar("metal", a, c, 0.18, 0x5b7588, 4);
    b.bar("metal", tip, c, 0.18, 0xa1b1be, 4);
    // Flat joints follow the folds. Stagger their depths where the tips overlap.
    const zigzag = [V(20, 0, 20), left, right, mid, high, ridge, eave];
    zigzag.slice(1).forEach((v, i) => {
      const prev = zigzag[i] as Vector3;
      const [p, q] = prev.x < v.x ? [prev, v] : [v, prev];
      b.face(
        "plain",
        V(p.x, p.y - 0.35, p.z + (i % 2 ? 0.24 : 0.16)),
        q.clone().sub(p),
        V(0, 0.7, 0),
        0x484e4e,
      );
    });
  });

  // OCBC Centre: each slab projects past the dark ribbon of glass and wraps both ends.
  b.district = tileOf("town", -575, 170);
  for (const h of BUILDINGS) {
    if (h.o !== "OCBC Bank" || h.b === 0) continue;
    const rim = inset(ringOf(h), -0.65);
    const rows = Math.round((h.t - h.b) / 3.6);
    for (let i = 0; i <= rows; i += 1) {
      const y = mix(h.b, h.t, i / rows);
      band(b, rim, y - 0.24, y + 0.24, 0xc6bdb1, false);
    }
  }
}

/** The hall between the UOB towers: open glass under a pale deck on square piers, a terrace on top. */
function uobHall(b: City): void {
  const ring = part("UOB Plaza", (h) => h.t === 33);
  const [pale, stone] = [0xb9b7af, 0xa5abb0];
  fronts(b, inset(ring as P2[], 1.2), 0, 14, SMOKE, 1.5, 7, 0x4e5a58);
  fronts(b, ring, 14, 17.5, BLANK, 6, 4, pale);
  lid(b, "concrete", ring, 14, 0x8a8880, true);
  fronts(b, ring, 17.5, 22, GRID, 3.6, 4.5, pale);
  fronts(b, ring, 22, 24, BLANK, 6, 4, pale);
  lid(b, "concrete", ring, 24, 0xaaa79f);
  const back = inset(ring as P2[], 7);
  fronts(b, back, 24, 29, GRID, 4.2, 5, stone);
  lid(b, "concrete", back, 29, 0xaaa79f);
  b.prism(ring, 0, 24);
  b.prism(back, 24, 29);
  for (const [p, q, l] of edges(ring)) {
    if (l < 12) continue;
    const yaw = Math.atan2(p[1] - q[1], q[0] - p[0]);
    b.at(p[0], 0, p[1], yaw, () => {
      // Two pairs of piers carry it; all between them is glass.
      for (const t of [0.1, 0.17, 0.83, 0.9])
        b.box("concrete", l * t, 0, -0.6, 1.9, 14, 1.9, { color: pale });
      for (let x = l * 0.2; x < l * 0.52; x += 1.5)
        b.box("gloss", x, 0, -0.5, 0.75, 13.8, 0.1, { color: 0x6f8a83 });
    });
  }
}

/** The glass box that hangs at the foot of Six Battery Road, white stays across it, and a brown block beside it. */
function batteryFoot(b: City): void {
  const at = (t: number, out: number): P2 => [
    -277.4 - 57.6 * t - 0.42 * out,
    111.5 + 26.7 * t - 0.907 * out,
  ];
  const box = outward([at(0.53, 1.5), at(1.01, 1.5), at(1.01, -9), at(0.53, -9)]);
  fronts(b, box, 1, 22.6, CLEAR, 3.5, 7.2, 0xd3dcda);
  lid(b, "concrete", box, 22.6, 0xc9cfce);
  b.prism(box, 0, 22.6);
  const p = (t: number, y: number): Vector3 =>
    new Vector3(...([at(t, 1.7)[0], y, at(t, 1.7)[1]] as const));
  const white = 0xe8ecea;
  for (const y of [1, 11.8, 22.6]) b.bar("metal", p(0.53, y), p(1.01, y), 0.16, white, 5);
  for (let k = 0; k <= 6; k += 1)
    b.bar("metal", p(0.53 + k * 0.08, 1), p(0.53 + k * 0.08, 22.6), 0.1, white, 5);
  for (let k = 0; k < 3; k += 1) {
    const [s, m, e] = [0.53 + k * 0.16, 0.61 + k * 0.16, 0.69 + k * 0.16];
    for (const [low, high] of [
      [1, 11.8],
      [11.8, 22.6],
    ] as const) {
      b.bar("metal", p(s, high), p(m, low), 0.12, white, 5);
      b.bar("metal", p(m, low), p(e, high), 0.12, white, 5);
    }
  }
  const brown = outward([at(1.02, 0.4), at(1.27, -3), at(1.27, -20), at(1.02, -20)]);
  fronts(b, brown, 0, 21.8, BLANK, 6, 4, 0x4b3a36);
  lid(b, "concrete", brown, 21.8, 0x6d6a66);
  b.prism(brown, 0, 21.8);
}

/**
 * Two cream towers on Collyer Quay, placed from two photographs with solved cameras: the banded one of
 * 1977, gone from the map since its rebuilding began in 2023, and the smaller one with a dark glass front.
 */
function creamTowers(b: City): void {
  const [stone, roof] = [0xb5bdc4, 0x8b9196];
  const at = (along: number, deep: number): P2 => [
    -219.5 - along * 0.958 - deep * 0.285,
    331.5 - along * 0.285 + deep * 0.958,
  ];
  const slab = (x0: number, x1: number, out: number): P2[] => [
    at(x0, 19.3 + out),
    at(x0, -out),
    at(x1, -out),
    at(x1, 19.3 + out),
  ];
  for (const ring of [slab(0, 21, 0), slab(31, 44, 0)]) {
    fronts(b, ring, 0, 106, CREAM, 6, 3.6, stone);
    fronts(b, ring, 106, 111.5, BLANK, 6, 4, stone);
    lid(b, "concrete", ring, 110.4, roof);
    b.prism(ring, 0, 111.5);
  }
  const core = slab(21, 31, 0.8);
  fronts(b, core, 0, 118.5, BLANK, 6, 4, stone);
  lid(b, "concrete", core, 118.5, roof);
  b.prism(core, 0, 118.5);

  const ne: P2 = [-227.6, 359.9];
  const se: P2 = [-232.5, 377.7];
  const sw: P2 = [-282.3, 364.2];
  const nw: P2 = [-277.4, 346.4];
  const seam: P2 = [se[0] + (ne[0] - se[0]) * 0.64, se[1] + (ne[1] - se[1]) * 0.64];
  front(b, se, seam, 7, 78, SMOKE, 1.5, 4, 0x29323b);
  front(b, sw, se, 7, 78, SMOKE, 1.5, 4, 0x29323b);
  front(b, seam, ne, 7, 78, BLANK, 6, 4, stone);
  front(b, ne, nw, 7, 78, BLANK, 6, 4, stone);
  front(b, nw, sw, 7, 78, CREAM, 6, 3.6, stone);
  const ring = [se, ne, nw, sw];
  lid(b, "concrete", ring, 78, roof);
  b.prism(ring, 7, 78);
  // The crown is a short portal over the front, open towards the bay.
  const back = (p: P2): P2 => [p[0] - 14.5, p[1] - 3.9];
  const crown = inset([se, ne, back(ne), back(se)], 1.8);
  fronts(b, crown, 78, 86.5, BLANK, 6, 4, stone);
  lid(b, "concrete", crown, 86.5, roof);
  b.prism(crown, 78, 86.5);
}

/** The square stone rims over the open crowns of the two UOB towers, and the glass strips below. */
function uobCrowns(b: City): void {
  const stone = 0xa5abb0;
  const [mx, mz] = middle(part("UOB Plaza Tower 1", (h) => h.b === 0 && h.t === 226));
  for (const h of BUILDINGS.filter((a) => a.o === "UOB Plaza Tower 1" && a.b === 0 && a.t === 190))
    for (const [p, q, l] of edges(ringOf(h))) {
      const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const along: P2 = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      const out: P2 = [-along[1], along[0]];
      if (l < 4 && out[0] * (m[0] - mx) + out[1] * (m[1] - mz) > 0)
        pilaster(b, m, along, out, 8, 152, l * 0.34, 0.12, 0x868887, "metal");
    }
  for (const [low, top, ring] of [
    [
      260,
      281.6,
      [
        [-481.7, 171],
        [-499.3, 149.8],
        [-478.1, 132.4],
        [-460.4, 153.7],
      ],
    ],
    [
      140,
      163.6,
      [
        [-359.1, 146.8],
        [-361.4, 170.8],
        [-385.1, 168.2],
        [-383, 144.2],
      ],
    ],
  ] as [number, number, P2[]][]) {
    // Trim sqrt(2) metres off either side of each right angle for a two-metre flat.
    const rim = edges(outward(ring)).flatMap(([p, q, l]) =>
      [Math.SQRT2 / l, 1 - Math.SQRT2 / l].map((t): P2 => [mix(p[0], q[0], t), mix(p[1], q[1], t)]),
    );
    const head = top - 2.6;
    const peak = head - 6;
    const sill = peak - 7.6;
    const depth = 2.25;
    lid(b, "concrete", rim, top, stone);
    lid(b, "concrete", rim, low + 0.1, 0x8f887b, true);
    b.prism(rim, low, sill);
    b.prism(inset(rim, depth), sill, peak);
    b.prism(rim, peak, top);
    for (const [p, q, l] of edges(rim)) {
      if (l < 3) {
        front(b, p, q, low, top, BLANK, 2.9, 4.05, stone);
        continue;
      }
      front(b, p, q, low, sill - 4, uob, 2.9, 4.05, stone);
      const yaw = Math.atan2(p[1] - q[1], q[0] - p[0]);
      // Leave the whole right pier clear for the emblem.
      b.at(mix(p[0], q[0], 0.46), 0, mix(p[1], q[1], 0.46), yaw, () => {
        const from = -0.46 * l;
        const to = 0.54 * l;
        flat(b, "uob", l * 0.42, top - 7, 0.3, l * 0.22);
        const half = l * 0.31;
        front(b, [from, 0], [to, 0], head, top, BLANK, 2.9, 4.05, stone);
        front(b, [-half, 0], [half, 0], sill - 4, sill, BLANK, 2.9, 4.05, stone);
        front(b, [from, 0], [-half, 0], sill - 4, head, BLANK, 2.9, 4.05, stone);
        front(b, [half, 0], [to, 0], sill - 4, head, BLANK, 2.9, 4.05, stone);

        // A deep recess with straight sides: glass at the back, a few posts before it.
        const across = V(2 * half, 0, 0);
        b.face("plain", V(-half, head, -depth), across, V(0, 0, depth), 0x4c4a47);
        b.face("plain", V(-half, sill, 0), across, V(0, 0, -depth), stone);
        b.face("gloss", V(-half, sill, -depth), across, V(0, head - sill, 0), 0x1b252e);
        for (const t of [-0.6, -0.2, 0.2, 0.6])
          b.box("metal", t * half, sill, -depth + 0.2, 0.3, peak - sill, 0.3, { color: 0x6d7274 });
        for (const side of [-1, 1]) {
          const x = side * half;
          b.face(
            "plain",
            V(x, sill, side < 0 ? 0 : -depth),
            V(0, 0, side * depth),
            V(0, head - sill, 0),
            stone,
          );
          const edge = side < 0 ? from : to;
          b.solid((edge + x) / 2, sill, -depth / 2, Math.abs(edge - x), peak - sill, depth);
        }
        // Its upper half holds a drum: two pale bands, bowed outward, with dark slots between them.
        const bow = (t: number): Vector3 => V(t * half, 0, 0.25 - 1.7 * t * t);
        for (let i = 0; i < 10; i += 1) {
          const [m, n] = [bow(i / 5 - 1), bow((i + 1) / 5 - 1)];
          const run = n.clone().sub(m);
          for (const [y, tall] of [
            [peak, 2.3],
            [peak + 3, 2.2],
          ] as const) {
            const lift = V(0, y, 0);
            b.face("plain", m.clone().add(lift), run, V(0, tall, 0), 0x989ea3);
            // Seen from the street: the underside, back to the glass.
            b.quad(
              "plain",
              [V(m.x, y, -depth), V(n.x, y, -depth), n.clone().add(lift), m.clone().add(lift)],
              [],
              0x5b5853,
            );
          }
        }
        // The floors below push out under a sloping strip of glass.
        const slope = V(0, 2.6, -1.1);
        b.face("gloss", V(-half, sill - 3, 1.15), across, slope, 0x46555a);
        b.face("plain", V(-half, sill - 3, 0), across, V(0, 0, 1.15), 0x55616b);
        for (const x of [-half, half])
          b.box("plain", x, sill - 3, 0.35, 0.3, 1.6, 0.7, { color: stone });
      });
    }
  }
}

/** The blank head of the round hotel tower with its band of dark sky lounges. */
function stamford(b: City): void {
  const podium = 18;
  const stone = 0xabb2b0;
  for (const name of ["Swissôtel The Stamford", "Fairmont Singapore"]) {
    const tall = name === "Swissôtel The Stamford";
    const ring = part(name);
    const roof = tall ? 227.4 : 88;
    // The first ten edges of each mapped outline trace the drum. Fit its circle through
    // the two ends and a point halfway round, keeping the straight returns as surveyed.
    const [p, m, q] = [ring[0], ring[5], ring[10]] as [P2, P2, P2];
    const [ax, az, bx, bz] = [m[0] - p[0], m[1] - p[1], q[0] - p[0], q[1] - p[1]];
    const [a2, b2, d] = [ax * ax + az * az, bx * bx + bz * bz, 2 * (ax * bz - az * bx)];
    const [cx, cz] = [p[0] + (bz * a2 - az * b2) / d, p[1] + (ax * b2 - bx * a2) / d];
    const r = Math.hypot(p[0] - cx, p[1] - cz);
    const from = Math.atan2(p[1] - cz, p[0] - cx);
    let sweep = Math.atan2(q[1] - cz, q[0] - cx) - from;
    if (sweep > 0) sweep -= TAU;
    const segments = 32;
    const arc = Array.from({ length: segments }, (_, k): P2 => {
      const a = from + (sweep * k) / segments;
      return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
    });
    const head = [...arc, ...ring.slice(10)];
    for (const [i, [c, n, l]] of edges(head).entries()) {
      const curved = i < segments;
      const joint = !curved && l < 3.5;
      const top = tall ? 204.5 : (c[0] + n[0]) / 2 > -84 ? 80 : 83;
      const floors = Math.round((top - podium) / 3);
      b.at(c[0], 0, c[1], Math.atan2(c[1] - n[1], n[0] - c[0]), () => {
        if (tall && !curved) {
          front(b, [0, 0], [l, 0], podium, roof, PANELS, 2.7, 3, stone);
          return;
        }
        if (joint) {
          b.face("plain", V(0, podium, 0), V(l, 0, 0), V(0, roof - podium, 0), 0x313237);
          return;
        }
        // Two facets per curved bay. Set the bottom of the glass just above the balcony.
        const bays = curved ? 0.5 : Math.round(l / 5.5);
        const u = (tall ? STAMFORD : FAIRMONT) * STRIDE + 1 + (curved ? i / 2 : 0);
        const v = ALOFT - 0.12;
        b.quad(
          "facade",
          [V(0, podium, 0), V(l, podium, 0), V(l, top, 0), V(0, top, 0)],
          [
            [u, v],
            [u + bays, v],
            [u + bays, v + floors],
            [u, v + floors],
          ],
          tall ? 0x8c9995 : 0x7c8a85,
        );
        if (tall) {
          front(b, [0, 0], [l, 0], top, 215.4, PANELS, l, 3.6, stone);
          b.face("plain", V(0.06 * l, 209.75, 0.06), V(l * 0.88, 0, 0), V(0, 0.4, 0), 0x323739);
          front(b, [0, 0], [l, 0], 215.4, 223.4, LOUNGE, l, 4, stone);
          front(b, [0, 0], [l, 0], 223.4, roof, PANELS, l, 2, stone);
        } else front(b, [0, 0], [l, 0], top, roof, PANELS, 2.7, 3, stone);
      });
      if ((curved && i % 2) || (tall && !curved) || joint) continue;
      const end = curved ? (head[i + 2] as P2) : n;
      const bays = curved ? 1 : Math.round(l / 5.5);
      const span = Math.hypot(end[0] - c[0], end[1] - c[1]) / bays;
      const bow = curved ? r * (1 - Math.cos(sweep / segments)) : 0;
      b.at(c[0], 0, c[1], Math.atan2(c[1] - end[1], end[0] - c[0]), () => {
        for (let k = 0; k < bays; k += 1) {
          b.box("plain", k * span, podium, 0.15, 0.64, top - podium, 0.5, {
            color: stone,
            skip: "zy",
          });
          for (let j = 0; j < floors; j += 1) {
            const y = mix(podium, top, j / floors);
            b.box("plain", (k + 0.5) * span, y, 0.4 + bow / 2, span * 0.76, 0.9, 0.8 + bow, {
              color: tall ? 0xa4ada8 : 0x909d97,
              skip: "z",
            });
          }
        }
      });
    }
    band(b, inset(head, -0.38), roof - 0.85, roof - 0.55, stone, false);
    band(b, inset(head, -0.16), roof - 0.35, roof, stone, false);
    b.prism(head, podium, roof);
  }

  const office = part("Raffles City Tower");
  fronts(b, office, 147, 158, SINGTEL, 3, 0.5, 0x858f94);
  lid(b, "concrete", office, 158, 0x97978e);
  b.prism(office, 147, 158);
}

/** The dark box by the pier: it stands on legs, with a loggia cut into its corner and a terrace on top. */
function oueBayfront(b: City): void {
  const ring = part("OUE Bayfront");
  const [foot, low, high, deck, lintel, top] = [10, 27, 44, 90, 98.5, 100];
  const back = inset(ring, 6) as Outline;
  for (const [y0, y1] of [
    [0, foot],
    [low, high],
    [deck, lintel],
  ] as const) {
    fronts(b, y0 === deck ? inset(ring, 2) : back, y0, y1, LINES, 3, 4.4, 0x30363b);
    if (y0 > 0) lid(b, "concrete", ring, y0, 0x6d6f70);
    lid(b, "metal", ring, y1, 0x5a5e62, true);
  }
  const plate = inset(ring, -0.45);
  walls(b, "metal", plate, top - 1, top, 0x36383c);
  lid(b, "concrete", plate, top, 0x88898a);
  lid(b, "metal", plate, top - 1, 0x555659, true);
  b.prism(back, 0, foot);
  b.prism(ring, foot, top - 1);
  b.prism(plate, top - 1, top);
  const rim = inset(plate, 0.42);
  walls(b, "metal", plate, top, top + 0.65, 0xa8a8a6);
  walls(b, "metal", [...rim].reverse(), top, top + 0.65, 0x77787a);
  for (const [i, [p, q]] of edges(plate).entries()) {
    const [a, c] = [rim[i], rim[(i + 1) % rim.length]] as [P2, P2];
    b.poly(
      "metal",
      [p, q, c, a].map(([x, z]) => V(x, top + 0.65, z)),
      0xbcb8b0,
    );
    b.prism([p, q, c, a], top, top + 0.65);
  }
  // Tilted banks of panels fit between the splayed west wall and the bay.
  for (let i = 0; i < 10; i++) {
    const z = 400 + 6.2 * i;
    const width = i >= 3 && i <= 7 ? 13 : 17 + 2.5 * Math.min(i, 8);
    for (const side of [-1, 1])
      b.box(
        "metal",
        -164 - width / 2,
        top,
        z + side * 1.15,
        width - 0.24,
        0.66 - side * 0.15,
        0.14,
        { color: 0x6f7479, skip: "yY" },
      );
    b.face(
      "gloss",
      V(-164 - width, top + 0.44, z + 1.7),
      V(width, 0, 0),
      V(0, 0.44, -3.4),
      0x405669,
    );
    b.solid(-164 - width / 2, top, z, width, 0.88, 3.4);
  }
  b.box("metal", -184, top, 431, 13, 4.2, 29, { color: 0x30363c, skip: "y" });
  b.solid(-184, top, 431, 13, 4.2, 29);
  for (const z of [403, 426, 449]) {
    b.box("concrete", -162, top, z, 1.4, 0.56, 9, { color: 0xa8a49c, skip: "y" });
    b.solid(-162, top, z, 1.4, 0.56, 9);
    for (let i = -2; i <= 2; i++) shrub(b, -162, top + 0.5, z + i * 1.7, 1.7, 0x82935b, i + z);
  }
  for (const [p, q, l] of edges(ring)) {
    const at = (t: number): P2 => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
    const bay = (p[0] + q[0]) / 2 > -165;
    const north = (p[1] + q[1]) / 2 < 395;
    /** Wall from `t0` to `t1`, counted from the north end. */
    const wall = (t0: number, t1: number, y0: number, y1: number): void => {
      const [a, c] = p[1] < q[1] ? [t0, t1] : [1 - t1, 1 - t0];
      front(b, at(a), at(c), y0, y1, LINES, 3, 4.8, 0xc2c1bf);
    };
    const posts = (t0: number, t1: number, y0: number, y1: number, n: number): void => {
      for (let k = 0; k < n; k += 1) {
        const t = mix(t0, t1, (k + 0.5) / n);
        const [x, z] = at(p[1] < q[1] ? t : 1 - t);
        const m = middle(ring);
        const d = Math.hypot(m[0] - x, m[1] - z);
        const s = 1.4 / d;
        b.cylinder("metal", mix(x, m[0], s), y0, mix(z, m[1], s), 0.75, y1 - y0, 12, 0xc9cdd0);
      }
    };
    wall(0, 1, foot, low);
    wall(0, bay ? 0.55 : 1, low, high);
    if (bay) posts(0.55, 1, low, high, 4);
    wall(0, 1, high, deck);
    if (bay || north) {
      // Both faces share the corner post. Keep the view down the return open.
      const bays = bay ? 5 : 4;
      const width = bay ? 35.5 : l;
      const pitch = (width - 0.5) / bays;
      b.at(p[0], deck, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
        if (bay)
          front(b, [0, 0], [l - width, 0], 0, lintel - deck, LINES, 3, lintel - deck, 0x34383e);
        b.box("metal", l - width / 2, -0.26, 0.1, width - 0.4, 0.22, 0.48, {
          color: 0xabb0b2,
          skip: "z",
        });
        for (let i = bay ? 0 : 1; i <= bays; i += 1) {
          const x = l - width + 0.25 + pitch * i;
          b.box("plain", x, 0, -0.3, 0.4, lintel - deck, 0.48, { color: 0xb2c3cd, skip: "yY" });
          if (bay && i < 2) shrub(b, x + pitch / 2, 0, -1, 2.7 - i, 0xadbb86, i);
        }
      });
    } else wall(0, 1, deck, lintel);
    b.face(
      "plain",
      V(p[0], lintel, p[1]),
      V(q[0] - p[0], 0, q[1] - p[1]),
      V(0, top - 1 - lintel, 0),
      0x222631,
    );
    if (bay)
      for (const t of [0.08, 0.36, 0.64, 0.92]) {
        const [x, z] = at(t);
        for (const s of [-1, 1])
          b.bar("metal", V(x - 3, 0, z + s * 1), V(x - 1, foot, z + s * 5), 0.7, 0xc2c6c9, 10);
      }
  }
}

/** A garden in the sky: a dark opening in a wall, its frame, its columns and its trees. */
function skyGarden(
  b: City,
  [p, q, l]: readonly [P2, P2, number],
  t: number,
  y0: number,
  y1: number,
  w: number,
  color: number,
): void {
  const along: P2 = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  const out: P2 = [-along[1], along[0]];
  const m: P2 = [mix(p[0], q[0], t), mix(p[1], q[1], t)];
  pilaster(b, m, along, out, y0, y1, w, 0.15, color);
  for (const y of [y0 - 0.5, y1]) pilaster(b, m, along, out, y, y + 0.5, w + 1, 0.7, 0xc4cac8);
  for (let k = 0; k <= 4; k += 1) {
    const s = (k / 4 - 0.5) * w;
    const at: P2 = [m[0] + along[0] * s, m[1] + along[1] * s];
    pilaster(b, at, along, out, y0, y1, 0.7, 0.6, 0xc4cac8, "metal");
    if (k < 4)
      for (const o of [0.12, 0.2])
        shrub(
          b,
          at[0] + along[0] * w * o + out[0],
          y0,
          at[1] + along[1] * w * o + out[1],
          2.6 + rand(k, y0) * 1.4,
          0x8f9f68,
          k,
        );
  }
}
/** The curved wall and short return share a map part, but the return has darker glass. */
function oceanFront(b: City): void {
  const ring = part("Ocean Financial Centre", (h) => h.t > 240);
  const rim = inset(ring, -0.35);
  // Last complete slab on each facet beneath the rising roof.
  const last = [49, 50, 51, 52, 53, 54, 54, 55, 56];
  for (const [i, [p, q, l]] of edges(ring).entries()) {
    if (i < 6 || i > 15) continue;
    const yaw = Math.atan2(p[1] - q[1], q[0] - p[0]);
    if (i === 15) {
      b.at(p[0], 0, p[1], yaw, () => {
        front(b, [0, 0.1], [l, 0.1], 0, 244.94, oceanSide, 1.5, 4.3, 0x9fb6bc, true);
        b.box("metal", 0, 0, 0.15, 0.78, 245, 0.65, { color: 0xb9cec4 });
        // The blue figure sits above the left of the white ANZ lettering.
        const blue = 0x0077b7;
        b.ball("plain", 2.5, 224, 0.45, 0.32, blue, 1, 6);
        for (const s of [-1, 1])
          b.bar("plain", V(2.5 + s * 0.16, 222.4, 0.4), V(2.5 + s * 1.05, 223.6, 0.4), 0.26, blue);
      });
      continue;
    }
    if (i === 12)
      b.at(p[0], 0, p[1], yaw, () => {
        b.box("plain", l / 2, 228.6, 0.29, 6, 3, 0.42, { color: 0xf4f5f2 });
      });
    const [a, c] = [rim[i] as P2, rim[i + 1] as P2];
    const thick = mix(1.08, 0.76, (i - 6) / 8);
    for (let floor = 1; floor <= (last[i - 6] as number); floor++) {
      const y = floor * 4.3 - thick * 0.58;
      b.face("plain", V(a[0], y, a[1]), V(c[0] - a[0], 0, c[1] - a[1]), V(0, thick, 0), 0x96b9bd);
      for (const top of [false, true]) {
        const h = top ? y + thick : y;
        const [left, right] = top ? [a, c] : [p, q];
        const [back, end] = top ? [p, q] : [a, c];
        b.quad(
          "plain",
          [
            V(left[0], h, left[1]),
            V(right[0], h, right[1]),
            V(end[0], h, end[1]),
            V(back[0], h, back[1]),
          ],
          [],
          0x96b9bd,
        );
      }
    }
  }
}
const quayGlass = glaze(6, 3.9, 1, 2 / 3.9, 4, 0.025, 0.2, 0.26, 0x394646);
function rafflesQuay(b: City): void {
  const white = 0xd9d6ce;
  const hong = part("Hong Leong Building", (h) => h.b === 28);
  walls(b, "plain", hong, 28, 169, white);
  lid(b, "concrete", hong, 169, white);
  b.prism(hong, 28, 169);
  for (const [p, q, l] of edges(hong)) {
    b.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      // The broad elevation in the bay photograph faces north-east. The deeper returns run inland.
      if (l > 36) {
        b.face("plain", V(4 - l / 2, 28, 0.6), V(l - 8, 0, 0), V(0, 120, 0), 0xc5c7c5);
        return;
      }
      for (let x = -12; x <= 12; x += 4)
        b.box("plain", x, 28, 0.8, 1, 142, 1.6, { color: white, skip: "y" });
      for (let x = -10; x <= 10; x += 4) {
        b.face("gloss", V(x - 1.5, 28, 0.6), V(3, 0, 0), V(0, 120, 0), 0x1f2a36);
        b.face("plain", V(x - 0.09, 28, 1.1), V(0.18, 0, 0), V(0, 120, 0), white);
        b.face("plain", V(x - 1.5, 156, 0.6), V(3, 0, 0), V(0, 4, 0), 0x1f2a36);
        for (const dx of [-0.8, 0.8])
          b.face("gloss", V(x + dx - 0.65, 149.65, 0.6), V(1.3, 0, 0), V(0, 1.5, 0), 0x1f2a36);
      }
    });
  }

  const quay = part("6 Raffles Quay");
  walls(b, "gloss", quay, 0, 2.8, 0x394646);
  fronts(b, quay, 2.8, 108.1, quayGlass, 6, 3.9, 0xa9a49a);
  fronts(b, quay, 108.1, 112, PANELS, 3, 3.9, white);
  lid(b, "concrete", quay, 112, white);
  b.prism(quay, 0, 112);
  for (const [p, q] of edges(quay)) {
    if (p[0] !== -321.7 || q[0] !== -345.2) continue;
    b.at((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      b.face("gloss", V(-3, 0, 1), V(6, 0, 0), V(0, 108.1, 0), 0x303d3d);
      for (const s of [-1, 1]) {
        b.face("plain", V(s * 4.5 - 1.5, 0, 0.5), V(3, 0, 0), V(0, 108.1, 0), 0xa9a49a);
        for (let y = 3.6; y < 107; y += 3.9)
          b.face("gloss", V(s * 3.75 - 0.75, y, 1), V(1.5, 0, 0), V(0, 2, 0), 0x303d3d);
      }
    });
  }

  // Ascott's parapets wrap each terrace, leaving the glass penthouse set back behind them.
  const hotel = part("w463857986", (h) => h.b === 0);
  const cream = 0xd9cdb0;
  const [se, nw, rear] = hotel.slice(2, 5) as [P2, P2, P2];
  for (const [base, top, start] of [
    [0, 53, 0],
    [53, 56, 7],
    [56, 60, 14],
    [60, 72, 22],
  ] as const) {
    const tier =
      start === 0
        ? hotel
        : [
            [se[0] - start * 0.86, se[1] - start * 0.51] as P2,
            nw,
            rear,
            [rear[0] + (32.7 - start) * 0.86, rear[1] + (32.7 - start) * 0.51] as P2,
          ];
    walls(b, "gloss", tier, base, top, 0x292f30);
    b.prism(tier, base, top);
    for (const { p, along, out } of round(tier, 3.2))
      pilaster(b, p, along, out, base, top - 0.1, 0.34, 0.18, 0xb5a990);
    const rim = inset(tier, -0.6);
    for (let y = top; y > base + 1.7; y -= 3.3) band(b, rim, y - 1.7, y, cream, false);
  }
  b.at(se[0], 0, se[1], Math.atan2(se[1] - nw[1], nw[0] - se[0]), () => {
    b.box("gloss", 11, 53, -16, 18, 17, 12, { color: 0x1b2126, skip: "y" });
    b.solid(11, 53, -16, 18, 17, 12);
    flat(b, "ascott", 11, 67, -9.9, 13);
  });
}

const ntucGlass = glaze(1.5, 4.2, 0.94, 0.985, 1, 0.01, 0.7, 0.24, 0x344e4b);
/** Two green slabs linked by a recessed bronze niche facing north. */
function ntuc(b: City): void {
  // The ocean corner is in the same waterfront tile.
  oceanFront(b);
  const ring = [...part("NTUC Centre", (h) => h.t > 100)];
  const [terrace, roof] = [144, 158];
  // Corners 11–12 are the back of the notch. Bring it to 3 m behind the lower wing.
  const [a, c, d] = ring.slice(11, 14) as [P2, P2, P2];
  const t = 1 - 3 / Math.hypot(d[0] - c[0], d[1] - c[1]);
  ring[11] = [a[0] + (d[0] - c[0]) * t, a[1] + (d[1] - c[1]) * t];
  ring[12] = [mix(c[0], d[0], t), mix(c[1], d[1], t)];
  const wide = ring.slice(1, 13);
  const narrow = [...ring.slice(12), ...ring.slice(0, 2)];
  for (const [outline, top] of [
    [wide, roof],
    [narrow, terrace],
  ] as const) {
    lid(b, "concrete", outline, top, 0x97a29c);
    b.prism(outline, 0, top);
  }
  // Only the upper 14 m of the wall between the slabs is exposed.
  const faces = edges(ring);
  const end = ring[1] as P2;
  faces.push([ring[12], end, Math.hypot(end[0] - ring[12][0], end[1] - ring[12][1])]);
  for (const [i, [p, q, l]] of faces.entries()) {
    const link = i === ring.length;
    const top = link || (i >= 1 && i < 12) ? roof : terrace;
    const base = link ? terrace : i <= 2 ? 30.4 : 0;
    front(b, p, q, base, top, ntucGlass, 1.5, 4.2, 0x798e85, base === 0);
    const [dx, dz] = [q[0] - p[0], q[1] - p[1]];
    for (let y = 4.2; y < top; y += 4.2) {
      if (y <= base) continue;
      b.face(
        "plain",
        V(p[0] - (0.06 * dz) / l, y, p[1] + (0.06 * dx) / l),
        V(dx, 0, dz),
        V(0, 0.25, 0),
        0x536961,
      );
    }
    if (i !== 4 && i !== 11 && i !== 13) continue;
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      if (i === 4) {
        // The mark hangs on a pale glass blade that rises over the roof.
        b.box("gloss", l / 4, roof - 22, 0.3, 6.4, 27, 0.6, { color: 0x8fb3a8 });
        flat(b, "ntucMark", l / 4, roof + 0.6, 0.75, 6.4);
        flat(b, "ntuc", l / 4 + 12.7, roof - 6.5, 0.35, 15.5);
        const mid = l / 2;
        const grey = 0x9aa5a2;
        b.box("plain", mid, 61.5, 0.75, 14, 14, 1.7, { color: grey, skip: "zZ" });
        b.wall(
          "plain",
          mid - 7,
          mid + 7,
          61.5,
          75.5,
          1.6,
          [{ x: mid, y: 62, w: 13, h: 13, depth: 1.5 }],
          grey,
        );
        b.face("plain", V(mid - 6.5, 62, 0.1), V(13, 0, 0), V(0, 13, 0), 0x3a4444);
        for (const s of [-1, 1])
          b.box("plain", mid + s * 2.25, 62, 1.25, 0.5, 13, 0.5, { color: grey, skip: "yY" });
        for (let k = 0; k < 6; k += 1)
          shrub(b, mid + (k - 2.5) * 2.1, 62, 0.86, 1.6 + rand(k), 0xb4c18d, k);
      } else if (i === 11) {
        const garden = roof - 34;
        b.box("plain", l / 2, garden + 7, 0.92, 13, 27, 1.6, { color: 0x8d7a69, skip: "z" });
        flat(b, "union", l / 2, roof - 9, 1.84, 9);
        b.face("plain", V(l / 2 - 6.5, garden, 0.12), V(13, 0, 0), V(0, 7, 0), 0x485750);
        b.box("plain", l / 2, garden, 0.96, 13, 0.55, 1.74, { color: 0x666e60 });
        b.solid(l / 2, garden, 0.9, 13, 34, 1.8);
        for (let k = 0; k < 5; k += 1) {
          const x = l / 2 + (k - 2) * 2.5;
          const h = 3.2 + rand(k) * 1.6;
          shrub(b, x, garden + 0.55, 1, 2 + rand(k), 0x9eb277, k);
          b.cylinder("palmBark", x, garden + 0.55, 1.25, 0.12, h, 6, 0xa69378);
          b.panel("broadLeaf", x, garden + 0.55 + h, 1.25, 3.6, 2.6, [0, 0, 1024, 1024], {
            flip: k % 2 === 0,
          });
        }
      } else {
        b.cylinder("metal", 10, terrace, -13, 3.2, 4.5, 16, 0xa2aaa7);
        b.pillar(10, terrace, -13, 3.2, 4.5);
        for (const x of [3, 9, 16, 20]) {
          const h = 3 + rand(x) * 1.6;
          b.cylinder("palmBark", x, terrace, -3, 0.14, h, 6, 0xa69378);
          for (let k = 0; k < 4; k += 1)
            b.panel("broadLeaf", x, terrace + h, -3, 4.4, 2.7, [0, 0, 1024, 1024], {
              yaw: x + k * 0.8,
            });
        }
      }
    });
  }
  for (const { p, k } of round(inset(narrow, 1.6), 3))
    shrub(b, p[0], terrace, p[1], 2 + rand(k), 0xabba80, k);
}
/** Smooth pylons replace the four polygonal corners of the telephone exchange. */
function singtelTower(b: City): void {
  const map = part("Pickering Operation Complex", (h) => h.t === 177);
  const ring = [...map.slice(6, 8), ...map.slice(14, 18), ...map.slice(23, 25), ...map.slice(31)];
  const white = 0xc8c4bc;
  for (const [p, q, l] of edges(ring)) {
    if (l < 30) {
      front(b, p, q, 0, 178, l > 10 ? PIER : BLANK, 3, 3.9, white);
      continue;
    }
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      // On the south the mapped wall stops two metres short of the pylon axes.
      const extra = q[0] > p[0] ? 2 : 0;
      for (const x of [-extra, l + extra]) {
        b.cylinder("plain", x, 0, -1.4, 2.6, 186, 20, 0xcbc7bf);
        b.pillar(x, 0, -1.4, 2.6, 186);
      }
      const end = 2.2 - extra;
      const bay = end + 2.2;
      front(b, [0, 0], [end, 0], 0, 171, BLANK, 3, 3.9, white);
      front(b, [l - end, 0], [l, 0], 0, 171, BLANK, 3, 3.9, white);
      for (const x of [end, l - bay])
        front(b, [x, 0], [x + 2.2, 0], 0, 171, NOTCHES, 2.2, 3.9, white);
      front(b, [bay, 0], [l - bay, 0], 0, 171, SINGTEL, 1.45, 3.9, white);
      for (let i = 1; i < 44; i += 1)
        b.face("plain", V(0, i * (171 / 44), 0.06), V(l, 0, 0), V(0, 0.12, 0), 0xb9b6b0);
      for (const y of [111, 144, 171])
        b.face("plain", V(0, y, 0.12), V(l, 0, 0), V(0, 1, 0), 0x2b2d30);
      b.face("plain", V(0, 171, 0), V(l, 0, 0), V(0, 7, 0), white);
      flat(b, "singtel", l / 2, 175, 0.14, 13);
    });
  }
  lid(b, "concrete", ring, 178, 0xc6c4bf);
  b.prism(ring, 0, 178);
}

/** The garden cut into the corner of One George Street that looks to the river and the bay. */
function georgeStreet(b: City): void {
  const ring = part("One George Street", (h) => h.t === 26.6);
  const [east, north, west, south] = ring as [P2, P2, P2, P2];
  // The garden and FWD sign sit on the high side of the step.
  const a: P2 = [mix(east[0], north[0], 0.6), mix(east[1], north[1], 0.6)];
  const c: P2 = [mix(south[0], west[0], 0.6), mix(south[1], west[1], 0.6)];
  const upper = [east, a, c, south];
  walls(b, "plain", ring, 113, 127, 0x595d61);
  lid(b, "concrete", [a, north, west, c], 127, 0x848789);
  b.prism(ring, 113, 127);
  walls(b, "plain", upper, 127, 139, 0x595d61);
  lid(b, "concrete", upper, 139, 0x848789);
  b.prism(upper, 127, 139);
  for (const [p, q, l] of edges(ring)) {
    const garden = p === east;
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      const n = Math.round(l / 1.5);
      for (let i = 0; i < n; i += 1) {
        const x = ((i + 0.5) * l) / n;
        const cut = garden && x > 3 && x < 25;
        const high = p === south || (garden && x < l * 0.6) || (p === west && x > l * 0.4);
        b.box("metal", x, 0, 0.16, 0.17, cut ? 77 : 113, 0.4, { color: 0x707477, skip: "zyY" });
        if (cut) b.box("metal", x, 95, 0.16, 0.17, 18, 0.4, { color: 0x707477, skip: "zyY" });
        b.box("metal", x, 113, 0.23, 0.62, high ? 26 : 14, 0.54, { color: 0x797d81, skip: "zy" });
      }
      if (!garden) return;
      flat(b, "fwd", 15, 128, 0.62, 15);
      skyGarden(b, [[0, 0.06], [l, 0.06], l], 14 / l, 77, 95, 22, 0x343d44);
      for (const y of [90]) b.face("gloss", V(3, y, 0.27), V(22, 0, 0), V(0, 0.85, 0), 0x7f99a3);
      for (const x of [3, 25])
        b.face("plain", V(x - 0.38, 77, 0.72), V(0.76, 0, 0), V(0, 18, 0), 0x4a4c4c);
      for (const y of [76.5, 95])
        b.face("plain", V(2.5, y, 0.82), V(23, 0, 0), V(0, 0.5, 0), 0x4a4c4c);
    });
  }
  // The low block in front has solid panels set back between pale piers.
  const low = inset(part("w171999350"), -0.12);
  fronts(b, low, 0, 60.75, PANELS, 4, 7, 0x838282);
  b.poly(
    "plain",
    low.map(([x, z]) => V(x, 60.75, z)),
    0xa8a49c,
    [inset(low, 0.2).map(([x, z]) => V(x, 60.75, z))],
  );
  for (const [p, q, l] of edges(low)) {
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      for (const x of [3, l - 3]) {
        b.box("plain", x, 0, 0.3, 4, 62, 0.9, { color: 0xa8a49c, skip: "y" });
        b.solid(x, 0, 0.3, 4, 62, 0.9);
      }
    });
  }
}

/** The hotel on the quay beside Clifford Pier: a frame of blue glass, balconies with red brown walls
 * set back between, a tall white porch towards the pier; a garden, a pool and an oval sail on the roof. */
function harbourHotel(b: City): void {
  const ring = part("The Fullerton Bay Hotel", (h) => h.t === 25);
  const [top, storey, back] = [25, 3.7, 1.7];
  const [blue, slab, brown] = [0x89a4ae, 0xb2afa5, 0x40302e];
  const core = inset(ring, back) as Outline;
  fronts(b, core, 0, 6 * storey, SMOKE, 1.5, storey, brown, true);
  lid(b, "concrete", ring, top, 0xa8a59c);
  b.prism(ring, 0, top);
  for (const [p, q, long] of edges(ring)) {
    const pier = p[1] < 386 && q[1] < 386;
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      // Outside is +z here; x runs from p to q.
      const z = -back / 2;
      // Three panes per room. Keep the same pitch across the glass corners and roof fascia.
      const rooms = Math.round((long * 0.8) / 4.5);
      const corner = Math.round((long * 0.1) / 1.5);
      const pitch = long / (3 * rooms + 2 * corner);
      const left = corner * pitch;
      const right = long - left;
      const pane = (x0: number, x1: number, y0: number, y1: number): void =>
        front(b, [x0, 0], [x1, 0], y0, y1, QUAY_BOW, pitch, storey, blue);
      pane(0, long, 6 * storey, top);
      pane(0, left, 0, 6 * storey);
      pane(right, long, 0, 6 * storey);
      front(b, [left, 0], [left, -back], storey, 6 * storey, QUAY_BOW, pitch, storey, blue);
      front(b, [right, -back], [right, 0], storey, 6 * storey, QUAY_BOW, pitch, storey, blue);
      // The tall porch interrupts the two lowest rows on the pier side only.
      const [porchLeft, porchRight] = [16, long - 14];
      for (let k = 1; k <= 6; k += 1) {
        const y = k * storey - 0.2;
        const spans: P2[] =
          pier && k < 3
            ? [
                [0, porchLeft],
                [porchRight, long],
              ]
            : [[0, long]];
        for (const [start, end] of spans) {
          b.box("concrete", (start + end) / 2, y, 0.18, end - start, 0.2, 0.36, {
            color: slab,
            skip: "z",
          });
          const from = Math.max(left, start);
          const to = Math.min(right, end);
          b.box("concrete", (from + to) / 2, y, z, to - from, 0.2, back, {
            color: slab,
            skip: "xXzZ",
          });
        }
      }
      for (let k = 1; k < 3 * rooms; k += 1) {
        const x = left + k * pitch;
        const base = pier && x > porchLeft && x < porchRight ? 3 * storey : storey;
        const height = 6 * storey - base;
        b.face("metal", V(x - 0.04, base, 0.04), V(0.08, 0, 0), V(0, height, 0), blue);
        if (k % 3 === 0)
          b.box("concrete", x, base, z - 0.1, 0.32, height, back - 0.3, {
            color: k % 9 === 0 ? 0x925f55 : 0x553c36,
            skip: "yY",
          });
      }
      const open: readonly (readonly [number, number, number])[] = pier
        ? [
            [left, porchLeft, 1],
            [porchLeft, porchRight, 3],
            [porchRight, right, 1],
          ]
        : [[left, right, 1]];
      for (const [from, to, first] of open) {
        if (first === 1) pane(from, to, 0, storey);
        for (let k = first; k < 6; k += 1)
          b.box("glass", (from + to) / 2, k * storey, -0.1, to - from, 1, 0.06, {
            color: 0x6b7f8a,
            skip: "xXy",
          });
        if (first === 3) {
          // White lintel on tall square columns; the hall behind lies in the dark.
          b.box("plaster", (from + to) / 2, 8.9, 0.1, to - from, 2.05, 1, { color: 0xeeece4 });
          b.box("concrete", (from + to) / 2, 0, z - 0.6, to - from, 8.9, 0.3, { color: 0x14181a });
          for (let k = 0; k <= 6; k += 1)
            b.box("plaster", mix(from + 0.5, to - 0.5, k / 6), 0, -0.2, 0.8, 8.9, 0.8, {
              color: 0xe4dfcf,
            });
        }
      }
    });
  }
  const [x, z] = middle(ring);
  const [p, q] = edges(ring).sort((c, d) => d[2] - c[2])[0] as [P2, P2, number];
  b.at(x, top, z, Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
    b.box("concrete", 0, 0, 0, 30, 1.2, 11, { color: 0xc9bda6 });
    b.box("glass", 3, 1.2, 0, 20, 0.06, 5, { color: 0x4fb4cc });
    // The canopy continues past the glazed bar over the roof garden.
    const bar: Outline = [
      [-22.5, 10.5],
      [-5.5, 10.5],
      [-5.5, 1.5],
      [-22.5, 1.5],
    ];
    fronts(b, bar, 0, 3.4, QUAY_BOW, 1.5, storey, blue);
    b.box("plain", -1, 3.4, 6, 45, 0.5, 10, { color: 0xb9ae99 });
    for (const x of [0, 6, 12, 18]) {
      for (const z of [3, 10])
        b.box("plain", x, 0, z, 0.24, 3.4, 0.24, { color: 0xaba28f, skip: "yY" });
      shrub(b, x, 0, 11.5, 3, 0xc2c98b, x);
    }
    b.solid(-1, 0, 0, 30, 1.3, 11);
    b.solid(-14, 0, 6, 18, 3.8, 10);
  });
  // The oval sail over the bar at the corner by the water.
  const [ox, oz] = [-86, 418];
  const sail = (r: number, y: number): Vector3[] =>
    Array.from({ length: 25 }, (_, k) => {
      const a = (k / 24) * TAU;
      return V(ox + Math.sin(a) * r * 0.55, y, oz + Math.cos(a) * r);
    });
  const [rim, crown] = [sail(12, top + 2.9), sail(4, top + 4.4)];
  for (let k = 0; k < 24; k += 1) {
    const four = [rim[k], rim[k + 1], crown[k + 1], crown[k]] as [
      Vector3,
      Vector3,
      Vector3,
      Vector3,
    ];
    const uv: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
    b.quad("plaster", four, uv, 0xe9e4d6);
    b.quad("plaster", [four[3], four[2], four[1], four[0]], uv, 0xbdb8aa);
    if (k % 4 === 0) {
      const f = rim[k] as Vector3;
      b.bar("metal", V(f.x, top, f.z), f, 0.1, 0xd0ccc0, 5);
    }
  }
  b.poly("plaster", crown.slice(0, 24), 0xe9e4d6);
  b.solid(ox, top + 2.9, oz, 13, 1.5, 24);
  for (const { p: s, k } of round(inset(ring, 2.4) as Outline, 5))
    shrub(b, s[0], top, s[1], 1.6 + rand(k, s[0]) * 1.4, 0x8f9f68, k);
}

/** A dark glass disc on a drum: the new Supreme Court. */
function supremeCourt(b: City): void {
  const base = part("Supreme Court of Singapore");
  band(b, inset(base, -1.6) as Outline, 27, 27.7, 0x8f9294, false);
  const drum = part("w172368145", (h) => h.b === 20);
  block(b, drum, 27, 34, SMOKE, 0x6f787c);
  band(b, inset(drum, -2) as Outline, 34, 34.5, 0x8f9294, false);
  for (const { p, out, k } of [...round(inset(base, 3) as Outline, 6), ...round(drum, 9)])
    shrub(b, p[0] + out[0], 27.7, p[1] + out[1], 2.6 + rand(k, p[0]) * 1.6, 0x9aab72, k);
  const [x, z] = middle(part("w172368145", (h) => h.b === 36));
  b.cylinder("glass", x, 34.5, z, 18, 3, 48, 0x3a4248);
  b.lathe(
    "metal",
    x,
    z,
    [
      [18, 36],
      [21, 37.4],
      [33.4, 40.6],
    ],
    64,
    0x565c60,
  );
  b.lathe(
    "glass",
    x,
    z,
    [
      [33.4, 40.6],
      [35.4, 42.4],
      [34.6, 45],
    ],
    64,
    0x2c3338,
  );
  b.lathe(
    "metal",
    x,
    z,
    [
      [35, 45],
      [35, 45.5],
      [30, 46.2],
      [22, 46.6],
      [0, 46.8],
    ],
    64,
    0xb4b8ba,
  );
  for (let k = 0; k < 48; k += 1) {
    const a = (k / 48) * TAU;
    const at = (r: number, y: number): Vector3 => V(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    b.tube(
      "metal",
      [at(18, 36.1), at(33.4, 40.5), at(35.5, 42.4), at(34.8, 45.2)],
      0.12,
      4,
      0x8d9396,
    );
  }
  b.pillar(x, 34, z, 20, 4);
  b.pillar(x, 38, z, 34, 8.8);
}

/** Glass wings on tall legs, and wavy terraces full of plants hung between them. */
function pickering(b: City): void {
  const name = "PARKROYAL COLLECTION Pickering, Singapore";
  const glass = 0x5c6e78;
  const more: Outline[] = [
    [
      [-950, 97],
      [-935, 105.4],
      [-951.2, 134.6],
      [-966, 126.2],
    ],
    [
      [-943.3, 121.2],
      [-912.9, 137.9],
      [-917.3, 146],
      [-947.7, 129.3],
    ],
  ];
  more.forEach((ring, i) => block(b, outward(ring), 33.6, i === 0 ? 89 : 78.6, OFFICE, glass));
  const wings = [
    outward(more[0] as Outline),
    ...[-875, -904].map((x) =>
      part(name, (h) => h.b > 33 && Math.abs((h.p[0] as number) / 10 - x) < 1),
    ),
  ];
  for (const ring of wings)
    for (const { p } of round(inset(ring, 1.6) as Outline, 7))
      b.cylinder("concrete", p[0], 26, p[1], 0.55, 7.6, 10, 0xb9ab94);
  for (const h of BUILDINGS) {
    if (h.o !== name || h.b !== 0 || h.t === 26) continue;
    const ring = ringOf(h);
    // Rooms behind the terrace, then the terrace: three lips of stone, each further out.
    const back = inset(ring, 2.6) as Outline;
    if (h.t < 60) fronts(b, back, h.t, h.t + 16, SMOKE, 3, 4, 0x6b655a);
    for (let k = 0; k < 3; k += 1)
      band(
        b,
        inset(ring, 0.9 - k * 0.45) as Outline,
        h.t - 1.8 + k * 0.6,
        h.t - 1.25 + k * 0.6,
        0xb7a68b,
        false,
      );
    for (const { p, out, k } of round(ring, 2.6))
      shrub(
        b,
        p[0] - out[0] * 0.5,
        h.t - 0.7,
        p[1] - out[1] * 0.5,
        2.2 + rand(k, p[0]) * 1.5,
        0x9aab72,
        k,
      );
    b.prism(ring, h.t - 1.8, h.t);
  }
  for (const { p, out, k } of round(
    part(name, (h) => h.t === 26),
    4.5,
  ))
    shrub(b, p[0] - out[0], 26, p[1] - out[1], 2.6 + rand(k, p[1]) * 1.6, 0x9aab72, k);
}

/** A heap of leaning glass planes on its own little island. */
function crystal(b: City): void {
  const ring = part("Crystal Pavilion North");
  const [x, z] = middle(ring);
  const rows = [
    { k: 0.94, y: () => 0 },
    { k: 1.03, y: (i: number) => 5 + rand(i, 3) * 4 },
    { k: 0.55, y: (i: number) => 13 + rand(i, 4) * 6 },
    { k: 0, y: () => 15 },
  ];
  const at = (i: number, row: number): Vector3 => {
    const p = ring[i % ring.length] as P2;
    const r = rows[row] as (typeof rows)[number];
    return V(x + (p[0] - x) * r.k, r.y(i % ring.length), z + (p[1] - z) * r.k);
  };
  const uv = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  for (let i = 0; i < ring.length; i += 1)
    for (let row = 0; row < 3; row += 1) {
      const [p, q, r, s] = [at(i, row), at(i + 1, row), at(i + 1, row + 1), at(i, row + 1)];
      const tint = [0x8fa3ab, 0xa7b9c0, 0x7d929b][(i + row) % 3] as number;
      // Two flat panes, so each catches its own light.
      b.quad(
        "glass",
        [p, q, r, r],
        uv,
        tint,
        Array(4).fill(q.clone().sub(p).cross(r.clone().sub(p)).normalize()),
      );
      if (row < 2)
        b.quad(
          "glass",
          [p, r, s, s],
          uv,
          tint,
          Array(4).fill(r.clone().sub(p).cross(s.clone().sub(p)).normalize()),
        );
      for (const [m, n] of [
        [p, q],
        [p, s],
        [p, r],
      ] as const)
        if (m.distanceTo(n) > 0.1) b.bar("metal", m, n, 0.14, 0xe4e8e9, 4);
    }
  b.prism(ring, 0, 13);
}

/** Every window of the old police station has shutters in its own colour of the rainbow. */
function hillStreet(b: City): void {
  const ring = part("Old Hill Street Police Station");
  const hues = [0xc9473c, 0xdb7a36, 0xe0b53c, 0x86a843, 0x3f9070, 0x3f86a8, 0x4a5fa3, 0x84519a];
  let n = 0;
  for (const { p, along, out } of round(ring, 3.4)) {
    for (let f = 1; f < 6; f += 1)
      for (const s of [-0.95, 0.95])
        pilaster(
          b,
          [p[0] + along[0] * s, p[1] + along[1] * s],
          along,
          out,
          f * 4.6 + 1.1,
          f * 4.6 + 3.5,
          0.62,
          0.14,
          hues[(n + f * 2) % hues.length] as number,
        );
    n += 1;
  }
}

/** The grandstand of the Float: rows of coloured seats bent round the green stage on the water. */
function float(b: City): void {
  const line: P2[] = [
    [396, -213.5],
    [478, -211],
    [573, -172],
    [591, -106],
  ];
  const rows = 26;
  const deep = 1.45;
  const rise = 0.62;
  const away = line.map((p, i): P2 => {
    const [a, c] = [line[Math.max(0, i - 1)] as P2, line[Math.min(line.length - 1, i + 1)] as P2];
    const n = (m: P2, k: P2): P2 => {
      const l = Math.hypot(k[0] - m[0], k[1] - m[1]) || 1;
      return [(k[1] - m[1]) / l, -(k[0] - m[0]) / l];
    };
    const [u, v] = [i > 0 ? n(a, p) : n(p, c), i < line.length - 1 ? n(p, c) : n(a, p)];
    const k = 1 + u[0] * v[0] + u[1] * v[1];
    return [(u[0] + v[0]) / k, (u[1] + v[1]) / k];
  });
  const at = (i: number, t: number, d: number, y: number): Vector3 => {
    const [p, q, m, n] = [line[i], line[i + 1], away[i], away[i + 1]] as [P2, P2, P2, P2];
    return V(mix(p[0] + m[0] * d, q[0] + n[0] * d, t), y, mix(p[1] + m[1] * d, q[1] + n[1] * d, t));
  };
  const uv = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ] as const;
  const hues = [
    0x2f86c0, 0x2f86c0, 0x2f86c0, 0xd2b26a, 0xd2b26a, 0xcc2f4c, 0xd2b26a, 0xd2b26a, 0xc3cf9a,
    0x4fa892, 0x4fa892,
  ];
  const blocks = 11;
  for (let i = 0; i < 3; i += 1)
    for (let k = 0; k < rows; k += 1) {
      const [d, y] = [k * deep, 1.4 + k * rise];
      b.quad(
        "concrete",
        [at(i, 0, d, y - rise), at(i, 1, d, y - rise), at(i, 1, d, y), at(i, 0, d, y)],
        uv,
        0xb9bcba,
      );
      b.quad(
        "concrete",
        [at(i, 0, d, y), at(i, 1, d, y), at(i, 1, d + deep, y), at(i, 0, d + deep, y)],
        uv,
        0x8f9391,
      );
      if (k % 9 === 8) continue;
      // Seat backs, in blocks with stairs between them.
      for (let j = 0; j < blocks; j += 1) {
        const hue = hues[Math.floor(((i * blocks + j) / (3 * blocks)) * hues.length)] as number;
        const [t0, t1] = [(j + 0.08) / blocks, (j + 0.92) / blocks];
        const seat = d + deep * 0.45;
        b.quad(
          "plain",
          [
            at(i, t0, seat, y + 0.42),
            at(i, t1, seat, y + 0.42),
            at(i, t1, seat + 0.8, y + 0.42),
            at(i, t0, seat + 0.8, y + 0.42),
          ],
          uv,
          hue,
        );
        b.quad(
          "plain",
          [
            at(i, t0, seat + 0.8, y + 0.4),
            at(i, t1, seat + 0.8, y + 0.4),
            at(i, t1, seat + 0.86, y + 0.86),
            at(i, t0, seat + 0.86, y + 0.86),
          ],
          uv,
          hue,
        );
      }
    }
  // Its open back on tall posts, and a solid for every few rows.
  const back = rows * deep;
  const top = 1.4 + rows * rise;
  for (let i = 0; i < 3; i += 1) {
    const [p, q] = [at(i, 1, back, 0), at(i, 0, back, 0)];
    b.quad(
      "concrete",
      [V(p.x, 5, p.z), V(q.x, 5, q.z), V(q.x, top + 1.2, q.z), V(p.x, top + 1.2, p.z)],
      uv,
      0xd4d7d6,
    );
    b.quad(
      "concrete",
      [
        V(q.x, top - rise, q.z),
        V(p.x, top - rise, p.z),
        V(p.x, top + 1.2, p.z),
        V(q.x, top + 1.2, q.z),
      ],
      uv,
      0xc6c9c8,
    );
    b.quad(
      "concrete",
      [at(i, 1, back, 5), at(i, 1, 6, 1), at(i, 0, 6, 1), at(i, 0, back, 5)],
      uv,
      0x8b8f90,
    );
    for (let j = 0; j <= 14; j += 1) {
      const c = at(i, j / 14, back - 0.6, 0);
      b.cylinder("concrete", c.x, 0, c.z, 0.45, 6, 8, 0xc6c9c8);
    }
    for (let k = 0; k < rows; k += 4) {
      const [m, n] = [k * deep, Math.min(rows, k + 4) * deep];
      const ring = [at(i, 0, m, 0), at(i, 1, m, 0), at(i, 1, n, 0), at(i, 0, n, 0)].map(
        (c): P2 => [c.x, c.z],
      );
      b.prism(outward(ring), 0, 1.4 + k * rise);
    }
  }
}

/** A bridge's middle line from the map: how far along, how far to the side, how high over the deck. */
function deck(test: (x: number, z: number) => boolean): {
  at: (t: number, off: number, y: number) => Vector3;
  long: number;
} {
  const way = BRIDGES.find((w) => test(w.p[0] as number, w.p[2] as number));
  if (way === undefined) throw new Error("No such bridge on the map");
  return deckOf(way);
}

function deckOf(way: IBridge): {
  at: (t: number, off: number, y: number) => Vector3;
  long: number;
} {
  const n = way.p.length / 3 - 1;
  const point = (i: number): Vector3 =>
    V(...(way.p.slice(i * 3, i * 3 + 3) as [number, number, number]));
  const [a, z] = [point(0), point(n)];
  const long = Math.hypot(z.x - a.x, z.z - a.z);
  // Follow the same kerb vertices as buildBridges, including the bend in Jubilee.
  const curved = way.n === "Jubilee Bridge" || way.n === "Esplanade Drive";
  const prev =
    curved &&
    BRIDGES.find((w) => w.n === way.n && w.w === way.w && w.p.at(-3) === a.x && w.p.at(-1) === a.z);
  const sides = Array.from({ length: n + 1 }, (_, i) => {
    if (i === 0 && prev)
      return V((prev.p.at(-4) as number) - a.z, 0, a.x - (prev.p.at(-6) as number)).normalize();
    const p = curved ? point(Math.max(0, i - 1)) : a;
    const q = curved ? point(Math.min(n, i + 1)) : z;
    return V(p.z - q.z, 0, q.x - p.x).normalize();
  });
  return {
    at: (t, off, y) => {
      const f = Math.min(Math.max(t, 0), 1) * n;
      const i = Math.min(n - 1, Math.floor(f));
      const p = point(i)
        .addScaledVector(sides[i] as Vector3, off)
        .lerp(point(i + 1).addScaledVector(sides[i + 1] as Vector3, off), f - i);
      return V(p.x + (z.x - a.x) * (t - f / n), p.y + y, p.z + (z.z - a.z) * (t - f / n));
    },
    long,
  };
}

/** Deep curved haunches of raw concrete under a deck: slim in mid-span, deep over each pier. */
function haunches(b: City, way: IBridge): void {
  const { at, long } = deckOf(way);
  const foot = way.f === 1;
  const half = way.w / 2 + 0.25;
  const rim = foot ? 0.42 : 0.35;
  const from = at(0, 0, 0).z;
  const run = at(1, 0, 0).z - from;
  // Jubilee's two piers were located from photos. Stagger the road supports and
  // account for the skew of the crossing on the west carriageway.
  const piers = foot ? [-173, -67] : [-199, -146, -93, -40].map((z) => (run < 0 ? z - 3.4 : z));
  const span = foot ? 106 : 53;
  const depth = (u: number): number => {
    const z = from + run * u;
    const distance = Math.min(...piers.map((p) => Math.abs(z - p)));
    // Over the abutment beside Merlion Park the kerb meets the wall at once.
    if (!foot && run > 0 && z > -13) return rim;
    const rise = Math.max(0, 1 - (2 * distance) / span) ** 2;
    return foot ? 1.1 + 2.1 * rise : 1 + 3.4 * rise;
  };
  // The underside and both returns share the same arch through map seams.
  const n = 4 * (way.p.length / 3 - 1);
  const color = foot ? 0x82948c : 0x696d60;
  skin(b, "concrete", (u, v) => at(u, (2 * v - 1) * (half - 0.36), -depth(u)), n, 1, {
    color: foot ? color : 0x494b43,
  });
  for (const s of [-1, 1]) {
    const edge = (u: number, v: number, offset = 0): Vector3 => {
      const a = (v * Math.PI) / 2;
      return at(
        u,
        s * (half - 0.36 * (1 - Math.sin(a)) + offset),
        -mix(rim, depth(u), Math.cos(a)),
      );
    };
    skin(b, "concrete", edge, n, 4, { color, flip: s < 0 });
    // Runoff follows the rounded return from the lip down towards the soffit.
    for (let d = 1; d < long - 0.5; d += 2 + 2 * rand(d, from, s)) {
      const width = 0.2 + 0.3 * rand(d, s);
      const end = 0.08 + 0.45 * rand(d, from);
      skin(b, "concrete", (u, v) => edge((d + u * width) / long, mix(end, 1, v), 0.035), 1, 4, {
        color: foot ? 0x74867e : 0x707669,
        flip: s < 0,
      });
    }
  }

  // One recessed wall under the inner edge of the west carriageway. Leave both banks open.
  if (!foot && run < 0) {
    const steps = way.p.length / 3 - 1;
    for (let i = 0; i < steps; i += 1) {
      const p = at(i / steps, half - 1, -0.4);
      const q = at((i + 1) / steps, half - 1, -0.4);
      if (!isWater(p.x, p.z) || !isWater(q.x, q.z)) continue;
      const r = at((i + 1) / steps, half - 1.2, -0.4);
      const t = at(i / steps, half - 1.2, -0.4);
      for (const [a, c] of [
        [p, q],
        [r, t],
      ] as const)
        b.quad(
          "plain",
          [a.clone().setY(WATER.level), c.clone().setY(WATER.level), c, a],
          [],
          0x2a2b27,
        );
      b.prism(
        [p, q, r, t].map((v) => [v.x, v.z]),
        WATER.level,
        Math.min(p.y, q.y),
      );
    }
  }

  for (const z of piers) {
    const t = (z - from) / run;
    if (t < 0 || t >= 1) continue;
    const width = foot ? 4.5 : 6;
    const length = foot ? 4.5 : 7;
    const off = foot ? half - 0.12 - 2.25 : -half + 0.55 + length / 2;
    const c = at(t, off, 0);
    if (!isWater(c.x, c.z)) continue;
    const q = at(t + 0.001, off, 0);
    const yaw = Math.atan2(-(q.z - c.z), q.x - c.x);
    const top = c.y - (foot ? 1.8 : 3);
    b.at(c.x, 0, c.z, yaw, () => {
      b.box("concrete", 0, -4, 0, width, top + 4, length, {
        color: foot ? 0xb7c8cc : 0x68655d,
        skip: "Yy",
      });
      // Dark with weed as high as the tide goes.
      if (foot)
        b.box("concrete", 0, -4, 0, width + 0.1, WATER.level + 4.55, length + 0.1, {
          color: 0x35362c,
          skip: "y",
        });
      b.solid(0, -4, 0, width, top + 4, length);
      if (!foot) {
        const y = WATER.level - 0.15;
        b.lathe(
          "concrete",
          0,
          1,
          [
            [4, y],
            [4, y + 0.7],
            [3.7, y + 1],
            [0, y + 1],
          ],
          16,
          0x615b50,
          1.8,
        );
      }
    });
  }
}
/** Esplanade Drive and the footbridge beside it: haunches, rails, flowers and bowed lamps. */
function esplanadeBridge(b: City): void {
  for (const name of ["Esplanade Drive", "Jubilee Bridge"]) {
    for (const way of BRIDGES.filter((w) => w.n === name && (w.f === 1 || w.w > 5))) {
      const { at, long } = deckOf(way);
      const south = (way.p[way.p.length - 1] as number) > (way.p[2] as number) ? 1 : -1;
      const half = way.w / 2;
      const foot = way.f === 1;
      const n = Math.ceil(long / 1.7);
      const spot = at(0.5, 0, 0);
      if (foot || spot.z < 9) haunches(b, way);
      // Before the hotel the road runs on at the bridge's height, between walls.
      else
        for (const s of [-1, 1])
          skin(
            b,
            "concrete",
            (u, v) => {
              const p = at(s > 0 ? u : 1 - u, s * (half + 0.25), -0.35);
              return p.setY(mix(-0.5, p.y, v));
            },
            way.p.length / 3 - 1,
            1,
            // Under the trees of Merlion Park they stand in shade.
            { color: spot.z < 50 ? 0x4c4a46 : 0x9c988d },
          );
      // Beside Merlion Park the east abutment leans back under the kerb, always in shade. It ends in a
      // slanting edge at the dark way through to the river.
      if (!foot && south > 0 && spot.z < 0 && at(1, 0, 0).z > 0) {
        const edge = half + 0.29;
        const start = 1 - 6 / (way.p.length / 3 - 1);
        const bottom = WATER.level - 0.3;
        const [dark, black] = [0x9a918e, 0x15181d];
        const lean = (u: number, v: number): Vector3 => {
          const t = mix(mix(0.985, 0.914, v), start, u);
          const p = at(t, mix(4.6, 0, v) - edge, -0.37);
          return p.setY(mix(bottom, p.y, v));
        };
        const deep = (u: number, v: number): Vector3 => {
          const p = at(mix(1, 0.9, u), 5.5 - edge, -0.37);
          return p.setY(mix(bottom, p.y, v));
        };
        skin(b, "concrete", lean, 6, 4, { color: dark });
        skin(b, "concrete", deep, 1, 1, { color: black });
        skin(b, "concrete", (u, v) => at(mix(1, 0.9, u), 5.5 * v - edge, -0.4), 1, 1, {
          color: black,
          flip: true,
        });
        const [a, c, d, e, g, h] = [
          [start, 1.5],
          [start, edge],
          [1, edge],
          [1, 5.5],
          [0.925, 5.5],
          [0.925, 1.5],
        ].map(([t, off]) => at(t as number, (off as number) - edge, 0)) as [
          Vector3,
          Vector3,
          Vector3,
          Vector3,
          Vector3,
          Vector3,
        ];
        // The bridge's side of the abutment, and the far side of the way through.
        const lip = at(1, -edge, 0);
        for (const [p, q, color] of [
          [at(start, -edge, 0), c, dark],
          [lip, e, black],
        ] as const)
          for (const [from, to] of [
            [p, q],
            [q, p],
          ] as const)
            b.face(
              "concrete",
              from.clone().setY(bottom),
              to.clone().sub(from).setY(0),
              V(0, from.y - 0.37 - bottom, 0),
              color,
            );
        for (const ring of [
          [a, c, at(0.925, 0, 0), h],
          [g, at(0.925, 0, 0), d, e],
        ])
          b.prism(
            ring.map((p) => [p.x, p.z]),
            bottom,
            d.y - 1.1,
          );
        // Red-leaved bougainvillea heaped before it.
        for (let k = 0; k < 16; k += 1) {
          const [t, out] = [k * 2.39996, 2.2 * Math.sqrt((k + 0.5) / 16)];
          const [x, z] = [-50 + Math.sin(t) * out, 9.4 + Math.cos(t) * out];
          const y = 1.5 * (1 - (out / 2.9) ** 2);
          shrub(b, x, y, z, 1.5, 0xf08c84, k);
          for (const [low, more] of [
            [0.1, 0.5],
            [0.4, 0.3],
          ] as const)
            blossoms(
              b,
              x + Math.sin(t) * more,
              y + low,
              z + Math.cos(t) * more,
              1,
              0x9a5054,
              k + 50 * low,
              26,
              0.13,
            );
          blossoms(
            b,
            x,
            y + 0.7,
            z,
            1,
            [0xa85a60, 0xb87874, 0x8e444c][k % 3] as number,
            k,
            26,
            0.13,
          );
        }
      }
      // The top rim of the drum follows the slope of the slab.
      if (foot && at(0, 0, 0).z > -20)
        skin(
          b,
          "plaster",
          (u, v) => {
            const p = at((7.4 + 4.2 * Math.cos(TAU * u)) / long, -2.1 * Math.sin(TAU * u), -1.05);
            return p.setY(mix(-4, p.y, v));
          },
          32,
          1,
          { color: 0xbcb8b0 },
        );

      for (const s of [-1, 1]) {
        const out = s * (half + (foot ? 0.13 : 0.29));
        const count = way.p.length / 3;
        const edge = Array.from({ length: count }, (_, i) => at(i / (count - 1), out, 0.03));
        const post = foot ? 0x26241f : 0x7d6558;
        let next = 1;
        for (let i = 1; i < count; i += 1) {
          const p = edge[i - 1] as Vector3;
          const q = edge[i] as Vector3;
          const length = p.distanceTo(q);
          const wide = q
            .clone()
            .sub(p)
            .multiplyScalar((s * (foot ? 0.09 : 0.13)) / length);
          for (; next < length; next += 2) {
            const u = (i - 1 + next / length) / (count - 1);
            const c = p.clone().lerp(q, next / length);
            const lean = at(u, out + s * 0.35, 1.33).sub(c);
            const back = at(u, out - s * 0.05, 0.03);
            b.face("metal", c, wide, lean, post);
            b.face("metal", back.add(wide), wide.clone().negate(), lean, post);
          }
          next -= length;
        }
        for (const y of [0.65, 1.3])
          b.tube(
            "metal",
            edge.map((_, i) => at(i / (count - 1), out + s * y * 0.27, y + 0.03)),
            y === 1.3 ? 0.045 : 0.028,
            4,
            0xbcbab1,
          );
        if (foot) continue;
        for (let k = 0; k < n; k += 1) {
          const p = at(k / n, s * (half - 0.2), 1.05);
          shrub(b, p.x, p.y, p.z, 0.7 + rand(k, s, 0) * 0.25, 0xa8806a, k * 2 + s);
          const clusters = 3 + (k % 2);
          for (let j = 0; j < clusters; j += 1) {
            const u = (k + (j + 0.25 + 0.5 * rand(k, j, s)) / clusters) / n;
            const c = at(u, s * (half - 0.2 + (rand(j, k, 7) - 0.5) * 0.5), 1.15);
            const hue = [0xb8607a, 0xc98a94, 0xa04c60, 0xc89a8c][Math.floor(rand(j, k, s) * 4)];
            const size = 0.5 + rand(j, k, 5) * 0.35;
            const y = c.y + rand(j, k, 8) * 0.22;
            blossoms(b, c.x, y, c.z, size, hue ?? 0, k * 9 + j + s, 7, 0.15);
          }
        }
      }
      if (foot) continue;
      // Keep the lamp spacing through splits in the road.
      const start = south * at(0, 0, 0).z;
      const run = south * at(1, 0, 0).z - start;
      for (let d = Math.ceil(start / 15) * 15; d < start + run; d += 15)
        for (const s of [-1, 1]) {
          const u = (d - start) / run;
          const twin = d % 60 === 0;
          const base = at(u, s * (half - 0.8), 0.03);
          const along = at(u + 0.001, s * (half - 0.8), 0).sub(base);
          b.at(base.x, base.y, base.z, Math.atan2(-along.z, along.x), () => {
            for (const side of twin ? [-1, 1] : [0]) {
              const x = side * 0.32;
              if (twin)
                b.box("plaster", x, -0.05, 0, 0.46, 6.05, 0.26, { color: 0xd1d1ca, skip: "y" });
              // Each arm starts inside its panel and fans out over the traffic.
              const footY = twin ? 5.85 : 0;
              const arm = Array.from({ length: 9 }, (_, i) => {
                const a = (i / 8) * (Math.PI / 2);
                const bow = 1 - Math.cos(a);
                return V(x + side * 2 * bow, mix(footY, 12, Math.sin(a)), -s * 5.3 * bow);
              });
              b.tube("metal", arm, (t) => mix(0.1, 0.04, t), 6, 0xb9bfc3);
              const tip = arm[8] as Vector3;
              b.box("metal", tip.x, tip.y - 0.08, tip.z, 0.24, 0.15, 0.56, { color: 0x565958 });
            }
          });
        }
    }
  }
}

/** Steel lattice that rises to the middle, with arches over the road: Anderson Bridge. */
function andersonBridge(b: City): void {
  const { at, long } = deck((x, z) => Math.hypot(x + 149.1, z + 20.3) < 1);
  const steel = 0xc4c6c0;
  const n = 14;
  const high = (i: number): number => 2 + 5 * Math.sin((Math.PI * i) / n) ** 0.8;
  for (const off of [-4.6, 4.6]) {
    for (let i = 0; i < n; i += 1) {
      const [p, q] = [i / n, (i + 1) / n];
      b.bar("metal", at(p, off, high(i)), at(q, off, high(i + 1)), 0.26, steel, 5);
      b.bar("metal", at(p, off, 0.5), at(q, off, 0.5), 0.3, steel, 5);
      b.bar("metal", at(p, off, 0.3), at(p, off, high(i)), 0.16, steel, 4);
      b.bar(
        "metal",
        at(p, off, i < n / 2 ? high(i) : 0.4),
        at(q, off, i < n / 2 ? 0.4 : high(i + 1)),
        0.13,
        steel,
        4,
      );
      b.bar(
        "metal",
        at(p, off, i < n / 2 ? 0.4 : high(i)),
        at(q, off, i < n / 2 ? high(i + 1) : 0.4),
        0.09,
        steel,
        4,
      );
    }
    // Granite gate posts at both banks.
    for (const t of [-0.02, 1.02]) {
      const c = at(t, off, 0);
      b.box("concrete", c.x, 0, c.z, 2.6, 5.2, 2.6, { color: 0xbdb8ac, yaw: 0.66 });
      b.box("concrete", c.x, 5.2, c.z, 3.1, 0.5, 3.1, { color: 0xcac5b9, yaw: 0.66 });
      b.pillar(c.x, 0, c.z, 1.5, 5.7);
    }
  }
  for (let i = 4; i <= n - 4; i += 1)
    b.tube(
      "metal",
      Array.from({ length: 9 }, (_, k) =>
        at(i / n, -4.6 * Math.cos((k / 8) * Math.PI), high(i) + 1.9 * Math.sin((k / 8) * Math.PI)),
      ),
      0.15,
      5,
      steel,
    );
  for (const off of [-4.6, 4.6])
    for (let i = 1; i < n; i += 2) {
      const c = at(i / n, off, 0);
      b.pillar(c.x, 0, c.z, long / n, high(i) + 1);
    }
}

/** Iron towers with chains and flat stays: Cavenagh Bridge, the river's oldest. */
function cavenaghBridge(b: City): void {
  const { at } = deck((x, z) => Math.hypot(x + 256.9, z - 3.9) < 1);
  const iron = 0xd3d3cc;
  const [first, last] = [0.07, 0.93];
  const sag = (t: number): number => 1.2 + 5.9 * (2 * ((t - first) / (last - first)) - 1) ** 2;
  for (const off of [-3.5, 3.5]) {
    for (const [t, foot] of [
      [first, -0.055],
      [last, 1.055],
    ] as const) {
      const c = at(t, off, 0);
      b.box("concrete", c.x, 0, c.z, 1.25, 7.4, 1.25, { color: 0xc3c1b8, yaw: -1.055 });
      b.box("concrete", c.x, 7.4, c.z, 1.6, 0.4, 1.6, { color: iron, yaw: -1.055 });
      b.pillar(c.x, 0, c.z, 0.8, 7.8);
      for (const d of [-0.36, -0.12, 0.12, 0.36])
        b.bar("metal", at(t, off + d, 7.2), at(foot, off + d, 0.2), 0.09, iron, 4);
    }
    b.tube(
      "metal",
      Array.from({ length: 25 }, (_, i) =>
        at(mix(first, last, i / 24), off, sag(mix(first, last, i / 24))),
      ),
      0.13,
      5,
      iron,
    );
    for (let i = 1; i < 24; i += 1) {
      const t = mix(first, last, i / 24);
      b.bar("metal", at(t, off, 0), at(t, off, sag(t)), 0.05, iron, 4);
    }
  }
  for (const t of [first, last])
    for (const y of [5.7, 6.7]) b.bar("metal", at(t, -3.5, y), at(t, 3.5, y), 0.12, iron, 5);
}

export function buildSkyline(b: City): void {
  const place = (x: number, z: number, draw: (b: City) => void): void => {
    b.district = tileOf("town", x, z);
    draw(b);
  };
  place(-495, 550, capitaGreen);
  place(-500, 330, capitaSpring);
  place(643, -639, milleniaTower);
  place(-437, 830, oneShenton);
  place(-165, 372, oueTower);
  place(-226, 108, maybank);
  place(-245, 195, mypGardens);
  place(-208, 174, glassCorner);
  place(-253, 122, bankOfChina);
  place(-385, 240, rafflesPlace);
  place(-190, 430, oueBayfront);
  place(-208, 500, ntuc);
  place(-350, 560, rafflesQuay);
  place(-106, 405, harbourHotel);
  place(-119, 477, () => {
    // Old Customs House. The decks stop short of the control tower at the east end.
    const deck = part("Old Customs House").map(([x, z]): P2 => [x > -90 ? x - 4 : x, z]);
    const rooms = inset(deck, 2.8);
    fronts(b, rooms, 0.25, 8.3, SMOKE, 1.6, 4, 0x302b2a, true);
    b.prism(rooms, 0, 8.3);
    const white = 0xe5e6e1;
    for (const y of [0.25, 4.45]) {
      band(b, deck, y - 0.38, y, 0x989998);
      frame(b, inset(deck, 0.14), y, () => y + 1.08, 2, 3, 0.055, white);
    }
    for (const { p, along, out } of round(inset(deck, 0.6), 4.8)) {
      pilaster(b, p, along, out, 0.2, 8.35, 0.25, 0.25, white);
      b.pillar(p[0], 0.25, p[1], 0.2, 8.05);
    }
    band(b, inset(deck, -0.35), 8.3, 8.66, 0xd7d6cf);
  });
  place(-430, 155, uobCrowns);
  place(-420, 160, uobHall);
  place(-400, 427, republicPlaza);
  place(-30, 735, financialTerrace);
  place(62, 791, marinaResidences);
  place(-170, 611, theSail);
  place(-216, 295, framedTower);
  place(-200, 245, collyerQuay);
  place(-245, 345, creamTowers);
  place(-310, 128, batteryFoot);
  const battery = part("Six Battery Road", (h) => h.t === 174);
  fronts(b, inset(battery, -0.08), 162, 174, BLANK, 4, 3.9, 0x686160);
  place(-740, 110, georgeStreet);
  place(-705, 184, singtelTower);
  place(-20, -120, esplanadeBridge);
  place(-125, -712, stamford);
  place(-420, -410, supremeCourt);
  place(-905, 140, pickering);
  place(452, 188, crystal);
  place(-710, -420, hillStreet);
  place(490, -210, float);
  place(-170, -40, andersonBridge);
  place(-240, 30, cavenaghBridge);
  buildLogos(b);
}
