// Shadow shapes of the city's solid pieces. The engine draws a caster once for every page of a shadow map it
// touches; the pieces that are seen are 256 m wide and touch every page, up to 48 million triangles and 45 ms in
// one redraw. Here the same triangles are cut by place, whatever they are made of, and only cast.
import { VIRTUAL_SHADOW_CASTER_LAYER, VIRTUAL_SHADOW_WIDE_CASTER_LAYER } from "@threenative/core";
import {
  BufferAttribute,
  BufferGeometry,
  type Material,
  Mesh,
  type Object3D,
  type Side,
} from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";

/** Width of a page of the 80 m shadow window, in metres. */
const PAGE = 10;
/** A patch is cut again while it holds more triangles than this, or draws more over all its pages. */
const [MOST, MOST_DRAWN] = [25000, 600000];

/** Takes over the shadows of all solid meshes of `parts` (none may move) and returns the meshes that cast them. */
export function castInPatches(parts: readonly Object3D[]): Mesh[] {
  const bySide = new Map<Side, Mesh[]>();
  for (const part of parts) {
    if (!(part instanceof Mesh) || !part.castShadow) continue;
    const m = part.material as Material & { positionNode?: unknown };
    // What is cut out by a picture, or bends in the wind, needs its own material to cast.
    if (m.alphaTest > 0 || m.transparent || (m.positionNode ?? null) !== null) continue;
    bySide.set(m.side, [...(bySide.get(m.side) ?? []), part]);
    part.castShadow = false;
  }
  return [...bySide].flatMap(([side, meshes]) => {
    const look = new MeshStandardNodeMaterial({ side });
    look.name = "city shade";
    return cut(meshes).map((geometry, i) => {
      const mesh = new Mesh(geometry, look);
      mesh.name = `city-shade:${side}:${i}`;
      mesh.layers.set(VIRTUAL_SHADOW_CASTER_LAYER);
      mesh.layers.enable(VIRTUAL_SHADOW_WIDE_CASTER_LAYER);
      mesh.castShadow = true;
      return mesh;
    });
  });
}

function cut(meshes: readonly Mesh[]): BufferGeometry[] {
  const sources = meshes.map((m) => ({
    index: m.geometry.index?.array ?? [],
    normal: m.geometry.getAttribute("normal").array,
    position: m.geometry.getAttribute("position").array,
  }));
  const position = new Float32Array(sources.reduce((n, s) => n + s.position.length, 0));
  const normal = new Float32Array(position.length);
  const index = new Uint32Array(sources.reduce((n, s) => n + s.index.length, 0));
  let [corner, at] = [0, 0];
  for (const s of sources) {
    position.set(s.position, corner * 3);
    normal.set(s.normal, corner * 3);
    for (let i = 0; i < s.index.length; i += 1) index[at++] = corner + (s.index[i] as number);
    corner += s.position.length / 3;
  }
  const middle = (t: number, axis: number): number =>
    [0, 1, 2].reduce(
      (sum, k) => sum + (position[(index[t * 3 + k] as number) * 3 + axis] as number),
      0,
    ) / 3;
  const order = Uint32Array.from({ length: index.length / 3 }, (_, i) => i);
  const place = new Int32Array(position.length / 3).fill(-1);
  const out: BufferGeometry[] = [];

  const finish = (list: Uint32Array): void => {
    const used: number[] = [];
    const corners = new Uint32Array(list.length * 3);
    list.forEach((t, i) => {
      for (let k = 0; k < 3; k += 1) {
        const v = index[t * 3 + k] as number;
        if (place[v] === -1) place[v] = used.push(v) - 1;
        corners[i * 3 + k] = place[v] as number;
      }
    });
    const pick = (from: Float32Array): BufferAttribute =>
      new BufferAttribute(
        Float32Array.from(
          { length: used.length * 3 },
          (_, i) => from[(used[Math.floor(i / 3)] as number) * 3 + (i % 3)] as number,
        ),
        3,
      );
    const g = new BufferGeometry();
    g.setAttribute("position", pick(position));
    g.setAttribute("normal", pick(normal));
    g.setIndex(new BufferAttribute(corners, 1));
    g.computeBoundingSphere();
    for (const v of used) place[v] = -1;
    out.push(g);
  };
  const divide = (list: Uint32Array, depth: number): void => {
    const [low, high] = [
      [Infinity, Infinity, Infinity],
      [-Infinity, -Infinity, -Infinity],
    ] as [number[], number[]];
    for (const t of list)
      for (let a = 0; a < 3; a += 1) {
        const m = middle(t, a);
        low[a] = Math.min(low[a] as number, m);
        high[a] = Math.max(high[a] as number, m);
      }
    const size = high.map((h, a) => h - (low[a] as number));
    const wide = Math.hypot(...size);
    const pages = Math.min(256, (wide / PAGE + 1) ** 2);
    if (depth > 24 || wide < 0.5 || (list.length <= MOST && list.length * pages <= MOST_DRAWN)) {
      finish(list);
      return;
    }
    const axis = size.indexOf(Math.max(...size));
    const half = ((low[axis] as number) + (high[axis] as number)) / 2;
    divide(
      list.filter((t) => middle(t, axis) < half),
      depth + 1,
    );
    divide(
      list.filter((t) => middle(t, axis) >= half),
      depth + 1,
    );
  };
  if (order.length > 0) divide(order, 0);
  return out;
}
