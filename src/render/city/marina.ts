// What stands along the bay's far side, sculpted after photographs on the real outlines and heights:
// Marina Bay Sands with its SkyPark, the ArtScience Museum, the Helix, the Flyer, the glass sphere.
import { CatmullRomCurve3, type Vector3 } from "three";
import { outline } from "../../world/land.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import {
  type Outline,
  TAU,
  V,
  ease,
  lid,
  middle,
  mix,
  outward,
  rounded,
  skin,
  walls,
} from "./shapes.js";
import { inset } from "./towers.js";

const PALE = 0xd9d3c6;
const WHITE = 0xf2f1ec;
type P2 = readonly [number, number];
const STEEL = 0xdfe3e4;

/** One of the three hotel towers. `west` and `east` run south to north along the foot. */
function sandsTower(b: City, west: readonly [P2, P2], east: readonly [P2, P2]): void {
  const H = 193.5;
  const [w0, w1] = west;
  const [e0, e1] = east;
  const at = (along: number, deep: number, y: number): Vector3 => {
    const [x0, z0] = [mix(w0[0], w1[0], along), mix(w0[1], w1[1], along)];
    const [x1, z1] = [mix(e0[0], e1[0], along), mix(e0[1], e1[1], along)];
    const l = Math.hypot(x1 - x0, z1 - z0);
    return V(x0 + ((x1 - x0) / l) * deep, y, z0 + ((z1 - z0) / l) * deep);
  };
  const foot = Math.hypot(e0[0] - w0[0], e0[1] - w0[1]);
  const splay = foot > 40 ? foot - 35.5 : 9;
  const thick = 12.4;
  // The west slab is nearly upright; the east one sweeps out toward the gardens as it comes down.
  const lean = (y: number): number => Math.max(0, 1 - y / 125);
  const slabs = [
    { face: (y: number) => 8.5 - 5 * Math.max(0, 1 - y / H) ** 1.4, long: 0 },
    { face: (y: number) => 23 + splay * lean(y) ** 1.75, long: 0.035 },
  ];
  const floors = Math.round(H / 3.45);
  slabs.forEach(({ face, long }, s) => {
    const [a0, a1] = [long, 1 - long];
    for (const side of [0, 1])
      skin(
        b,
        "facade",
        (u, v) => at(mix(a0, a1, side ? u : 1 - u), face(v * H) + side * thick, v * H),
        1,
        24,
        { color: 0x7d9fae, front: [side === s ? 14 : 1, 22, floors] },
      );
    // The ends are blank pale slabs that stand a little proud of the glass.
    for (const end of [0, 1])
      skin(
        b,
        "metal",
        (u, v) =>
          at(
            end ? a1 + 0.012 : a0 - 0.012,
            face(v * H) - 0.6 + (end ? 1 - u : u) * (thick + 1.2),
            v * H,
          ),
        1,
        24,
        { color: PALE },
      );
    for (const end of [0, 1])
      for (const side of [0, 1])
        skin(
          b,
          "metal",
          (u, v) =>
            at(
              end ? mix(a1 - 0.012, a1 + 0.012, u) : mix(a0 - 0.012, a0 + 0.012, u),
              face(v * H) - 0.6 + side * (thick + 1.2),
              v * H,
            ),
          1,
          24,
          { color: PALE, flip: side === 0 },
        );
    for (let i = 0; i < 8; i += 1) {
      const [y0, y1] = [(i / 8) * H, ((i + 1) / 8) * H];
      const m = (y0 + y1) / 2;
      b.prism(
        [
          [a0, 0],
          [a1, 0],
          [a1, thick],
          [a0, thick],
        ].map(([l, d]) => {
          const p = at(l as number, face(m) + (d as number), 0);
          return [p.x, p.z] as const;
        }),
        y0,
        y1,
      );
    }
  });
  // Dark glass closes the slot between the slabs, set back from the ends.
  for (const end of [0, 1])
    skin(
      b,
      "facade",
      (u, v) => {
        const y = v * H;
        const [i0, i1] = [slabs[0]?.face(y) as number, slabs[1]?.face(y) as number];
        return at(end ? 0.94 : 0.06, mix(i0 + thick, i1, end ? 1 - u : u), y);
      },
      1,
      24,
      { color: 0x6f8d9b, front: [1, Math.round(splay / 5) + 1, floors] },
    );
  // Louvred plant floors under the deck.
  const lidded = [at(0, 8, H), at(1, 8, H), at(1, 36, H), at(0, 36, H)];
  b.poly("concrete", lidded, 0xbab5aa);
}

