// The promenade and what stands round the bay: rail, pier and fountain statue, and on the far shore
// the three towers with their sky deck, the lotus museum, the twin theatre domes and the skyline.
import { MathUtils, Vector3 } from "three";
import { FAR_SHORE_Z, LOTUS, SKYDECK, STATUE, THEATRE } from "../../world/layout.js";
import { FACADE_CELL } from "./atlas.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import { lamp } from "./street.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const TAU = Math.PI * 2;
export const JET = { from: V(STATUE.x, 6.75, STATUE.z + 1.75), landZ: STATUE.z + 11 } as const;

/** A big flat front made of whole atlas cells: 48 m wide, 52 m high each, cut where the wall ends. */
function facade(b: City, o: Vector3, u: Vector3, v: Vector3, cell: number, color: number): void {
  const [cw, ch] = [48, 52];
  const lu = u.length();
  const lv = v.length();
  const [du, dv] = [u.clone().normalize(), v.clone().normalize()];
  const [cx, cy] = [cell % 2, Math.floor(cell / 2)];
  const size = FACADE_CELL / 1024;
  for (let a = 0; a < lu - 0.01; a += cw)
    for (let c = 0; c < lv - 0.01; c += ch) {
      const w = Math.min(cw, lu - a);
      const h = Math.min(ch, lv - c);
      const p = o.clone().addScaledVector(du, a).addScaledVector(dv, c);
      const inset = 0.001;
      const u0 = cx * size + inset;
      const v0 = (1 - cy) * size + inset;
      const u1 = u0 + (w / cw) * (size - 2 * inset);
      const v1 = v0 + (h / ch) * (size - 2 * inset);
      const across = du.clone().multiplyScalar(w);
      const up = dv.clone().multiplyScalar(h);
      b.quad(
        "facade",
        [p, p.clone().add(across), p.clone().add(across).add(up), p.clone().add(up)],
        [
          [u0, v0],
          [u1, v0],
          [u1, v1],
          [u0, v1],
        ],
        color,
      );
    }
}
export function tower(
  b: City,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  cell: number,
  color: number,
  yaw = 0,
  base = 0,
): void {
  b.at(x, base, z, yaw, () => {
    facade(b, V(-w / 2, 0, d / 2), V(w, 0, 0), V(0, h, 0), cell, color);
    facade(b, V(w / 2, 0, -d / 2), V(-w, 0, 0), V(0, h, 0), cell, color);
    facade(b, V(w / 2, 0, d / 2), V(0, 0, -d), V(0, h, 0), cell, color);
    facade(b, V(-w / 2, 0, -d / 2), V(0, 0, d), V(0, h, 0), cell, color);
    b.box("concrete", 0, h, 0, w + 0.6, 1.2, d + 0.6, { color: 0xbdb9b0 });
    if (rand(x, z) > 0.4)
      b.box("concrete", w * 0.1, h + 1.2, 0, w * 0.45, 5, d * 0.5, { color: 0xb0aca4 });
  });
}

/** A tower of the business district: a broad foot, one or two steps back, and its own crown. */
function skyscraper(
  b: City,
  i: number,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
): void {
  const cell = Math.floor(rand(i, 6) * 4);
  const color = [0xffffff, 0xb9c6cc, 0xe6cfb2, 0x9fb0b8, 0xd8b9a2][i % 5] as number;
  const yaw = (rand(i, 7) - 0.5) * 0.7;
  tower(b, x, z, w + 7, d + 7, 13, cell === 0 ? 1 : 0, color, yaw);
  if (h < 85) {
    tower(b, x, z, w, d, h, cell, color, yaw);
    return;
  }
  // Whole floors only, so that no window is cut by a step.
  const step = Math.round((h * (0.55 + rand(i, 8) * 0.25)) / 3.25) * 3.25;
  tower(b, x, z, w, d, step, cell, color, yaw);
  tower(b, x, z, w * 0.74, d * 0.78, h - step, cell, color, yaw, step);
  b.at(x, h, z, yaw, () => {
    const [cw, cd] = [w * 0.74, d * 0.78];
    if (i % 3 === 0) b.box("metal", 0, 0, 0, 0.9, 26, 0.9, { color: 0xd8dcdc });
    if (i % 3 === 1)
      for (const side of [-1, 1])
        b.box("concrete", (side * cw) / 2, -h * 0.25, 0, 1.4, h * 0.25 + 9, cd + 1.6, {
          color: 0xd9d4c8,
        });
  });
}

