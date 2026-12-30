// The tops, terraces and frames that make a tower itself and that no outline on a map can say.
// Shapes read off photographs; places from the map. looks.ts leaves out the parts rebuilt here.
import { Vector3 } from "three";
import { BUILDINGS, type IBuilding } from "../../world/land.js";
import { rand } from "./builder.js";
import { ALOFT, STRIDE, STYLES } from "./facade.js";
import type { City } from "./furniture.js";
import { GRID, FINS, OFFICE, SMOKE } from "./looks.js";
import { type Outline, TAU, V, fronts, lid, middle, mix, outward, skin } from "./shapes.js";
import { shrub } from "./street.js";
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
  lid(b, "concrete", ring, y1, 0xb9b5ac);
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
  frame(b, inset(ring, 0.3) as Outline, 206, () => 226, 3, 4, 0.13, 0xdfe5e4);
  const [x, z] = middle(ring);
  for (let k = 0; k < 14; k += 1) {
    const a = (k / 14) * TAU;
    shrub(b, x + Math.sin(a) * 17, 206, z + Math.cos(a) * 17, 5 + rand(k) * 2, 0x9fb07a, k);
  }
  for (let k = 0; k < 4; k += 1) {
    const from = (k / 4) * TAU + 0.35;
    const petal = (u: number, v: number): Vector3 => {
      const a = from + u * (TAU / 4) * 0.94;
      const r = 3 + 11.5 * v ** 1.5;
      // Each petal ends in two horns with a hollow between them.
      const h = 206 + v * (37 - 9 * Math.sin(Math.PI * u));
      return V(x + Math.sin(a) * r, h, z + Math.cos(a) * r);
    };
    const [outer, inner] = k % 2 === 0 ? [0xb23a44, 0xe9e4e2] : [0xe9e4e2, 0xb23a44];
    skin(b, "plain", petal, 8, 7, { color: outer });
    skin(b, "plain", petal, 8, 7, { color: inner, flip: true });
  }
}

