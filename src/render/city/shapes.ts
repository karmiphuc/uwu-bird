// Curved skins for the landmarks: a grid of points from a formula, lit with its true normals.
import { MathUtils, Vector3 } from "three";
import type { City } from "./furniture.js";
import { ALOFT, STRIDE } from "./facade.js";
import type { SurfaceKey } from "./materials.js";

export const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const ease = (t: number): number => MathUtils.smoothstep(t, 0, 1);
export type Outline = readonly (readonly [number, number])[];
type Look = {
  color?: number;
  /** Turns the skin's outside round. */
  flip?: boolean;
  /** Facade picture: style, bays along u, storeys along v. */
  front?: readonly [style: number, bays: number, storeys: number];
  /** Leaves cells out. */
  skip?: (i: number, j: number) => boolean;
};

/** A skin over u and v in 0..1. Seen from outside, u runs right and v runs up. */
export function skin(
  b: City,
  key: SurfaceKey,
  f: (u: number, v: number) => Vector3,
  nu: number,
  nv: number,
  look: Look = {},
): void {
  const at = Array.from({ length: nv + 1 }, (_, j) =>
    Array.from({ length: nu + 1 }, (_, i) => f(i / nu, j / nv)),
  );
  const e = 1e-3;
  const normal = at.map((row, j) =>
    row.map((_, i) => {
      const [u, v] = [i / nu, j / nv];
      const du = f(Math.min(1, u + e), v).sub(f(Math.max(0, u - e), v));
      const dv = f(u, Math.min(1, v + e)).sub(f(u, Math.max(0, v - e)));
      const n = du.cross(dv);
      // At a pole one direction has no length: take the normal a little further in.
      if (n.lengthSq() < 1e-14) {
        const w = v < 0.5 ? v + 0.02 : v - 0.02;
        n.copy(f(Math.min(1, u + e), w).sub(f(Math.max(0, u - e), w))).cross(
          f(u, Math.min(1, w + e)).sub(f(u, Math.max(0, w - e))),
        );
      }
      return look.flip ? n.normalize().negate() : n.normalize();
    }),
  );
  const t = b.surfaces[key].tile;
  let run = 0;
  for (let j = 0; j < nv; j += 1) {
    const rise = (at[j]?.[0] as Vector3).distanceTo(at[j + 1]?.[0] as Vector3);
    let along = 0;
    for (let i = 0; i < nu; i += 1) {
      const c = [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j + 1],
      ] as const;
      const step = (at[j]?.[i] as Vector3).distanceTo(at[j]?.[i + 1] as Vector3);
      const order = look.flip ? ([1, 0, 3, 2] as const) : ([0, 1, 2, 3] as const);
      if (!look.skip?.(i, j))
        b.quad(
          key,
          order.map((k) => at[c[k][1]]?.[c[k][0]]) as unknown as [
            Vector3,
            Vector3,
            Vector3,
            Vector3,
          ],
          order.map((k): [number, number] => {
            const [ci, cj] = c[k];
            if (look.front !== undefined) {
              const [s, bays, storeys] = look.front;
              return [s * STRIDE + 1 + (ci / nu) * bays, ALOFT + (cj / nv) * storeys];
            }
            return [(along + (ci - i) * step) / t, (run + (cj - j) * rise) / t];
          }),
          look.color,
          order.map((k) => normal[c[k][1]]?.[c[k][0]] as Vector3),
        );
      along += step;
    }
    run += rise;
  }
}