function skyPark(b: City): void {
  const ring = outward(rounded(outline("SkyPark"), 2));
  const top = 200.6;
  // The hull: a keel that swells to the rim, like a boat's.
  const rows: readonly (readonly [number, number])[] = [
    [9.5, 194.1],
    [6, 194.6],
    [3, 195.8],
    [1.1, 197.4],
    [0.25, 199],
    [0, 200.2],
    [0.1, 201.6],
  ];
  const rings = rows.map(([d]) => inset(ring, d));
  const n = ring.length;
  for (let j = 0; j < rows.length - 1; j += 1)
    for (let i = 0; i < n; i += 1) {
      const p = (r: number, k: number): Vector3 => {
        const [x, z] = rings[r]?.[(k + n) % n] as P2;
        return V(x, rows[r]?.[1] as number, z);
      };
      const normal = (r: number, k: number): Vector3 => {
        const [lo, hi] = [Math.max(0, r - 1), Math.min(rows.length - 1, r + 1)];
        return p(r, k + 1)
          .sub(p(r, k - 1))
          .cross(p(hi, k).sub(p(lo, k)))
          .normalize();
      };
      b.quad(
        "metal",
        [p(j, i), p(j, i + 1), p(j + 1, i + 1), p(j + 1, i)],
        [
          [i, j],
          [i + 1, j],
          [i + 1, j + 1],
          [i, j + 1],
        ],
        0xe4dfd4,
        [normal(j, i), normal(j, i + 1), normal(j + 1, i + 1), normal(j + 1, i)],
      );
    }
  lid(b, "metal", rings[0] as Outline, 194.1, 0xcfc9bd, true);
  const rim = inset(ring, 0.5);
  walls(b, "metal", [...rim].reverse(), top, 201.6, 0xe4dfd4);
  ring.forEach((p, i) => {
    const j = (i + 1) % n;
    const [q, ip, iq] = [ring[j], rim[i], rim[j]] as [P2, P2, P2];
    b.quad(
      "metal",
      [V(p[0], 201.6, p[1]), V(q[0], 201.6, q[1]), V(iq[0], 201.6, iq[1]), V(ip[0], 201.6, ip[1])],
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ],
      0xf0ece2,
    );
  });
  lid(b, "paving", rim, top, 0xd9cdb9);
  b.prism(ring, 194.1, top);

  // Along the deck: a line down its middle, south to north, and which side the city is on.
  const spine = new CatmullRomCurve3(
    [
      [605, 480],
      [637, 443],
      [672, 390],
      [700, 336],
      [719, 280],
      [731, 235],
      [736, 200],
    ].map(([x, z]) => V(x as number, top, z as number)),
  );
  const put = (t: number, off: number, draw: () => void): void => {
    const p = spine.getPointAt(t);
    const d = spine.getTangentAt(t);
    // Local +Z runs north along the deck, +X toward the gardens.
    b.at(p.x + -d.z * off, top, p.z + d.x * off, Math.atan2(d.x, d.z), draw);
  };
  // The long pool on the city side, brim full; palms, umbrellas and hedges behind it.
  for (let i = 0; i < 30; i += 1)
    put(0.13 + (i / 30) * 0.5, -13.5, () => {
      b.box("gloss", 0, 0.02, 0, 5, 0.85, 5.8, { color: 0x4ba9bd, skip: "y" });
      b.box("plain", 3, 0, 0, 1, 0.7, 5.8, { color: 0xc9c2b4 });
    });
  for (let i = 0; i < 86; i += 1)
    put(0.05 + (i / 86) * 0.72, mix(-4, 13, rand(i, 1)), () => {
      const h = 5 + rand(i, 2) * 3;
      b.cylinder("palmBark", 0, 0, 0, 0.18, h, 6, 0xb9a888);
      for (let k = 0; k < 4; k += 1)
        b.panel("broadLeaf", 0, h + 0.4, 0, 5, 3.6, [0, 0, 1024, 1024], { yaw: k * 0.8 + i });
    });
  for (let i = 0; i < 40; i += 1)
    put(0.06 + (i / 40) * 0.74, 15.6, () =>
      b.box("grassGround", 0, 0, 0, 1.6, 1.3 + rand(i) * 0.6, 6.4, { color: 0x9db070, skip: "y" }),
    );
  // The two lift houses and the ring restaurant toward the bow.
  for (const [t, w, l] of [
    [0.2, 13, 20],
    [0.74, 12, 16],
  ] as const)
    put(t, 2, () => {
      b.box("metal", 0, 0, 0, w, 6.2, l, { color: 0xe9e5db });
      b.box("glass", 0, 0.6, 0, w + 0.1, 2.6, l + 0.1);
      b.box("metal", 0, 6.2, 0, w + 1.6, 0.4, l + 1.6, { color: 0xf4f1e9 });
      b.solid(0, 0, 0, w + 1.6, 6.6, l + 1.6);
    });
  const bow = spine.getPointAt(0.985);
  b.perch("sky-deck-bow", bow.x, top + 0.05, bow.z, Math.PI, "Bow of the ship in the sky");
  put(0.3, -13.5, () => b.perch("sky-deck-pool", 3, 0.7, 0, -Math.PI / 2, "Edge of the sky pool"));
}

