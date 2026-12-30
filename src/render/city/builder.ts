// Collects the city's fixed geometry. Every part is written straight into one growing buffer per
// material and district, so a whole block of flats ends up as a handful of draws. Parts are placed
// in a local frame (`at`), and wall textures are measured in metres, never stretched.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  type Material,
  Mesh,
  Path,
  Quaternion,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from "three";
import type { IBox, IPerch, IPillar } from "../../world/contracts.js";

/** A picture's place in an atlas, in texels from the top left: x, y, width, height. */
export type Rect = readonly [number, number, number, number];
export interface ISurface {
  readonly material: Material;
  /** Metres one repeat of the texture covers; for an atlas, its size in texels. */
  readonly tile: number;
  readonly atlas?: readonly [number, number];
  readonly castShadow?: boolean;
  readonly receiveShadow?: boolean;
}
export interface IPartOptions {
  color?: number;
  yaw?: number;
  /** Leave these faces out: any of "x X y Y z Z" (small letter = negative side). */
  skip?: string;
  /** Turns the texture a quarter, for planks that run the other way. */
  turn?: boolean;
}

class Bucket {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly uv: number[] = [];
  readonly color: number[] = [];
  readonly index: number[] = [];
}

/** The same number for the same key, 0..1: windows and curtains never change between runs. */
export function rand(a: number, b = 0, c = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

const tint = new Color();
const V = (x = 0, y = 0, z = 0): Vector3 => new Vector3(x, y, z);

/** One material's share of a sculpture, packed by `tools/blender/merlion.py`. */
export interface ISculpture {
  readonly position: string;
  readonly normal: string;
  readonly color: string;
  readonly index: string;
}
const SIX = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
/** Base64 by hand: the native player promises no `atob`. */
function bytes(text: string): Uint8Array<ArrayBuffer> {
  const end = text.indexOf("=");
  const n = end < 0 ? text.length : end;
  const out = new Uint8Array(Math.floor((n * 3) / 4));
  for (let i = 0, held = 0, k = 0; i < n; i += 1) {
    held = ((held << 6) | SIX.indexOf(text.charAt(i))) & 0xffffff;
    if (i % 4 > 0) {
      out[k] = held >> (6 - 2 * (i % 4));
      k += 1;
    }
  }
  return out;
}

export class Builder<K extends string> {
  readonly boxes: IBox[] = [];
  readonly pillars: IPillar[] = [];
  readonly perches: IPerch[] = [];
  district = "city";
  #buckets = new Map<string, Bucket>();
  #x = 0;
  #y = 0;
  #z = 0;
  #yaw = 0;
  #cos = 1;
  #sin = 0;

  constructor(readonly surfaces: Readonly<Record<K, ISurface>>) {}

  /** Runs `draw` in a frame at (x, y, z) turned by `yaw`, inside the current frame. */
  at(x: number, y: number, z: number, yaw: number, draw: () => void): void {
    const old = [this.#x, this.#y, this.#z, this.#yaw] as const;
    const [wx, wy, wz] = this.world(x, y, z);
    this.#frame(wx, wy, wz, this.#yaw + yaw);
    draw();
    this.#frame(...old);
  }
  #frame(x: number, y: number, z: number, yaw: number): void {
    this.#x = x;
    this.#y = y;
    this.#z = z;
    this.#yaw = yaw;
    this.#cos = Math.cos(yaw);
    this.#sin = Math.sin(yaw);
  }
  world(x: number, y: number, z: number): [number, number, number] {
    return [
      this.#x + x * this.#cos + z * this.#sin,
      this.#y + y,
      this.#z - x * this.#sin + z * this.#cos,
    ];
  }

  #bucket(key: K): Bucket {
    const id = `${this.district}|${key}`;
    let bucket = this.#buckets.get(id);
    if (bucket === undefined) {
      bucket = new Bucket();
      this.#buckets.set(id, bucket);
    }
    return bucket;
  }
  #vertex(b: Bucket, p: Vector3, n: Vector3, u: number, v: number): void {
    const [x, y, z] = this.world(p.x, p.y, p.z);
    b.position.push(x, y, z);
    b.normal.push(n.x * this.#cos + n.z * this.#sin, n.y, -n.x * this.#sin + n.z * this.#cos);
    b.uv.push(u, v);
    b.color.push(tint.r, tint.g, tint.b);
  }

  /** Four corners, anticlockwise seen from outside, starting bottom left. */
  quad(
    key: K,
    corners: readonly [Vector3, Vector3, Vector3, Vector3],
    uv: readonly (readonly [number, number])[],
    color = 0xffffff,
    normals?: readonly Vector3[],
  ): void {
    const b = this.#bucket(key);
    tint.set(color);
    const n = V()
      .subVectors(corners[1], corners[0])
      .cross(V().subVectors(corners[3], corners[0]))
      .normalize();
    const start = b.position.length / 3;
    corners.forEach((p, i) => {
      const at = uv[i] ?? [0, 0];
      this.#vertex(b, p, normals?.[i] ?? n, at[0], at[1]);
    });
    b.index.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  /** A sculpture from `src/world/data`, `k` times its size, its texture laid on in metres. */
  sculpture(key: K, part: ISculpture, k = 1): void {
    const b = this.#bucket(key);
    const start = b.position.length / 3;
    const at = new Int16Array(bytes(part.position).buffer);
    const normal = new Int8Array(bytes(part.normal).buffer);
    const color = bytes(part.color);
    for (let i = 0; i < at.length; i += 3) {
      const p = V(at[i], at[i + 1], at[i + 2]).multiplyScalar(k / 1000);
      const n = V(normal[i], normal[i + 1], normal[i + 2]).normalize();
      const across = Math.abs(n.x) > Math.abs(n.z) ? p.z : p.x;
      tint.setRGB((color[i] ?? 0) / 255, (color[i + 1] ?? 0) / 255, (color[i + 2] ?? 0) / 255);
      this.#vertex(b, p, n, across, Math.abs(n.y) > 0.8 ? p.z : p.y);
    }
    for (const i of new Uint16Array(bytes(part.index).buffer)) b.index.push(start + i);
  }

  /** A flat rectangle whose texture is measured in metres. `u` and `v` are its two edges. */
  face(key: K, o: Vector3, u: Vector3, v: Vector3, color = 0xffffff, turn = false): void {
    const t = this.surfaces[key].tile;
    const lu = u.length() / t;
    const lv = v.length() / t;
    const du = u.clone().normalize();
    const dv = v.clone().normalize();
    // Anchored to where the wall stands, so neighbours line up and no two walls start alike.
    const u0 = o.dot(du) / t;
    const v0 = o.dot(dv) / t;
    const p = (a: number, c: number): [number, number] => (turn ? [c, a] : [a, c]);
    this.quad(
      key,
      [o, V().addVectors(o, u), V().addVectors(o, u).add(v), V().addVectors(o, v)],
      [p(u0, v0), p(u0 + lu, v0), p(u0 + lu, v0 + lv), p(u0, v0 + lv)],
      color,
    );
  }

  /** A flat outline with holes, seen from above (`down`: from below). Texture in metres of ground. */
  poly(
    key: K,
    outline: readonly Vector3[],
    color = 0xffffff,
    holes: readonly (readonly Vector3[])[] = [],
    down = false,
  ): void {
    const flat = (r: readonly Vector3[]): Vector2[] => r.map((p) => new Vector2(p.x, p.z));
    const shape = new Shape(flat(outline));
    for (const h of holes) shape.holes.push(new Path(flat(h)));
    const cut = new ShapeGeometry(shape);
    // The cut comes back flat and in its own order; the corners are found again by where they lie.
    const id = (x: number, z: number): string => `${Math.fround(x)}:${Math.fround(z)}`;
    const corners = new Map([...outline, ...holes.flat()].map((p) => [id(p.x, p.z), p]));
    const at = cut.getAttribute("position");
    const all = Array.from(
      { length: at.count },
      (_, i) => corners.get(id(at.getX(i), at.getY(i))) ?? V(at.getX(i), outline[0]?.y, at.getY(i)),
    );
    const order = Array.from(cut.index?.array ?? []);
    cut.dispose();
    const faces = Array.from({ length: order.length / 3 }, (_, i) => order.slice(i * 3, i * 3 + 3));
    const t = this.surfaces[key].tile;
    const b = this.#bucket(key);
    tint.set(color);
    const n = V(0, down ? -1 : 1, 0);
    let size = 0;
    const side = (f: readonly number[]): Vector3 => {
      const [p, q, r] = f.map((i) => all[i] as Vector3) as [Vector3, Vector3, Vector3];
      return V().subVectors(q, p).cross(V().subVectors(r, p));
    };
    for (const f of faces) {
      const c = side(f);
      if (c.lengthSq() > size) {
        size = c.lengthSq();
        n.copy(c).normalize();
        if (n.y < 0 !== down) n.negate();
      }
    }
    const start = b.position.length / 3;
    for (const p of all) this.#vertex(b, p, n, p.x / t, -p.z / t);
    for (const f of faces) {
      const [p, q, r] = f as [number, number, number];
      if (side(f).y < 0 === down) b.index.push(start + p, start + q, start + r);
      else b.index.push(start + p, start + r, start + q);
    }
  }

  /** A box standing on `y0`, centred on (x, z). */
  box(
    key: K,
    x: number,
    y0: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    options: IPartOptions = {},
  ): void {
    if (options.yaw) {
      const { yaw, ...rest } = options;
      this.at(x, y0, z, yaw, () => this.box(key, 0, 0, 0, sx, sy, sz, rest));
      return;
    }
    const { color = 0xffffff, skip = "", turn = false } = options;
    const a = x - sx / 2;
    const c = z - sz / 2;
    const b = x + sx / 2;
    const d = z + sz / 2;
    const y1 = y0 + sy;
    if (!skip.includes("Z")) this.face(key, V(a, y0, d), V(sx, 0, 0), V(0, sy, 0), color, turn);
    if (!skip.includes("z")) this.face(key, V(b, y0, c), V(-sx, 0, 0), V(0, sy, 0), color, turn);
    if (!skip.includes("X")) this.face(key, V(b, y0, d), V(0, 0, -sz), V(0, sy, 0), color, turn);
    if (!skip.includes("x")) this.face(key, V(a, y0, c), V(0, 0, sz), V(0, sy, 0), color, turn);
    if (!skip.includes("Y")) this.face(key, V(a, y1, d), V(sx, 0, 0), V(0, 0, -sz), color, turn);
    if (!skip.includes("y")) this.face(key, V(a, y0, c), V(sx, 0, 0), V(0, 0, sz), color, turn);
  }

  /** An upright panel centred on (x, y, z), facing +Z turned by `yaw`, showing one atlas picture. */
  panel(
    key: K,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    rect: Rect,
    options: { yaw?: number; color?: number; both?: boolean; flip?: boolean } = {},
  ): void {
    const [aw, ah] = this.surfaces[key].atlas ?? [1, 1];
    // Half a texel in, so the neighbour never bleeds across the edge.
    let u0 = (rect[0] + 0.5) / aw;
    let u1 = (rect[0] + rect[2] - 0.5) / aw;
    if (options.flip) [u0, u1] = [u1, u0];
    const v0 = 1 - (rect[1] + rect[3] - 0.5) / ah;
    const v1 = 1 - (rect[1] + 0.5) / ah;
    this.at(x, y, z, options.yaw ?? 0, () => {
      const uv = [
        [u0, v0],
        [u1, v0],
        [u1, v1],
        [u0, v1],
      ] as const;
      this.quad(
        key,
        [V(-w / 2, -h / 2), V(w / 2, -h / 2), V(w / 2, h / 2), V(-w / 2, h / 2)],
        uv,
        options.color,
      );
      if (options.both)
        this.quad(
          key,
          [V(w / 2, -h / 2), V(-w / 2, -h / 2), V(-w / 2, h / 2), V(w / 2, h / 2)],
          uv,
          options.color,
        );
    });
  }

  /** A solid of revolution about the upright axis at (x, z); `profile` is [radius, y] upward. */
  lathe(
    key: K,
    x: number,
    z: number,
    profile: readonly (readonly [number, number])[],
    segments = 12,
    color = 0xffffff,
    squash = 1,
  ): void {
    const b = this.#bucket(key);
    tint.set(color);
    const t = this.surfaces[key].tile;
    const start = b.position.length / 3;
    const row = segments + 1;
    let run = 0;
    profile.forEach(([r, y], i) => {
      const before = profile[Math.max(0, i - 1)] ?? [r, y];
      const after = profile[Math.min(profile.length - 1, i + 1)] ?? [r, y];
      const dr = after[0] - before[0];
      const dy = after[1] - before[1];
      if (i > 0) run += Math.hypot(r - before[0], y - before[1]);
      const len = Math.hypot(dr, dy) || 1;
      const widest = Math.max(...profile.map((p) => p[0]));
      const repeat = Math.max(1, Math.round((widest * Math.PI * 2) / t));
      for (let s = 0; s <= segments; s += 1) {
        const a = (s / segments) * Math.PI * 2;
        const n = V(
          (Math.sin(a) * dy) / len,
          -dr / len,
          (Math.cos(a) * dy) / len / squash,
        ).normalize();
        this.#vertex(
          b,
          V(x + Math.sin(a) * r, y, z + Math.cos(a) * r * squash),
          n,
          (s / segments) * repeat,
          run / t,
        );
      }
    });
    for (let i = 0; i < profile.length - 1; i += 1)
      for (let s = 0; s < segments; s += 1) {
        const p = start + i * row + s;
        b.index.push(p, p + 1, p + row + 1, p, p + row + 1, p + row);
      }
  }
  /** An upright round post or disc with a closed top. */
  cylinder(
    key: K,
    x: number,
    y0: number,
    z: number,
    r: number,
    h: number,
    segments = 10,
    color = 0xffffff,
    top = r,
  ): void {
    this.lathe(
      key,
      x,
      z,
      [
        [r, y0],
        [top, y0 + h],
      ],
      segments,
      color,
    );
    this.lathe(
      key,
      x,
      z,
      [
        [top, y0 + h],
        [0, y0 + h + 0.0001],
      ],
      segments,
      color,
    );
  }
  ball(
    key: K,
    x: number,
    y: number,
    z: number,
    r: number,
    color = 0xffffff,
    tall = 1,
    seg = 10,
  ): void {
    const rings = Math.max(4, Math.round(seg / 2));
    this.lathe(
      key,
      x,
      z,
      Array.from({ length: rings + 1 }, (_, i) => {
        const a = (i / rings) * Math.PI;
        return [Math.sin(a) * r, y - Math.cos(a) * r * tall] as const;
      }),
      seg,
      color,
    );
  }

  /** A round pipe through points; `radius` may change along it. */
  tube(
    key: K,
    points: readonly Vector3[],
    radius: number | ((t: number) => number),
    segments = 6,
    color = 0xffffff,
    caps = false,
  ): void {
    if (points.length < 2) return;
    const b = this.#bucket(key);
    tint.set(color);
    const t = this.surfaces[key].tile;
    const start = b.position.length / 3;
    const row = segments + 1;
    const side = V();
    const up = V();
    const dir = V();
    const turn = new Quaternion();
    const last = V();
    let run = 0;
    const r = (i: number): number =>
      typeof radius === "number" ? radius : radius(i / (points.length - 1));
    const repeat = Math.max(1, Math.round((r(0) * Math.PI * 2) / t));
    points.forEach((p, i) => {
      dir
        .subVectors(
          points[Math.min(points.length - 1, i + 1)] ?? p,
          points[Math.max(0, i - 1)] ?? p,
        )
        .normalize();
      if (i === 0) {
        side.set(Math.abs(dir.y) > 0.9 ? 1 : 0, Math.abs(dir.y) > 0.9 ? 0 : 1, 0);
        side.cross(dir).normalize();
      } else {
        side.applyQuaternion(turn.setFromUnitVectors(last, dir)).normalize();
        run += p.distanceTo(points[i - 1] ?? p);
      }
      last.copy(dir);
      up.crossVectors(dir, side);
      for (let s = 0; s <= segments; s += 1) {
        const a = (s / segments) * Math.PI * 2;
        const n = V().addScaledVector(side, Math.cos(a)).addScaledVector(up, Math.sin(a));
        this.#vertex(b, p.clone().addScaledVector(n, r(i)), n, (s / segments) * repeat, run / t);
      }
    });
    for (let i = 0; i < points.length - 1; i += 1)
      for (let s = 0; s < segments; s += 1) {
        const p = start + i * row + s;
        b.index.push(p, p + 1, p + row + 1, p, p + row + 1, p + row);
      }
    if (!caps) return;
    for (const end of [0, points.length - 1]) {
      const centre = points[end] as Vector3;
      const other = points[end === 0 ? 1 : end - 1] as Vector3;
      const n = V().subVectors(centre, other).normalize();
      const c = b.position.length / 3;
      this.#vertex(b, centre, n, 0.5, 0.5);
      for (let s = 0; s <= segments; s += 1) {
        const from = (start + end * row + s) * 3;
        b.position.push(
          b.position[from] as number,
          b.position[from + 1] as number,
          b.position[from + 2] as number,
        );
        const base = c * 3;
        b.normal.push(
          b.normal[base] as number,
          b.normal[base + 1] as number,
          b.normal[base + 2] as number,
        );
        b.uv.push(0.5 + Math.cos(s) * 0.1, 0.5 + Math.sin(s) * 0.1);
        b.color.push(tint.r, tint.g, tint.b);
      }
      for (let s = 0; s < segments; s += 1)
        if (end === 0) b.index.push(c, c + s + 2, c + s + 1);
        else b.index.push(c, c + s + 1, c + s + 2);
    }
  }
  /** A straight bar between two points. */
  bar(key: K, a: Vector3, c: Vector3, radius: number, color = 0xffffff, segments = 6): void {
    this.tube(key, [a, c], radius, segments, color, true);
  }

  /** A wall in the local XY plane at `z`, facing +Z, with real openings and their reveals. */
  wall(
    key: K,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z: number,
    holes: readonly { x: number; w: number; y: number; h: number; depth: number }[],
    color = 0xffffff,
  ): void {
    const sorted = [...holes].sort((a, b) => a.x - b.x);
    const put = (a: number, b: number, c: number, d: number): void => {
      if (b - a > 0.001 && d - c > 0.001)
        this.face(key, V(a, c, z), V(b - a, 0, 0), V(0, d - c, 0), color);
    };
    let from = x0;
    for (const h of sorted) {
      const a = h.x - h.w / 2;
      const b = h.x + h.w / 2;
      const top = h.y + h.h;
      put(from, a, y0, y1);
      put(a, b, y0, h.y);
      put(a, b, top, y1);
      const back = z - h.depth;
      this.face(key, V(a, h.y, z), V(0, 0, -h.depth), V(0, h.h, 0), color);
      this.face(key, V(b, h.y, back), V(0, 0, h.depth), V(0, h.h, 0), color);
      this.face(key, V(a, h.y, z), V(b - a, 0, 0), V(0, 0, -h.depth), color);
      this.face(key, V(a, top, back), V(b - a, 0, 0), V(0, 0, h.depth), color);
      from = b;
    }
    put(from, x1, y0, y1);
  }

  /** Adds a solid the bird cannot enter, given in the local frame. */
  solid(x: number, y0: number, z: number, sx: number, sy: number, sz: number): void {
    this.prism(
      [
        [x - sx / 2, z - sz / 2],
        [x + sx / 2, z - sz / 2],
        [x + sx / 2, z + sz / 2],
        [x - sx / 2, z + sz / 2],
      ],
      y0,
      y0 + sy,
      Math.abs(Math.sin(this.#yaw * 2)) < 0.002,
    );
  }
  /** An upright solid over any outline; `plain` leaves the outline out where the box says it all. */
  prism(
    outline: readonly (readonly [number, number])[],
    y0: number,
    y1: number,
    plain = false,
  ): void {
    const ring = outline.flatMap(([x, z]) => {
      const [wx, , wz] = this.world(x, 0, z);
      return [wx, wz];
    });
    const xs = ring.filter((_, i) => i % 2 === 0);
    const zs = ring.filter((_, i) => i % 2 === 1);
    const box = {
      maxX: Math.max(...xs),
      maxY: this.#y + y1,
      maxZ: Math.max(...zs),
      minX: Math.min(...xs),
      minY: this.#y + y0,
      minZ: Math.min(...zs),
    };
    this.boxes.push(plain ? box : { ...box, ring });
  }
  pillar(x: number, y0: number, z: number, radius: number, h: number): void {
    const [wx, wy, wz] = this.world(x, y0, z);
    this.pillars.push({ x: wx, z: wz, radius, minY: wy, maxY: wy + h });
  }
  perch(id: string, x: number, y: number, z: number, yaw: number, name?: string): void {
    const [wx, wy, wz] = this.world(x, y, z);
    const at = { id, x: wx, y: wy, z: wz, yaw: this.#yaw + yaw };
    this.perches.push(name === undefined ? at : { ...at, name });
  }

  /**
   * Puts every perch on the triangle really drawn under it: within 0.7 m below or 0.35 m above, at
   * the spot itself or a hand's breadth beside it. So a perch can never hover or sink.
   */
  #settle(): void {
    const near: number[][][] = this.perches.map(() => []);
    const cells = new Map<string, number[]>();
    this.perches.forEach((p, i) => {
      for (let cx = Math.floor((p.x - 0.4) / 4); cx <= Math.floor((p.x + 0.4) / 4); cx += 1)
        for (let cz = Math.floor((p.z - 0.4) / 4); cz <= Math.floor((p.z + 0.4) / 4); cz += 1) {
          const key = `${cx}:${cz}`;
          cells.set(key, [...(cells.get(key) ?? []), i]);
        }
    });
    for (const [id, b] of this.#buckets) {
      if (id.endsWith("|broadLeaf") || id.endsWith("|cloth")) continue;
      const pos = b.position;
      for (let t = 0; t < b.index.length; t += 3) {
        const v = [0, 1, 2].map((k) => (b.index[t + k] as number) * 3);
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = v.flatMap((k) => [
          pos[k],
          pos[k + 1],
          pos[k + 2],
        ]) as [number, number, number, number, number, number, number, number, number];
        const [x0, x1] = [Math.min(ax, bx, cx), Math.max(ax, bx, cx)];
        const [z0, z1] = [Math.min(az, bz, cz), Math.max(az, bz, cz)];
        const top = Math.max(ay, by, cy);
        const low = Math.min(ay, by, cy);
        // Ground-sized triangles are tested against all perches, small ones against their cell's.
        const wide = x1 - x0 > 4 || z1 - z0 > 4;
        const found = new Set<number>();
        if (wide) this.perches.forEach((_, i) => found.add(i));
        else
          for (const kx of new Set([Math.floor(x0 / 4), Math.floor(x1 / 4)]))
            for (const kz of new Set([Math.floor(z0 / 4), Math.floor(z1 / 4)]))
              for (const i of cells.get(`${kx}:${kz}`) ?? []) found.add(i);
        for (const i of found) {
          const p = this.perches[i] as IPerch;
          if (
            p.x + 0.3 < x0 ||
            p.x - 0.3 > x1 ||
            p.z + 0.3 < z0 ||
            p.z - 0.3 > z1 ||
            top < p.y - 0.7 ||
            low > p.y + 0.35
          )
            continue;
          near[i]?.push([ax, ay, az, bx, by, bz, cx, cy, cz]);
        }
      }
    }
    const steps: [number, number][] = [[0, 0]];
    for (const r of [0.06, 0.13, 0.22])
      for (let k = 0; k < 8; k += 1) steps.push([Math.sin(k * 0.785) * r, Math.cos(k * 0.785) * r]);
    this.perches.forEach((p, i) => {
      for (const [dx, dz] of steps) {
        let best = Number.NEGATIVE_INFINITY;
        for (const [ax, ay, az, bx, by, bz, cx, cy, cz] of near[i] as [
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
          number,
        ][]) {
          const [x, z] = [p.x + dx, p.z + dz];
          const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
          if (Math.abs(d) < 1e-9) continue;
          const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
          const w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
          if (u < 0 || w < 0 || u + w > 1) continue;
          const y = u * ay + w * by + (1 - u - w) * cy;
          if (y <= p.y + 0.35 && y >= p.y - 0.7) best = Math.max(best, y);
        }
        if (best === Number.NEGATIVE_INFINITY) continue;
        this.perches[i] = { ...p, x: p.x + dx, y: best + 0.005, z: p.z + dz };
        return;
      }
    });
  }

  /** One mesh per district and material. */
  build(): Group {
    this.#settle();
    const root = new Group();
    root.name = "city-fixed";
    for (const [id, b] of this.#buckets) {
      const key = id.split("|")[1] as K;
      const surface = this.surfaces[key];
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new BufferAttribute(new Float32Array(b.position), 3));
      geometry.setAttribute("normal", new BufferAttribute(new Float32Array(b.normal), 3));
      geometry.setAttribute("uv", new BufferAttribute(new Float32Array(b.uv), 2));
      geometry.setAttribute("color", new BufferAttribute(new Float32Array(b.color), 3));
      geometry.setIndex(new BufferAttribute(new Uint32Array(b.index), 1));
      geometry.computeBoundingSphere();
      geometry.computeBoundingBox();
      const mesh = new Mesh(geometry, surface.material);
      mesh.name = `city:${id}`;
      mesh.castShadow = surface.castShadow ?? true;
      mesh.receiveShadow = surface.receiveShadow ?? true;
      root.add(mesh);
    }
    this.#buckets.clear();
    return root;
  }
}