/** Silver fins that bend apart: four storeys of garden in the middle, another on the roof. */
function capitaSpring(b: City): void {
  const ring = part("CapitaSpring", (h) => h.t > 200);
  const [low, high] = [86, 108];
  block(b, ring, 32, low, FINS, 0x8f969d);
  block(b, ring, high, 276, FINS, 0x8f969d);
  const core = inset(ring, 6) as Outline;
  block(b, core, low, high, OFFICE, 0x6b7074);
  for (let y = low; y < high - 4; y += 5.5)
    lid(b, "concrete", inset(ring, 1.5) as Outline, y + 0.4, 0xa9a69e);
  for (const { p, out, k } of round(inset(ring, 3) as Outline, 5.5))
    for (let y = low; y < high - 4; y += 5.5)
      shrub(
        b,
        p[0] + out[0] * rand(k, y) * 2,
        y + 0.4,
        p[1] + out[1] * rand(k, y) * 2,
        3.4 + rand(k, y, 1) * 1.6,
        0x9aab72,
        k + y,
      );
  for (const { p, out, k } of round(inset(ring, 5) as Outline, 5))
    shrub(b, p[0], 276, p[1], 3.5 + rand(k, 9) * 2.5, 0x9aab72, k);
  const fins = (y0: number, y1: number, wide: number): void => {
    for (const { p, along, out, k } of round(ring, 1.5)) {
      // Eleven fins to a gap: the middle ones swing out furthest.
      const c = (k % 11) - 5;
      const swing = c === 0 ? 0 : Math.sign(c) * (1 - Math.abs(c) / 6.5) * wide;
      b.tube(
        "metal",
        Array.from({ length: 7 }, (_, i) => {
          const s = Math.sin((i / 6) * Math.PI) ** 2 * swing;
          return V(
            p[0] + along[0] * s + out[0] * 0.25,
            mix(y0, y1, i / 6),
            p[1] + along[1] * s + out[1] * 0.25,
          );
        }),
        0.2,
        4,
        0xb9bfc4,
      );
    }
  };
  fins(low - 5, high + 5, 3.4);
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

/** Clifford Pier's old revolving restaurant: a ribbed white saucer on a stem. */
function oueTower(b: City): void {
  const [x, z] = middle(part("OUE Tower"));
  const lathe = (key: "plain" | "glass" | "concrete", color: number, ...p: P2[]): void =>
    b.lathe(key, x, z, p, 48, color);
  lathe("plain", 0xdedbd2, [13.6, 0], [13.6, 1]);
  lathe("glass", 0x8a979c, [13.2, 1], [13.2, 9]);
  lathe("plain", 0xe6e3da, [13.2, 9], [14.4, 9.6], [14.4, 11], [6.4, 11.4]);
  lathe("plain", 0xd4d1c8, [6.4, 11.4], [6, 17]);
  lathe("plain", 0xd9d6cd, [6, 17], [12.6, 20.6], [16.4, 22.4]);
  lathe("glass", 0x54636a, [15.2, 22.4], [15.6, 25.6]);
  lathe("plain", 0xeceae3, [16.6, 25.4], [17, 26.8], [12, 28.2], [0, 28.8]);
  lathe("concrete", 0xe0ddd4, [6.8, 28.2], [6.4, 31], [0, 31.2]);
  for (let k = 0; k < 40; k += 1) {
    const a = (k / 40) * TAU;
    const at = (r: number, y: number): Vector3 => V(x + Math.sin(a) * r, y, z + Math.cos(a) * r);
    b.tube("plain", [at(6.6, 17.2), at(13, 20.8), at(17, 23), at(17, 26)], 0.24, 4, 0xf1efe8);
    if (k % 2 === 0) b.bar("plain", at(13.7, 0), at(13.9, 9.4), 0.26, 0xf1efe8, 5);
  }
  b.pillar(x, 0, z, 14, 11);
  b.pillar(x, 11, z, 6.5, 9);
  b.pillar(x, 20, z, 17, 9);
  b.pillar(x, 29, z, 6.8, 2);
}

/** White piers that run past the roof: Singapore Land Tower. */
function landTower(b: City): void {
  const ring = part("Singapore Land Tower", (h) => h.t > 100);
  for (const [p, q, l] of edges(ring)) {
    const along: P2 = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const out: P2 = [-along[1], along[0]];
    for (const t of [0.05, 0.27, 0.73, 0.95])
      pilaster(b, [mix(p[0], q[0], t), mix(p[1], q[1], t)], along, out, 0, 197, 2.1, 1.1, 0xf0f1f0);
  }
}

/** The white tower's one pair of blue seams up the middle of each broad side. */
function bankOfChina(b: City): void {
  const ring = part("BOC", (h) => h.t > 100);
  const [cx, cz] = middle(ring);
  const long = edges(ring)
    .filter(([p, q]) => Math.hypot((p[0] + q[0]) / 2 - cx, (p[1] + q[1]) / 2 - cz) < 30)
    .sort((a, c) => c[2] - a[2])
    .slice(0, 4);
  for (const [p, q, l] of long) {
    const along: P2 = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    const out: P2 = [-along[1], along[0]];
    for (const s of [-1.3, 1.3]) {
      const at: P2 = [(p[0] + q[0]) / 2 + along[0] * s, (p[1] + q[1]) / 2 + along[1] * s];
      pilaster(b, at, along, out, 12, 162, 1.3, 0.3, 0x5a7fae, "glass");
    }
    const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    pilaster(b, m, along, out, 4, 173, 0.9, 0.9, 0xf4f3ee);
  }
}

/** Pale metal walls with three great fields of windows: the taller tower of One Raffles Place. */
function rafflesPlace(b: City): void {
  for (const top of [215, 283]) {
    const ring = part("One Raffles Place", (h) => h.t === top);
    const wall = 0xd4d6d6;
    const look = STYLES[GRID] as (typeof STYLES)[number];
    const fields = [
      [20, 84],
      [92, 152],
      [160, 214],
      [222, 262],
      [268, 276],
    ].filter(([, y]) => (y as number) < top) as [number, number][];
    for (const [p, q, l] of edges(ring)) {
      const at = (t: number): P2 => [mix(p[0], q[0], t), mix(p[1], q[1], t)];
      const pane = (t0: number, t1: number, y0: number, y1: number, windows: boolean): void => {
        const [a, c] = [at(t0), at(t1)];
        const bays = Math.max(1, Math.round((l * (t1 - t0)) / 2.6));
        const u = GRID * STRIDE + 1;
        const [u0, u1] = windows ? [u, u + bays] : [u - 0.001, u + 0.001];
        const n = windows ? Math.round((y1 - y0) / look.floor) : 0.002;
        b.quad(
          "facade",
          [V(a[0], y0, a[1]), V(c[0], y0, c[1]), V(c[0], y1, c[1]), V(a[0], y1, a[1])],
          [
            [u0, ALOFT],
            [u1, ALOFT],
            [u1, ALOFT + n],
            [u0, ALOFT + n],
          ],
          wall,
        );
      };
      // Narrow sides stay blank.
      const edge = l < 12 ? 0 : Math.min(0.2, 4.6 / l);
      if (edge === 0) {
        pane(0, 1, 0, top, false);
        continue;
      }
      pane(0, edge, 0, top, false);
      pane(1 - edge, 1, 0, top, false);
      let y = 0;
      for (const [from, to] of fields) {
        pane(edge, 1 - edge, y, from, false);
        pane(edge, 1 - edge, from, to, true);
        y = to;
      }
      pane(edge, 1 - edge, y, top, false);
    }
    lid(b, "concrete", ring, top - 1.2, 0xb9b5ac);
    b.prism(ring, 0, top);
  }
}

/** The dark sky lounge under the rim of the round hotel tower. */
function stamford(b: City): void {
  const ring = part("Swissôtel The Stamford");
  const [x, z] = middle(ring);
  const wide = ring.map(([px, pz]): P2 => [x + (px - x) * 1.006, z + (pz - z) * 1.006]);
  fronts(b, wide, 208, 217, SMOKE, 2.4, 9, 0x4a5054);
}

/** The dark box by the pier: its top storey is an open terrace under a thin roof. */
function oueBayfront(b: City): void {
  const ring = part("OUE Bayfront");
  const back = inset(ring, 6) as Outline;
  fronts(b, back, 88, 97, SMOKE, 1.5, 4.5, 0x3d4146);
  lid(b, "metal", ring, 98.6, 0x4a4e53);
  lid(b, "metal", ring, 97, 0x5a5e62, true);
  fronts(b, ring, 97, 98.6, SMOKE, 99, 9, 0x3a3e43);
  for (const { p } of round(inset(ring, 0.8) as Outline, 7.5))
    b.box("metal", p[0], 88, p[1], 0.7, 9, 0.7, { color: 0xb9bdc0 });
  for (const { p, k } of round(inset(ring, 3) as Outline, 6))
    shrub(b, p[0], 88, p[1], 2.4 + rand(k), 0x9fb07a, k);
  b.prism(ring, 88, 99);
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
  place(-278, 236, landTower);
  place(-253, 122, bankOfChina);
  place(-385, 240, rafflesPlace);
  place(-190, 430, oueBayfront);
  place(-125, -712, stamford);
}