/** The open white hand of the ArtScience Museum: ten fingers, tall in the north, low in the south. */
function artScience(b: City): void {
  b.district = "hero-artscience";
  const [cx, cz] = [526, 84];
  // Compass bearing, height of the tip, reach, widest.
  const fingers = [
    [6, 60, 35, 17],
    [36, 55, 36, 16],
    [66, 45, 38, 15],
    [100, 36, 43, 15],
    [134, 30, 46, 15],
    [178, 27, 47, 15],
    [214, 28, 42, 15],
    [250, 34, 39, 15],
    [294, 44, 37, 15.5],
    [334, 54, 35, 16.5],
  ] as const;
  for (const [bearing, high, reach, wide] of fingers) {
    const a = (bearing * Math.PI) / 180;
    b.at(cx, 0, cz, Math.PI - a, () => {
      // Local +Z points out along the finger.
      const spine = (t: number): readonly [number, number] => {
        const s = 1 - t;
        // Out low over the pond first, then up.
        const z =
          s * s * s * 5 +
          3 * s * s * t * reach * 0.62 +
          3 * s * t * t * reach * 1.08 +
          t ** 3 * reach;
        const y =
          s * s * s * 10.5 +
          3 * s * s * t * 10 +
          3 * s * t * t * mix(12, high, 0.34) +
          t ** 3 * high;
        return [z, y];
      };
      const half = (t: number): number =>
        wide *
        0.68 *
        mix(0.55, 1, ease(Math.min(1, t / 0.45))) *
        (1 - 0.44 * ease(Math.max(0, (t - 0.5) / 0.5)));
      const deep = (t: number): number => half(t) * mix(0.8, 0.5, t);
      const at = (u: number, t: number): Vector3 => {
        const [z, y] = spine(t);
        const [z1, y1] = spine(Math.min(1, t + 0.01));
        const [z0, y0] = spine(Math.max(0, t - 0.01));
        const l = Math.hypot(z1 - z0, y1 - y0);
        // Outward across the spine: down and out at the foot, straight out at the tip.
        const [nz, ny] = [(y1 - y0) / l, -(z1 - z0) / l];
        const w = u * TAU;
        const c = Math.cos(w);
        // Round on the outside, almost flat within.
        const d = deep(t) * (c > 0 ? c : c * 0.28);
        const s = Math.sin(w);
        return V(-half(t) * Math.sign(s) * Math.abs(s) ** 0.8, y + ny * d, z + nz * d);
      };
      skin(b, "plain", at, 26, 18, { color: WHITE });
      // The tip is cut flat and glazed, with a white frame round the light.
      const tip = Array.from({ length: 26 }, (_, i) => at(i / 26, 1));
      const heart = tip.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / tip.length);
      const n = at(0, 1)
        .sub(at(0.5, 1))
        .cross(at(0.25, 1).sub(at(0.75, 1)))
        .normalize();
      if (n.y < 0) n.negate();
      const ring = (k: number, sink: number): Vector3[] =>
        tip.map((p) => p.clone().lerp(heart, k).addScaledVector(n, -sink));
      const [rim, lip, floor] = [ring(0, 0), ring(0.18, 0), ring(0.2, 0.3)];
      const band = (o: Vector3[], i: Vector3[], key: "plain" | "glass", color: number): void =>
        o.forEach((p, k) => {
          const m = (k + 1) % o.length;
          b.quad(
            key,
            [o[m] as Vector3, p, i[k] as Vector3, i[m] as Vector3],
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
            color,
          );
        });
      band(rim, lip, "plain", WHITE);
      band(lip, floor, "plain", 0xb9b7b0);
      const mid = heart.clone().addScaledVector(n, -0.3);
      band(
        floor,
        floor.map(() => mid),
        "glass",
        0x6d8288,
      );
      // Slanted columns carry each finger where it leaves the basket.
      const [fz, fy] = spine(0.3);
      const under = fy - deep(0.3) + 0.4;
      b.tube("steel", [V(-1.4, 0, fz * 0.86), V(0, under, fz)], 0.42, 10, STEEL);
      b.tube("steel", [V(1.4, 0, fz * 0.86), V(0, under, fz)], 0.42, 10, STEEL);
      for (let i = 0; i < 7; i += 1) {
        const t = 0.18 + i * 0.13;
        const [z, y] = spine(t);
        const r = half(t);
        const low = y - r * 0.8;
        // Not above the glass, where a bird can sit.
        b.solid(0, low, z, r * 1.8, Math.min(r * 1.4, high - 0.5 - low), r * 1.5);
      }
      if (bearing === 6)
        b.perch("lotus-finger", 0, high - 0.3, reach, 0, "Tallest finger of the white hand");
    });
  }
  // The bowl they grow from, the glazed lobby under it, and the pond with its water lilies.
  b.lathe(
    "plain",
    cx,
    cz,
    [
      [1, 8.2],
      [7, 8.4],
      [11, 9.8],
      [12.5, 12.2],
      [9, 14.2],
      [0, 12.8],
    ],
    40,
    WHITE,
  );
  b.lathe(
    "glass",
    cx,
    cz,
    [
      [9.5, 0],
      [9.5, 8.6],
    ],
    28,
    0x8fa6ab,
  );
  for (let i = 0; i < 28; i += 1) {
    const [p, q] = [(i / 28) * TAU, ((i + 3) / 28) * TAU];
    b.bar(
      "steel",
      V(cx + Math.sin(p) * 9.6, 0, cz + Math.cos(p) * 9.6),
      V(cx + Math.sin(q) * 9.6, 8.6, cz + Math.cos(q) * 9.6),
      0.09,
      STEEL,
      5,
    );
    b.bar(
      "steel",
      V(cx + Math.sin(q) * 9.6, 0, cz + Math.cos(q) * 9.6),
      V(cx + Math.sin(p) * 9.6, 8.6, cz + Math.cos(p) * 9.6),
      0.09,
      STEEL,
      5,
    );
  }
  b.pillar(cx, 0, cz, 11, 13);
  const pond = (r: number, y: number, key: "gloss" | "stone", color: number): void =>
    b.lathe(
      key,
      cx,
      cz,
      [
        [r, y],
        [9.6, y + 0.001],
      ],
      48,
      color,
    );
  pond(27, 0.24, "gloss", 0x1f3b36);
  b.lathe(
    "stone",
    cx,
    cz,
    [
      [27.8, 0],
      [27.8, 0.5],
      [27, 0.5],
      [27, 0.2],
    ],
    60,
    0xb5b0a4,
  );
  for (let i = 0; i < 190; i += 1) {
    const [a, r] = [rand(i, 1) * TAU, 11 + rand(i, 2) * 15];
    const s = 0.35 + rand(i, 3) * 0.55;
    b.cylinder(
      "plain",
      cx + Math.sin(a) * r,
      0.24,
      cz + Math.cos(a) * r,
      s,
      0.02,
      9,
      i % 3 ? 0x567a3c : 0x6f8a45,
    );
    if (i % 9 === 0)
      b.lathe(
        "plain",
        cx + Math.sin(a) * r,
        cz + Math.cos(a) * r,
        [
          [0.05, 0.26],
          [0.22, 0.42],
          [0.3, 0.5],
        ],
        7,
        0xe7a9c2,
      );
  }
}

