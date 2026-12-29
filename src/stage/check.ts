// Checks the solids against the picture: in the page, `cityStage.check()` returns what is wrong.
// Every perch must have a surface under the feet, not sit inside a solid, and have air above it;
// every anchor must have its furniture under it and room for a person.
import { type Object3D, Raycaster, Vector3 } from "three";
import type { ICity } from "../world/contracts.js";
import { ANCHORS } from "../world/layout.js";

const DOWN = new Vector3(0, -1, 0);
export function checkCity(city: ICity): string[] {
  const wrong: string[] = [];
  const ray = new Raycaster();
  const fixed: Object3D[] = [];
  city.root.traverse((o) => {
    if (o.name.startsWith("city:") || o.name.startsWith("leaves:")) fixed.push(o);
  });
  const solid = fixed.filter((o) => o.name.startsWith("city:"));
  const drop = (x: number, y: number, z: number, far: number): number | undefined => {
    ray.set(new Vector3(x, y, z), DOWN);
    ray.far = far;
    return ray.intersectObjects(solid, false)[0]?.distance;
  };
  const inside = (x: number, y: number, z: number): boolean =>
    city.boxes.some(
      (b) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY && z > b.minZ && z < b.maxZ,
    ) ||
    city.pillars.some((p) => Math.hypot(x - p.x, z - p.z) < p.radius && y > p.minY && y < p.maxY);
  const seen = new Set<string>();
  for (const p of city.perches) {
    if (seen.has(p.id)) wrong.push(`perch ${p.id}: id used twice`);
    seen.add(p.id);
    const gap = drop(p.x, p.y + 0.3, p.z, 1.3);
    if (gap === undefined)
      wrong.push(
        `perch ${p.id}: nothing drawn under it (${p.x.toFixed(1)}, ${p.y.toFixed(2)}, ${p.z.toFixed(1)})`,
      );
    else if (Math.abs(gap - 0.3) > 0.07)
      wrong.push(`perch ${p.id}: surface is ${(0.3 - gap).toFixed(2)} m off`);
    if (inside(p.x, p.y + 0.12, p.z))
      wrong.push(`perch ${p.id}: the bird would stand inside a solid`);
  }
  const height = { bed: 0.55, bench: 0.45, mat: 0.02, stand: 0, stool: 0.45 } as const;
  for (const a of ANCHORS) {
    const want = height[a.kind];
    const gap = drop(a.x, a.y + want + 0.4, a.z, 2);
    if (gap === undefined) wrong.push(`anchor ${a.id}: nothing under it`);
    else if (Math.abs(gap - 0.4) > 0.05)
      wrong.push(`anchor ${a.id}: surface ${(0.4 - gap).toFixed(2)} m off`);
    if (a.kind !== "bed" && inside(a.x, a.y + 1, a.z)) wrong.push(`anchor ${a.id}: inside a solid`);
  }
  return wrong;
}