/** The closed outline as a line of its own: t in 0..1 gives the point that far round it. */
export function around(ring: Outline): (t: number) => readonly [number, number] {
  const lengths = ring.map((p, i) => {
    const q = ring[(i + 1) % ring.length] as readonly [number, number];
    return Math.hypot(q[0] - p[0], q[1] - p[1]);
  });
  const all = lengths.reduce((a, c) => a + c, 0);
  return (t) => {
    let rest = (((t % 1) + 1) % 1) * all;
    for (let i = 0; i < ring.length; i += 1) {
      const l = lengths[i] as number;
      if (rest <= l || i === ring.length - 1) {
        const [p, q] = [ring[i], ring[(i + 1) % ring.length]] as [
          readonly [number, number],
          readonly [number, number],
        ];
        const k = l === 0 ? 0 : rest / l;
        return [mix(p[0], q[0], k), mix(p[1], q[1], k)];
      }
      rest -= l;
    }
    return ring[0] as readonly [number, number];
  };
}
/** Rounds the corners of an outline by cutting them, `n` times. */
export function rounded(ring: Outline, n = 2): Outline {
  let out = ring;
  for (let k = 0; k < n; k += 1)
    out = out.flatMap((p, i) => {
      const q = out[(i + 1) % out.length] as readonly [number, number];
      return [
        [mix(p[0], q[0], 0.25), mix(p[1], q[1], 0.25)],
        [mix(p[0], q[0], 0.75), mix(p[1], q[1], 0.75)],
      ] as const;
    });
  return out;
}
export const middle = (ring: Outline): readonly [number, number] => [
  ring.reduce((s, p) => s + p[0], 0) / ring.length,
  ring.reduce((s, p) => s + p[1], 0) / ring.length,
];
/** Outlines in land.ts run either way round; walls want the outside on the right of someone inside. */
export function outward(ring: Outline): Outline {
  const area = ring.reduce((s, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length] as readonly [number, number];
    return s + x * nz - nx * z;
  }, 0);
  return area < 0 ? ring : [...ring].reverse();
}
/** Upright walls round an outline. */
export function walls(
  b: City,
  key: SurfaceKey,
  ring: Outline,
  y0: number,
  y1: number,
  color = 0xffffff,
): void {
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length] as readonly [number, number];
    b.face(key, V(p[0], y0, p[1]), V(q[0] - p[0], 0, q[1] - p[1]), V(0, y1 - y0, 0), color);
  });
}
/** One wall with windows in it, whole bays and storeys, from `p` to `q`: outside on the right of someone inside. */
export function front(
  b: City,
  p: readonly [number, number],
  q: readonly [number, number],
  y0: number,
  y1: number,
  style: number,
  bay: number,
  storey: number,
  color: number,
  lobby = false,
): void {
  const floors = Math.max(1, Math.round((y1 - y0) / storey));
  const base = lobby ? 0 : ALOFT;
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  // Too narrow for a window: the pier between two of them.
  const [u0, u1] = long < bay * 0.5 ? [0.999, 1.001] : [1, 1 + Math.max(1, Math.round(long / bay))];
  const u = style * STRIDE;
  b.quad(
    "facade",
    [V(p[0], y0, p[1]), V(q[0], y0, q[1]), V(q[0], y1, q[1]), V(p[0], y1, p[1])],
    [
      [u + u0, base],
      [u + u1, base],
      [u + u1, base + floors],
      [u + u0, base + floors],
    ],
    color,
  );
}
type Rest = [
  y0: number,
  y1: number,
  style: number,
  bay: number,
  storey: number,
  color: number,
  lobby?: boolean,
];
export function fronts(b: City, ring: Outline, ...rest: Rest): void {
  ring.forEach((p, i) =>
    front(b, p, ring[(i + 1) % ring.length] as readonly [number, number], ...rest),
  );
}
export const lid = (
  b: City,
  key: SurfaceKey,
  ring: Outline,
  y: number,
  color: number,
  down = false,
): void =>
  b.poly(
    key,
    ring.map(([x, z]) => V(x, y, z)),
    color,
    [],
    down,
  );