/** The bridge of two steel spirals that wind round a walkway in opposite turns. */
function helix(b: City): void {
  b.district = "hero-helix";
  const path = new CatmullRomCurve3(
    [
      [639.4, -243.6],
      [645.1, -229.9],
      [656.6, -199.8],
      [667, -169],
      [674.1, -134.9],
      [678.2, -98.2],
      [679, -80.9],
      [677.7, -48.2],
      [671.6, -18.5],
      [664.7, 4.8],
      [655.2, 28.2],
      [638.1, 62.2],
    ].map(([x, z]) => V(x as number, 0, z as number)),
  );
  const long = path.getLength();
  const deckAt = (t: number): number => 3.4 * ease(Math.min(1, Math.min(t, 1 - t) / 0.12)) + 0.05;
  const frame = (t: number): { p: Vector3; side: Vector3 } => {
    const p = path.getPointAt(t);
    const d = path.getTangentAt(t);
    return { p: p.setY(deckAt(t)), side: V(-d.z, 0, d.x) };
  };
  const n = 96;
  for (let i = 0; i < n; i += 1) {
    const [a, c] = [frame(i / n), frame((i + 1) / n)];
    const q = (f: typeof a, o: number, y: number): Vector3 =>
      f.p
        .clone()
        .addScaledVector(f.side, o)
        .setY(f.p.y + y);
    const uv = [
      [0, i],
      [2.6, i],
      [2.6, i + 1.3],
      [0, i + 1.3],
    ] as const;
    b.quad("planks", [q(a, 3, 0), q(a, -3, 0), q(c, -3, 0), q(c, 3, 0)], uv, 0xb8aa95);
    b.quad("metal", [q(a, -3, -0.5), q(a, 3, -0.5), q(c, 3, -0.5), q(c, -3, -0.5)], uv, 0x9aa0a1);
    for (const s of [1, -1]) {
      const f = [q(a, 3 * s, -0.5), q(c, 3 * s, -0.5), q(c, 3 * s, 0.1), q(a, 3 * s, 0.1)] as const;
      b.quad("steel", s > 0 ? f : [f[1], f[0], f[3], f[2]], uv, STEEL);
      for (const y of [0.45, 0.8, 1.15])
        b.bar("steel", q(a, 2.9 * s, y), q(c, 2.9 * s, y), y > 1 ? 0.04 : 0.015, STEEL, 5);
      b.bar("steel", q(a, 2.9 * s, 0), q(a, 2.9 * s, 1.15), 0.025, STEEL, 5);
    }
    b.prism(
      [q(a, 3, 0), q(a, -3, 0), q(c, -3, 0), q(c, 3, 0)].map((p) => [p.x, p.z] as const),
      a.p.y - 0.5,
      Math.min(a.p.y, c.p.y),
    );
  }
  // Two tubes each way, wound round an axis a little above the deck.
  const turns = long / 27;
  const coil = (t: number, phase: number, hand: number, r: number): Vector3 => {
    const f = frame(t);
    const w = phase + hand * t * turns * TAU;
    return f.p
      .clone()
      .addScaledVector(f.side, Math.sin(w) * r)
      .add(V(0, 2.1 + Math.cos(w) * r, 0));
  };
  const steps = 420;
  for (const [hand, r, thick] of [
    [1, 5.4, 0.137],
    [-1, 4.7, 0.137],
  ] as const)
    for (let k = 0; k < 5; k += 1)
      b.tube(
        "steel",
        Array.from({ length: steps + 1 }, (_, i) => coil(i / steps, (k / 5) * TAU, hand, r)),
        thick,
        6,
        0xe8ebec,
      );
  // Rods tie the two spirals together; mesh and glass shade the top.
  for (let i = 0; i < 300; i += 1) {
    const t = i / 300;
    const k = i % 5;
    b.bar(
      "steel",
      coil(t, (k / 5) * TAU, 1, 5.4),
      coil(t, ((5 - k) / 5) * TAU, -1, 4.7),
      0.035,
      STEEL,
      4,
    );
  }
  for (let i = 0; i < 62; i += 1) {
    if (i % 5 === 4) continue;
    const [t0, t1] = [(i + 0.1) / 62, (i + 0.9) / 62];
    const up = (t: number, w: number): Vector3 => {
      const f = frame(t);
      return f.p
        .clone()
        .addScaledVector(f.side, Math.sin(w) * 4.5)
        .add(V(0, 2.1 + Math.cos(w) * 4.5, 0));
    };
    for (const [w0, w1] of [
      [-0.75, 0],
      [0, 0.75],
    ] as const)
      b.quad(
        "glass",
        [up(t0, w0), up(t0, w1), up(t1, w1), up(t1, w0)],
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        0xb8c8cb,
      );
  }
  // Four piers in the channel, each a bundle of slanting legs on a round base; pods lean out beside them.
  for (const [k, t] of [0.17, 0.39, 0.61, 0.83].entries()) {
    const f = frame(t);
    b.cylinder("concrete", f.p.x, -4, f.p.z, 4.4, 3, 28, 0xb9b4a8);
    b.pillar(f.p.x, -4, f.p.z, 4.4, 3);
    for (const [s, d] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const g = frame(t + d * 0.024);
      b.tube(
        "steel",
        [
          V(f.p.x + s * 0.8, -1.1, f.p.z + d * 0.8),
          g.p
            .clone()
            .addScaledVector(g.side, 2.7 * s)
            .add(V(0, -0.5, 0)),
        ],
        0.32,
        10,
        STEEL,
      );
    }
    const c = f.p.clone().addScaledVector(f.side, k % 2 ? 7.2 : -7.2);
    b.lathe(
      "steel",
      c.x,
      c.z,
      [
        [0.8, c.y - 1.4],
        [4.4, c.y - 0.35],
        [4.5, c.y],
        [0, c.y + 0.001],
      ],
      30,
      0xd9dddd,
    );
    b.lathe(
      "steel",
      c.x,
      c.z,
      [
        [4.35, c.y + 1.1],
        [4.4, c.y + 1.15],
        [4.35, c.y + 1.2],
      ],
      30,
      STEEL,
    );
    b.pillar(c.x, c.y - 0.5, c.z, 4.5, 0.5);
  }
  const crest = frame(0.5);
  b.perch("helix-top", crest.p.x, crest.p.y + 7.6, crest.p.z, 0, "Top of the spiral bridge");
  b.bar(
    "steel",
    crest.p
      .clone()
      .addScaledVector(crest.side, -1.6)
      .add(V(0, 7.52, 0)),
    crest.p
      .clone()
      .addScaledVector(crest.side, 1.6)
      .add(V(0, 7.52, 0)),
    0.07,
    STEEL,
  );
}

