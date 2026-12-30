// The real buildings of the district: outlines and heights from OpenStreetMap, raised storey by
// storey, with parapets, plant rooms and tiled roofs. Sorted into tiles, so only what is in view is drawn.
import { Color, Vector3 } from "three";
import { BEYOND, BUILDINGS, type IBuilding } from "../../world/land.js";
import { LAU_PA_SAT } from "../../world/layout.js";
import { inRing } from "../../world/solids.js";
import { rand } from "./builder.js";
import { ALOFT, STRIDE, STYLES } from "./facade.js";
import type { City } from "./furniture.js";
import { dressed } from "./looks.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
type P2 = readonly [number, number];
type Ring = readonly P2[];
const TILE = 256;
export const tileOf = (name: string, x: number, z: number, size = TILE): string =>
  `${name}-${Math.floor(x / size)}_${Math.floor(z / size)}`;

const area = (r: Ring): number =>
  r.reduce((sum, [x, z], i) => {
    const [nx, nz] = r[(i + 1) % r.length] as P2;
    return sum + x * nz - nx * z;
  }, 0) / 2;
/** Outline as pairs in metres, turned so that every wall faces outward (or inward, for a yard). */
function ringOf(p: readonly number[], out = true): Ring {
  const r = Array.from(
    { length: p.length / 2 },
    (_, i): P2 => [(p[i * 2] as number) / 10, (p[i * 2 + 1] as number) / 10],
  );
  return area(r) < 0 === out ? r : r.reverse();
}
/** The outline moved inward by `d`, corners mitred. */
export function inset(r: Ring, d: number): Ring {
  return r.map(([x, z], i) => {
    const [ax, az] = r[(i + r.length - 1) % r.length] as P2;
    const [bx, bz] = r[(i + 1) % r.length] as P2;
    const [l1, l2] = [Math.hypot(x - ax, z - az) || 1, Math.hypot(bx - x, bz - z) || 1];
    const [n1x, n1z] = [(z - az) / l1, -(x - ax) / l1];
    const [n2x, n2z] = [(bz - z) / l2, -(bx - x) / l2];
    const k = d / Math.max(0.35, 1 + n1x * n2x + n1z * n2z);
    return [x + (n1x + n2x) * k, z + (n1z + n2z) * k];
  });
}
/** The upright box of least area round an outline: middle, half sizes, and the turn of its long side. */
function boxOf(r: Ring): {
  x: number;
  z: number;
  long: number;
  short: number;
  dx: number;
  dz: number;
} {
  let best = { dx: 1, dz: 0, long: 0, short: 0, x: 0, z: 0 };
  let least = Number.POSITIVE_INFINITY;
  r.forEach(([x, z], i) => {
    const [nx, nz] = r[(i + 1) % r.length] as P2;
    const l = Math.hypot(nx - x, nz - z);
    if (l < 1) return;
    const [dx, dz] = [(nx - x) / l, (nz - z) / l];
    const u = r.map(([px, pz]) => px * dx + pz * dz);
    const v = r.map(([px, pz]) => -px * dz + pz * dx);
    const [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)];
    if ((u1 - u0) * (v1 - v0) >= least) return;
    least = (u1 - u0) * (v1 - v0);
    const [mu, mv] = [(u0 + u1) / 2, (v0 + v1) / 2];
    const turned = v1 - v0 > u1 - u0;
    best = {
      dx: turned ? -dz : dx,
      dz: turned ? dx : dz,
      long: Math.max(u1 - u0, v1 - v0) / 2,
      short: Math.min(u1 - u0, v1 - v0) / 2,
      x: mu * dx - mv * dz,
      z: mu * dz + mv * dx,
    };
  });
  return best;
}

