// Skin near the lens: pores, a little blood under the surface and an uneven shine, where the people's own
// pictures are one smooth tone. One small tile made here; its coarse copies are flat, so it fades by distance.
import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  type Texture,
} from "three";
import {
  cross,
  dFdx,
  dFdy,
  dot,
  float,
  inverseSqrt,
  max,
  texture,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";
import { rand } from "./city/builder.js";

const SIZE = 256;
/** Tiles across the people's picture, which is twice as wide as high: one tile is some 4 cm of a face. */
const TILES = [30, 15] as const;
/** The bake (`tools/people/person.mjs`) gives skin, and only skin, this roughness. */
const SKIN = 142 / 255;

/** Red and green: the slope of the pores. Blue: how deep. Alpha: blotches. All tile. */
function pores(): DataTexture {
  const depth = new Float32Array(SIZE * SIZE);
  const blotch = new Float32Array(SIZE * SIZE);
  const wrap = (i: number): number => ((i % SIZE) + SIZE) % SIZE;
  const dab = (
    to: Float32Array,
    cells: number,
    seed: number,
    wide: number,
    amount: number,
  ): void => {
    const cell = SIZE / cells;
    for (let c = 0; c < cells * cells; c += 1) {
      const x = ((c % cells) + rand(seed + c * 3)) * cell;
      const y = (Math.floor(c / cells) + rand(seed + c * 3 + 1)) * cell;
      const size = wide * (0.6 + 0.8 * rand(seed + c * 3 + 2));
      const reach = Math.ceil(size * 2.5);
      for (let dy = -reach; dy <= reach; dy += 1)
        for (let dx = -reach; dx <= reach; dx += 1) {
          const i = wrap(Math.floor(y) + dy) * SIZE + wrap(Math.floor(x) + dx);
          to[i] = (to[i] as number) + amount * Math.exp(-(dx * dx + dy * dy) / (size * size));
        }
    }
  };
  dab(depth, 42, 11, 1.5, 1);
  dab(depth, 20, 5003, 4, 0.35);
  dab(blotch, 9, 9001, 15, 0.5);
  const data = new Uint8Array(SIZE * SIZE * 4);
  const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let y = 0; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1) {
      const at = (i: number, j: number): number => depth[wrap(j) * SIZE + wrap(i)] as number;
      const i = y * SIZE + x;
      data[i * 4] = byte(0.5 + (at(x + 1, y) - at(x - 1, y)) * 0.5);
      data[i * 4 + 1] = byte(0.5 + (at(x, y + 1) - at(x, y - 1)) * 0.5);
      data[i * 4 + 2] = byte(at(x, y) * 0.6);
      data[i * 4 + 3] = byte(blotch[i] as number);
    }
  const t = new DataTexture(data, SIZE, SIZE);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
let tile: DataTexture | undefined;

export interface ISkin {
  /** Times the colour. */
  readonly colour: Node<"vec3">;
  readonly roughness: Node<"float">;
  /** The normal picture's colour, with the pores in it. */
  readonly relief: Node<"vec3">;
}
export function skin(rough: Texture, relief: Texture, bare: Node<"vec3">, map: Texture): ISkin {
  tile ??= pores();
  const r = texture(rough).g;
  const here = r.sub(SKIN).abs().mul(-60).add(1.6).clamp().toVar();
  const fine = texture(tile, uv().mul(vec2(...TILES))).toVar();
  const blotch = fine.a.sub(0.5);
  // What the photographed skin has of its own, freckles, creases and veins, brought out.
  const own = bare.div(texture(map).bias(float(3)).rgb.max(0.02)).clamp(0.5, 1.6);
  const colour = own
    .mul(vec3(1).add(vec3(0.1, -0.1, -0.12).mul(blotch)))
    .mul(vec3(1).sub(vec3(0.05, 0.1, 0.12).mul(fine.b)));
  const slope = fine.rg.sub(0.5).mul(0.13).mul(here);
  const flat = texture(relief).xyz;
  return {
    colour: colour.sub(1).mul(here).add(1),
    roughness: r.add(here.mul(blotch.mul(0.2).add(fine.b.mul(0.2)).sub(0.04))),
    // The pictures' own relief of the skin is shallow.
    relief: vec3(flat.xy.sub(0.5).add(slope).mul(here.mul(0.6).add(1)).add(0.5), flat.z),
  };
}

/** A normal turned by a normal picture. Also right where a shape has no picture coordinates, as on the gown. */
export function bend(
  normal: Node<"vec3">,
  position: Node<"vec3">,
  relief: Node<"vec3">,
): Node<"vec3"> {
  const fold = relief.mul(2).sub(1);
  const [px, py] = [dFdx(position), dFdy(position)];
  const [ux, uy] = [dFdx(uv()), dFdy(uv())];
  const [qx, qy] = [cross(py, normal), cross(normal, px)];
  const t = qx.mul(ux.x).add(qy.mul(uy.x));
  const b = qx.mul(ux.y).add(qy.mul(uy.y));
  // Near the lens the lengths are some 1e-15: a larger floor would flatten the picture just there.
  const scale = inverseSqrt(max(dot(t, t), dot(b, b)).max(1e-24));
  return t
    .mul(fold.x.mul(scale))
    .add(b.mul(fold.y.mul(scale)))
    .add(normal.mul(fold.z))
    .normalize();
}