/** The observation wheel: a ladder-truss rim, cable spokes, twenty-eight capsules outside the rim. */
function flyer(b: City): void {
  b.district = "hero-flyer";
  const [cx, cz] = [957.7, -283.1];
  const R = 75;
  const hub = 90;
  // The wheel stands in the plane of the real ground line; local +X runs along it.
  b.at(cx, 0, cz, Math.atan2(90.5, 115.8), () => {
    const on = (a: number, r: number, z: number): Vector3 =>
      V(Math.cos(a) * r, hub + Math.sin(a) * r, z);
    const n = 112;
    const loop = (r: number, z: number, thick: number): void =>
      b.tube(
        "metal",
        Array.from({ length: n + 1 }, (_, i) => on((i / n) * TAU, r, z)),
        thick,
        7,
        WHITE,
      );
    for (const z of [-1.6, 1.6]) loop(R, z, 0.34);
    loop(R - 2.4, 0, 0.28);
    for (let i = 0; i < n; i += 1) {
      const [a, c] = [(i / n) * TAU, ((i + 1) / n) * TAU];
      b.bar("metal", on(a, R, -1.6), on(a, R, 1.6), 0.13, WHITE, 5);
      b.bar("metal", on(a, R, -1.6), on(c, R, 1.6), 0.08, WHITE, 4);
      for (const z of [-1.6, 1.6]) b.bar("metal", on(a, R, z), on(c, R - 2.4, 0), 0.09, WHITE, 4);
      // Spokes: thin cables from the rim to either end of the hub.
      b.bar(
        "steel",
        on(a, R - 2.4, 0),
        on(a + (i % 2 ? 0.9 : -0.9), 2, i % 4 < 2 ? 6 : -6),
        0.045,
        0xc7cccd,
        3,
      );
    }
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * TAU;
      const c = on(a, R + 3.4, 0);
      for (const z of [-1.9, 1.9])
        b.bar("metal", on(a, R, Math.sign(z) * 1.6), V(c.x, c.y, z), 0.16, WHITE, 5);
      // A capsule: a glass barrel with round ends between two white hoops.
      b.tube(
        "glass",
        Array.from({ length: 11 }, (_, k) => V(c.x, c.y, -3.7 + k * 0.74)),
        (t) => 2.1 * Math.sqrt(Math.max(0.05, 1 - Math.abs(t * 2 - 1) ** 5)),
        18,
        0x9fc0b9,
        true,
      );
      for (const z of [-1.9, 1.9]) {
        b.tube(
          "metal",
          Array.from({ length: 19 }, (_, k) =>
            V(c.x + Math.cos((k / 18) * TAU) * 2.18, c.y + Math.sin((k / 18) * TAU) * 2.18, z),
          ),
          0.13,
          5,
          WHITE,
        );
      }
      b.box("plain", c.x, c.y - 1.9, 0, 2.6, 0.12, 6.4, { color: 0x59615f });
      b.solid(c.x, c.y - 2.1, 0, 3.6, 4.2, 7.4);
    }
    // Hub and the two great tapering legs with their stays.
    b.tube("metal", [V(0, hub, -13), V(0, hub, 13)], 1.5, 20, WHITE, true);
    b.tube("metal", [V(0, hub, -7), V(0, hub, 7)], 2.3, 24, WHITE, true);
    for (const s of [-1, 1]) {
      b.tube(
        "steel",
        Array.from({ length: 9 }, (_, i) => V(0, (i / 8) * (hub + 1), s * mix(19, 12, i / 8))),
        (t) => 1.5 + 0.9 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)),
        24,
        0xd2d6d6,
        true,
      );
      b.pillar(0, 0, s * 15.5, 2.6, hub);
      for (const x of [-58, 58])
        for (const o of [-0.35, 0.35])
          b.bar("steel", V(o, hub - 0.5, s * 12.4), V(x + o, 9, s * 42), 0.12, 0xb9bfc0, 5);
    }
    // The three-storey drum below it.
    const drum = (r: number, y0: number, y1: number): void => {
      b.lathe(
        "glass",
        0,
        0,
        [
          [r - 2, y0],
          [r - 2, y1 - 0.6],
        ],
        48,
        0x9fb7b8,
      );
      b.lathe(
        "metal",
        0,
        0,
        [
          [r - 2.4, y1 - 0.8],
          [r, y1 - 0.7],
          [r, y1],
          [r - 12, y1 + 0.05],
          [r - 14, y1],
        ],
        48,
        0xeeece5,
      );
    };
    drum(47, 0, 5.4);
    drum(45, 5.4, 10.4);
    drum(42, 10.4, 15);
    for (let i = 0; i < 40; i += 1) {
      const a = (i / 40) * TAU;
      b.bar(
        "metal",
        V(Math.cos(a) * 46.4, 0, Math.sin(a) * 46.4),
        V(Math.cos(a) * 46.4, 5, Math.sin(a) * 46.4),
        0.2,
        0xe5e2d9,
        6,
      );
    }
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * TAU;
      b.at(Math.cos(a) * 37, 0, Math.sin(a) * 37, -a, () => b.solid(0, 0, 0, 13, 15, 10.2));
    }
    b.perch("wheel-hub", 0, hub + 1.52, 11.8, 0, "Axle of the great wheel");
    b.perch("wheel-drum", 0, 15.06, 36, 0);
  });
}

