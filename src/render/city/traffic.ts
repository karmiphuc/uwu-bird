// Morning traffic: cars, taxis and red buses that follow the real lanes and bridges round the bird.
// Every shape is one set of instanced meshes sharing one list of places, so a hundred cars cost a few draws.
import {
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  type Mesh,
  type Object3D,
  type PerspectiveCamera,
  Vector3,
} from "three";
import { BRIDGES, PAINT } from "../../world/land.js";
import { Builder } from "./builder.js";
import type { SurfaceKey, Surfaces } from "./materials.js";
import { HATCH, SEDAN, car } from "./street.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const LANE = 3.3;
/** Cars live within FAR metres of the lens and come into being beyond NEAR. */
const FAR = 460;
const NEAR = 170;

interface IRoad {
  readonly lanes: number;
  readonly at: readonly Vector3[];
  /** Metres from the start to each point. */
  readonly run: readonly number[];
  readonly long: number;
  next: number[];
}
function roads(): IRoad[] {
  const lines = [
    ...PAINT.map((w) => ({
      at: Array.from({ length: w.p.length / 2 }, (_, i) =>
        V(w.p[i * 2] as number, 0, w.p[i * 2 + 1] as number),
      ),
      lanes: w.l,
    })),
    // Not over the turning lane on Esplanade Drive: planters close it.
    ...BRIDGES.filter((w) => w.f !== 1 && !(w.n === "Esplanade Drive" && w.w < 5)).map((w) => ({
      at: Array.from({ length: w.p.length / 3 }, (_, i) =>
        V(w.p[i * 3] as number, w.p[i * 3 + 1] as number, w.p[i * 3 + 2] as number),
      ),
      lanes: Math.max(1, Math.round(w.w / 3.5)),
    })),
  ].filter((r) => r.at.length > 1);
  const all: IRoad[] = lines.map(({ at, lanes }) => {
    const run = [0];
    for (let i = 1; i < at.length; i += 1)
      run.push((run[i - 1] as number) + (at[i] as Vector3).distanceTo(at[i - 1] as Vector3));
    return { at, lanes, long: run.at(-1) as number, next: [], run };
  });
  const heading = (r: IRoad, end: boolean): Vector3 => {
    const [a, c] = end ? [r.at.at(-2), r.at.at(-1)] : [r.at[0], r.at[1]];
    return (c as Vector3)
      .clone()
      .sub(a as Vector3)
      .normalize();
  };
  for (const r of all) {
    const [end, way] = [r.at.at(-1) as Vector3, heading(r, true)];
    r.next = all.flatMap((o, i) =>
      o !== r && (o.at[0] as Vector3).distanceTo(end) < 9 && heading(o, false).dot(way) > 0.35
        ? [i]
        : [],
    );
  }
  return all;
}

/** A single-decker in the island's red, 12 m long. */
function bus(b: Builder<SurfaceKey>): void {
  const red = 0xb3242b;
  b.box("gloss", 0, 0.35, 0, 2.5, 1.05, 11.8, { color: red, skip: "Yy" });
  b.box("glass", 0, 1.4, 0, 2.46, 1.15, 11.74, { color: 0x8fa3a6, skip: "Yy" });
  b.box("gloss", 0, 2.55, 0, 2.5, 0.5, 11.8, { color: red });
  b.box("plain", 0, 0.3, 0, 2.3, 0.1, 11.4, { color: 0x1a1c1d });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i += 1)
      b.box("plain", s * 1.235, 1.4, -4.9 + i * 1.63, 0.03, 1.15, 0.09, { color: 0x1d2021 });
    for (const z of [-3.4, 3.7])
      b.tube("plain", [V(s * 0.9, 0.48, z), V(s * 1.27, 0.48, z)], 0.48, 16, 0x1a1c1d, true);
    b.box("plain", s * 0.9, 0.75, 5.92, 0.4, 0.18, 0.04, { color: 0xf4f7f8 });
    b.box("plain", s * 1, 0.8, -5.92, 0.25, 0.3, 0.04, { color: 0xb01c1c });
  }
  b.box("lit", 0, 2.62, 5.92, 1.5, 0.28, 0.03, { color: 0xffb545 });
}

interface ICar {
  road: number;
  lane: number;
  s: number;
  speed: number;
  kind: number;
  slot: number;
}
const KINDS = [
  {
    count: 13,
    draw: (b: Builder<SurfaceKey>) => car(b, 0, 0, 0, 0xe9ebec, SEDAN, false),
    half: 2.2,
  },
  {
    count: 11,
    draw: (b: Builder<SurfaceKey>) => car(b, 0, 0, 0, 0x24282b, SEDAN, false),
    half: 2.2,
  },
  { count: 10, draw: (b: Builder<SurfaceKey>) => car(b, 0, 0, 0, 0x8b9196, HATCH, false), half: 2 },
  { count: 8, draw: (b: Builder<SurfaceKey>) => car(b, 0, 0, 0, 0x7b1f22, HATCH, false), half: 2 },
  {
    count: 13,
    draw: (b: Builder<SurfaceKey>) => car(b, 0, 0, 0, 0x1f5fae, SEDAN, true),
    half: 2.2,
  },
  { count: 8, draw: bus, half: 5.9 },
] as const;

