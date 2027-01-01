// Fewer things to draw. The city is built in 256 m tiles, one mesh for each material in each: some 800 of them
// hold under 2000 triangles, and in flight the number of draws decides whether a picture comes late.
import { type Group, type Material, Mesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** Width of a block, in metres, and the most triangles of a mesh that is small enough to join one. */
const [BLOCK, SMALL] = [512, 3000];

/** Joins small neighbours that look alike, in place. What is see-through keeps its own order. */
export function gather(city: Group): void {
  const blocks = new Map<string, Mesh[]>();
  for (const part of city.children) {
    if (!(part instanceof Mesh) || (part.material as Material).transparent || part.castShadow)
      continue;
    const g = part.geometry;
    if (g.index === null || g.index.count / 3 > SMALL || g.isInstancedBufferGeometry) continue;
    g.computeBoundingSphere();
    const { x, z } = g.boundingSphere.center;
    const key = [
      (part.material as Material).uuid,
      part.layers.mask,
      part.receiveShadow,
      Object.keys(g.attributes).sort().join(),
      Math.floor(x / BLOCK),
      Math.floor(z / BLOCK),
    ].join("|");
    blocks.set(key, [...(blocks.get(key) ?? []), part]);
  }
  for (const list of blocks.values()) {
    const [first] = list;
    if (first === undefined || list.length < 2) continue;
    const geometry = mergeGeometries(list.map((m) => m.geometry));
    if (geometry === null) throw new Error(`Cannot join the parts of ${first.name}`);
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const mesh = new Mesh(geometry, first.material);
    mesh.name = first.name;
    mesh.layers.mask = first.layers.mask;
    mesh.receiveShadow = first.receiveShadow;
    city.remove(...list);
    for (const m of list) m.geometry.dispose();
    city.add(mesh);
  }
}
