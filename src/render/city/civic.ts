// Where the river meets the bay: the Merlion, the Fullerton hotels, the Esplanade theatres, and the
// white and grey civic buildings round the Padang. Outlines are the surveyed ones; heights, columns
// and roofs follow photographs.
import type { Vector3 } from "three";
import { FULLERTON, MERLION, SLEEPER_WINDOWS } from "../../world/layout.js";
import { outline } from "../../world/land.js";
import { windowCell } from "./atlas.js";
import { rand } from "./builder.js";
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
import lion from "../../world/data/merlion.json" with { type: "json" };
import { blossoms, shrub } from "./street.js";
import { glaze } from "./facade.js";
import { BLANK, HALL, SMOKE } from "./looks.js";
import { rail } from "./ground.js";
import { inset } from "./towers.js";

type P2 = readonly [number, number];
const HALF = Math.PI / 2;
/** The Fullerton's granite, grey with age, and its painted parapets. */
const [STONE, SHADED, PALE] = [0x9a978c, 0x68655b, 0x9a9792];
/** Its fronts: tall windows behind the columns, slots, fretwork, terrace doors, glazed doors, the lookout. */
const TALL = glaze(6.2, 7.2, 0.24, 0.66, 2, 0.12, 0, 0.35, 0x2a2f31);
const SLOTS = glaze(2.6, 1.1, 0.5, 0.42, 3, 0.4, 0, 0.1, 0x6d6a62);
const FRET = glaze(0.85, 1.25, 0.6, 0.56, 2, 0.28, 0, 0.05, 0x807d74);
const PANES = glaze(1.7, 3.4, 0.9, 0.9, 1, 0.06, 0, 0.7, 0x5c6a72);
const TILE = 0xbda4b1;
/** The theatre's darker tiles, and its arched doors. */
const ROOF = 0x7c7468;
const ARCHED = glaze(3.4, 6.4, 0.42, 0.7, 1, 0.12, 0, 0.1, 0x3c4040);
const grow = (ring: Outline, d: number): Outline => inset(ring as P2[], -d);

/** The lion with the fish's body on its wave, sculpted in Blender from photographs. */
function merlion(b: City, model: (typeof lion)["large"], k: number): void {
  b.sculpture("marble", model.stone, k);
  // The wave is packed as independent quads. Lay the matt paving grid along
  // each strip: projecting it onto the axes tears the grout around the curl.
  const digits = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const data = model.tiles.position + model.tiles.normal;
  const bytes = new Uint8Array((data.length * 3) / 4);
  for (let i = 0, bits = 0, j = 0; i < data.length; i += 1) {
    bits = (bits << 6) | digits.indexOf(data.charAt(i));
    if (i % 4) bytes[j++] = bits >> (6 - 2 * (i % 4));
  }
  const mm = new Int16Array(bytes.buffer, 0, bytes.length / 3);
  const normals = new Int8Array(bytes.buffer, mm.byteLength);
  const point = (i: number) => V(0, 0, 0).fromArray(mm, i).multiplyScalar(0.001);
  const bands = [0x00559a, 0x0071c4, 0x007fca, 0x99a9b0, 0x0066bc, 0x98a9ae, 0x3b3b8f, 0x008dc6];
  for (let i = 0; i < mm.length; i += 12) {
    const [a, c, d, e] = [point(i), point(i + 3), point(i + 6), point(i + 9)];
    // The strips turn round (3.2, 3.1), then undulate towards the tail.
    const p = a.clone().lerp(d, 0.5);
    const run = Math.max(0, 3.1 - p.z);
    const radius = Math.hypot(3.2 - p.x, Math.max(0, p.z - 3.1));
    const bend = 0.16 * Math.sin(1.9 * run);
    const r = radius < 1 - bend ? radius / (1 - bend) : radius + bend;
    // Split each 42 cm band between tile rows, clear of the centre row.
    const color = bands[Math.floor((r + 0.02) / 0.21) % bands.length] as number;
    // The paving texture has 2:1 blocks. Compress them to square tesserae.
    const u = Math.max(1, Math.round(a.distanceTo(c) / 0.065)) * (136 / 512);
    const v = Math.max(1, Math.round(a.distanceTo(e) / 0.065)) * (68 / 512);
    b.quad(
      "paving",
      [a.multiplyScalar(k), c.multiplyScalar(k), d.multiplyScalar(k), e.multiplyScalar(k)],
      [
        [0, 0],
        [u, 0],
        [u, v],
        [0, v],
      ],
      color + Math.floor(rand(i) * 17) * 0x010101,
      [i, i + 3, i + 6, i + 9].map((j) => V(0, 0, 0).fromArray(normals, j).normalize()),
    );
  }
}
function merlionPark(b: City): void {
  b.district = "hero-merlion";
  b.at(MERLION.x, 0.1, MERLION.z, MERLION.yaw, () => {
    merlion(b, lion.large, 1);
    b.pillar(0, 0, 0, 2.5, 1.5);
    b.pillar(0, 1.5, 0, 1.6, 6);
    b.solid(0, 7.3, 0.1, 2.7, 2.5, 3.1);
    b.perch("lion-head", 0, 9.94, 0.2, 0, "Head of the Merlion");
  });
  b.at(-27, 0, 7.3, HALF, () => {
    merlion(b, lion.small, 0.21);
    b.pillar(0, 0, 0, 0.6, 2);
    b.perch("lion-cub", 0, 2.08, 0.04, 0);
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

/** A casement in the wall at local z 0, looking to +Z: glass behind its frame and bars. */
function casement(
  b: City,
  y: number,
  w: number,
  h: number,
  panes: number,
  rows: number,
  glass = b.district === "hero-fullerton" ? 0x7d868a : 0x1c2224,
): void {
  const hotel = b.district === "hero-fullerton";
  const grey = hotel && glass === 0x41494e && w < 3;
  const trim = grey ? 0x96938c : 0xe4e2da;
  const [frame, bar] = grey ? [0.09, 0.055] : hotel ? [0.2, 0.12] : [0.16, 0.1];
  b.face("gloss", V(-w / 2, y, 0.04), V(w, 0, 0), V(0, h, 0), glass);
  for (const side of [-1, 1]) {
    b.box("plaster", (side * (w - frame)) / 2, y + frame, 0.06, frame, h - 2 * frame, 0.2, {
      color: trim,
      skip: "zyY",
    });
    b.box("plaster", 0, side < 0 ? y : y + h - frame, 0.06, w, frame, 0.2, {
      color: trim,
      skip: grey && side < 0 ? "zy" : "z",
    });
  }
  for (let k = 1; k < panes; k += 1) {
    const x = (k / panes - 0.5) * (w - 2 * frame + bar);
    b.face("plaster", V(x - bar / 2, y + frame, 0.08), V(bar, 0, 0), V(0, h - 2 * frame, 0), trim);
  }
  for (let k = 1; k < rows; k += 1) {
    const bottom = y + frame + (k / rows) * (h - 2 * frame + bar) - bar;
    b.face("plaster", V(frame - w / 2, bottom, 0.12), V(w - 2 * frame, 0, 0), V(0, bar, 0), trim);
  }
}
/** Tiles from one outline up to a smaller one, with a window let into them at every bay. */
function tiledWindows(
  b: City,
  [low, y0, high, y1]: readonly [Outline, number, Outline, number],
  bay: number,
  color: number,
): void {
  const [below, above, wide] = [0.22, 0.56, 1.35];
  const repeat = 9 * 0.4; // Nine courses in tex-roof-tiles.
  low.forEach((p, i) => {
    const j = (i + 1) % low.length;
    const [q, r, s] = [low[j], high[j], high[i]] as [P2, P2, P2];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ax, az] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
    const up = Math.hypot(ax * (s[1] - p[1]) - az * (s[0] - p[0]), y1 - y0);
    // Each cut has separate fractions along eaves and ridge so it stays parallel on a taper.
    const at = ([u, t]: P2, v: number): Vector3 =>
      V(
        mix(mix(p[0], q[0], u), mix(s[0], r[0], t), v),
        mix(y0, y1, v),
        mix(mix(p[1], q[1], u), mix(s[1], r[1], t), v),
      );
    const tiles = (u0: P2, u1: P2, v0: number, v1: number): void =>
      b.quad(
        "roof",
        [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)],
        [
          [(u0[0] * long) / repeat, (v0 * up) / repeat],
          [(u1[0] * long) / repeat, (v0 * up) / repeat],
          [(u1[0] * long) / repeat, (v1 * up) / repeat],
          [(u0[0] * long) / repeat, (v1 * up) / repeat],
        ],
        color,
      );
    const n = Math.floor(long / bay);
    const top = Math.hypot(r[0] - s[0], r[1] - s[1]);
    // The two twisting returns behind the towers have no straight recess.
    if (!n || Math.abs(ax * (r[1] - s[1]) - az * (r[0] - s[0])) > 0.01)
      return tiles([0, 0], [1, 1], 0, 1);
    const yaw = Math.atan2(-az, ax);
    for (let k = 0; k < n; k += 1) {
      const [from, to, mid] = [k / n, (k + 1) / n, (k + 0.5) / n];
      const a: P2 = [mid - wide / long, mid - wide / top];
      const c: P2 = [mid + wide / long, mid + wide / top];
      tiles([from, from], a, 0, 1);
      tiles(c, [to, to], 0, 1);
      tiles(a, c, 0, below);
      tiles(a, c, above, 1);
      const [l0, l1, u0, u1] = [at(a, below), at(c, below), at(a, above), at(c, above)];
      const [w0, w1] = [V(u0.x, l0.y, u0.z), V(u1.x, l1.y, u1.z)];
      const flat = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ] as const;
      const lining = 0xd8d4ca;
      b.quad("concrete", [l0, l1, w1, w0], flat, lining);
      b.quad("concrete", [l0, w0, u0, u0], flat, lining, Array(4).fill(V(ax, 0, az)));
      b.quad("concrete", [l1, u1, u1, w1], flat, lining, Array(4).fill(V(-ax, 0, -az)));
      b.bar("plaster", l0, u0, 0.12, lining, 4);
      b.bar("plaster", l1, u1, 0.12, lining, 4);
      const height = u0.y - l0.y;
      b.quad("plain", [w0, w1, u1, u0], flat, lining);
      b.at((w0.x + w1.x) / 2, l0.y, (w0.z + w1.z) / 2, yaw, () => {
        casement(b, 0.04, wide * 2 - 0.08, height - 0.04, 1, 1, 0x1b2428);
        b.box("plaster", 0, height - 0.08, 0.1, wide * 2 + 0.3, 0.2, 0.4, { color: lining });
        b.box("plain", 0, 0, 1.05, 2.32, 0.21, 0.46, { color: 0x52623a, skip: "y" });
        for (const x of [-0.7, 0, 0.7]) shrub(b, x, 0.16, 1.05, 0.5, 0xb9c48e, i * 40 + k + x);
      });
    }
  });
}