function statue(b: City): void {
  const { x, z } = STATUE;
  const white = 0xf1eee6;
  // The pier it stands on.
  b.box("concrete", x, -0.45, 86.5, 12, 0.45, 13, { color: 0xd0c9ba });
  b.box("paving", x, -0.01, 86.5, 11.6, 0.02, 12.6, { color: 0xe3d8c5, skip: "y" });
  b.solid(x, -1.6, 86.5, 12, 1.6, 13);
  for (const px of [-5, 0, 5])
    for (const pz of [82, 87, 92]) b.cylinder("concrete", x + px, -5, pz, 0.45, 4.6, 12, 0x9f988a);
  for (const s of [-5.8, 5.8])
    for (let i = 0; i < 9; i += 1) {
      b.cylinder("steel", x + s, 0, 80.7 + i * 1.5, 0.03, 1.05, 8);
      if (i < 8)
        for (const y of [0.4, 0.72, 1.05])
          b.bar(
            "steel",
            V(x + s, y, 80.7 + i * 1.5),
            V(x + s, y, 82.2 + i * 1.5),
            y > 1 ? 0.035 : 0.014,
          );
    }
  b.at(x, 0, z, 0, () => {
    // Waves at the foot.
    b.lathe(
      "concrete",
      0,
      0,
      [
        [2.5, 0],
        [2.4, 0.5],
        [2.1, 0.75],
        [0, 0.76],
      ],
      28,
      0xd9d4c8,
    );
    b.pillar(0, 0, 0, 2.5, 0.76);
    for (let k = 0; k < 15; k += 1) {
      const a = (k / 15) * TAU;
      const r = 1.65;
      const out = (d: number, y: number): Vector3 =>
        V(Math.sin(a) * (r + d), y, Math.cos(a) * (r + d));
      b.tube(
        "concrete",
        [out(0.3, 0.6), out(0.36, 1.05), out(0.1, 1.5), out(-0.25, 1.55), out(-0.2, 1.3)],
        (t) => 0.32 * (1 - t * 0.75),
        8,
        white,
        true,
      );
    }
    // The fish: a body that rises, bends back, and comes forward again under the head.
    const spine = [
      V(0, 0.6, 0.1),
      V(0, 1.6, -0.25),
      V(0, 2.7, -0.35),
      V(0, 3.8, -0.1),
      V(0, 4.8, 0.25),
      V(0, 5.7, 0.4),
    ];
    const girth = [1.1, 1.3, 1.24, 1.08, 0.98, 0.95];
    const at = (t: number): [Vector3, number] => {
      const s = Math.min(4.999, t * 5);
      const i = Math.floor(s);
      const f = s - i;
      const smooth = MathUtils.smoothstep(f, 0, 1);
      return [
        (spine[i] as Vector3).clone().lerp(spine[i + 1] as Vector3, f),
        (girth[i] as number) * (1 - smooth) + (girth[i + 1] as number) * smooth,
      ];
    };
    const path = Array.from({ length: 21 }, (_, i) => at(i / 20)[0]);
    b.tube("concrete", path, (t) => at(t)[1], 24, white, true);
    for (let row = 0; row < 19; row += 1) {
      const [c, r] = at(0.04 + row * 0.046);
      for (let k = 0; k < 22; k += 1) {
        const a = ((k + (row % 2) / 2) / 22) * TAU;
        const n = V(Math.sin(a), -0.28, Math.cos(a));
        const p = c.clone().add(V(Math.sin(a) * r, 0, Math.cos(a) * r));
        const side = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(r * 0.15);
        const lift = V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.07);
        const low = p.clone().add(lift);
        // One scale: a rounded flake standing off the body at its lower edge.
        b.quad(
          "concrete",
          [
            low
              .clone()
              .sub(side)
              .add(V(0, 0.02, 0)),
            low.clone().add(V(0, -0.17, 0)),
            low
              .clone()
              .add(side)
              .add(V(0, 0.02, 0)),
            p.clone().add(V(0, 0.24, 0)),
          ],
          [
            [0, 0.5],
            [0.5, 0],
            [1, 0.5],
            [0.5, 1],
          ],
          row % 3 ? white : 0xe3dfd4,
          Array(4).fill(n.normalize()),
        );
      }
    }
    for (const s of [-1, 1]) {
      b.tube(
        "concrete",
        [V(s * 0.8, 2.6, 0.2), V(s * 1.45, 2.5, 0.35), V(s * 1.75, 2.0, 0.2), V(s * 1.7, 1.6, 0)],
        (t) => 0.3 * (1 - t * 0.7),
        8,
        white,
        true,
      );
      b.tube(
        "concrete",
        [V(s * 0.2, 1.2, -1.1), V(s * 0.6, 1.9, -1.9), V(s * 1.05, 3, -2.0), V(s * 1.0, 3.7, -1.6)],
        (t) => 0.36 * (1 - t * 0.8),
        8,
        white,
        true,
      );
    }
    // The lion's head, mouth open toward the bay.
    b.ball("concrete", 0, 6.95, 0.45, 1.05, white, 1.06, 24);
    b.at(0, 6.85, 1.25, 0, () => {
      b.tube(
        "concrete",
        [V(0, 0.1, -0.4), V(0, 0.08, 0.28), V(0, 0.02, 0.5)],
        (t) => 0.58 - t * 0.16,
        16,
        white,
        true,
      );
      b.tube(
        "concrete",
        [V(0, -0.42, -0.4), V(0, -0.5, 0.15), V(0, -0.46, 0.36)],
        (t) => 0.4 - t * 0.16,
        14,
        white,
        true,
      );
      b.ball("concrete", 0, 0.3, 0.52, 0.17, 0xddd8cc, 0.7, 12);
      b.tube("plain", [V(0, -0.16, 0.2), V(0, -0.16, 0.56)], 0.19, 12, 0x3b3733, true);
      for (const s of [-1, 1]) {
        b.ball("concrete", s * 0.27, 0.06, 0.4, 0.24, white, 0.85, 12);
        b.ball("concrete", s * 0.38, 0.58, 0.02, 0.17, white, 0.8, 12);
        b.ball("plain", s * 0.39, 0.56, 0.12, 0.09, 0x54504a, 1, 10);
        b.tube(
          "concrete",
          [V(s * 0.14, 0.8, 0.08), V(s * 0.42, 0.86, 0.04), V(s * 0.66, 0.7, -0.12)],
          0.09,
          8,
          white,
          true,
        );
        b.ball("concrete", s * 0.72, 1.22, -0.75, 0.27, white, 1.2, 12);
      }
    });
    // The mane: rings of tapering locks that curl back over one another.
    for (let ring = 0; ring < 6; ring += 1)
      for (let k = 0; k < 24; k += 1) {
        const a = ((k + ring * 0.5) / 24) * TAU + (rand(k, ring, 8) - 0.5) * 0.08;
        const r = 0.93 + ring * 0.035;
        const back = 0.72 - ring * 0.27;
        const long = 0.85 + rand(k, ring, 9) * 0.45;
        const lock = Array.from({ length: 8 }, (_, n) => {
          const t = n / 7;
          const out = 0.3 * Math.sin(t * 2.2) * long - 0.08;
          const swirl = 0.16 * t * t * (k % 2 ? 1 : -1);
          return V(
            Math.sin(a + swirl) * (r + out),
            6.95 + Math.cos(a + swirl) * (r + out) - 0.42 * t * t * long,
            back + 0.2 - 0.85 * t * long + 0.22 * t ** 3,
          );
        });
        b.tube(
          "concrete",
          lock,
          (t) => 0.135 * Math.sin(Math.PI * (0.22 + 0.76 * t)) + 0.012,
          8,
          k % 3 ? white : 0xe5e1d6,
          true,
        );
      }
    b.pillar(0, 0.76, 0, 1.35, 5);
    b.solid(0, 5.7, 0.3, 2.3, 2.15, 2.4);
    b.perch("lion-head", 0, 8.36, 0.3, 0, "Head of the lion-fish");
    b.perch("lion-tail", 1.0, 3.86, -1.6, Math.PI);
  });
}