/** A roof with two slopes (or a round one) and white fronts at its ends; its ridge runs along local X. */
export function gable(
  b: City,
  x: number,
  z: number,
  yaw: number,
  long: number,
  wide: number,
  y: number,
  rise: number,
  tile: number,
  wall: number,
  round = false,
  cover: SurfaceKey = "roof",
): void {
  const [l, w, n] = [long / 2, wide / 2, round ? 12 : 2];
  const r = (w * w + rise * rise) / (2 * rise);
  const high = (t: number): number =>
    round ? Math.sqrt(Math.max(0, r * r - (t * w) ** 2)) - r + rise : rise * (1 - Math.abs(t));
  b.at(x, 0, z, yaw, () => {
    for (let i = 0; i < n; i += 1) {
      const [t0, t1] = [-1 + (2 * i) / n, -1 + (2 * (i + 1)) / n];
      const [h0, h1] = [high(t0), high(t1)];
      b.face(
        round ? "plain" : cover,
        V(-l, y + h0, t0 * w),
        V(0, h1 - h0, (t1 - t0) * w),
        V(long, 0, 0),
        tile,
        true,
      );
      for (const s of [-1, 1]) {
        const [a, c, ha, hc] = s < 0 ? [t0, t1, h0, h1] : [t1, t0, h1, h0];
        b.quad(
          "plaster",
          [
            V(s * l, y, a * w),
            V(s * l, y, c * w),
            V(s * l, y + hc, c * w),
            V(s * l, y + ha, a * w),
          ],
          [
            [a * 2, 0],
            [c * 2, 0],
            [c * 2, hc / 3],
            [a * 2, ha / 3],
          ],
          wall,
          // The strip ends in a point: its corners cannot tell which way it looks.
          Array.from({ length: 4 }, () => V(s, 0, 0)),
        );
        b.bar("plain", V(s * l, y + h0, t0 * w), V(s * l, y + h1, t1 * w), 0.32, wall, 5);
      }
    }
    for (const s of [-1, 1]) b.bar("plain", V(s * l, y, -w), V(s * l, y, w), 0.3, wall, 5);
    for (let k = 0; k < 3; k += 1)
      b.solid(0, y + (k * rise) / 3, 0, long, rise / 3, wide * (1 - (k + 0.4) / 3.2));
  });
}
/** A wall of round arches from `p` to `q`, dark behind. */
export function arcade(
  b: City,
  p: readonly [number, number],
  q: readonly [number, number],
  y0: number,
  y1: number,
  bay: number,
  color: number,
): void {
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = Math.max(1, Math.round(long / bay));
  const w = long / n;
  const a = w * 0.41;
  const top = y1 - 0.9;
  const rise = Math.min(a, (top - y0) * 0.6);
  b.at(p[0], 0, p[1], Math.atan2(p[1] - q[1], q[0] - p[0]), () => {
    const piece = (x0: number, x1: number, h0: number, h1: number): void =>
      b.quad(
        "plaster",
        [V(x0, h0, 0), V(x1, h1, 0), V(x1, y1, 0), V(x0, y1, 0)],
        [
          [x0 / 3, h0 / 3],
          [x1 / 3, h1 / 3],
          [x1 / 3, y1 / 3],
          [x0 / 3, y1 / 3],
        ],
        color,
      );
    for (let i = 0; i < n; i += 1) {
      const m = (i + 0.5) * w;
      const arch = Array.from({ length: 13 }, (_, k): [number, number] => {
        const e = (k / 12) * Math.PI;
        return [m - Math.cos(e) * a, top - rise + Math.sin(e) * rise];
      });
      piece(i * w, m - a, y0, y0);
      piece(m + a, (i + 1) * w, y0, y0);
      arch.slice(1).forEach(([x, h], k) => {
        const [ox, oh] = arch[k] as [number, number];
        piece(ox, x, oh, h);
      });
      b.tube(
        "plain",
        [V(m - a, y0, 0), ...arch.map(([x, h]) => V(x, h, 0)), V(m + a, y0, 0)],
        0.16,
        5,
        color,
      );
    }
  });
}