export interface ITraffic {
  readonly meshes: readonly Object3D[];
  update(camera: PerspectiveCamera, dt: number): void;
}
export function createTraffic(surfaces: Surfaces, random: () => number = Math.random): ITraffic {
  const all = roads();
  const long = all.flatMap((r, i) => (r.long > 24 ? [i] : []));
  const meshes: InstancedMesh[] = [];
  const cars: ICar[] = [];
  const places = KINDS.map((kind, k) => {
    const b = new Builder<SurfaceKey>(surfaces);
    b.district = `car${k}`;
    kind.draw(b);
    const places = new InstancedBufferAttribute(new Float32Array(kind.count * 16), 16);
    for (const part of b.build().children as Mesh[]) {
      const mesh = new InstancedMesh(part.geometry, part.material as Material, kind.count);
      mesh.instanceMatrix = places;
      mesh.name = `traffic:${part.name}`;
      // They are everywhere round the lens; and shadows that move would redraw the city's cached ones.
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      meshes.push(mesh);
    }
    for (let slot = 0; slot < kind.count; slot += 1)
      cars.push({ kind: k, lane: 0, road: -1, s: 0, slot, speed: 0 });
    return places;
  });
  const m = new Matrix4();
  const [side, up, ahead, at] = [V(0, 0, 0), V(0, 1, 0), V(0, 0, 0), V(0, 0, 0)];
  /** Puts `at` and `ahead` to the car's spot. */
  const locate = (c: ICar): void => {
    const r = all[c.road] as IRoad;
    let i = 1;
    while (i < r.run.length - 1 && (r.run[i] as number) < c.s) i += 1;
    const [p, q] = [r.at[i - 1] as Vector3, r.at[i] as Vector3];
    const [a, z] = [r.run[i - 1] as number, r.run[i] as number];
    ahead.subVectors(q, p).normalize();
    at.copy(p).addScaledVector(ahead, c.s - a);
    side.set(-ahead.z, 0, ahead.x).normalize();
    at.addScaledVector(side, (c.lane - (r.lanes - 1) / 2) * LANE);
    at.y += z > a ? 0.03 : 0;
  };
  const spawn = (c: ICar, camera: PerspectiveCamera, first: boolean): boolean => {
    for (let k = 0; k < 24; k += 1) {
      c.road = long[Math.floor(random() * long.length)] as number;
      const r = all[c.road] as IRoad;
      c.lane = Math.floor(random() * r.lanes);
      c.s = random() * r.long;
      locate(c);
      const d = Math.hypot(at.x - camera.position.x, at.z - camera.position.z);
      if (d > FAR * 0.95 || (!first && d < NEAR)) continue;
      if (
        cars.some(
          (o) => o !== c && o.road === c.road && o.lane === c.lane && Math.abs(o.s - c.s) < 16,
        )
      )
        continue;
      c.speed = 7 + random() * 5;
      return true;
    }
    c.road = -1;
    return false;
  };
  let started = false;
  return {
    meshes,
    update(camera, dt) {
      for (const c of cars) {
        const list = places[c.kind] as InstancedBufferAttribute;
        if (c.road < 0 && !spawn(c, camera, !started)) {
          m.makeScale(0, 0, 0).toArray(list.array, c.slot * 16);
          continue;
        }
        const half = (KINDS[c.kind] as (typeof KINDS)[number]).half;
        // Keep a gap to the one in front.
        let gap = Number.POSITIVE_INFINITY;
        for (const o of cars)
          if (o !== c && o.road === c.road && o.lane === c.lane && o.s > c.s)
            gap = Math.min(gap, o.s - c.s - half - (KINDS[o.kind] as (typeof KINDS)[number]).half);
        c.s += Math.min(c.speed, Math.max(0, gap - 2.5) * 0.9) * dt;
        const r = all[c.road] as IRoad;
        if (c.s > r.long) {
          const next = r.next[Math.floor(random() * r.next.length)];
          if (next === undefined) {
            c.road = -1;
            continue;
          }
          c.s -= r.long;
          c.road = next;
          c.lane = Math.min(c.lane, (all[next] as IRoad).lanes - 1);
        }
        locate(c);
        if (Math.hypot(at.x - camera.position.x, at.z - camera.position.z) > FAR) {
          c.road = -1;
          continue;
        }
        side.crossVectors(up, ahead).normalize();
        const top = ahead.clone().cross(side);
        m.makeBasis(side, top, ahead)
          .setPosition(at)
          .toArray(list.array, c.slot * 16);
      }
      started = true;
      for (const list of places) list.needsUpdate = true;
    },
  };
}