function skyDeck(b: City): void {
  const { x, z, spacing, towerWidth: w, height: h, deckLength, deckWidth } = SKYDECK;
  const steps = 22;
  for (const k of [-1, 0, 1]) {
    b.at(x + k * spacing, 0, z, 0, () => {
      // Two slabs: one upright, one that sweeps in to lean on it.
      const lean = (y: number): number => -2.5 - 13 * (1 - y / h) ** 2.1;
      for (let i = 0; i < steps; i += 1) {
        const [y0, y1] = [(i / steps) * h, ((i + 1) / steps) * h];
        const [f0, f1] = [lean(y0), lean(y1)];
        const v0 = (y0 % 52) / 52;
        const v1 = v0 + (y1 - y0) / 52;
        const wrap = v1 > 1 ? v0 - 1 + (1 - (v1 - v0)) : v0;
        const from = Math.max(0, wrap);
        const cell = (a: number, c: number): [number, number] => [
          0.501 + a * 0.248,
          0.001 + Math.min(0.998, from + c * (v1 - v0)) * 0.498,
        ];
        const uv = [cell(0, 0), cell(1, 0), cell(1, 1), cell(0, 1)];
        const narrow = [cell(0, 0), cell(0.22, 0), cell(0.22, 1), cell(0, 1)];
        const slabs = [
          [f0, f1, f0 + 6.4, f1 + 6.4],
          [1.8, 1.8, 8, 8],
        ] as const;
        for (const [a0, a1, c0, c1] of slabs) {
          b.quad(
            "facade",
            [V(w / 2, y0, a0), V(-w / 2, y0, a0), V(-w / 2, y1, a1), V(w / 2, y1, a1)],
            uv,
            0xeef3f3,
          );
          b.quad(
            "facade",
            [V(-w / 2, y0, c0), V(w / 2, y0, c0), V(w / 2, y1, c1), V(-w / 2, y1, c1)],
            uv,
            0xeef3f3,
          );
          for (const s of [-1, 1]) {
            const q = [
              V((s * w) / 2, y0, s > 0 ? c0 : a0),
              V((s * w) / 2, y0, s > 0 ? a0 : c0),
              V((s * w) / 2, y1, s > 0 ? a1 : c1),
              V((s * w) / 2, y1, s > 0 ? c1 : a1),
            ] as const;
            b.quad("facade", q, narrow, 0xe6ece9);
          }
        }
        if (i % 4 === 0) b.solid(0, y0, (f0 + 8) / 2, w, h / (steps / 4), 8 - f0);
      }
    });
  }
  // The deck: a long hull that runs out past the last tower, trees and a pool on top.
  const half = deckLength / 2;
  const n = 32;
  const section = (i: number): { x: number; hw: number; low: number } => {
    const t = (i / n) * 2 - 1;
    const round = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 5));
    return {
      x: x + 6 + t * half,
      hw: (deckWidth / 2) * Math.max(0.05, round),
      low: h + 4.6 - 4.6 * Math.max(0.12, round),
    };
  };
  const top = h + 5;
  for (let i = 0; i < n; i += 1) {
    const [p, q] = [section(i), section(i + 1)];
    const uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const;
    b.quad(
      "metal",
      [V(q.x, top, z - q.hw), V(p.x, top, z - p.hw), V(p.x, top, z + p.hw), V(q.x, top, z + q.hw)],
      uv,
      0xd9cdb8,
    );
    for (const s of [-1, 1]) {
      const rim = [
        V(p.x, top - 1.5, z + s * p.hw),
        V(q.x, top - 1.5, z + s * q.hw),
        V(q.x, top + 1, z + s * q.hw),
        V(p.x, top + 1, z + s * p.hw),
      ] as const;
      const hull = [
        V(p.x, p.low, z + s * p.hw * 0.4),
        V(q.x, q.low, z + s * q.hw * 0.4),
        rim[1].clone(),
        rim[0].clone(),
      ] as const;
      for (const f of [rim, hull])
        b.quad("metal", s > 0 ? f : [f[1], f[0], f[3], f[2]], uv, 0xf0eee8);
      // Coping along the rim, wide enough for a bird.
      const inside = (v: Vector3, hw: number): Vector3 =>
        V(v.x, v.y, z + s * Math.max(0, hw - 0.3));
      const cap = [
        rim[3].clone(),
        rim[2].clone(),
        inside(rim[2], q.hw),
        inside(rim[3], p.hw),
      ] as const;
      b.quad("metal", s > 0 ? cap : [cap[1], cap[0], cap[3], cap[2]], uv, 0xf0eee8);
      const inner = [rim[1].clone(), rim[0].clone(), rim[3].clone(), rim[2].clone()] as const;
      b.quad("metal", s > 0 ? inner : [inner[1], inner[0], inner[3], inner[2]], uv, 0xd8d5cc);
    }
    b.quad(
      "metal",
      [
        V(p.x, p.low, z - p.hw * 0.4),
        V(q.x, q.low, z - q.hw * 0.4),
        V(q.x, q.low, z + q.hw * 0.4),
        V(p.x, p.low, z + p.hw * 0.4),
      ],
      uv,
      0xd5d2ca,
    );
  }
  b.solid(x + 6, h, z, deckLength, 5, deckWidth);
  b.box("gloss", x - 8, top + 0.02, z - 5, 62, 0.1, 2.6, { color: 0x2b8ea6 });
  for (let i = 0; i < 26; i += 1) {
    const px = x + 6 - half + 12 + i * 4;
    b.cylinder("palmBark", px, top, z + 3.2, 0.16, 3.2, 6, 0xb9a888);
    for (let k = 0; k < 4; k += 1)
      b.panel("broadLeaf", px, top + 4, z + 3.2, 3.4, 2.6, [0, 0, 1024, 1024], {
        yaw: k * 0.8 + i,
      });
  }
  tower(b, x + 22, z, 14, 6, 3.6, 0, 0xffffff, 0, top);
  b.box("metal", x + 22, top + 3.6, z, 16, 0.25, 8, { color: 0xf0eee8 });
  b.perch(
    "sky-deck-bow",
    x + 6 + half - 4,
    top + 1,
    z - (deckWidth / 2) * 0.525 + 0.15,
    Math.PI,
    "Bow of the sky deck",
  );
  b.perch(
    "sky-deck",
    x - 20,
    top + 1,
    z - (deckWidth / 2) * 0.995 + 0.15,
    Math.PI,
    "The infinity pool's edge",
  );
}