/** The old post office: granite, giant columns, a strip of tiles under white upper floors. */
function fullertonHotel(b: City): void {
  b.district = "hero-fullerton";
  const survey = outward(outline("The Fullerton Hotel"));
  const [base, top] = [7, 24.6];
  const [axis, north, pitch, radius] = [-138.1, 17.6, 6.53, 0.68];
  const face = axis + radius;
  const ashlar = 0xadb0b3;
  const column = 0xe6e7e9;
  const shadow = 0x807f7d;
  const pale = 0xe6e8ea;
  // Keep the surveyed river and rear walls. Only the plinth follows the carriage porch.
  const walled = survey.flatMap<P2>((p) => {
    if (p[0] === -143.4 && p[1] === 120.4)
      return [
        [face, 128],
        [face, 5],
      ];
    return p[0] <= -149 && p[0] !== -150.2 ? [p] : [];
  });
  const ring = walled.flatMap<P2>((p) =>
    p[0] === face && p[1] === 128
      ? [p, [face, 90.1], ...survey.filter(([x]) => x > face), [face, 40]]
      : [p],
  );
  b.prism(ring, 0, base - 0.9);
  fronts(b, ring, 0, 1.1, 15, 400, 1.1, 0x9a9793);
  fronts(b, ring, 1.1, base - 0.9, 12, 5, 4.9, ashlar);
  band(b, grow(ring, 0.9), base - 0.9, base - 0.3, ashlar);
  const [first, last] = FULLERTON.fronts;
  const join = first.from + first.bay * first.bays + 0.5;
  const core = walled.flatMap<P2>((p) =>
    p[0] === face && p[1] === 128
      ? [
          p,
          [face, 120.6],
          [last.x - 3.8, 120.6],
          [last.x - 3.8, 90.1],
          [last.x, 90.1],
          [last.x, join],
          [first.x - 3.8, join],
          [first.x - 3.8, north],
          [face, north],
        ]
      : [p],
  );
  b.prism(core, base - 0.3, top);
  roomFront(b, 0, north, join, base, top);
  roomFront(b, 1, 90.1, 120.6, base, top);
  // Return the reveals from the straight wall behind the shafts to the
  // two surveyed room fronts, keeping the flight openings and sill perches clear.
  const wall = axis - 1.7;
  for (const [x, from, to] of [
    [first.x, north, join],
    [last.x, join, 115.5],
  ] as const) {
    b.at(wall, 0, 0, HALF, () => {
      const depth = wall - x;
      // Bring the stone forward over the shallow north rooms, clear of their existing trim.
      const out = x === first.x ? 0.37 : 0;
      const granite = 0x9196a3;
      const openings = SLEEPER_WINDOWS.filter((w) => w.x === x && w.z >= from && w.z < to).map(
        (w) => ({ x: -w.z, y: w.y + 0.44, w: 2.7, h: 1.86, depth: depth + out }),
      );
      if (out) b.face("concrete", V(-to, base - 0.3, 0), V(0, 0, out), V(0, 15.45, 0), granite);
      FULLERTON.floors.forEach((y, floor) => {
        const next = FULLERTON.floors[floor + 1] ?? 22.15;
        const bottom = floor ? y : base - 0.3;
        const opening = openings.find((o) => o.y >= bottom && o.y < next);
        if (opening) {
          const { x, y, w, h } = opening;
          for (const [a, c] of [
            [-to, x - w / 2],
            [x + w / 2, -from],
          ] as const)
            b.solid((a + c) / 2, bottom, -depth / 2, c - a, next - bottom, depth);
          b.solid(x, bottom, -depth / 2, w, y - bottom, depth);
          b.solid(x, y + h, -depth / 2, w, next - y - h, depth);
          // The reveal already covers the sill up to the face of the stone.
          b.box("concrete", x, y - 0.14, 0.2, 2.96, 0.14, 0.4, { color: 0x96938c, skip: "zY" });
          b.face("concrete", V(x - 1.48, y, 0.4), V(2.96, 0, 0), V(0, 0, out - 0.4), 0x96938c);
        } else b.solid(-(from + to) / 2, bottom, -depth / 2, to - from, next - bottom, depth);
      });
      for (const [bottom, top, sill, h] of [
        [base - 0.3, 15, 7.8, 6],
        [15, 22.15, 16.3, 5],
      ] as const) {
        const holes = openings.filter((o) => o.y >= bottom && o.y < top);
        for (let k = 0; k < 15; k += 1) {
          const mid = north + (k + 0.5) * pitch;
          if (mid < from || mid > to || holes.some((o) => Math.abs(o.x + mid) < pitch / 2))
            continue;
          const at = -Math.max(from + 1.45, mid - 0.55);
          const reveal = out ? 0.4 : 0.63;
          holes.push({ x: at, y: sill, w: 2.2, h, depth: reveal });
          b.at(at, sill, out - reveal - 0.04, 0, () => {
            casement(b, -0.04, 2.28, h + 0.08, 1, h === 6 ? 4 : 3, 0x171b1e);
            for (const side of [-1, 1])
              b.box("plaster", side * 0.51, 0.16, 0.14, 0.12, h - 0.32, 0.2, {
                color: 0xe4e2da,
                skip: "zyY",
              });
            b.box("concrete", 0, -0.22, reveal + 0.16, 2.54, 0.18, 0.58, {
              color: pale,
              skip: "z",
            });
            if (h === 6)
              b.box("concrete", 0, h + 0.22, reveal + 0.17, 2.36, 1.2, 0.5, {
                color: ashlar,
                skip: "z",
              });
          });
        }
        b.wall("concrete", -to, -from, bottom, top, out, holes, granite);
      }
    });
  }
  // The low rail clears even the ground-floor flight openings.
  b.box("concrete", axis, 7.18, (north + 115.5) / 2, 0.48, 0.16, 115.5 - north, { color: pale });
  for (let k = 0; k < 15; k += 1)
    for (let j = 2; j <= 10; j += 1)
      b.box("plaster", axis, base - 0.3, north + (k + j / 12) * pitch, 0.22, 0.48, 0.16, {
        color: pale,
        skip: "yY",
      });
  // Carry the cornice out over the projecting capitals.
  b.box("concrete", axis + 1.23, 22.15, 66.55, 0.36, 0.41, 100, { color: 0xaaaeb6, skip: "x" });
  for (let k = 0; k <= 15; k += 1) {
    const z = k === 15 ? 115.5 : north + k * pitch;
    const end = k === 0 || k === 15;
    const shaft = end ? axis : axis + 0.32;
    if (end) {
      b.box("concrete", axis, base - 0.3, z, 1.64, 15.1, 1.36, { color: column });
      b.solid(axis, base - 0.3, z, 1.64, 15.45, 1.36);
    } else {
      b.lathe(
        "concrete",
        shaft,
        z,
        [
          [0.96, base - 0.3],
          [0.96, base],
          [0.87, base + 0.3],
          [0.75, base + 0.3],
        ],
        18,
        column,
      );
      skin(
        b,
        "concrete",
        (u, v) => {
          const a = u * TAU;
          const r = mix(0.81, 0.74, v) + 0.024 * Math.cos(18 * a);
          return V(shaft + Math.sin(a) * r, mix(base + 0.3, 21.05, v), z + Math.cos(a) * r);
        },
        72,
        1,
        { color: column },
      );
      b.lathe(
        "concrete",
        shaft,
        z,
        [
          [0.68, 21.05],
          [0.83, 21.05],
          [0.83, 21.28],
          [0.74, 21.33],
          [0.92, 21.8],
        ],
        18,
        column,
      );
      // Preserve the flight path to the third sleeper beside this line of columns.
      b.pillar(axis, base - 0.3, z, radius * 1.05, 15.45);
    }
    // Twin globes on a bracket at the wall, beside each window.
    if (k < 15) {
      const [x, light, mid] = [wall + 0.9, 18.8, z + 3];
      b.box("metal", x - 0.35, light - 0.3, mid, 0.7, 0.07, 0.07, { color: SHADED });
      b.box("metal", x, light - 0.3, mid, 0.07, 0.07, 1.16, { color: SHADED });
      for (const s of [-1, 1]) b.ball("plain", x, light, mid + s * 0.55, 0.22, 0xf1efe7, 1, 8);
    }
    b.box("concrete", shaft, 21.8, z, 1.9, 0.35, 1.9, { color: column, skip: "Y" });
    b.bar("concrete", V(axis + 1, 23.22, z), V(axis + 1.14, 23.22, z), 0.45, pale, 12);
    b.box("concrete", axis + 1.58, 24.63, z, 0.42, 0.48, 0.36, { color: pale });
  }
  front(b, [face, north], [face, 5], base - 0.3, top, BLANK, 2, 1, ashlar);
  front(b, [first.x, north], [face, north], base - 0.3, top, BLANK, 2, 1, ashlar);
  b.at(face, 0, 11.3, HALF, () => {
    for (const y of FULLERTON.floors) casement(b, y + 0.6, 2.1, 1.9, 3, 2);
  });
  // The final room bay lies inside the south pier. Return the stone to the real windows.
  const recess = last.from + (last.bays - 0.5) * last.bay;
  b.at(face, 0, recess, HALF, () => {
    const depth = face - last.x;
    const [left, right] = [recess - 128, recess - 115.5];
    FULLERTON.floors.forEach((y, i) => {
      const next = FULLERTON.floors[i + 1] ?? top;
      b.wall(
        "concrete",
        left,
        right,
        i === 0 ? base - 0.3 : y,
        next,
        0,
        [{ x: 0, y: y + 0.4, w: 3, h: 2.15, depth }],
        ashlar,
      );
      b.solid(0, y - 0.3, -depth / 2, 3, 0.7, depth);
      b.solid(0, y + 2.55, -depth / 2, 3, next - y - 2.55, depth);
    });
    for (const [a, c] of [
      [left, -1.5],
      [1.5, right],
    ] as const)
      b.solid((a + c) / 2, base - 0.3, -depth / 2, c - a, top - base + 0.3, depth);
    b.face("concrete", V(right, base - 0.3, 0), V(0, 0, -depth), V(0, top - base + 0.3, 0), ashlar);
  });
  /** Calls `draw` at every bay of a ring in its own frame: +Z looks out. */
  const bays = (
    r: Outline,
    wide: number,
    y: number,
    draw: (seed: number, span: number) => void,
  ): void =>
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length] as P2;
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = Math.floor(length / wide + 0.2);
      for (let k = 0; k < n; k += 1) {
        const t = (k + 0.5) / n;
        const yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
        b.at(mix(p[0], q[0], t), y, mix(p[1], q[1], t), yaw, () => draw(i * 40 + k, length / n));
      }
    });
  const windows = (): void => {
    for (const y of [8, 16.2]) {
      casement(b, y, 3, 5, 3, 4, 0x41494e);
      b.box("plaster", 0, y - 0.18, 0.18, 3.32, 0.18, 0.44, { color: 0xe4e2da, skip: "z" });
      front(b, [-1.46, 0.12], [1.46, 0.12], y - 1, y - 0.18, FRET, 0.72, 0.82, pale);
    }
    b.box("concrete", 0, 13.28, 0.14, 3.12, 1.84, 0.36, { color: STONE, skip: "z" });
  };
  walled.forEach((p, i) => {
    const q = walled[(i + 1) % walled.length] as P2;
    if (p[0] === face && q[0] === face) return;
    const end = p[0] === face || q[0] === face;
    front(b, p, q, base - 0.3, top, BLANK, 2, 1, end ? ashlar : shadow);
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long < 5) return;
    if (long > 9 && !end) colonnade(b, p, q, base - 0.3, 22.15, 1.35, 6.2, 0.72, column);
    const n = Math.max(1, Math.round(long / 6.2));
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n;
      b.at(
        mix(p[0], q[0], t),
        0,
        mix(p[1], q[1], t),
        Math.atan2(p[1] - q[1], q[0] - p[0]),
        windows,
      );
    }
  });
  // The straight entablature covers the full width of the capitals.
  const beam: Outline = walled.map(([x, z]) => [x === face ? axis - 0.85 : x, z]);
  const frieze = 0xc3c8d0;
  band(b, grow(beam, 1.9), 22.15, 24.24, frieze);
  band(b, grow(beam, 2.21), 22.32, 22.59, frieze, false);
  band(b, grow(beam, 2.2), 23.86, 24.2, 0x797876, false);
  band(b, grow(beam, 2.35), 24.24, 25.15, pale);
  band(b, grow(beam, 2.5), 25.15, 25.4, 0x85817e);
  for (const z of [11.3, 121.75])
    b.at(axis + 1.05, 0, z, HALF, () => casement(b, 22.88, 2.1, 0.8, 2, 1));
  const plan = outward([
    [-200, 56],
    [-175, 9.5],
    [-169, 7],
    [-152.5, 7.5],
    [-141.7, 5],
    [-141.7, 128],
    [-150.5, 131],
    [-169, 134],
    [-176, 130],
    [-199.5, 80],
  ]);
  const snow = 0xfffdf9;
  fronts(b, plan, 25.4, 27, SLOTS, 2.6, 1.6, 0xc8cacc);
  band(b, grow(plan, 0.15), 27, 28.15, snow);
  b.prism(plan, 25.4, 27);
  // Open balusters along the bay, with the existing fretwork on the other elevations.
  const parapet = grow(plan, 0.2);
  parapet.forEach((p, i) => {
    const q = parapet[(i + 1) % parapet.length] as P2;
    if (p[0] === q[0]) return;
    front(b, p, q, 28.15, 29.12, FRET, 0.85, 1, snow);
    const j = (i + 1) % plan.length;
    front(b, plan[j] as P2, plan[i] as P2, 28.15, 29.12, FRET, 0.85, 1, 0xb9b6b2);
    const dx = q[0] - p[0];
    const dz = q[1] - p[1];
    b.box("plaster", (p[0] + q[0]) / 2, 29.12, (p[1] + q[1]) / 2, Math.hypot(dx, dz), 0.18, 0.52, {
      color: snow,
      yaw: Math.atan2(-dz, dx),
    });
  });
  b.box("plaster", -141.58, 28.15, 66.25, 0.28, 0.19, 97.5, { color: snow });
  const panel = 97.5 / 57;
  for (let k = 0; k <= 57; k += 1) {
    const z = 17.5 + k * panel;
    b.box("plaster", -141.58, 28.34, z, 0.22, 0.78, 0.18, { color: snow, skip: "yY" });
    if (k === 57) break;
    for (const s of [-1, 1]) {
      const x = -141.58 + s * 0.035;
      b.bar(
        "plaster",
        V(x, 28.73 - s * 0.38, z),
        V(x, 28.73 + s * 0.38, z + panel),
        0.105,
        snow,
        4,
      );
    }
  }
  b.box("plaster", -141.58, 29.12, 66.25, 0.5, 0.18, 97.5, { color: snow });
  b.solid(-141.58, 28.15, 66.25, 0.3, 1.15, 97.5);

  // The long roof slope keeps its bay centres all the way up to the ridge.
  // Only the narrow shoulders behind the corner blocks extend beyond it.
  const south = north + 15 * pitch;
  const roof = (t: number): Outline =>
    inset(plan, mix(3.5, 10, t)).flatMap<P2>((p, i) => {
      if (plan[i]?.[0] !== -141.7) return [p];
      const x = mix(-141.5, -146, t);
      const back = mix(-145.6, -148.2, t);
      return p[1] > 66
        ? [
            [back, mix(121.8, 125, t)],
            [back, south],
            [x, south],
          ]
        : [
            [x, north],
            [back, north],
            [back, mix(11.2, 5, t)],
          ];
    });
  const eaves = roof(0);
  const ridge = roof(1);
  const attic = inset(eaves, 1.1).map(
    ([x, z], i): P2 => (eaves[i]?.[0] === -141.5 ? [-142.78, z > 66 ? south : north] : [x, z]),
  );
  // The bay wall sits 1.2 m behind the rail, under the full depth of the eave.
  attic.forEach((p, i) => {
    const q = attic[(i + 1) % attic.length] as P2;
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const n = Math.floor(length / pitch + 0.2);
    const holes = Array.from({ length: n }, (_, k) => ({
      x: ((k + 0.5) * length) / n,
      y: 29.1,
      w: 2.28,
      h: 2.6,
      depth: 0.46,
    }));
    b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
      b.wall("plain", 0, length, 28.15, 32.65, 0, holes, 0x8c9198);
      for (const h of holes) {
        b.at(h.x, h.y, -h.depth - 0.04, 0, () => {
          casement(b, -0.04, h.w + 0.08, h.h + 0.08, 3, 1, 0x38414a);
          b.face("plaster", V(-0.98, 1.84, 0.12), V(1.96, 0, 0), V(0, 0.12, 0), snow);
        });
        if (h.x > length / n)
          b.box("concrete", h.x - length / (2 * n), 29.45, 0.16, 0.78, 0.94, 0.4, {
            color: 0xa4b2c2,
            skip: "z",
          });
      }
    });
  });
  band(b, grow(attic, 0.75), 32.23, 32.61, 0x535865, false);
  band(b, eaves, 32.65, 33, ashlar);
  b.prism(attic, 28.15, 32.65);
  tiledWindows(b, [eaves, 33, ridge, 37.4], pitch, TILE);
  for (let k = 0; k < 4; k += 1) b.prism(roof((k + 0.5) / 4), 33 + k * 1.1, 34.1 + k * 1.1);
  band(b, grow(ridge, 0.25), 37.4, 37.6, PALE);
  // The white storeys above, with glass doors between flat piers and flowers before each.
  const white: Outline = inset(plan, 10.4).map(([x, z], i) =>
    plan[i]?.[0] === -141.7 ? [-146, z > 66 ? south : north] : [x, z],
  );
  fronts(b, white, 37.6, 41.4, BLANK, pitch, 3.8, snow);
  band(b, grow(white, 0.55), 41.4, 41.8, snow);
  fronts(b, grow(white, 0.1), 41.8, 43.4, SLOTS, 3.1, 1.6, snow);
  band(b, grow(white, 0.35), 43.4, 45.6, snow);
  b.prism(white, 37.6, 45.6);
  bays(white, pitch, 37.6, (seed, span) => {
    const width = Math.min(5, span - 1.4);
    for (const k of [-1, 0, 1])
      b.at((k * width) / 3, 0, 0, 0, () =>
        casement(b, 0.18, width / 3 - 0.04, 2.4, 2, 1, 0x697985),
      );
    casement(b, 2.62, width, 0.9, 9, 1, 0x697985);
    b.box("plaster", span / 2, 0, 0.16, 1.2, 3.8, 0.56, { color: snow, skip: "yYz" });
    b.box("plaster", span / 2, 3.5, 0.24, 1.5, 0.26, 0.64, { color: snow, skip: "z" });
    b.box("concrete", 0, 0, 0.46, 4.3, 0.28, 0.85, { color: 0xa0635b });
    for (let k = 0; k < 7; k += 1) {
      const x = (k - 3) * 0.6;
      shrub(b, x, 0.24, 0.53, 0.6, 0xd2d8a8, seed + k);
      blossoms(b, x, 0.32, 0.53, 0.62, 0xc17370, seed + k * 3, 14, 0.085);
    }
  });
  // The corner towers and the lower, three-window blocks are mirrored about z = 66.55.
  for (const side of [-1, 1]) {
    const low = 66.55 + side * 52.75;
    const granite = 0x969ba3;
    b.box("concrete", -145.4, 26.9, low, 7.84, 5.7, 8.64, { color: SHADED, skip: "yY" });
    for (let k = 0; k < 10; k += 1)
      b.box("concrete", -145.4, 26.94 + k * 0.57, low, 8, 0.51, 8.8, { color: granite });
    b.box("concrete", -145.4, 26.5, low, 8.6, 0.4, 9.4, { color: granite });
    b.box("concrete", -145.4, 31.2, low, 8.7, 0.25, 9.5, { color: pale });
    b.at(-141.4, 0, low, HALF, () => {
      for (const k of [-1, 0, 1])
        b.at(2.32 * k, 0, 0, 0, () => {
          casement(b, 28.24, 1.7, 2.04, 2, 2, 0x535a5e);
          for (const s of [-1, 1])
            b.box("concrete", s * 0.93, 28.24, 0.15, 0.2, 2.04, 0.38, { color: pale, skip: "zyY" });
          for (const y of [28.02, 30.28])
            b.box("concrete", 0, y, 0.21, 2.2, 0.22, 0.5, { color: pale, skip: "z" });
        });
      for (let k = -4; k <= 4; k += 1)
        b.box("concrete", k, 32.08, 0.22, 0.32, 0.52, 0.54, { color: pale, skip: "zY" });
      gable(b, 0, -0.22, HALF, 1.6, 5.2, 33.32, 0.96, pale, granite, false, "plain");
    });
    b.box("concrete", -145.4, 32.6, low, 9, 0.4, 9.8, { color: granite, skip: "Y" });
    b.box("concrete", -145.4, 33, low, 9.3, 0.32, 10.1, { color: pale });
    b.solid(-145.4, 26.5, low, 8, 6.82, 8.8);
    // A shallow stone hip, inset from the cornice. The shared hipped roof uses clay tiles.
    b.at(-145.4, 33.32, low, 0, () => {
      for (const s of [-1, 1]) {
        const a = V(s * 3.6, 0, 4);
        const c = V(s * 3.6, 0, -4);
        const peak = V(0, 1.1, s * 0.4);
        b.poly("plain", [a, c, V(0, 1.1, -0.4), V(0, 1.1, 0.4)], ashlar);
        b.poly("plain", [V(-3.6, 0, s * 4), V(3.6, 0, s * 4), peak], ashlar);
      }
      for (let k = 0; k < 4; k += 1) b.solid(0, k * 0.275, 0, 6.3 - k * 1.8, 0.275, 7.1 - k * 1.8);
    });

    const z = 66.55 + side * 60.95;
    b.at(-147.75, 0, z, 0, () => {
      const shaft: Outline = [
        [-3.75, -3.8],
        [-3.75, 3.8],
        [3.75, 3.8],
        [3.75, -3.8],
      ];
      b.prism(shaft, 26.5, 35);
      band(b, grow(shaft, 0.8), 35, 35.32, granite);
      b.solid(0, 35.32, 0, 7, 4.88, 7);
      for (let i = 0; i < 4; i += 1)
        b.at(0, 0, 0, i * HALF, () => {
          const [w, d] = i % 2 ? [3.8, 3.75] : [3.75, 3.8];
          // The inward face abuts the low block up to its cornice.
          const inside = i === (side < 0 ? 0 : 2);
          front(b, [-w, d], [w, d], 26.5, 35, inside ? TALL : BLANK, 7.5, 8.5, granite);
          if (!inside)
            b.at(0, 0, d, 0, () => {
              for (const s of [-1, 1]) {
                b.box("concrete", s * (w - 0.45), 26.5, 0.075, 0.9, 8.5, 0.15, {
                  color: granite,
                  skip: "yYz",
                });
                b.box("plaster", s * 1.4, 26.7, 0.06, 0.2, 1.5, 0.2, { color: snow, skip: "z" });
                b.box("plaster", 0, 27.35 + s * 0.65, 0.1, 2.6, 0.2, 0.2, {
                  color: snow,
                  skip: "xzX",
                });
                const out = 0.13 + s * 0.04;
                b.bar(
                  "plaster",
                  V(-1.32, 27.45 - s * 0.56, out),
                  V(1.32, 27.45 + s * 0.56, out),
                  0.14,
                  snow,
                  4,
                );
              }
              casement(b, 29, 1.5, 4.6, 3, 5);
            });

          // Three progressively steeper slopes from the drip edge to the lantern.
          for (const [a, y0, c, y1] of [
            [1, 35.32, 0.46, 35.55],
            [0.46, 35.55, 0.15, 36.2],
            [0.15, 36.2, 0, 37.5],
          ] as const) {
            const [x0, z0] = [mix(3, w + 0.8, a), mix(3, d + 0.8, a)];
            const [x1, z1] = [mix(3, w + 0.8, c), mix(3, d + 0.8, c)];
            b.quad(
              "plain",
              [V(-x0, y0, z0), V(x0, y0, z0), V(x1, y1, z1), V(-x1, y1, z1)],
              [],
              granite,
            );
          }
          const holes = [-1.25, 0, 1.25].map((x) => ({
            x: i === 1 ? x - side * 0.65 : x,
            y: 38.4,
            w: 0.75,
            h: 0.75,
            depth: 0.34,
          }));
          if (i === 1) {
            holes.push({ x: side * 2, y: 37.5, w: 1.05, h: 2.1, depth: 0.34 });
            b.face("plain", V(side * 2 - 0.525, 37.5, 2.66), V(1.05, 0, 0), V(0, 2.1, 0), 0x303437);
          }
          b.wall("concrete", -3, 3, 37.5, 40.2, 3, holes, granite);
          for (const { x, h, w } of holes) {
            if (h !== w) continue;
            for (const s of [-1, 1])
              b.bar(
                "plaster",
                V(x - 0.38, 38.775 - s * 0.38, 2.94),
                V(x + 0.38, 38.775 + s * 0.38, 2.94),
                0.065,
                snow,
                4,
              );
          }
        });
      b.box("plain", 0, 40.2, 0, 8.4, 0.25, 8.4, { color: granite, skip: "Y" });
      b.solid(0, 40.2, 0, 8.4, 0.25, 8.4);
      gable(b, 0, 0, 0, 8.4, 8.4, 40.45, 0.92, granite, granite, false, "plain");
    });
  }
  // The river front ends in two square blocks, each stepped back once under a low hipped cap.
  for (const [x, z, yaw] of [
    [-169.9, 12.6, Math.atan2(-0.75, -0.66)],
    [-195.4, 54.1, Math.atan2(-0.84, -0.54)],
  ] as const)
    b.at(x, 28.15, z, yaw, () => {
      b.box("concrete", 0, 0, 0, 9.6, 5, 9.4, { color: ashlar });
      b.box("concrete", 0, 5, 0, 10.6, 0.45, 10.4, { color: pale });
      b.box("concrete", 0, 5.45, -0.8, 7.4, 3.6, 7, { color: ashlar });
      b.box("concrete", 0, 9.05, -0.8, 8.4, 0.35, 8, { color: pale });
      b.lathe(
        "concrete",
        0,
        -0.8,
        [
          [5.2, 9.4],
          [0.05, 10.3],
        ],
        4,
        ashlar,
      );
      for (const k of [-1, 0, 1])
        for (const [y, out] of [
          [2.6, 4.72],
          [7.2, 2.72],
        ] as const)
          b.panel("windows", k * 1.5, y, out, 0.95, 1.4, windowCell(k + 7), { color: 0xa9b0ae });
      b.solid(0, 0, 0, 9.4, 9.4, 9.4);
    });
  // Square lantern south of the terrace, with pierced lights just below the cornice.
  b.at(-155.2, 45.6, 77.9, 0, () => {
    b.solid(0, 0, 0, 7.6, 10.2, 7.6);
    for (let i = 0; i < 4; i += 1)
      b.at(0, 0, 0, i * HALF, () => {
        for (const [bottom, top, y, h, spacing] of [
          [0, 3.1, 0.4, 1.85, 1.05],
          [3.1, 6.2, 3.55, 1.8, 0.9],
          [6.2, 9.6, 6.9, 1.5, 1.2],
        ] as const) {
          const holes = [-1, 0, 1].map((k) => ({
            x: k * spacing,
            y,
            w: y > 6 ? 0.94 : 0.62,
            h,
            depth: 0.36,
          }));
          b.wall("plaster", -3.8, 3.8, bottom, top, 3.8, holes, snow);
          for (const { x, w } of holes) {
            b.face("gloss", V(x - w / 2, y, 3.44), V(w, 0, 0), V(0, h, 0), 0x363638);
            if (y > 6)
              for (const s of [-1, 1])
                b.bar(
                  "plaster",
                  V(x - s * 0.47, y, 3.65 + s * 0.05),
                  V(x + s * 0.47, y + h, 3.65 + s * 0.05),
                  0.06,
                  snow,
                  4,
                );
          }
        }
        for (const x of [-3.38, 3.38])
          b.box("plaster", x, 0, 3.96, 0.7, 9.6, 0.4, { color: snow, skip: "zyY" });
      });
    b.box("concrete", 0, 2.9, 0, 8.5, 0.24, 8.5, { color: snow });
    b.box("concrete", 0, 9, 0, 8.6, 0.23, 8.6, { color: snow });
    b.box("concrete", 0, 9.6, 0, 9, 0.6, 9, { color: snow });
  });

  // The two glass storeys bow out towards the bay over the hotel lettering.
  const lookout = outward([
    [-159.2, 58.4],
    [-159.2, 72.4],
    ...Array.from({ length: 13 }, (_, i): P2 => {
      const a = (i * Math.PI) / 12;
      return [-154.2 + 7 * Math.sin(a), 65.4 + 7 * Math.cos(a)];
    }),
  ]);
  fronts(b, lookout, 45.6, 51, PANES, 1.8, 2.7, snow);
  b.prism(lookout, 45.6, 51);
  const slab = grow(lookout, 1.08);
  const edge = grow(lookout, 0.92);
  for (const y of [45.88, 48.46, 51.32]) {
    band(b, slab, y - 0.32, y, snow);
    const loop = [...edge, edge[0] as P2];
    if (y > 51) {
      rail(b, loop, y, snow);
      b.district = "hero-fullerton";
    } else {
      for (const h of [0.46, 0.92])
        b.tube(
          "steel",
          loop.map(([x, z]) => V(x, y + h, z)),
          0.04,
          4,
          snow,
        );
      const at = around(edge);
      for (let k = 0; k < 24; k += 1) {
        const [x, z] = at(k / 24);
        b.box("steel", x, y, z, 0.06, 0.92, 0.06, { color: snow, skip: "yY" });
      }
    }
    for (let i = 0; i <= 16; i += 1) {
      const a = (i * Math.PI) / 16;
      const x = -154.2 + 7.56 * Math.sin(a);
      const z = 65.4 + 7.56 * Math.cos(a);
      if (y < 51 && i % 4 !== 0) continue;
      shrub(b, x, y, z, 0.8, 0x88945c, i + y);
      if (y > 51) blossoms(b, x, y + 0.08, z, 0.8, 0xc55371, i, 10, 0.09);
    }
  }
  // A single tensioned sheet. The higher outer tips share a low saddle with the broad middle peak.
  for (const flip of [false, true])
    skin(
      b,
      "plaster",
      (u, v) => {
        const dz = 16 * u - 8;
        const t = 2 * v - 1;
        const x = -154.2 + t * (t < 0 ? 6.5 : Math.sqrt(8.5 ** 2 - dz ** 2));
        const middle = 1.6 - 0.28 * Math.abs(dz);
        const tip = 2.2 * Math.max(0, 1 - Math.abs(Math.abs(dz) - 5) / 3) ** 2;
        const y = 53 + Math.max(middle, tip) * (1 - Math.abs(t)) ** 1.6;
        return V(x, flip ? y - 0.06 : y, 65.4 + dz);
      },
      32,
      8,
      { color: flip ? snow : 0xf4f2ec, flip },
    );
  for (const [i, [x, z]] of grow(lookout, 0.65).entries())
    if (i < 2 || i % 2 === 0) b.bar("metal", V(x, 51.32, z), V(x, 53.04, z), 0.055, snow, 5);
  b.prism(slab, 52.94, 53.25);
  for (const z of [60.4, 65.4, 70.4]) {
    const high = z === 65.4 ? 54.6 : 55.2;
    b.solid(-154.2, 53.25, z, 5, 0.6, 3.6);
    b.solid(-154.2, 53.85, z, 1, high - 53.85, 0.8);
  }
  b.perch("fullerton-tower", -154.2, 55.2, 60.4, HALF, "Lookout on the Fullerton's roof");
  b.perch("fullerton-ledge", -139, base - 0.3, 27.4, HALF);
}
/** One granite front whose windows are real holes; behind six of them are the sleepers' rooms. */
function roomFront(b: City, which: 0 | 1, z0: number, z1: number, base: number, top: number): void {
  const f = FULLERTON.fronts[which];
  b.at(f.x, 0, f.from, HALF, () => {
    const [x0, x1] = [f.from - z1, f.from - z0];
    b.wall("concrete", x0, x1, base - 0.3, base, 0, [], 0x8d8a82);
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
        0x8d8a82,
      );
      bays.forEach((x, bay) => {
        b.box("concrete", x, y + 2.1, 0.06, 2.6, 0.1, 0.16, {
          color: 0x96938c,
        });
        for (const s of [-1, 1])
          b.box("concrete", x + s * 1.25, y + 0.6, 0.05, 0.1, 1.5, 0.12, {
            color: 0x96938c,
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
            { color: 0x7d868a },
          );
        b.box("metal", x, y + 0.6, -0.09, 0.12, 1.5, 0.08, { color: 0xe8e6df });
        b.box("metal", x, y + 1.62, -0.05, 2.4, 0.12, 0.08, {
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

/** A smooth line through points (x, y) in the order of x. */
function through(points: readonly P2[]): (x: number) => number {
  return (x) => {
    const before = points.filter((p) => p[0] <= x).length - 1;
    const i = Math.max(0, Math.min(points.length - 2, before));
    const [p, q] = [points[i], points[i + 1]] as [P2, P2];
    const slope = (k: number): number => {
      const [a, c] = [points[Math.max(0, k - 1)], points[Math.min(points.length - 1, k + 1)]] as [
        P2,
        P2,
      ];
      return (c[1] - a[1]) / (c[0] - a[0]);
    };
    const long = q[0] - p[0];
    const t = Math.max(0, Math.min(1, (x - p[0]) / long));
    const [t2, t3] = [t * t, t * t * t];
    return (
      p[1] * (2 * t3 - 3 * t2 + 1) +
      q[1] * (3 * t2 - 2 * t3) +
      long * (slope(i) * (t3 - 2 * t2 + t) + slope(i + 1) * (t3 - t2))
    );
  };
}
/** Tall glass halls on the promenade. The roof is one long sheet of metal, high over the Merlion's end,
 * down to the first floor in the middle and up again; a terrace under a thin canopy lies in its dip.
 * All heights are measured from a photograph taken across the bay. */
function oneFullerton(b: City): void {
  b.district = "hero-one-fullerton";
  const ring = outward(outline("One Fullerton"));
  fronts(b, ring, 0, 4.4, SMOKE, 4, 4.4, 0x1c1a19, true);
  band(b, grow(ring, 1.6), 4.4, 4.75, 0xd8d9d4, false);
  b.prism(ring, 0, 6);
  // Local +X runs south along the promenade, -Z looks over the bay.
  const [cx, cz, sin, cos] = [-60.8, 118, -0.9425, -0.3342];
  const edge = through([
    [-90, 14.2],
    [-80, 14.7],
    [-73, 14.2],
    [-60, 13.5],
    [-47, 11.6],
    [-41, 10.6],
    [-33, 9.6],
    [-22, 9],
    [-12, 9.3],
    [-3, 10.7],
    [10, 12.8],
    [27, 15.2],
    [45, 15.8],
    [60, 14.2],
    [90, 8.6],
  ]);
  const roof = (x: number, z: number): number =>
    edge(x) +
    0.65 * (z / 17) ** 2 +
    0.9 * ease(Math.max(0, Math.min(1, (x + 40) / 50))) * ((z + 15) / 30) +
    (x < 0 ? mix(2.2, 0.5, ease(Math.max(0, Math.min(1, (x + 88) / 55)))) : 0.7) *
      (1 - (z / 17) ** 2);
  const half = (x: number): number =>
    17 * Math.sqrt(Math.max(0.03, 1 - Math.max(0, (-74 - x) / 15.5, (x - 74) / 14.5) ** 2));
  b.at(cx, 0, cz, Math.atan2(sin, cos), () => {
    const sheet = (x0: number, x1: number, z1: number): void => {
      const at = (u: number, v: number, lift: number): Vector3 => {
        const x = mix(x0, x1, u);
        const w = half(x);
        const z = mix(Math.min(z1, w), -w, v);
        return V(x, roof(x, z) + lift, z);
      };
      const n = Math.round((x1 - x0) / 1.2);
      const across = z1 < 0 ? 2 : 8;
      skin(b, "plain", (u, v) => at(u, v, 0.6), n, across, { color: 0x91959f });
      // Fold each join up along the same curve as the sheet.
      for (let k = 0; k < n; k++)
        skin(
          b,
          "plain",
          (u, v) => at((k + u * 0.04) / n, v, 0.7 - Math.abs(u - 0.5) * 0.22),
          2,
          across,
          { color: 0x868d96 },
        );
      skin(b, "metal", (u, v) => at(u, v, 0), n, across, { color: 0x4a4e50, flip: true });
      for (const v of [0, 1]) {
        skin(b, "plain", (u, k) => at(u, v, k * 0.33), n, 1, { color: 0x47525b, flip: v === 1 });
        skin(b, "plaster", (u, k) => at(u, v, 0.33 + k * 0.27), n, 1, {
          color: 0xd2dee7,
          flip: v === 1,
        });
      }
    };
    sheet(-89.3, -58, 40);
    sheet(-58, 0, -9);
    sheet(0, 88, 40);
    // The glass leans out from the first floor to the roof, in panes between level bars.
    const line = ring.map(([x, z]): P2 => {
      const [dx, dz] = [x - cx, z - cz];
      return [dx * cos - dz * sin, dx * sin + dz * cos];
    });
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length] as P2;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const out = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long] as const;
      const n = Math.max(1, Math.round(long / 4));
      for (let k = 0; k < n; k += 1) {
        const [a, c] = [k / n, (k + 1) / n].map(
          (t): P2 => [mix(p[0], q[0], t), mix(p[1], q[1], t)],
        ) as [P2, P2];
        const dip = (x: P2): boolean => x[0] > -58 && x[0] < 0 && x[1] > -8;
        const high = (x: P2): number => (dip(x) ? 12.2 : roof(x[0], x[1]) - 0.02);
        const lean = (x: P2, y: number): Vector3 =>
          V(x[0] + out[0] * (y - 4.7) * 0.07, y, x[1] + out[1] * (y - 4.7) * 0.07);
        const [ha, hc] = [high(a), high(c)];
        const rows = Math.max(1, Math.floor((Math.min(ha, hc) - 4.7) / 1.25));
        const flat = 4.7 + rows * 1.25;
        skin(
          b,
          "facade",
          (u, v) => lean([mix(a[0], c[0], u), mix(a[1], c[1], u)], mix(4.7, flat, v)),
          1,
          1,
          { color: 0x66757a, front: [HALL, 2, rows] },
        );
        b.quad(
          "gloss",
          [lean(a, flat), lean(c, flat), lean(c, hc), lean(a, ha)],
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ],
          0x24383c,
          Array.from({ length: 4 }, () => V(out[0], 0, out[1])),
        );
        for (const y of [4.75, 9.1])
          if (Math.min(ha, hc) > y + 0.8)
            skin(
              b,
              "gloss",
              (u, v) => {
                const g = lean([mix(a[0], c[0], u), mix(a[1], c[1], u)], y + v * 0.8);
                return g.add(V(out[0] * 0.04, 0, out[1] * 0.04));
              },
              1,
              1,
              { color: 0x304d62 },
            );
        b.bar("metal", lean(a, 4.7), lean(a, ha), 0.075, 0x97a9ba, 5);
      }
    });
    // Black awnings over the tables of the restaurants on the walk.
    line.forEach((p, i) => {
      const q = line[(i + 1) % line.length] as P2;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const out = [-(q[1] - p[1]) / long, (q[0] - p[0]) / long] as const;
      if (out[1] > -0.7 || long < 5) return;
      const n = Math.max(1, Math.round(long / 9));
      for (let k = 0; k < n; k += 1) {
        const at = (t: number, off: number, y: number): Vector3 =>
          V(
            mix(p[0], q[0], (k + t) / n) + out[0] * off,
            y,
            mix(p[1], q[1], (k + t) / n) + out[1] * off,
          );
        for (const flip of [false, true])
          skin(
            b,
            "concrete",
            (u, v) => at(mix(0.1, 0.9, u), mix(3.6, 0, v), mix(2.7, 4.1, v)),
            1,
            1,
            {
              color: 0x100f11,
              flip,
            },
          );
        for (const t of [0.12, 0.88])
          b.bar("metal", at(t, 3.5, 0), at(t, 3.5, 2.7), 0.05, 0x2b2b2d, 5);
      }
    });
    // The terrace in the dip, with a recessed glass storey under the white canopy.
    b.box("plain", -29, 13.1, 3, 58.3, 0.3, 23.9, { color: 0xb6c2cf });
    b.face("gloss", V(0, 8.3, -8.8), V(-58, 0, 0), V(0, 4.8, 0), 0x457189);
    for (let i = 0; i <= 40; i++)
      b.face("plain", V(-i * 1.45 + 0.035, 8.3, -8.86), V(-0.07, 0, 0), V(0, 4.8, 0), 0x697f85);
    for (const y of [9.9, 11.5])
      b.face("plain", V(0, y, -8.92), V(-58, 0, 0), V(0, 0.1, 0), 0xd3dcdb);
    front(b, [0, 14.6], [0, -8.8], 8.3, 13.1, HALL, 1.45, 1.6, 0x9cc3c9);
    front(b, [-58, -8.8], [-58, 14.6], 12, 13.1, HALL, 1.45, 1.25, 0x9cc3c9);
    const canopy = Array.from({ length: 40 }, (_, i): P2 => {
      const a = (i * TAU) / 40;
      return [-30 + 40 * Math.sin(a), 11 * Math.cos(a)];
    });
    band(b, canopy, 17.1, 17.36, 0xd2dce8);
    for (let x = -56; x <= -4; x += 4) {
      b.bar("plain", V(x, 13.35, -7.6), V(x, 17.15, -7.6), 0.1, 0xf2f1ea, 6);
      b.pillar(x, 13.4, -7.6, 0.1, 3.7);
    }
    const upper = outward([
      [-55, -1],
      [-4, -1],
      [-4, 6],
      [-55, 6],
    ]);
    fronts(b, upper, 13.4, 17.1, HALL, 1.8, 1.85, 0x61747a);
    b.prism(upper, 13.4, 17.1);
    for (let k = 0; k < 22; k++) {
      const x = -54 + k * 2.4;
      shrub(b, x, 13.4, -2.6, 0.9 + rand(k, 3) * 0.7, 0x9aab72, k);
      if (k % 4 === 1) {
        b.bar("palmBark", V(x, 13.35, -3), V(x + 0.3, 15.5, -3), 0.08, 0xbfa98d, 5);
        shrub(b, x + 0.3, 14.95, -3, 1.65, 0xb6c78c, k + 31);
      }
    }
    // Return the grey terrace edge under the freestanding lettering placed by logos.ts.
    b.at(2.94, 0, -10.75, 2.355 - Math.atan2(sin, cos), () => {
      b.box("plain", 0, 13, -1.7, 9.6, 0.4, 3.5, { color: 0x606164 });
      b.solid(0, 13, -1.7, 9.6, 0.4, 3.5);
      b.box("plain", 0, 14, 0, 9, 0.1, 0.14, { color: 0xd5d4ce });
      for (const x of [-4, 0, 4])
        b.box("plain", x, 13.4, 0, 0.08, 0.6, 0.08, { color: 0xb4b5b1, skip: "yY" });
    });
    b.solid(-29, 6, 3, 58, 7.4, 23.6);
    for (let i = 0; i < 44; i += 1) {
      const x = -86 + i * 4;
      if (x > -58 && x < 0) continue;
      b.solid(x, 5.5, 0, 4, roof(x, 0) - 4.9, half(x) * 1.9);
    }
    b.perch("one-fullerton", -82, roof(-82, 0) + 0.6, 0, 0);
  });
}

function waterboatHouse(b: City): void {
  b.district = "hero-fullerton";
  const ring = outward(outline("The Fullerton Waterboat House"));
  const cream = 0xafa38c;
  for (const [y0, y1] of [
    [0, 4.2],
    [4.7, 8.2],
    [8.7, 12],
  ] as const)
    fronts(b, ring, y0, y1, 2, 4, 3.8, cream);
  for (const y of [4.2, 8.2, 12]) band(b, grow(ring, 0.6), y, y + 0.5, cream, false);
  b.prism(ring, 0, 12.5);
  b.cylinder("gloss", -109, 12.5, -25, 2.5, 2.4, 24, 0x354143);
  b.lathe(
    "plaster",
    -109,
    -25,
    [
      [2.5, 14.9],
      [3, 14.9],
      [3, 15.25],
      [0, 15.35],
    ],
    24,
    cream,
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
    fronts(b, ring, 0, 5.4, 12, 4.4, 5.4, 0xa29f95);
    fronts(b, ring, 5.4, top, 12, 4.4, 4.5, 0xaca89f);
    band(b, grow(ring, 0.7), 5, 5.5, 0xb4b1a8, false);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length] as P2;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const east = (-(q[1] - p[1]) * 0.87 + (q[0] - p[0]) * 0.49) / long;
      if (long > 8 && east > 0.8) colonnade(b, p, q, 5.5, top, 1.3, 4.6, 0.62, 0xb2afa5);
    });
    band(b, grow(ring, 2), top, top + 2.2, 0xb1ada4, false);
    band(b, grow(ring, 2.6), top + 2.2, top + 2.8, 0xb7b4ab, false);
    const attic = inset(ring as P2[], 1.5);
    fronts(b, attic, top + 2.8, top + 6, 12, 4.4, 3.2, 0xaca89f);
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

/** The theatre in its own frame: -z looks to the Padang, -x to the river's mouth. */
const HALLS: readonly P2[] = [
  [-24, -22.6],
  [-11.9, -22.6],
  [-11.9, -16],
  [16.7, -16],
  [16.7, -22.6],
  [25.3, -22.6],
  [25.3, -11.4],
  [32.6, -11.4],
  [32.6, -1.8],
  [25.2, -1.8],
  [25.2, 29.1],
  [32.3, 29.1],
  [32.3, 38.7],
  [25.6, 38.7],
  [25.6, 52.1],
  [16.6, 52.1],
  [16.6, 49.2],
  [-22.6, 49.2],
  [-22.6, 38.7],
  [-29.6, 38.7],
  [-29.6, 29.1],
  [-23.8, 29.1],
  [-23.8, 19.2],
  [-21.2, 19.2],
  [-21.2, 10.6],
  [-23.1, 10.6],
  [-23.1, -1.8],
  [-29.4, -1.8],
  [-29.4, -11.4],
  [-24, -11.4],
];
/** White walls, orange roofs, and the clock tower between the two halls. */
function victoria(b: City): void {
  b.district = "hero-victoria";
  const plan = outward(outline("Victoria Theatre and Concert Hall"));
  const [white, wall, glass, stone] = [0xf9f6ee, 0xc3beb4, 0x252d32, 0xaaa499];
  const yaw = -0.607;
  // The street storey: grey stone in courses, tall arched doors, a white string course on top.
  plan.forEach((p, i) => {
    const q = plan[(i + 1) % plan.length] as P2;
    const angle = Math.atan2(p[1] - q[1], q[0] - p[0]);
    const side = Math.sin(angle - yaw) < -0.95;
    front(b, p, q, 0, 6.4, side ? BLANK : ARCHED, 3.4, 6.4, stone);
    if (!side) return;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const bays = Math.round(long / 3.4);
    b.at(p[0], 0, p[1], angle, () => {
      for (let k = 0; k < bays; k += 1) {
        const x = ((k + 0.5) * long) / bays;
        skin(
          b,
          "plain",
          (u, v) =>
            V(
              x - 0.85 * Math.cos(Math.PI * u),
              0.64 + v * (3.8 + 0.85 * Math.sin(Math.PI * u)),
              0.11,
            ),
          8,
          1,
          { color: 0x3e3c38 },
        );
        for (const side of [-1, 1])
          b.box("plaster", x + side * 0.95, 0.63, 0.26, 0.2, 3.81, 0.44, {
            color: white,
            skip: "zyY",
          });
        b.tube(
          "concrete",
          Array.from({ length: 9 }, (_, j) =>
            V(
              x - 0.9 * Math.cos((j * Math.PI) / 8),
              4.44 + 0.9 * Math.sin((j * Math.PI) / 8),
              0.38,
            ),
          ),
          0.15,
          4,
          white,
        );
      }
    });
  });
  for (let y = 0.6; y < 6; y += 0.6) band(b, grow(plan, 0.04), y, y + 0.07, 0x788592, false);
  band(b, grow(plan, 0.14), 0, 0.6, 0x9d9b95, false);
  band(b, grow(plan, 0.66), 6.2, 6.7, white, false);
  b.prism(plan, 0, 6.7);
  /** A pair of columns on a tall base, on the plane z = 0 of the wall. */
  const pair = (x: number, y0: number, y1: number, r = 0.2, apart = 0.3): void => {
    b.box("concrete", x, y0, 0.22, apart * 2 + r * 2.6, (y1 - y0) * 0.14, 0.5, { color: white });
    for (const s of [-apart, apart])
      b.lathe(
        "concrete",
        x + s,
        0.28,
        [
          [r, y0 + (y1 - y0) * 0.14],
          [r, y1 - (y1 - y0) * 0.06],
        ],
        8,
        white,
      );
    b.box("concrete", x, y1 - (y1 - y0) * 0.06, 0.24, apart * 2 + r * 3, (y1 - y0) * 0.06, 0.56, {
      color: white,
    });
  };
  /** A round window in a thick white ring. */
  const eye = (x: number, y: number, r: number): void => {
    b.tube("plain", [V(x, y, 0), V(x, y, 0.06)], r * 0.8, 18, 0x4c5252, true);
    b.tube(
      "concrete",
      Array.from({ length: 21 }, (_, i) =>
        V(x + Math.sin((i / 20) * TAU) * r, y + Math.cos((i / 20) * TAU) * r, 0.08),
      ),
      r * 0.24,
      6,
      white,
    );
  };
  b.at(-319, 0, -178.5, yaw, () => {
    // The street plinth starts with a 10 m flat-roofed wing, then the first temple front.
    const ring = outward(
      HALLS.map(([x, z]): P2 => {
        if (x < -22 && (z === -11.4 || z === -1.8)) return [x, z + 5];
        return [x === -11.9 ? -15.4 : x, z === -16 ? -20.4 : z];
      }),
    );
    walls(b, "plaster", ring, 6.7, 15, wall);
    // The attic stands over the piers, forward of the recessed glazing.
    const attic = ring.map(([x, z]): P2 => [x, z === -20.4 ? -21.8 : z]);
    band(b, grow(attic, 0.68), 14.2, 14.5, stone, false);
    band(b, grow(attic, 1.05), 14.7, 15.3, white, false);
    fronts(b, grow(attic, 0.5), 15.3, 16.35, FRET, 0.85, 1.05, wall);
    band(b, grow(attic, 0.62), 16.35, 16.55, white, false);
    b.prism(ring, 6.7, 15.3);
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length] as P2;
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const ends = Math.abs(p[0]) > 29 && Math.abs(q[0]) > 29;
      const bay = p[1] < -22 && q[1] < -22;
      const hall = p[1] === -20.4 && q[1] === -20.4;
      b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
        // Omit teeth buried behind the temple fronts and the two short attic returns.
        const teeth = (ends && p[0] < 0) || long < 2.25 ? 0 : Math.round(long / 0.55);
        for (let k = 0; k < teeth; k += 1)
          b.box("concrete", ((k + 0.5) * long) / teeth, 14.45, hall ? 1.98 : 0.58, 0.26, 0.3, 0.4, {
            color: white,
            skip: "zY",
          });
        if (bay) {
          for (const y of [6.82, 13.92])
            b.box("concrete", long / 2, y, 0.36, long + 0.16, 0.2, 0.72, {
              color: white,
              skip: "z",
            });
          b.box("plaster", long / 2, 15.3, 0.4, long, 1.05, 0.66, { color: wall, skip: "zyY" });
          b.box("concrete", long / 2, 16.29, 0.64, long + 0.42, 0.32, 0.84, { color: white });
        }
        if (hall) {
          // Two blind arches to each banner bay, with a deep soffit.
          b.face("plaster", V(0, 12.32, 1.4), V(long, 0, 0), V(0, 2.38, 0), 0x9c9da0);
          b.box("concrete", long / 2, 13.96, 1.68, long, 0.24, 0.72, {
            color: wall,
            skip: "xXzY",
          });
          const step = long / 14;
          for (let k = 0; k <= 14; k += 1) {
            const x = k * step;
            if (k < 14) {
              skin(
                b,
                "plaster",
                (u, v) =>
                  V(x + u * step, 13.96 - (1 - v) * (0.74 - 0.58 * Math.sin(Math.PI * u)), 1.85),
                6,
                1,
                { color: wall },
              );
              skin(
                b,
                "plaster",
                (u, v) => V(x + u * step, 13.22 + 0.58 * Math.sin(Math.PI * u), 1.4 + 0.45 * v),
                6,
                1,
                { color: wall },
              );
            }
            b.lathe(
              "concrete",
              x,
              1.72,
              [
                [0.26, 12.32],
                [0.16, 12.53],
                [0.14, 13.25],
                [0.26, 13.46],
              ],
              8,
              wall,
            );
            if (k % 2 === 0) {
              b.box("concrete", x, 15.3, 1.88, 0.44, 1.05, 0.52, { color: white, skip: "zyY" });
              b.lathe(
                "concrete",
                x,
                1.86,
                [
                  [0.19, 16.55],
                  [0.12, 16.72],
                  [0.27, 17.02],
                  [0.17, 17.27],
                  [0, 17.32],
                ],
                8,
                white,
              );
            }
          }
        } else if (bay) {
          // One blind niche between paired supports beneath the curved pediment.
          const mid = long / 2;
          for (const x of [1.1, long - 1.1]) pair(x, 7.02, 13.9, 0.26, 0.42);
          b.face("plaster", V(mid - 2.3, 8.3, 0.05), V(4.6, 0, 0), V(0, 3.84, 0), 0x968f85);
          arcade(b, [mid - 2.3, 0.46], [mid + 2.3, 0.46], 8.3, 12.3, 4.6, white);
          b.box("concrete", mid, 8.06, 0.32, 5.1, 0.24, 0.76, { color: white, skip: "z" });
          b.box("concrete", mid, 12.22, 0.32, 5.1, 0.25, 0.76, { color: white, skip: "z" });
          for (let k = -2; k <= 2; k += 1)
            b.box("plaster", mid + k * 1.06, 12.47, 0.24, 0.36, 1.45, 0.56, {
              color: white,
              skip: "zyY",
            });
          b.at(mid, 0, 0.11, 0, () => eye(0, 10.23, 0.52));
        } else if (p[0] === -24 && q[0] === -24) {
          // The return facing the street.
          for (const x of [0.45, long - 0.45])
            b.box("plaster", x, 6.7, 0.18, 0.64, 7.5, 0.36, { color: white, skip: "zyY" });
          for (const y of [7, 10.42, 11.66, 13.97])
            b.box("concrete", long / 2, y, 0.24, long, 0.2, 0.5, { color: white, skip: "z" });
          b.at(long / 2, 0, 0.12, 0, () => eye(0, 13.04, 0.72));
        } else if (ends && p[0] < 0) {
          // Three deep lights between four pairs of giant columns on each road front.
          const mid = long / 2;
          const lights = [-2.8, 0, 2.8].map((dx) => ({
            x: mid + dx,
            w: 1.64,
            y: 7.22,
            h: 6.38,
            depth: 0.48,
          }));
          b.wall("plaster", 0, long, 6.7, 14.2, 0.54, lights, wall);
          for (const { x } of lights) {
            b.at(x, 0, 0.06, 0, () => {
              casement(b, 7.22, 1.64, 3.65, 2, 2, 0x3b484e);
              eye(0, 12.45, 0.6);
            });
          }
          for (const dx of [-4.2, -1.4, 1.4, 4.2])
            b.at(mid + dx, 0, 0.52, 0, () => pair(0, 6.7, 14.2, 0.26, 0.36));
          for (const y of [6.87, 10.94, 13.88])
            b.box("concrete", mid, y, 0.42, long + 0.46, 0.26, 0.94, { color: white, skip: "z" });
          b.box("concrete", mid, 14.24, 0.64, long + 1.56, 0.36, 1.42, { color: white, skip: "z" });
          b.box("plaster", mid, 14.6, 0.54, long + 0.88, 1.06, 1.26, { color: wall, skip: "zyY" });
          b.box("concrete", mid, 15.66, 0.78, long + 2.18, 0.44, 1.68, { color: white, skip: "z" });
        } else if (ends) {
          const step = (long - 1.2) / 3;
          for (let k = 0; k <= 3; k += 1) {
            const x = 0.6 + k * step;
            b.box("plaster", x, 7.1, 0.35, 0.56, 6.7, 0.7, { color: white, skip: "zZyY" });
            for (const y of [6.7, 13.8])
              b.box("concrete", x, y, 0.41, 0.92, 0.4, 0.84, { color: white, skip: "z" });
            skin(
              b,
              "plaster",
              (u, v) => V(x + (u - 0.5) * 0.56, 7.1 + v * 6.7, 0.67 + 0.04 * Math.cos(3 * TAU * u)),
              12,
              1,
              { color: white },
            );
            if (k === 3) break;
            const mid = x + step / 2;
            b.face("plaster", V(mid - 0.85, 7.2, 0.04), V(1.7, 0, 0), V(0, 6.4, 0), 0x938d86);
            b.bar("concrete", V(mid, 12.48, 0.08), V(mid, 12.48, 0.32), 0.51, wall, 12);
            b.tube(
              "concrete",
              Array.from({ length: 13 }, (_, j) =>
                V(
                  mid + 0.6 * Math.cos((j * TAU) / 12),
                  12.48 + 0.6 * Math.sin((j * TAU) / 12),
                  0.32,
                ),
              ),
              0.11,
              5,
              white,
            );
            for (const y of [7.05, 11.3])
              b.box("concrete", mid, y, 0.18, 2.16, 0.17, 0.42, { color: white, skip: "z" });
          }
        } else if (p[1] === q[1] && Math.min(p[0], q[0]) < -29) {
          // The exposed returns above the low roofs are visible from the Padang.
          b.wall(
            "plaster",
            0,
            long,
            12.16,
            14.2,
            0.46,
            [-1, 1].map((s) => ({
              x: long * (0.5 + s * 0.22),
              y: 12.36,
              w: 1.5,
              h: 1.46,
              depth: 0.42,
            })),
            wall,
          );
          for (const s of [-1, 1])
            b.at(long * (0.5 + s * 0.22), 0, 0.04, 0, () =>
              casement(b, 12.36, 1.5, 1.46, 2, 1, glass),
            );
          b.box("concrete", long / 2, 12.16, 0.42, long + 0.18, 0.16, 0.84, {
            color: white,
            skip: "z",
          });
        } else if (long > 2.25 && (p[0] > -21 || q[0] > -21)) {
          const n = Math.max(1, Math.round(long / 4.4));
          const pier = 0.94;
          const step = (long - pier) / n;
          const base = 6.75;
          for (let k = 0; k <= n; k += 1) {
            const x = pier / 2 + k * step;
            b.box("plaster", x, base, 0.24, pier, 14.2 - base, 0.6, { color: white, skip: "zY" });
            b.box("concrete", x, 13.8, 0.34, pier + 0.28, 0.36, 0.76, { color: white });
          }
          for (const y of [6.85, 10.25])
            b.box("concrete", long / 2, y, 0.32, long, 0.36, 0.72, { color: white });
          for (let k = 0; k < n; k += 1) {
            const x = pier / 2 + (k + 0.5) * step;
            const w = step - pier - 0.12;
            b.at(x, 0, 0.04, 0, () => {
              casement(b, 7.2, w, 3.1, 1, 1, glass);
              casement(b, 10.6, w, 3.25, 1, 1, glass);
            });
          }
        }
      });
    });
    // Lower wings beside the temple fronts.
    for (const [x0, x1, z0, z1] of [
      [-29.2, -23.95, -16.4, -6.4],
      [-29.6, -23.7, 24.7, 29.1],
      [-29.6, -22.5, 38.7, 43.2],
      [25.2, 32.6, -14.3, -11.4],
      [25.1, 32.6, -1.8, 1.2],
      [25.5, 32.3, 38.7, 43.6],
    ] as const) {
      const [cx, cz, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0];
      b.box("plaster", cx, 6.7, cz, w, 5.3, d, { color: wall, skip: d > 9 ? "yXZ" : "y" });
      b.box("concrete", cx, 10.5, cz, w + 0.7, 0.35, d + 0.7, { color: white });
      b.box("concrete", cx, 11.9, cz, w + 0.4, 0.22, d + 0.4, { color: white });
      b.solid(cx, 6.7, cz, w, 5.4, d);
      const out = cx < 0 ? -1 : 1;
      if (d > 9) {
        // Carry the cornice and small lights round the exposed end beside the curved gable.
        b.box("concrete", cx, 11.04, cz, w + 1.16, 0.48, d + 1.16, { color: white });
        b.at(cx, 0, z0, Math.PI, () => {
          b.wall(
            "plaster",
            -w / 2,
            w / 2,
            6.7,
            10.5,
            0.4,
            [-0.9, 0.9].map((x) => ({ x, w: 1.1, y: 7.65, h: 2.1, depth: 0.36 })),
            wall,
          );
          for (const x of [-2.1, 2.1])
            b.box("plaster", x, 6.7, 0.38, 0.46, 3.8, 0.84, { color: white, skip: "zyY" });
          for (const x of [-0.9, 0.9])
            b.at(x, 0, 0, 0, () => casement(b, 7.65, 1.1, 2.1, 1, 2, glass));
        });
      }
      b.at(out < 0 ? x0 : x1, 0, cz, out * HALF, () => {
        if (d > 9) {
          b.wall(
            "plaster",
            -5,
            5,
            6.7,
            10.5,
            0.4,
            [-3, 0, 3].map((x) => ({ x, w: 1.46, y: 7.9, h: 2.2, depth: 0.36 })),
            wall,
          );
          for (const x of [-4.5, -1.5, 1.5, 4.5])
            b.box("plaster", x, 6.7, 0.38, 0.38, 3.8, 0.84, { color: white, skip: "zyY" });
          for (const x of [-3, 0, 3])
            b.at(x, 0, 0, 0, () => casement(b, 7.9, 1.46, 2.2, 2, 2, glass));
          return;
        }
        for (const s of [-1, 1]) pair(s * (d / 2 - 0.65), 6.7, 10.5, 0.18, 0.26);
        b.box("concrete", 0, 7.2, 0.04, 1.1, 2.6, 0.1, { color: cx < 0 ? 0xb3b0aa : glass });
        b.box("concrete", 0, 9.8, 0.1, 1.4, 0.25, 0.28, { color: white });
      });
      if (z1 > 43)
        b.at(cx, 0, z1, 0, () => {
          for (const s of [-1, 1]) pair(s * (w / 2 - 0.65), 6.7, 10.5, 0.18, 0.26);
          b.box("concrete", 0, 7.2, 0.04, 1.3, 2.6, 0.1, { color: cx < 0 ? 0xb3b0aa : glass });
        });
    }
    // Lower gallery between the two temple fronts, with a glazed lantern behind it.
    b.box("plaster", -22.85, 6.7, 13.95, 3.7, 5, 21.5, { color: wall, skip: "yXzZ" });
    b.solid(-22.85, 6.7, 13.95, 3.7, 5, 21.5);
    b.at(-24.7, 0, 3.2, -HALF, () => {
      const step = 21.5 / 8;
      const lights = Array.from({ length: 8 }, (_, i) => ({
        x: (i + 0.5) * step,
        w: 1.46,
        y: 8.6,
        h: 2.2,
        depth: 0.36,
      }));
      b.wall("plaster", 0, 21.5, 6.7, 11.45, 0.4, lights, wall);
      for (const { x, y, w, h } of lights)
        b.at(x, 0, 0, 0, () => casement(b, y, w, h, 2, 2, glass));
      for (let i = 0; i <= 8; i += 1) {
        b.box("plaster", i * step, 6.7, 0.36, 0.38, 4.75, 0.8, { color: white, skip: "zyY" });
      }
      b.box("concrete", 10.75, 8.32, 0.41, 21.5, 0.24, 0.92, { color: white, skip: "z" });
      b.box("concrete", 10.75, 11.45, 0.18, 21.5, 0.32, 1.16, { color: white });
      front(b, [0, 0.14], [21.5, 0.14], 11.77, 12.54, FRET, 0.85, 0.77, white);
      b.box("concrete", 10.75, 12.54, -1.7, 21.5, 0.16, 3.9, { color: white });
      b.solid(10.75, 11.7, -1.7, 21.5, 1, 3.9);
    });
    const lantern = outward([
      [-23.4, 10.8],
      [-23.4, 19],
      [-21, 19],
      [-21, 10.8],
    ]);
    fronts(b, lantern, 12.7, 15.3, PANES, 1.65, 2.6, white);
    b.prism(lantern, 12.7, 15.3);
    gable(b, -15.4, 14.9, 0, 16, 8.2, 15.3, 2.7, 0x536469, 0x839093, false, "gloss");
    for (let x = -23; x < -8; x += 2)
      for (const z of [10.8, 19]) b.bar("metal", V(x, 15.34, z), V(x, 18.04, 14.9), 0.08, white, 4);
    // Seven bays of recessed glass under the projecting cornice.
    b.face("plaster", V(16.7, 0, -20.5), V(-28.6, 0, 0), V(0, 6.2, 0), stone);
    for (let y = 0.6; y < 6; y += 0.6)
      b.face("plain", V(16.7, y, -20.55), V(-28.6, 0, 0), V(0, 0.07, 0), 0x788592);
    b.box("concrete", 0.65, 6.16, -20.5, 32.2, 0.58, 4.6, { color: white });
    b.face("gloss", V(16.7, 6.7, -20.56), V(-32.1, 0, 0), V(0, 5, 0), 0x2b3336);
    b.box("concrete", 0.65, 11.7, -21.45, 32.2, 0.44, 2.8, { color: white, skip: "Y" });
    b.box("plaster", 0.65, 12.14, -21.45, 32.3, 0.18, 3.25, { color: white });
    b.solid(0.65, 0, -19.35, 32.1, 12.32, 6.9);
    b.at(16, 0, -21.94, Math.PI, () => {
      const step = 30.7 / 7;
      for (let k = 0; k <= 7; k += 1) {
        pair(k * step, 6.74, 11.7, 0.21, 0.34);
        for (const s of [-0.34, 0.34])
          for (const y of [7.95, 9.04, 10.13, 11.05])
            b.box("concrete", k * step + s, y, 0.28, 0.59, 0.3, 0.59, { color: white });
        const hue = [0, 0, 0x74172b, 0x952032, 0xb68934][k];
        if (hue)
          skin(
            b,
            "plain",
            (u, v) =>
              V(
                (k + 0.5) * step + (u - 0.5) * 2.86,
                7.02 + 4.68 * v,
                0.36 + 0.07 * Math.sin(u * TAU * 2),
              ),
            8,
            1,
            { color: hue },
          );
      }
    });
    // Long ridge and short hips above the balustrade. Keep the original four collision steps.
    const eaves: Outline = [
      [-22.8, -20.8],
      [-22.8, 7.4],
      [23, 7.4],
      [23, -20.8],
    ];
    skirt(
      b,
      eaves,
      16.4,
      eaves.map(([x]): P2 => [Math.sign(x) * 17.2, -3.8]),
      22.25,
      ROOF,
    );
    b.tube("roof", [V(-17.2, 22.25, -3.8), V(17.2, 22.25, -3.8)], 0.16, 7, ROOF);
    b.at(-0.5, 0, -3.8, 0, () => {
      for (let s = 0; s < 4; s += 1)
        b.solid(0, 15.3 + s * 1.6, 0, 47 - s * 5.6, 1.6, 22.4 - s * 5.6 - 0.6);
    });
    for (const [x, z, long, wide, rise] of [
      [1, 34, 44, 25, 7],
      [24.1, -6.6, 18, 10.6, 4.1],
      [-20.3, -1.6, 20, 10.6, 4.6],
      [1.15, 33.9, 63.3, 10.6, 4.6],
    ] as const)
      gable(b, x, z, 0, long, wide, 15.3, rise, ROOF, white);
    for (const [x, z] of [
      [-30.3, -1.6],
      [-30.5, 33.9],
      [33.1, -6.6],
      [32.8, 33.9],
    ] as const)
      b.at(x, 0, z, Math.sign(x) * HALF, () => {
        if (x < 0) {
          // Bring the tympanum out over the columns and return its coping to the tiled roof.
          skin(
            b,
            "plaster",
            (u, v) => V((u - 0.5) * 11.4, 16 + v * (0.1 + 4.7 * (1 - Math.abs(2 * u - 1))), 0.46),
            2,
            1,
            { color: wall },
          );
          skin(
            b,
            "roof",
            (u, v) =>
              V(
                (u - 0.5) * (11.4 - 2.7 * v),
                16.1 + (4.7 - v) * (1 - Math.abs(2 * u - 1)),
                0.46 - 1.36 * v,
              ),
            2,
            1,
            { color: ROOF },
          );
          b.at(0, 0, 0.52, 0, () => eye(0, 17.95, 0.54));
          for (const side of [-1, 1]) {
            b.bar("concrete", V(side * 5.7, 16.1, 0.68), V(0, 20.8, 0.68), 0.36, white, 5);
            b.bar("concrete", V(side * 4.44, 16.33, 0.62), V(0, 19.99, 0.62), 0.11, white, 4);
          }
          return;
        }
        b.at(0, 0, 0.05, 0, () => eye(0, 17.1, 0.5));
        for (const side of [-1, 1])
          b.bar("concrete", V(side * 4.45, 15.55, 0.16), V(0, 18.95, 0.16), 0.12, white, 4);
      });
    for (const x of [-19.7, 21]) {
      // Preserve the old stepped solid beneath each thin curved front.
      b.at(x, 0, -21.8, HALF, () => {
        for (let k = 0; k < 3; k += 1)
          b.solid(0, 15.3 + (k * 4.2) / 3, 0, 3, 4.2 / 3, 9.6 * (1 - (k + 0.4) / 3.2));
      });
      gable(b, x, -15, HALF, 11, 7.6, 15.3, 3, ROOF, white);
      // A double swag hangs from three knots in the round tympanum.
      b.at(x, 0, -23.35, Math.PI, () => {
        const r = x < 0 ? 3.9 : 3.65;
        for (const z of [0, -0.56])
          skin(
            b,
            "plaster",
            (u, v) =>
              V(-r * Math.cos(Math.PI * u), 16.5 + v * (0.1 + 3.34 * Math.sin(Math.PI * u)), z),
            16,
            1,
            { color: wall, flip: z < 0 },
          );
        skin(
          b,
          "concrete",
          (u, v) => V(-r * Math.cos(Math.PI * u), 16.6 + 3.34 * Math.sin(Math.PI * u), -0.56 * v),
          16,
          1,
          { color: white },
        );
        b.tube(
          "concrete",
          Array.from({ length: 17 }, (_, i) =>
            V(-r * Math.cos((i * Math.PI) / 16), 16.6 + 3.34 * Math.sin((i * Math.PI) / 16), 0.06),
          ),
          0.23,
          6,
          white,
        );
        const span = 2.62;
        for (const s of [-1, 1])
          b.tube(
            "concrete",
            Array.from({ length: 13 }, (_, i) => {
              const t = i / 12;
              return V(s * span * t, 19.04 - t * 0.64 - 0.74 * Math.sin(t * Math.PI), 0.08);
            }),
            (t) => 0.11 + 0.13 * Math.sin(t * Math.PI),
            5,
            white,
          );
        for (const s of [-1, 0, 1])
          b.ball("concrete", s * span, s ? 18.4 : 19.04, 0.08, 0.21, white, 1.25, 6);
      });
    }
    gable(b, 21, 49, HALF, 7, 9, 15.3, 3.4, ROOF, white);
  });
  b.at(-307, 0, -153, yaw, () => {
    const trim = 0xfff9eb;
    const wall = 0xb4b3b3;
    b.box("plaster", 0, 0, 0, 6.5, 38.4, 6.5, { color: wall });
    // Three tiers of narrow lights below the clock storey.
    for (const [y, w, h] of [
      [15.3, 7.6, 1],
      [22, 6.76, 0.18],
      [28, 6.76, 0.18],
      [33.9, 6.9, 0.35],
      [38.4, 7.8, 0.34],
      [38.74, 7.1, 0.32],
      [42.84, 7.1, 0.42],
      [43.26, 7.6, 0.54],
    ] as const)
      b.box("concrete", 0, y, 0, w, h, w, { color: trim });
    for (const w of [0, HALF, Math.PI, -HALF])
      b.at(0, 0, 0, w, () => {
        for (let y = 16.6; y < 33.9; y += 0.6)
          b.face("plain", V(-3.25, y, 3.29), V(6.5, 0, 0), V(0, 0.045, 0), 0x8e8478);
        for (const y of [19, 25, 31])
          b.panel("windows", 0, y, 3.34, 0.48, 1.65, windowCell(3), { color: 0x596161 });
        clockFace(b, 0, 36.1, 3.3, 1.65, true);
        // A hood over the dial.
        b.tube(
          "concrete",
          Array.from({ length: 9 }, (_, i) => {
            const a = -1.35 + (i / 8) * 2.7;
            return V(Math.sin(a) * 2.04, 36.1 + Math.cos(a) * 2.04, 3.46);
          }),
          0.2,
          6,
          trim,
        );
        // White outside faces and shaded reveals on the inside of each corner pier.
        b.box("concrete", 2.7, 39.06, 2.7, 1.1, 3.78, 1.1, { color: wall, skip: "xzyY" });
        b.box("plain", 2.7, 39.06, 2.7, 1.1, 3.78, 1.1, { color: 0x424440, skip: "XZyY" });
        // Four open lights, separated by three pairs of little columns.
        for (const x of [-1.1, 0, 1.1]) {
          for (const y of [39.06, 42.6])
            b.box("concrete", x, y, 3, 0.62, 0.24, 0.64, { color: trim, skip: y < 40 ? "y" : "Y" });
          for (const s of [-0.14, 0.14])
            b.lathe(
              "concrete",
              x + s,
              3,
              [
                [0.15, 39.3],
                [0.105, 39.48],
                [0.1, 42.42],
                [0.15, 42.6],
              ],
              8,
              trim,
            );
        }
        // Keep the rail inside the projecting corner where the bird lands.
        b.box("concrete", 0, 44.65, 2.85, 5.4, 0.18, 0.24, { color: trim });
        for (let k = -5; k <= 5; k += 1)
          b.box("concrete", k * 0.51, 43.8, 2.85, 0.16, 0.85, 0.16, { color: trim, skip: "yY" });
        b.box("concrete", 2.85, 43.8, 2.85, 0.52, 1.15, 0.52, { color: trim });
        b.lathe(
          "concrete",
          2.85,
          2.85,
          [
            [0.22, 44.95],
            [0.14, 45.1],
            [0.31, 45.38],
            [0.2, 45.62],
            [0, 45.7],
          ],
          8,
          trim,
        );
      });
    // The bell hangs free between the four piers.
    b.lathe(
      "metal",
      0,
      0,
      [
        [1.26, 39.5],
        [0.9, 40],
        [0.72, 41.3],
        [0.25, 41.6],
        [0.25, 43],
      ],
      12,
      0x242c29,
    );
    b.lathe(
      "concrete",
      0,
      0,
      [
        [2.6, 43.8],
        [2.38, 44.3],
        [2.38, 44.9],
        [2.5, 45.6],
        [2.85, 45.9],
        [2.85, 46.1],
      ],
      24,
      trim,
    );
    for (let i = 0; i < 16; i += 1) {
      const [s, c] = [Math.sin((i * TAU) / 16), Math.cos((i * TAU) / 16)];
      b.tube(
        "metal",
        [
          [2.62, 46.3],
          [2.38, 47.5],
          [1.6, 48.9],
          [0.6, 49.5],
        ].map(([r, y]) => V(s * (r as number), y as number, c * (r as number))),
        0.07,
        5,
        0x6c8c76,
      );
    }
    b.lathe(
      "metal",
      0,
      0,
      [
        [2.75, 46.1],
        [2.6, 46.3],
        [2.36, 47.5],
        [1.58, 48.9],
        [0.68, 49.5],
        [0.95, 49.65],
        [0.95, 49.9],
        [0, 49.92],
      ],
      24,
      0x7a9c86,
    );
    for (let i = 0; i < 8; i += 1) {
      const a = (i * TAU) / 8;
      b.cylinder("metal", 0.7 * Math.sin(a), 49.9, 0.7 * Math.cos(a), 0.09, 1.8, 6, 0x577461);
    }
    b.lathe(
      "metal",
      0,
      0,
      [
        [0, 51.65],
        [1, 51.7],
        [0.94, 51.96],
        [0.72, 52.6],
        [0.22, 53.61],
        [0.09, 53.75],
        [0.04, 56.61],
        [0, 56.62],
      ],
      12,
      0x557865,
    );
    b.solid(0, 0, 0, 7.6, 38.4, 7.6);
    b.solid(0, 38.4, 0, 7.6, 5.4, 7.6);
    b.pillar(0, 43.8, 0, 2.8, 4.1);
    b.pillar(0, 47.9, 0, 1.65, 2);
    b.pillar(0, 49.9, 0, 0.9, 3.71);
    b.pillar(0, 53.61, 0, 0.1, 3);
    b.perch("clock-tower", 3.3, 43.82, 3.3, 0.8, "Clock tower of the Victoria Theatre");
  });
}
/** A white dial with its hands at five to nine, or a black one with pale hands. */
export function clockFace(
  b: City,
  x: number,
  y: number,
  z: number,
  r: number,
  night = false,
): void {
  const [dial, ink] = night ? [0x0c0c0d, 0xfffefa] : [0xf8f6ee, 0x1c1f1e];
  b.at(x, y, z, 0, () => {
    b.tube(night ? "plain" : "gloss", [V(0, 0, -0.1), V(0, 0, 0.06)], r, 32, dial, true);
    b.tube(
      "gloss",
      Array.from({ length: 33 }, (_, i) =>
        V(Math.sin((i / 32) * TAU) * r, Math.cos((i / 32) * TAU) * r, 0.07),
      ),
      r * 0.07,
      6,
      0x2c302e,
    );
    const numerals = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    for (const [i, numeral] of numerals.entries()) {
      const a = (i / 12) * TAU;
      if (night) {
        // Stroke the Roman numerals along the tangent, with their tops towards the rim.
        const [s, c] = [Math.sin(a), Math.cos(a)];
        for (const [j, letter] of [...numeral].entries()) {
          const u = (j - (numeral.length - 1) / 2) * 0.105;
          for (const side of letter === "I" ? [0] : [-1, 1]) {
            const left = u - 0.013 - (letter === "X" ? side * 0.035 : 0);
            const lean = side * (letter === "X" ? 0.07 : 0.035);
            b.face(
              "plain",
              V((s * 0.69 + c * left) * r, (c * 0.69 - s * left) * r, side > 0 ? 0.14 : 0.1),
              V(c * r * 0.026, -s * r * 0.026, 0),
              V((s * 0.2 + c * lean) * r, (c * 0.2 - s * lean) * r, 0),
              ink,
            );
          }
        }
        continue;
      }
      b.bar(
        "plain",
        V(Math.sin(a) * r * 0.74, Math.cos(a) * r * 0.74, 0.075),
        V(Math.sin(a) * r * 0.9, Math.cos(a) * r * 0.9, 0.075),
        r * 0.025,
        ink,
        4,
      );
    }
    const hands = night ? 0.23 : 0.1;
    for (const [a, l, w] of [
      [(8.9 / 12) * TAU, 0.5, 0.05],
      [(55 / 60) * TAU, 0.78, 0.032],
    ] as const)
      b.bar(
        "plain",
        V(0, 0, hands),
        V(Math.sin(a) * r * l, Math.cos(a) * r * l, hands),
        r * w,
        ink,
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
  const white = 0xf7f6f1;
  const salmon = 0xb15b4d;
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
    gable(b, 1, -1.2, 0, 78, 17, 8.9, 5, salmon, white, false, "plain");
    gable(b, 41.4, -1.2, 0, 0.9, 25, 7.8, 6.6, white, white);
    b.bar("plain", V(41.4, 14, -1.2), V(41.4, 19, -1.2), 0.07, white, 5);
  });
  // The glazed entrance vault straddles the short north wing.
  b.at(-130, 0, 301.3, -0.05, () => {
    const vault = (x: number, t: number): Vector3 =>
      V(x, 7.9 + 2.6 * Math.sin(Math.PI * t), -5 * Math.cos(Math.PI * t));
    skin(b, "gloss", (u, v) => vault(20 * v - 10, u), 12, 1, { color: 0x659398 });
    for (const s of [-1, 1]) {
      skin(
        b,
        "gloss",
        (u, v) => {
          const p = vault(s * 10, u);
          return p.setY(p.y * v);
        },
        12,
        1,
        { color: 0x42646b, flip: s > 0 },
      );
      b.box("plain", 0, 7.55, s * 5, 20.4, 0.35, 0.42, { color: white });
      b.solid(s * 10, 0, 0, 0.16, 7.55, 10);
      for (const x of [-10, -6, 6, 10])
        b.box("plain", x, 0, s * 5, 0.24, 7.6, 0.24, { color: white, skip: "yY" });
    }
    for (let x = -10; x <= 10; x += 2)
      b.tube(
        "plain",
        Array.from({ length: 13 }, (_, k) => vault(x, k / 12)),
        0.075,
        5,
        0xb7c4c3,
      );
    b.solid(0, 7.55, 0, 20, 1.8, 10);
    b.solid(0, 9.35, 0, 20, 1.15, 7.5);
  });
  // The slim white control tower of the customs house, and its cab of glass.
  const [x, z] = middle(outward(outline("Clifford Pier Lighthouse")));
  const turn = (key: "plaster" | "glass", color: number, ...at: P2[]): void =>
    b.lathe(key, x, z, at, 24, color);
  turn(
    "plaster",
    white,
    [1.5, 0],
    [1.5, 22.4],
    [2.2, 23],
    [4.2, 23],
    [4.2, 23.35],
    [2.8, 23.35],
    [2.8, 24],
  );
  turn("glass", 0x637b86, [2.8, 24], [3.25, 26.25]);
  turn("plaster", white, [3.25, 26.25], [4.1, 26.25], [4.1, 26.6], [0, 26.6]);
  for (let k = 0; k < 12; k++)
    b.at(x, 0, z, (k * TAU) / 12, () => {
      b.bar("plain", V(0, 24, 2.8), V(0, 26.25, 3.25), 0.085, white, 5);
      b.bar("plain", V(0, 23.35, 4), V(0, 24.4, 4), 0.045, white, 4);
    });
  for (const y of [23.84, 24.4])
    b.tube(
      "plain",
      Array.from({ length: 25 }, (_, i) =>
        V(x + 4 * Math.sin((i * TAU) / 24), y, z + 4 * Math.cos((i * TAU) / 24)),
      ),
      0.045,
      4,
      white,
    );
  b.pillar(x, 0, z, 1.5, 23);
  b.pillar(x, 23, z, 4.2, 0.35);
  b.pillar(x, 23.35, z, 3.1, 2.9);
  b.pillar(x, 26.25, z, 4.1, 0.35);
}

/** The round glass pavilion that stands in the bay beside Clifford Pier. */
function pavilion(b: City): void {
  b.district = "hero-clifford";
  const [x, z, r] = [-58.4, 240.6, 12.2];
  const dome = Array.from({ length: 7 }, (_, i): [number, number] => {
    const a = (i / 6) * (Math.PI / 2);
    return [r * Math.cos(a), 3 + 3.6 * Math.sin(a)];
  });
  b.lathe("gloss", x, z, [[r, 0.1], ...dome], 36, 0x243f43);
  for (let k = 0; k < 18; k += 1) {
    const a = (k / 18) * Math.PI * 2;
    b.tube(
      "plain",
      [[r, 0.1] as const, ...dome.slice(0, 6)].map(([d, y]) =>
        V(x + Math.sin(a) * (d + 0.05), y + 0.05, z + Math.cos(a) * (d + 0.05)),
      ),
      0.09,
      4,
      0xb9c6c4,
    );
  }
  b.lathe(
    "plain",
    x,
    z,
    [
      [r + 0.5, 2.9],
      [r + 0.5, 3.1],
      [r, 3.15],
    ],
    36,
    0xc9d0cd,
  );
  b.pillar(x, 0, z, r, 5);
}

/** The clubhouse on the Padang: tiled roofs in three tiers between two low terraces. */
function cricketClub(b: City): void {
  b.district = "hero-cricket";
  const cream = 0xe6dfcf;
  const green = 0x2f4a44;
  const tile = 0xaa8b78;
  const stone = 0x9b978e;
  const gutter = 0xc9c6bd;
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
    /** The grey stone and white plaster of the annexe by the bowling green. */
    const annexe = (): Outline => {
      const plaster = 0xbcb8b0;
      const bend = Array.from({ length: 6 }, (_, k): P2 => {
        const a = mix(Math.asin(2.1 / 5), HALF, k / 5);
        return [-39 - Math.sin(a) * 5, -2.6 - Math.cos(a) * 5];
      });
      const ring = outward([
        [-18, -6],
        [-36.3, -6],
        [-36.3, -10.3],
        [-41.1, -10.3],
        ...bend,
        [-44, 8],
        [-18, 8],
      ]);
      // Behind the arches of the porch it is dark; everywhere else the plaster wall stands.
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length] as P2;
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;
        const porch = m[1] < -8 && m[0] < -36;
        if (porch) {
          front(b, p, q, 0, 5.4, SMOKE, 3, 5.4, 0x3a3c3a);
          const [ux, uz] = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
          const out = (c: P2): P2 => [c[0] - uz * 0.5, c[1] + ux * 0.5];
          arcade(b, out(p), out(q), 0.2, 5.4, long, stone);
          // White quoins at the corners, and a white hood over the arch.
          b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
            for (let k = 0; k < 9; k += 1)
              for (const s of [0, 1]) {
                const w = k % 2 ? 0.42 : 0.66;
                b.box(
                  "concrete",
                  s ? long - w / 2 + 0.1 : w / 2 - 0.1,
                  0.5 + k * 0.5,
                  0.48,
                  w,
                  0.42,
                  0.2,
                  {
                    color: 0xcac7be,
                    skip: "z",
                  },
                );
              }
            const [r, y] = [long * 0.41, 4.5 - Math.min(long * 0.41, 2.58)];
            b.tube(
              "concrete",
              Array.from({ length: 15 }, (_, k) => {
                const a = (k / 14) * Math.PI;
                return V(long / 2 - Math.cos(a) * r, y + Math.sin(a) * Math.min(r, 2.58), 0.55);
              }),
              0.17,
              6,
              0xe9e7e0,
            );
          });
          return;
        }
        front(b, p, q, 0, 5.4, BLANK, 3, 5.4, long < 1.2 || m[0] < -40 ? stone : plaster);
        if (p === bend[2] && q === bend[3]) {
          b.at(m[0], 0, m[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () =>
            casement(b, 1, long - 0.08, 3.65, 2, 5),
          );
        }
        if (long < 3) return;
        b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
          for (let x = 2.6; x < long - 1; x += 4.4) {
            b.box("concrete", x - 2.1, 0, 0.12, 1, 5.2, 0.5, { color: stone });
            b.at(x, 0, 0.05, 0, () => casement(b, 1.5, 1.7, 2.6, 3, 4));
          }
        });
      });
      b.prism(ring, 0, 5.4);
      band(b, grow(ring, 0.2), 0, 0.7, stone, false);
      band(b, grow(ring, 0.55), 5.1, 5.45, 0xaeada8, false);
      band(b, grow(ring, 0.3), 5.45, 5.8, stone, false);
      band(b, grow(ring, 0.75), 5.8, 6.05, 0xaeada8, false);
      // Steps of red tile up to the porch, between white cheeks.
      for (let k = 0; k < 6; k += 1)
        b.box("concrete", -38.7, 0, -11.1 - k * 0.36, 2.6, 1.05 - k * 0.17, 0.38, {
          color: 0x8a5140,
        });
      for (const x of [-37.2, -40.2])
        b.box("plaster", x, 0, -12.1, 0.3, 1.3, 2.4, { color: plaster });
      return ring;
    };
    for (const [x0, x1] of [
      [-44, -26],
      [9, 36],
    ] as const) {
      const ring = x0 < 0 ? annexe() : block(x0, -11.5, x1, 6.6, 5.4);
      if (x0 > 0) band(b, grow(ring, 0.5), 5.2, 5.6, 0xd6d0c2, false);
      const parapet = 0xb5b3ad;
      band(b, grow(ring, 0.15), 5.6, 6.3, parapet);
      lid(b, "concrete", inset(ring as P2[], 0.4), 6.33, 0x9c9083);
      // Continuous caps follow the curve, with small openings in the parapet below.
      const outside = grow(ring, 0.07);
      const inside = inset(ring as P2[], 0.27);
      for (const y of [6.3, 7.05]) {
        walls(b, "concrete", outside, y, y + 0.2, parapet);
        walls(b, "concrete", [...inside].reverse(), y, y + 0.2, parapet);
        b.poly(
          "concrete",
          outside.map(([x, z]) => V(x, y + 0.2, z)),
          parapet,
          [inside.map(([x, z]) => V(x, y + 0.2, z))],
        );
      }
      inset(ring as P2[], 0.1).forEach((p, i, all) => {
        const q = all[(i + 1) % all.length] as P2;
        const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
        b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
          const n = Math.max(1, Math.round(long / 3.6));
          for (let k = 0; k < n; k += 1) {
            const w = long / n;
            b.box("plaster", (k + 0.5) * w, 6.5, 0, w - (n > 1 ? 0.48 : 0), 0.55, 0.26, {
              color: parapet,
              skip: "yY",
            });
          }
          if (long < 4) return;
          for (let x = 1.1; x < long - 0.6; x += 2.4) {
            b.box("concrete", x, 6.33, -0.65, 0.7, 0.48, 0.7, { color: 0xb09c85 });
            shrub(b, x, 6.76, -0.65, 1 + rand(i, x) * 0.7, 0xb8c68a, i + x);
          }
        });
      });
      // Leave room for people between the small tables.
      for (let k = 0; k < 15; k += 1) {
        const [tx, tz] = [
          x0 + 3 + (k % 5) * ((x1 - x0 - 6) / 4),
          (x0 < 0 ? -3.7 : -8.5) + Math.floor(k / 5) * (x0 < 0 ? 4 : 6),
        ];
        b.box("wood", tx, 7.02, tz, 1, 0.08, 1, { color: 0xbea080 });
        b.box("wood", tx, 6.33, tz, 0.1, 0.69, 0.1, { color: 0x665041 });
        for (const side of [-0.9, 0.9]) {
          b.box("wood", tx + side, 6.33, tz, 0.48, 0.45, 0.48, { color: 0x886e54 });
          b.box("wood", tx + side * 1.2, 6.78, tz, 0.08, 0.46, 0.48, { color: 0xa18465 });
        }
      }
      // Standing seams follow the shallow fall of the metal roof to the blind.
      const [m, long, on] = x0 < 0 ? [-28.7, 15, 5.5] : [(x0 + x1) / 2, x1 - x0 - 4, 0];
      const edge = on - 16.4;
      b.face("metal", V(m + long / 2, 4.85, edge), V(-long, 0, 0), V(0, 0.35, 4.9), 0xbcbdbb);
      for (let x = m - long / 2 + 0.6; x < m + long / 2; x += 1.2)
        b.bar("metal", V(x, 4.89, edge), V(x, 5.24, edge + 4.9), 0.04, 0x82837f, 4);
      b.box("metal", m, 4.69, edge, long, 0.16, 0.13, { color: gutter });
      b.box("plain", m, 3.05, edge + 0.06, long, 1.64, 0.09, { color: green, skip: "Y" });
      b.box("plain", m, 0, on - 12.1, long, 5.1, 0.3, { color: 0x182521 });
      b.box("concrete", m, 0, on - 13.8, long, 1, 4.4, { color: 0x4a504d });
      const n = Math.round(long / 3);
      for (let k = 0; k <= n; k += 1) {
        const post = m - long / 2 + (long * k) / n;
        b.box("wood", post, 0, on - 16.1, 0.14, 4.85, 0.14, { color: green });
        if (k === n) break;
        const x = post + long / (2 * n);
        b.box("wood", x, 1.73, on - 14.5, 1.3, 0.09, 1, { color: 0xb29476 });
        b.box("wood", x, 1, on - 14.5, 0.14, 0.73, 0.14, { color: 0x786451 });
        b.box("wood", x, 1.45, edge - 0.14, 1.8, 0.28, 0.42, { color: green });
        for (const s of [-0.55, 0, 0.55]) {
          shrub(b, x + s, 1.7, edge - 0.14, 0.58, 0x92a378, k + s);
          blossoms(b, x + s, 1.7, edge - 0.14, 0.58, k % 2 ? 0xe4cab8 : 0xce8390, k + s, 6, 0.045);
        }
      }
      for (const y of [1, 1.86])
        b.box("wood", m, y, edge + 0.18, long, 0.12, 0.15, { color: green });
      for (let k = 0; k < n * 8; k += 1)
        b.box("wood", m + ((k + 0.5) / (n * 8) - 0.5) * long, 1.12, edge + 0.18, 0.09, 0.74, 0.09, {
          color: green,
          skip: "yY",
        });
    }
    block(-19.2, -1.5, 12, 18, 10);
    // The stone pavilion over the terrace: two bay windows under a pediment, white stones at its corners.
    // It stands askew on the corner, as on the map.
    b.at(-21.6, 0, -1.1, -2.47, () => {
      block(-4.4, -10, 4.4, 0, 10);
      const trim = 0xc9c4b6;
      b.face("concrete", V(-4.4, 6.3, 0.05), V(8.8, 0, 0), V(0, 3.7, 0), stone);
      for (const x of [-1.95, 1.95]) {
        const bow = Array.from({ length: 7 }, (_, k): P2 => {
          const a = -HALF + (k / 6) * Math.PI;
          return [x + Math.sin(a) * 1.35, Math.cos(a) * 0.8 + 0.05];
        });
        for (let k = 0; k < 6; k += 1) {
          const [p, q] = [bow[k], bow[k + 1]] as [P2, P2];
          b.at(
            (p[0] + q[0]) / 2,
            0,
            (p[1] + q[1]) / 2,
            Math.atan2(q[1] - p[1], p[0] - q[0]) + Math.PI,
            () => casement(b, 6.9, Math.hypot(q[0] - p[0], q[1] - p[1]), 2.1, 1, 4),
          );
        }
        const ring = outward(bow);
        band(b, grow(ring, 0.06), 6.3, 6.9, trim, false);
        band(b, grow(ring, 0.12), 9, 9.7, trim, false);
      }
      for (const x of [-4, 0, 4])
        for (let k = 0; k < 7; k += 1)
          b.box("concrete", x, 6.35 + k * 0.5, 0.1, k % 2 ? 0.45 : 0.75, 0.42, 0.22, {
            color: trim,
          });
      b.box("concrete", 0, 9.7, 0.51, 8.8, 0.3, 1.14, { color: trim });
      b.at(0, 10.87, 1.14, 0, () =>
        b.tube(
          "concrete",
          Array.from({ length: 19 }, (_, k) =>
            V(Math.sin((k / 18) * TAU) * 0.46, Math.cos((k / 18) * TAU) * 0.46, 0),
          ),
          0.1,
          6,
          trim,
        ),
      );
    });
    // Dark glazing behind the open veranda.
    b.box("gloss", -4.4, 0, -1.65, 27.6, 9.6, 0.18, { color: 0x15251f });
    b.box("concrete", -4.4, 5.85, -2.7, 27.6, 0.45, 2.8, { color: cream });
    b.solid(-4.4, 5.85, -2.7, 27.6, 0.45, 2.8);
    b.face("roof", V(-18.4, 4.9, -10.4), V(0, 1.4, 6.6), V(28, 0, 0), tile, true);
    b.face("plain", V(9.6, 3.95, -12.2), V(-28, 0, 0), V(0, 0.95, 1.8), green);
    b.box("plain", -4.4, 3.45, -12.15, 28, 0.5, 0.12, { color: green });
    for (const [y, z, h] of [
      [0, -10, 5],
      [6.3, -3.8, 3.3],
    ] as const) {
      for (let k = 0; k <= 9; k += 1) {
        const x = -17.9 + k * 3;
        b.box("wood", x, y, z, 0.13, h, 0.13, { color: green });
        if (y === 0 && k < 9) {
          b.box("wood", x + 1.5, 0.8, -8.4, 1.4, 0.08, 1, { color: 0xb29476 });
          b.box("wood", x + 1.5, 0, -8.4, 0.15, 0.8, 0.15, { color: 0x786451 });
          shrub(b, x + 1.5, 0, -10.65, 1.35, 0xb8c68a, 80 + k);
        }
      }
      b.box("wood", -4.4, y + 1, z, 27, 0.12, 0.19, { color: green });
      for (let k = 1; k < 54; k += 1)
        if (k % 6)
          b.box("wood", -17.9 + k * 0.5, y, z, 0.08, 1, 0.08, { color: green, skip: "yY" });
    }
    hipped(b, -3.7, 7.5, 0, 34.4, 24, 10, 3.2, tile);
    for (const s of [-1, 1]) {
      b.box("plain", -3.7, 9.84, 7.5 + s * 12, 34.4, 0.18, 0.24, { color: gutter });
      b.box("plain", -3.7 + s * 17.2, 9.84, 7.5, 0.24, 0.18, 23.76, { color: gutter, skip: "zZ" });
      for (const end of [-1, 1])
        b.bar(
          "plain",
          V(-3.7 + end * 17.2, 10.04, 7.5 + s * 12),
          V(-3.7 + end * 5.2, 13.24, 7.5),
          0.09,
          gutter,
          5,
        );
    }
    // A dark row of openings lifts the long top roof off the lower one; its gables are boarded.
    b.box("plain", -4.5, 11, 7.5, 21.6, 2.1, 7.2, { color: 0x1c342d, skip: "yY" });
    for (const z of [3.5, 11.5])
      for (let k = 0; k <= 7; k += 1)
        b.box("plaster", -15 + 3 * k, 11.1, z, 0.18, 2, 0.18, { color: cream });
    // Both gables have much thinner bargeboards than the masonry gables in town.
    for (const [x, z, yaw, centre, depth, w, y, h, edge, color] of [
      [-21.6, -1.1, -2.47, -3.5, 4.55, 4.4, 10, 2.12, 0.25, 0xc9c4b6],
      [-4.5, 7.5, HALF, 0, 12, 4.4, 13.1, 2.8, 0.2, 0xe0ded6],
    ] as const)
      b.at(x, 0, z, yaw, () => {
        b.bar(
          "plain",
          V(0, y + h + 0.04, centre - depth),
          V(0, y + h + 0.04, centre + depth),
          0.12,
          gutter,
          6,
        );
        for (const s of [-1, 1]) {
          b.box("plain", s * w, y - 0.16, centre, 0.24, 0.18, 2 * depth, {
            color: gutter,
            skip: "zZ",
          });
          b.box("plain", s * (w - 0.5), y - 0.22, centre, 0.9, 0.18, 2 * depth - 0.2, {
            color: 0x877e71,
          });
          b.face(
            "roof",
            V(s * w, y, centre - s * depth),
            V(-s * w, h, 0),
            V(0, 0, s * 2 * depth),
            tile,
          );
          b.at(0, y, centre + s * depth, s < 0 ? Math.PI : 0, () => {
            b.quad(
              "plaster",
              [V(-w, 0, 0), V(w, 0, 0), V(0, h, 0), V(0, h, 0)],
              [
                [0, 0],
                [3, 0],
                [1.5, 1],
                [1.5, 1],
              ],
              color,
            );
            for (const side of [-1, 1])
              b.bar("plain", V(side * w, 0, 0.07), V(0, h, 0.07), edge / 2, color, 5);
            b.box("plain", 0, -edge / 2, 0.06, 2 * w, edge, 0.16, { color });
            if (y > 13)
              for (let k = -8; k <= 8; k += 1)
                b.box(
                  "plaster",
                  k * 0.46,
                  0.1,
                  0.04,
                  0.34,
                  h * (1 - (Math.abs(k) * 0.46) / w) - 0.22,
                  0.08,
                  { color: 0xe9e7e0, skip: "zyY" },
                );
          });
        }
        for (let k = 0; k < 3; k += 1)
          b.solid(0, y + (k * h) / 3, centre, 2 * w * (1 - (k + 0.4) / 3.2), h / 3, 2 * depth);
      });
    // The shaded soffit sits just behind the gutter.
    band(
      b,
      outward([
        [-20.82, -4.42],
        [13.42, -4.42],
        [13.42, 19.42],
        [-20.82, 19.42],
      ]),
      9.6,
      9.96,
      0x9b9181,
      false,
    );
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
  pavilion(b);
  cricketClub(b);
}