/** The glass sphere on the water below the shops. */
function sphere(b: City): void {
  b.district = "hero-sphere";
  const [x, z] = middle(outline("Apple Marina Bay Sands"));
  const [r, y] = [15.6, 6.2];
  const low = -0.5;
  const from = Math.asin((low - y) / r);
  const at = (u: number, v: number): Vector3 => {
    const e = mix(from, Math.PI / 2, v);
    const a = u * TAU;
    return V(
      x + Math.sin(a) * Math.cos(e) * r,
      y + Math.sin(e) * r,
      z + Math.cos(a) * Math.cos(e) * r,
    );
  };
  skin(b, "glass", at, 60, 20, { color: 0x7e8c90 });
  for (let i = 0; i < 30; i += 1)
    b.tube(
      "steel",
      Array.from({ length: 15 }, (_, k) => at(i / 30, k / 14)),
      0.11,
      5,
      0xc9cfd0,
    );
  for (const v of [0.12, 0.26, 0.4, 0.54, 0.68, 0.82])
    b.tube(
      "metal",
      Array.from({ length: 61 }, (_, k) => at(k / 60, v)),
      0.2,
      5,
      0xe9eaea,
    );
  b.lathe(
    "stone",
    x,
    z,
    [
      [17.5, -4],
      [17.5, 0.1],
      [14, 0.1],
    ],
    48,
    0x9d998f,
  );
  b.pillar(x, -4, z, 14, 12);
  b.pillar(x, 8, z, 13, 8.5);
  b.pillar(x, 16.5, z, 8.5, 4.2);
  b.lathe(
    "steel",
    x,
    z,
    [
      [1.5, y + r - 0.02],
      [1.5, y + r + 0.12],
      [0, y + r + 0.14],
    ],
    20,
    0xe5e8e8,
  );
  b.perch("sphere-top", x, y + r + 0.15, z, -1.2, "The glass bubble on the bay");
}

export function buildMarina(b: City): void {
  b.district = "hero-sands";
  sandsTower(
    b,
    [
      [592.2, 471.2],
      [625.6, 423.4],
    ],
    [
      [635, 500.7],
      [668.5, 452.9],
    ],
  );
  sandsTower(
    b,
    [
      [650.9, 377.4],
      [676.9, 322.6],
    ],
    [
      [696.9, 398.6],
      [722.8, 343.7],
    ],
  );
  sandsTower(
    b,
    [
      [695.8, 282.8],
      [708.5, 238.4],
    ],
    [
      [725.7, 291.2],
      [738.5, 246],
    ],
  );
  skyPark(b);
  artScience(b);
  helix(b);
  flyer(b);
  sphere(b);
}