function lotus(b: City): void {
  const { x, z, radius, height } = LOTUS;
  b.lathe(
    "concrete",
    x,
    z,
    [
      [radius * 1.25, -0.4],
      [radius * 1.25, 0.6],
      [0, 0.61],
    ],
    48,
    0xc9c4b8,
  );
  b.lathe(
    "gloss",
    x,
    z,
    [
      [radius * 1.1, 0.62],
      [0, 0.63],
    ],
    48,
    0x1b3f42,
  );
  for (let k = 0; k < 10; k += 1) {
    const h = height * (0.62 + 0.38 * Math.abs(Math.cos(k * 1.1)));
    const reach = radius * (0.82 + 0.18 * rand(k));
    b.at(x, 0.6, z, (k / 10) * TAU, () => {
      const rows = 12;
      const cols = 6;
      const at = (i: number, j: number, inside: boolean): Vector3 => {
        const t = i / rows;
        const w = reach * 0.33 * Math.sin(Math.PI * (0.16 + 0.72 * t)) * (t > 0.9 ? 0.86 : 1);
        const s = (j / cols) * 2 - 1;
        const cup = (1 - s * s) * reach * 0.13;
        const thick = inside ? -0.9 * (1 - s * s) - 0.05 : 0;
        return V(
          s * w,
          1.4 + h * t ** 1.45 - cup * 0.55 - thick * 0.5,
          reach * (0.12 + 0.95 * t ** 0.72) + cup * 0.6 + thick,
        );
      };
      // One smooth shell: every corner takes the slope of the petal there, so no facets show.
      const slope = (i: number, j: number, inside: boolean): Vector3 => {
        const across = at(i, Math.min(cols, j + 0.5), inside).sub(
          at(i, Math.max(0, j - 0.5), inside),
        );
        const rise = at(Math.min(rows, i + 0.5), j, inside).sub(
          at(Math.max(0, i - 0.5), j, inside),
        );
        const n = across.cross(rise).normalize();
        return inside ? n.negate() : n;
      };
      for (let i = 0; i < rows; i += 1)
        for (let j = 0; j < cols; j += 1)
          for (const inside of [false, true]) {
            const m = [
              slope(i, j, inside),
              slope(i, j + 1, inside),
              slope(i + 1, j + 1, inside),
              slope(i + 1, j, inside),
            ] as const;
            const q = [
              at(i, j, inside),
              at(i, j + 1, inside),
              at(i + 1, j + 1, inside),
              at(i + 1, j, inside),
            ] as const;
            b.quad(
              "plain",
              inside ? [q[1], q[0], q[3], q[2]] : q,
              [
                [j / 6, i / 4],
                [(j + 1) / 6, i / 4],
                [(j + 1) / 6, (i + 1) / 4],
                [j / 6, (i + 1) / 4],
              ],
              0xf2efe7,
              inside ? [m[1], m[0], m[3], m[2]] : m,
            );
          }
      // The skylight that closes the petal's tip.
      for (let j = 0; j < cols; j += 1)
        b.quad(
          "plain",
          [at(rows, j, false), at(rows, j + 1, false), at(rows, j + 1, true), at(rows, j, true)],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0x9fb4b8,
          Array(4).fill(V(0, 1, 0)),
        );
      // Solid petals: a short stack of blocks up each one, stopping under the tip.
      for (let i = 1; i < rows; i += 2) {
        const [low, top] = [at(i, 3, false), at(Math.min(rows, i + 2), 3, false)];
        const wide = at(i, cols, false).x * 1.3;
        b.solid(
          0,
          low.y,
          (low.z + top.z) / 2 - 0.4,
          wide,
          Math.max(0.3, top.y - low.y - (i + 2 >= rows ? 0.5 : 0)),
          Math.abs(top.z - low.z) + 1,
        );
      }
      if (k === 5) {
        const tip = at(rows, 3, false).lerp(at(rows, 3, true), 0.5);
        b.perch("lotus", tip.x, tip.y + 0.05, tip.z, 0, "A petal of the lotus museum");
      }
    });
  }
  b.solid(x, 0, z, radius * 0.9, 3.4, radius * 0.9);
}