/** One slope of a roof: height above the eaves = a x + b z + c. A roof is the least of its slopes. */
type Slope = readonly [number, number, number];
function slopes(h: IBuilding, r: Ring): { planes: Slope[]; rise: number } {
  const o = boxOf(r);
  // A narrow terrace house has its ridge along the street, across its own depth.
  const across = h.r === 2 && h.old === 1 && o.short < 5;
  const rise =
    h.rh ??
    (across
      ? Math.min(5, o.long * 0.48)
      : Math.min(h.old ? 3.6 : 8, o.short * (h.r === 3 ? 0.8 : 0.55)));
  /** Falls from the full rise at the middle to nothing `reach` metres out along (dx, dz). */
  const fall = (dx: number, dz: number, reach: number): Slope => {
    const k = rise / reach;
    return [-dx * k, -dz * k, rise + (o.x * dx + o.z * dz) * k];
  };
  const { dx, dz, long, short } = o;
  if (h.r === 1) {
    // The slope faces `rd` (compass): low on that side, high on the other.
    const a = ((h.rd ?? 0) * Math.PI) / 180;
    const [fx, fz] = [Math.sin(a), -Math.cos(a)];
    const reach = r.map(([x, z]) => x * fx + z * fz);
    const [lo, hi] = [Math.min(...reach), Math.max(...reach)];
    const k = rise / (hi - lo || 1);
    return { planes: [[-fx * k, -fz * k, hi * k]], rise };
  }
  if (h.r === 2) {
    const [ax, az, reach] = across ? [dx, dz, long] : [-dz, dx, short];
    return { planes: [fall(ax, az, reach), fall(-ax, -az, reach)], rise };
  }
  if (h.r === 3) {
    // The ends lean in at the same pitch, so a square plan makes a pyramid.
    const k = rise / short;
    const end = (s: number): Slope => [
      -dx * s * k,
      -dz * s * k,
      (long + (o.x * dx + o.z * dz) * s) * k,
    ];
    return {
      planes: [fall(-dz, dx, short), fall(dz, -dx, short), end(1), end(-1)],
      rise,
    };
  }
  // Barrel and dome: tangent planes round the curve.
  const planes: Slope[] = [];
  const turns = h.r === 4 ? 10 : 2;
  for (let k = 0; k < turns; k += 1) {
    const a = (k / turns) * Math.PI * 2 + Math.atan2(dx, -dz);
    for (const e of [0.18, 0.5, 0.85, 1.2]) {
      const [sx, sz] = [Math.sin(a), Math.cos(a)];
      // Tangent to the ellipse (short, rise) at angle e from its foot.
      const m = (rise * Math.cos(e)) / (short * Math.sin(e));
      const c = rise / Math.sin(e);
      planes.push([-sx * m, -sz * m, c + (o.x * sx + o.z * sz) * m]);
    }
  }
  return { planes, rise };
}
const lift = (planes: readonly Slope[], x: number, z: number): number =>
  Math.max(0, Math.min(...planes.map(([a, b, c]) => a * x + b * z + c)));
