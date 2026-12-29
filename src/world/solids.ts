// Solids near a point. The district has thousands, so they are sorted into squares on first use.
import type { IBox, IPillar, ISolids } from "./contracts.js";

const CELL = 32;
/** How far outside its own square a caller may look: the lens trails the bird by less. */
const REACH = 5;
export interface INear {
  boxes: readonly IBox[];
  pillars: readonly IPillar[];
}
const sorted = new WeakMap<ISolids, Map<string, INear>>();

export function solidsNear(world: ISolids, x: number, z: number): INear {
  let cells = sorted.get(world);
  if (cells === undefined) sorted.set(world, (cells = new Map()));
  const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
  const key = `${i}:${j}`;
  let near = cells.get(key);
  if (near === undefined) {
    const [x0, x1] = [i * CELL - REACH, (i + 1) * CELL + REACH];
    const [z0, z1] = [j * CELL - REACH, (j + 1) * CELL + REACH];
    near = {
      boxes: world.boxes.filter((b) => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1),
      pillars: world.pillars.filter(
        (p) =>
          p.x + p.radius > x0 && p.x - p.radius < x1 && p.z + p.radius > z0 && p.z - p.radius < z1,
      ),
    };
    cells.set(key, near);
  }
  return near;
}

/** Even-odd test against an outline given as x, z, x, z ... */
export function inRing(ring: readonly number[], x: number, z: number): boolean {
  let yes = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az] = [ring[i] as number, ring[i + 1] as number];
    const [bx, bz] = [ring[j] as number, ring[j + 1] as number];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) yes = !yes;
  }
  return yes;
}
/** The point of the outline nearest to (x, z). */
export function onRing(ring: readonly number[], x: number, z: number): [number, number] {
  let best: [number, number] = [x, z];
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az] = [ring[j] as number, ring[j + 1] as number];
    const [dx, dz] = [(ring[i] as number) - ax, (ring[i + 1] as number) - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const [px, pz] = [ax + dx * t, az + dz * t];
    const d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < least) [least, best] = [d, [px, pz]];
  }
  return best;
}
export const overBox = (b: IBox, x: number, z: number): boolean =>
  x > b.minX &&
  x < b.maxX &&
  z > b.minZ &&
  z < b.maxZ &&
  (b.ring === undefined || inRing(b.ring, x, z));

/** True when a point is inside a solid, or within `pad` metres of a plain one. */
export function insideSolid(world: ISolids, x: number, y: number, z: number, pad = 0): boolean {
  const near = solidsNear(world, x, z);
  return (
    near.boxes.some(
      (b) =>
        y > b.minY - pad &&
        y < b.maxY + pad &&
        x > b.minX - pad &&
        x < b.maxX + pad &&
        z > b.minZ - pad &&
        z < b.maxZ + pad &&
        (b.ring === undefined || inRing(b.ring, x, z)),
    ) ||
    near.pillars.some(
      (p) => y > p.minY && y < p.maxY && Math.hypot(x - p.x, z - p.z) < p.radius + pad,
    )
  );
}