function theatre(b: City): void {
  for (const [k, side] of [-1, 1].entries()) {
    const cx = THEATRE.x + side * THEATRE.radius * 0.98;
    const cz = THEATRE.z + side * 5;
    const [rx, rz, h] = [
      THEATRE.radius * (k ? 1 : 0.92),
      THEATRE.radius * 0.72,
      THEATRE.height * (k ? 1 : 0.9),
    ];
    const at = (a: number, e: number, grow = 1): Vector3 =>
      V(
        cx + Math.sin(a) * Math.cos(e) * rx * grow,
        Math.sin(e) * h * grow,
        cz + Math.cos(a) * Math.cos(e) * rz * grow,
      );
    const [around, rise] = [40, 13];
    for (let i = 0; i < around; i += 1)
      for (let j = 0; j < rise; j += 1) {
        const a0 = (i / around) * TAU;
        const a1 = ((i + 1) / around) * TAU;
        const e0 = (j / rise) * 1.5;
        const e1 = ((j + 1) / rise) * 1.5;
        const q = [at(a0, e0), at(a1, e0), at(a1, e1), at(a0, e1)] as const;
        // Each cell is a folded aluminium beak over dark glass.
        const tip = at((a0 + a1) / 2, e0 + (e1 - e0) * 0.35, 1.085);
        const uv = [
          [0, 0],
          [1, 0],
          [0.5, 1],
          [0.5, 1],
        ] as const;
        b.quad(
          "glass",
          q,
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0x9fb0b0,
        );
        b.quad("metal", [q[3], tip, q[2], q[2]], uv, 0xd8c9a4);
        b.quad("metal", [q[0], tip, q[3], q[3]], uv, 0xcdbd97);
        b.quad("metal", [tip, q[1], q[2], q[2]], uv, 0xe2d5b4);
      }
    b.solid(cx, 0, cz, rx * 1.5, h * 0.62, rz * 1.5);
    b.solid(cx, h * 0.62, cz, rx * 0.8, h * 0.4, rz * 0.8);
    b.lathe(
      "metal",
      cx,
      cz,
      [
        [rx * 0.09, h * 0.985],
        [rx * 0.05, h * 1.02],
        [0, h * 1.03],
      ],
      20,
      0xd8c9a4,
    );
    b.perch(`theatre:${k}`, cx, h * 1.03, cz, Math.PI, k ? "The spiky theatre dome" : undefined);
  }
  b.box("concrete", THEATRE.x, -0.3, THEATRE.z - 6, THEATRE.radius * 4.4, 1, THEATRE.radius * 2.2, {
    color: 0xcfc8ba,
  });
}