/** The part of an outline where f(x, z) >= 0, f linear. */
function clip(r: Ring, f: (x: number, z: number) => number): Ring {
  const out: P2[] = [];
  r.forEach((p, i) => {
    const q = r[(i + 1) % r.length] as P2;
    const [a, b] = [f(...(p as [number, number])), f(...(q as [number, number]))];
    if (a >= 0) out.push(p);
    if (a >= 0 !== b >= 0) {
      const t = a / (a - b);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

/** One wall from `p` to `q` (outside on the right hand of someone inside), its top free to slope. */
function wall(
  b: City,
  p: P2,
  q: P2,
  y0: number,
  yp: number,
  yq: number,
  s: number,
  color: number,
  storey: number,
): void {
  const look = STYLES[s] as (typeof STYLES)[number];
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (long < 0.05) return;
  const bays = Math.min(
    STRIDE - 3,
    Math.max(long < look.bay * 0.6 ? 0 : 1, Math.round(long / look.bay)),
  );
  // A wall narrower than a bay stays blank: it shows the pier between two windows.
  const [u0, u1] = bays === 0 ? [0.999, 1.001] : [1, 1 + bays];
  const v = (y: number): number => (y0 > 1 ? ALOFT : 0) + (y - y0) / storey;
  const u = s * STRIDE;
  b.quad(
    "facade",
    [V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(q[0], yq, q[1]), V(p[0], yp, p[1])],
    [
      [u + u0, v(y0)],
      [u + u1, v(y0)],
      [u + u1, v(yq)],
      [u + u0, v(yp)],
    ],
    color,
  );
}
/** The storey height that puts whole storeys into `tall` metres. */
const storeyOf = (s: number, tall: number): number =>
  tall / Math.max(1, Math.round(tall / (STYLES[s] as (typeof STYLES)[number]).floor));

function flatRoof(b: City, r: Ring, holes: readonly Ring[], h: IBuilding): void {
  const size = Math.abs(area(r));
  const rim = size > 40 && h.t - h.b > 3 && h.t > 6 ? (h.t > 60 ? 1.5 : 0.9) : 0;
  const lid = [0x838a90, 0x9ea4a7, 0x70777c, 0x918f8a][Math.floor(rand(size, h.t) * 4)] as number;
  const up = (q: Ring, y: number): Vector3[] => q.map(([x, z]) => V(x, y, z));
  if (rim === 0) {
    b.poly(
      "concrete",
      up(r, h.t),
      h.rc ?? lid,
      holes.map((q) => up(q, h.t)),
    );
    return;
  }
  const inner = inset(r, 0.4);
  const top = h.t + rim;
  b.poly(
    "concrete",
    up(inner, h.t),
    h.rc ?? lid,
    holes.map((q) => up(q, h.t)),
  );
  r.forEach((p, i) => {
    const j = (i + 1) % r.length;
    const q = r[j] as P2;
    const [ip, iq] = [inner[i] as P2, inner[j] as P2];
    const uv = [
      [0, 0],
      [1, 0],
      [1, 0.2],
      [0, 0.2],
    ] as const;
    // The parapet carries the wall on upward: the pier between two windows, a storey nobody has.
    const blank = h.s * STRIDE + 1;
    b.quad(
      "facade",
      [V(p[0], h.t, p[1]), V(q[0], h.t, q[1]), V(q[0], top, q[1]), V(p[0], top, p[1])],
      [
        [blank - 0.001, ALOFT],
        [blank + 0.001, ALOFT],
        [blank + 0.001, ALOFT + 0.002],
        [blank - 0.001, ALOFT + 0.002],
      ],
      h.c,
    );
    b.quad(
      "concrete",
      [V(p[0], top, p[1]), V(q[0], top, q[1]), V(iq[0], top, iq[1]), V(ip[0], top, ip[1])],
      uv,
      0xc3c6c5,
    );
    b.quad(
      "concrete",
      [V(iq[0], h.t, iq[1]), V(ip[0], h.t, ip[1]), V(ip[0], top, ip[1]), V(iq[0], top, iq[1])],
      uv,
      0xaaaeae,
    );
  });
  if (size < 150 || h.t < 12) return;
  // Plant room, cooling towers, ducts.
  const o = boxOf(r);
  const yaw = Math.atan2(-o.dz, o.dx);
  const flat = r.flatMap(([x, z]) => [x, z]);
  const seed = Math.round(o.x * 3 + o.z);
  b.at(o.x, h.t, o.z, yaw, () => {
    const [w, d] = [o.long * (0.5 + rand(seed) * 0.3), o.short * 0.8];
    const fits = [-1, 1].every((s) =>
      [-1, 1].every((k) => {
        const [x, , z] = b.world((w / 2) * s, 0, (d / 2) * k);
        return inRing(flat, x, z);
      }),
    );
    const tall = 2.6 + rand(seed, 1) * 2.4;
    if (fits) {
      b.box("concrete", 0, 0, 0, w, tall, d, { color: 0xb4b9ba, skip: "y" });
      b.solid(0, 0, 0, w, tall, d);
    }
    for (let k = 0; k < Math.min(9, size / 120); k += 1) {
      const [x, z] = [
        (rand(seed, k, 2) - 0.5) * o.long * 1.7,
        (rand(seed, k, 3) - 0.5) * o.short * 1.7,
      ];
      const [wx, , wz] = b.world(x, 0, z);
      if (!inRing(flat, wx, wz) || (Math.abs(x) < w / 2 + 1.4 && Math.abs(z) < d / 2 + 1.4))
        continue;
      b.box("metal", x, 0.3, z, 2.2, 1.5 + rand(seed, k) * 0.8, 1.6, {
        color: 0xc4c8c6,
      });
      b.box("concrete", x, 0, z, 2, 0.3, 1.4, { color: 0x9b978e, skip: "yY" });
    }
  });
}

function pitched(b: City, r: Ring, h: IBuilding, planes: readonly Slope[]): void {
  // A roof the map paints pale is not tiled.
  const pale = h.rc !== undefined && (h.rc & 0xff) > 0xb0;
  const key = !pale && (h.old === 1 || h.r === 2 || (h.r === 3 && h.t < 40)) ? "roof" : "metal";
  const color =
    // The map says "red" of every clay roof; their real colours run from orange to brown.
    key === "roof"
      ? ([0xd08a50, 0xc27c48, 0xab6c48][Math.floor(rand(h.t, r.length) * 3)] as number)
      : (h.rc ?? 0xb9c0c2);
  planes.forEach((a, i) => {
    let part = r;
    planes.forEach((c, j) => {
      if (i !== j && part.length > 2)
        part = clip(part, (x, z) => c[0] * x + c[1] * z + c[2] - (a[0] * x + a[1] * z + a[2]));
    });
    if (part.length < 3 || Math.abs(area(part)) < 0.05) return;
    b.poly(
      key,
      part.map(([x, z]) => V(x, h.t + Math.max(0, a[0] * x + a[1] * z + a[2]), z)),
      color,
    );
  });
}

/** Mappers write pure "red" or "blue" for what is brick and tinted glass in the real light. */
function weathered(color: number): number {
  const c = new Color(color);
  const { h, s, l } = c.getHSL({ h: 0, l: 0, s: 0 });
  return c.setHSL(h, Math.min(s, 0.34), Math.min(l, 0.86)).getHex();
}

function building(b: City, whole: IBuilding): void {
  // A band that skyline.ts fills: the walls stop below it and go on above it.
  const { cut, ...raw } = whole;
  if (cut !== undefined) {
    building(b, { ...raw, r: 0, t: cut[0] });
    if (cut[1] < raw.t) building(b, { ...raw, b: cut[1] });
    return;
  }
  // The mall under the hotel towers is all glass; the map only says "building".
  const [x, z] = [(raw.p[0] as number) / 10, (raw.p[1] as number) / 10];
  const mall = x > 480 && x < 690 && z > 60 && z < 620 && raw.t > 6;
  // The map paints a glass tower in the colour it has from afar; its frames are darker.
  const frames = raw.s === 0 || raw.s === 1 || raw.s === 14 ? 0.55 : raw.old === 1 ? 1 : 0.86;
  const h: IBuilding = {
    ...raw,
    ...(mall ? { s: 14 } : {}),
    c: mall ? 0xb6c6ca : new Color(weathered(raw.c)).multiplyScalar(frames).getHex(),
    ...(raw.rc === undefined ? {} : { rc: weathered(raw.rc) }),
  };
  const r = ringOf(h.p);
  const holes = (h.h ?? []).map((q) => ringOf(q, false));
  const roof = h.r === 0 ? undefined : slopes(h, r);
  // `t` in the data is the very top; the eaves lie lower by the rise of the roof.
  const eaves = roof === undefined || h.old === 1 ? h.t : Math.max(h.b + 0.5, h.t - roof.rise);
  const top = { ...h, t: eaves };
  const storey = storeyOf(h.s, eaves - h.b);
  for (const ring of [r, ...holes])
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length] as P2;
      const cuts = [0, 1];
      if (roof !== undefined)
        for (const [k, a] of roof.planes.entries())
          for (const c of roof.planes.slice(k + 1)) {
            const f = ([x, z]: P2): number => (a[0] - c[0]) * x + (a[1] - c[1]) * z + a[2] - c[2];
            const [fp, fq] = [f(p), f(q)];
            if (fp * fq < 0) cuts.push(fp / (fp - fq));
          }
      cuts.sort((m, n) => m - n);
      for (let k = 0; k < cuts.length - 1; k += 1) {
        const at = (t: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        const [m, n] = [at(cuts[k] as number), at(cuts[k + 1] as number)];
        const up = (c: P2): number =>
          eaves + (roof === undefined ? 0 : lift(roof.planes, c[0], c[1]));
        wall(b, m, n, h.b, up(m), up(n), h.s, h.c, storey);
      }
    });
  if (roof === undefined) flatRoof(b, r, holes, top);
  else pitched(b, r, top, roof.planes);
  if (h.b > 0.5)
    b.poly(
      "concrete",
      r.map(([x, z]) => V(x, h.b, z)),
      0xb3afa6,
      [],
      true,
    );
  if (h.t - h.b > 0.6) b.prism(r, h.b, roof === undefined ? h.t + 0.6 : h.t, false);
}

/** The paint the mappers gave the supertrees; gardens.ts grows those. */
export const SUPERTREE = 0x7ed631;
/** Parts on the map that the landmark files build by hand. */
const SCULPTED = new Set(["The Canopy", "DBS Foundation Outdoor Theatre"]);
export function buildTowers(b: City): void {
  for (const h of BUILDINGS) {
    if (h.n === "Old Customs House") continue; // Open terraces in skyline.ts.
    // A plain shaft on the map right beside the Merlion, which no photograph shows.
    if (h.c === SUPERTREE || SCULPTED.has(h.n) || (h.t === 11.1 && h.p[0] === -52)) continue;
    // The market is sculpted whole; the map has its annexes as plain boxes.
    if (
      Math.hypot((h.p[0] as number) / 10 - LAU_PA_SAT.x, (h.p[1] as number) / 10 - LAU_PA_SAT.z) <
        44 &&
      h.t < 30
    )
      continue;
    b.district = tileOf("town", (h.p[0] as number) / 10, (h.p[1] as number) / 10);
    const seen = dressed(h);
    if (seen !== undefined) building(b, seen);
  }
  for (const h of BEYOND) {
    b.district = tileOf("beyond", (h.p[0] as number) / 10, (h.p[1] as number) / 10, 2400);
    const r = ringOf(h.p);
    const color = [
      0xdad6cc, 0xcdbf9f, 0xc4c8ca, 0xd2bb95, 0xa5abae, 0xc48d80, 0xb89c62, 0xe4e2dc, 0x7f878e,
    ][Math.floor(rand(h.t, h.p[0]) * 9)] as number;
    const storey = storeyOf(h.s, h.t);
    r.forEach((p, i) => wall(b, p, r[(i + 1) % r.length] as P2, 0, h.t, h.t, h.s, color, storey));
    // The old quarters round the core are streets of small tiled houses.
    const tiled = h.t < 16 && Math.abs(area(r)) < 420;
    b.poly(
      tiled ? "roof" : "concrete",
      r.map(([x, z]) => V(x, h.t, z)),
      tiled ? 0x8a6450 : 0x9da3a7,
    );
  }
}