/** The big observation wheel, far off to the east. */
function wheel(b: City): void {
  const [x, y, z, r] = [138, 47, 222, 40];
  const at = (a: number, rr: number, dz = 0): Vector3 =>
    V(x + Math.sin(a) * rr, y + Math.cos(a) * rr, z + dz);
  for (const dz of [-1.4, 1.4])
    b.tube(
      "metal",
      Array.from({ length: 49 }, (_, i) => at((i / 48) * TAU, r, dz)),
      0.42,
      6,
      0xf2f2ee,
    );
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * TAU;
    b.bar("metal", at(a, r, -1.4), at(a, r, 1.4), 0.16, 0xf2f2ee, 4);
    b.bar("metal", at(a, 1.5), at(a, r), 0.05, 0xdddddd, 3);
    b.ball("glass", at(a, r + 2.4).x, at(a, r + 2.4).y, z, 1.7, 0xd5e2e4, 1, 10);
  }
  for (const s of [-1, 1])
    for (const dz of [-1, 1])
      b.bar("metal", V(x, y, z + dz * 2), V(x + s * 20, 0, z + dz * 8), 0.8, 0xf2f2ee, 8);
  b.cylinder("metal", x, 0, z, 15, 6, 24, 0xd6d9d6);
}

export function buildBay(b: City): void {
  b.district = "promenade";
  // Granite edge, rail with a timber top, bollard lights.
  b.box("concrete", 0, -0.25, 79.7, 1200, 0.26, 0.7, { color: 0xcfc8ba });
  const z = 79.45;
  for (let x = -174; x <= 164; x += 2) {
    if (x > STATUE.x - 6 && x < STATUE.x + 6) continue;
    b.box("steel", x, 0, z, 0.05, 1.02, 0.09, { color: 0xc3c8c8 });
    if (x + 2 > STATUE.x - 6 && x < STATUE.x + 6) continue;
    for (const y of [0.22, 0.42, 0.62, 0.82])
      b.bar("steel", V(x, y, z), V(x + 2, y, z), 0.011, 0xe0e4e4, 5);
    b.box("planks", x + 1, 1.02, z, 2, 0.055, 0.16, { color: 0xd3ac7e });
  }
  b.solid((-174 + STATUE.x - 6) / 2, 0, z, STATUE.x - 6 + 174, 1.075, 0.16);
  b.solid((166 + STATUE.x + 6) / 2, 0, z, 166 - STATUE.x - 6, 1.075, 0.16);
  for (const [i, x] of [-30, 11, 40, 56].entries())
    b.perch(`rail:${i}`, x, 1.075, z, 0, i === 1 ? "Promenade rail" : undefined);
  for (const [i, x] of [-140, -112, -80, -64, -28, -4, 26, 40, 70, 102, 126].entries())
    lamp(b, x, 76.6, Math.PI, 5, i % 2 ? `baylamp:${i}` : undefined);
  // Planter seats between the palms.
  for (const x of [-96, -29, 11, 41, 70, 102]) {
    b.box("concrete", x, -0.1, 63.9, 5, 0.55, 1.6, { color: 0xd6cfc1 });
    b.solid(x, 0, 63.9, 5, 0.45, 1.6);
    for (let k = 0; k < 9; k += 1)
      for (const yaw of [0.3, 1.8])
        b.panel(
          "broadLeaf",
          x - 2 + k * 0.5,
          0.85,
          63.9 + (k % 2) * 0.3 - 0.15,
          0.95,
          0.95,
          [0, 0, 1024, 1024],
          { color: k % 3 ? 0xffffff : 0xffc9d8, yaw: yaw + k },
        );
  }
  statue(b);

  b.district = "farshore";
  b.face("grassGround", V(-3600, 0, 3600), V(7200, 0, 0), V(0, 0, FAR_SHORE_Z - 3600), 0xffffff);
  b.face("stone", V(3600, -4, FAR_SHORE_Z), V(-7200, 0, 0), V(0, 4, 0), 0xb9b0a0);
  b.face("paving", V(-300, 0.05, 202), V(600, 0, 0), V(0, 0, -10), 0xe3d8c5);
  skyDeck(b);
  lotus(b);
  theatre(b);
  wheel(b);
  // The mall at the towers' feet: a glass front with ribs, under a roof that swells like a wave.
  tower(b, 50, 206, 96, 14, 11.5, 0, 0xffffff);
  for (let i = 0; i <= 24; i += 1)
    b.box("metal", 2 + i * 4, 0, 198.7, 0.35, 11.6, 0.7, { color: 0xf0eee8 });
  const swell = (i: number): number =>
    11.6 + 2.4 * Math.sin((i / 24) * Math.PI) + 0.7 * Math.sin((i / 24) * Math.PI * 5);
  for (let i = 0; i < 24; i += 1) {
    const [x0, x1, y0, y1] = [i * 4.17, (i + 1) * 4.17, swell(i), swell(i + 1)];
    b.face("metal", V(x0, y0, 215), V(x1 - x0, y1 - y0, 0), V(0, 1.2, -18.5), 0xf3f1ea);
    b.face("metal", V(x0, y0 + 0.4, 196.5), V(x1 - x0, y1 - y0, 0), V(0, 0.8, 0), 0xd9d6cc, true);
  }
  b.solid(50, 0, 206, 100, 13, 18);

  // The business district and beyond, thinning into the haze.
  b.district = "skyline";
  for (let i = 0; i < 58; i += 1) {
    const row = i % 3;
    const x = -420 + i * 14.5 + rand(i, 1) * 8;
    const near = Math.abs(x + 180) < 130;
    const h = near ? 90 + rand(i, 2) * 150 : 40 + rand(i, 2) * 90;
    const w = 20 + rand(i, 3) * 16;
    skyscraper(b, i, x, 290 + row * 48 + rand(i, 4) * 20, w, 18 + rand(i, 5) * 14, h);
  }
  // Flats behind and beside the neighbourhood, so the estate goes on.
  b.district = "estate";
  for (let i = 0; i < 46; i += 1) {
    const side = i % 3;
    const x =
      side === 0
        ? -330 + rand(i, 11) * 660
        : side === 1
          ? 172 + rand(i, 11) * 260
          : -230 - rand(i, 11) * 260;
    const zz = side === 0 ? -160 - rand(i, 12) * 260 : -260 + rand(i, 12) * 290;
    if (Math.abs(zz + 62) < 22) continue;
    tower(
      b,
      x,
      zz,
      46,
      11,
      31 + Math.floor(rand(i, 13) * 9) * 5.6,
      2,
      [0xffffff, 0xf6d9c4, 0xd5e6ea, 0xf3e6bd][i % 4] as number,
      rand(i, 14) > 0.5 ? 0 : Math.PI / 2,
    );
  }
}
