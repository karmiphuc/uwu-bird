// The real ground of Marina Bay, drawn from the distance map tools/osm/build.mjs makes: asphalt,
// paving and lawn with exact edges, kerbs and yellow lines, quay walls, lane paint and bridges.
import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Vector3,
} from "three";
import {
  attribute,
  cameraPosition,
  float,
  fract,
  fwidth,
  max,
  mix,
  normalMap,
  normalWorld,
  positionLocal,
  positionWorld,
  saturate,
  smoothstep,
  step,
  texture,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, type Node } from "three/webgpu";
import { BRIDGES, FAR, LAND, PAINT, QUAYS, TALL, WALK, isWater, rise } from "../../world/land.js";
import { MERLION } from "../../world/layout.js";
import { SUN_DIRECTION } from "../sky.js";
import { rand } from "./builder.js";
import type { City } from "./furniture.js";
import type { CityTextures } from "./materials.js";
import { tileOf } from "./towers.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
/** Quays go down to the bed. */
const BED = -4;
/** Metres one step of the distance map stands for. */
const REACH = 8 / 127;

function groundMaterial(t: CityTextures, shore: boolean): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ roughness: 0.9, specularIntensity: 0.35 });
  material.name = shore ? "Shore" : "Ground";
  const p = vec2(positionWorld.x, positionWorld.z);
  const map = texture(
    t["land.webp"],
    vec2(p.x.sub(LAND.x).div(LAND.size), float(1).sub(p.y.sub(LAND.z).div(LAND.size))),
  );
  const metres = (channel: typeof map.r) => channel.mul(255).sub(128).mul(REACH);
  const road = metres(map.r);
  const lawn = metres(map.g);
  const water = metres(map.b);
  const blur = max(fwidth(p.x).add(fwidth(p.y)).mul(0.5), 0.012);
  const inside = (d: typeof road, at = 0) => saturate(d.sub(at).div(blur).add(0.5));
  const band = (d: typeof road, from: number, to: number) =>
    inside(d, from).sub(inside(d, to)).max(0);
  const patches = texture(t["grime.webp"], vec2(p.x.div(23), p.y.div(19))).r;
  const wide = texture(t["grime.webp"], vec2(p.x.div(171), p.y.div(139))).r;

  const tar = texture(t["asphalt.webp"], p.div(4)).rgb.mul(vec3(1.5, 1.52, 1.58));
  const slabs = mix(
    texture(t["bay-pavement.webp"], p.div(1.3)).rgb,
    texture(t["bay-pavement.webp"], vec2(p.x.add(p.y.mul(0.6)), p.y.sub(p.x.mul(0.6))).div(6.7))
      .rgb,
    0.4,
  );
  // Broad bands of darker granite, as the promenades have them.
  const tone = mix(vec3(0.25, 0.26, 0.27), vec3(0.37, 0.36, 0.345), smoothstep(0.35, 0.65, wide));
  const course = band(fract(p.x.add(p.y).div(9.9)).sub(0.5).mul(9.9), -0.33, 0.33).mul(0.16);
  const south = step(-260, p.x)
    .mul(step(p.x, 140))
    .mul(step(480, p.y))
    .mul(smoothstep(-7, -3, water));
  const paving = slabs.mul(mix(tone, vec3(0.69, 0.68, 0.65), south)).mul(float(1).sub(course));
  const turf = (size: number) => texture(t["tex-grass.webp"], p.div(size)).rgb;
  const blades = turf(1.7).mul(0.45).add(turf(7.9).mul(0.55));
  // Mown lawns under this sun are pale and dusty, not the green of the picture.
  const grass = mix(vec3(blades.dot(vec3(0.25, 0.65, 0.1))), blades, 0.42).mul(
    mix(vec3(0.62, 0.68, 0.42), vec3(0.76, 0.8, 0.52), smoothstep(0.35, 0.7, wide)),
  );

  const onRoad = inside(road);
  const onLawn = inside(lawn).mul(float(1).sub(onRoad));
  let colour = mix(paving, grass, onLawn);
  // Soil shows where the turf ends.
  colour = mix(colour, vec3(0.16, 0.125, 0.085), band(lawn, 0, 0.07).mul(0.6));
  colour = mix(colour, tar, onRoad);
  colour = mix(colour, vec3(0.5, 0.48, 0.44), band(road, -0.17, 0));
  const yellow = band(road, 0.3, 0.4).add(band(road, 0.52, 0.62));
  colour = mix(
    colour,
    vec3(0.72, 0.5, 0.06),
    yellow.mul(0.8).mul(step(0.3, patches)).mul(step(0.47, wide)),
  );
  const worn = float(1).sub(smoothstep(0.4, 0.78, patches).mul(0.26));
  material.colorNode = colour.mul(worn);
  material.roughnessNode = mix(mix(float(0.8), float(0.95), onLawn), float(0.88), onRoad).sub(
    patches.sub(0.5).mul(0.2),
  );
  const relief = float(1).sub(onLawn).mul(float(1).sub(onRoad)).mul(0.3);
  material.normalNode = normalMap(
    texture(t["bay-pavement-normal.webp"], p.div(1.3)),
    vec2(relief, relief),
  );
  if (shore) {
    material.opacityNode = step(water, 0);
    material.alphaTest = 0.5;
  }
  return material;
}

function farMaterial(t: CityTextures): MeshPhysicalNodeMaterial {
  const material = new MeshPhysicalNodeMaterial({ roughness: 0.95, specularIntensity: 0.1 });
  material.name = "Farland";
  const p = vec2(positionWorld.x, positionWorld.z);
  const map = texture(
    t["farland.webp"],
    vec2(p.x.sub(FAR.x).div(FAR.size), float(1).sub(p.y.sub(FAR.z).div(FAR.size))),
  );
  const a = texture(t["grime.webp"], p.div(410)).r;
  const c = texture(t["grime.webp"], p.div(67)).r;
  const town = mix(
    // Between the houses: yards, lanes and the crowns over them.
    mix(vec3(0.045, 0.062, 0.03), vec3(0.15, 0.148, 0.14), smoothstep(0.42, 0.6, c)),
    mix(vec3(0.022, 0.038, 0.014), vec3(0.045, 0.064, 0.025), a),
    map.g,
  );
  material.colorNode = mix(town, vec3(0.085, 0.086, 0.09), map.r.mul(0.85));
  material.opacityNode = step(map.b, 128 / 255);
  material.alphaTest = 0.5;
  return material;
}

/** The rest of the city, painted on a ring that goes with the lens: far off, nobody sees it is flat. */
function horizon(t: CityTextures): Mesh {
  const material = new MeshBasicNodeMaterial({
    depthWrite: false,
    fog: false,
    side: BackSide,
    transparent: true,
  });
  const ray = positionWorld.sub(cameraPosition);
  // The picture was taken at the water's edge; a lens high up looks down on the same houses.
  const up = ray.y.div(vec2(ray.x, ray.z).length()).add(cameraPosition.y.div(7000)).div(0.065);
  const seen = texture(t["horizon.webp"], vec2(uv().x, saturate(up)));
  const above = smoothstep(-0.02, 0.02, up).mul(float(1).sub(step(0.985, up)));
  let colour: Node<"vec3"> = vec3(0.17, 0.225, 0.28);
  let cover: Node<"float"> = seen.b.mul(0.7).mul(above);
  // A lens high up sees the woods and streets between the far blocks, wherever the map has land.
  const flat = vec2(ray.x, ray.z).length();
  const high = smoothstep(35, 110, cameraPosition.y);
  const dry = (far: number) => {
    const p = cameraPosition.add(ray.div(flat).mul(far));
    const at = vec2(p.x.sub(FAR.x).div(FAR.size), float(1).sub(p.z.sub(FAR.z).div(FAR.size)));
    return step(texture(t["farland.webp"], at).b, 128 / 255).mul(high);
  };
  const woods = dry(3900).mul(step(ray.y.div(flat), cameraPosition.y.div(-7000)));
  colour = mix(colour, vec3(0.18, 0.225, 0.265), woods);
  cover = max(cover, woods.mul(0.85));
  material.colorNode = colour;
  material.opacityNode = cover;
  material.positionNode = positionLocal.add(vec3(cameraPosition.x, 0, cameraPosition.z));
  const ring = new Mesh(new CylinderGeometry(3380, 3380, 900, 256, 1, true), material);
  ring.name = "city:farland|horizon";
  ring.position.y = 60;
  ring.frustumCulled = false;
  ring.renderOrder = -0.5;
  return ring;
}

/** How far off the far blocks are drawn at most, and how deep the band is they are pressed into. */
const [WALL, DEEP] = [2900, 430];
const CRANES = 34;
/**
 * The thousands of tall blocks up to eleven kilometres off, each at its real place and height. The lens
 * sees four: every corner beyond WALL is drawn nearer on its own line of sight, where it looks the same.
 */
function farTowns(): Mesh {
  const g = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const material = new MeshBasicNodeMaterial({ fog: false, vertexColors: false });
  material.name = "FarTowns";
  const p = positionLocal;
  const way = p.sub(cameraPosition);
  const d = way.length();
  const near = float(WALL).add(float(DEEP).mul(float(1).sub(d.sub(WALL).div(-5000).exp())));
  material.positionNode = cameraPosition.add(way.mul(d.greaterThan(WALL).select(near.div(d), 1)));
  // The depth in the band says how much air lies before a block.
  const air = saturate(positionWorld.sub(cameraPosition).length().sub(WALL).div(DEEP));
  const side = saturate(normalWorld.dot(vec3(SUN_DIRECTION.x, SUN_DIRECTION.y, SUN_DIRECTION.z)));
  // Slabs with long galleries show their storeys, point blocks the dark gaps between their stacks of
  // flats: never both, or they look like checked cloth.
  const slab = step(0.5, fract(attribute<"vec3">("instanceTint", "vec3").r.mul(977)));
  const gaps = step(0.3, fract(positionWorld.x.add(positionWorld.z.mul(0.83)).div(17)))
    .mul(0.5)
    .add(0.5);
  const rows = step(0.45, fract(positionWorld.y.div(6)))
    .mul(0.42)
    .add(0.58);
  const lit = side
    .mul(0.49)
    .add(0.41)
    .mul(mix(mix(gaps, rows, slab), float(0.95), step(0.5, normalWorld.y)));
  material.colorNode = mix(
    attribute<"vec3">("instanceTint", "vec3").mul(lit),
    vec3(0.22, 0.282, 0.36),
    air.mul(0.53).add(0.34),
  );
  const real = TALL.length / 5;
  // The map knows the tall blocks only; between them lie lower houses, sheds and trees without number.
  const LOWER = 7;
  const count = real * (1 + LOWER) + CRANES * 4;
  const mesh = new InstancedMesh(g, material, count);
  const tint = new Float32Array(count * 3);
  const c = new Color();
  const at = new Matrix4();
  let n = 0;
  const put = (colour: number): void => {
    mesh.setMatrixAt(n, at);
    // No two are of quite the same paint.
    c.set(colour)
      .multiplyScalar(0.86 + 0.2 * rand(n, 3))
      .toArray(tint, n * 3);
    n += 1;
  };
  for (let i = 0; i < real; i += 1) {
    const [x, z, w, deep, h] = TALL.slice(i * 5, i * 5 + 5) as [
      number,
      number,
      number,
      number,
      number,
    ];
    at.makeScale(w, h, deep).setPosition(x, 0, z);
    // White, cream and rose: the colours of the housing estates.
    put([0xdcdbd6, 0xcfc3ac, 0xd3b1a6, 0xe2e1dd, 0xaab3ba, 0xd6cfc2][i % 6] as number);
    for (let k = 0; k < LOWER; k += 1) {
      const [r, a] = [60 + rand(i, k, 1) * 420, rand(i, k, 2) * Math.PI * 2];
      const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      const green = k > 4;
      const drawn = px > FAR.x && px < FAR.x + FAR.size && pz > FAR.z && pz < FAR.z + FAR.size;
      const size = green ? 90 + rand(i, k, 3) * 150 : 26 + rand(i, k, 3) * 60;
      const high = green ? 9 + rand(i, k, 4) * 8 : 16 + rand(i, k, 4) ** 2 * 62;
      at.makeRotationY(rand(i, k, 5) * Math.PI)
        .scale(new Vector3(size, drawn ? 0 : high, green ? size * 0.7 : 14 + rand(i, k, 6) * 16))
        .setPosition(px, 0, pz);
      put(
        green
          ? 0x3f5138
          : ([0xd4d2cc, 0xc9bda6, 0xc7a99c, 0xb7bdc2, 0xb98873][(i + k) % 5] as number),
      );
    }
  }
  // The gantries of the container port, their booms raised.
  for (let k = 0; k < CRANES; k += 1) {
    const t = k / (CRANES - 1);
    const [x, z] = [-7180 - 2780 * t, 1640 - 1220 * t + (rand(k, 7) - 0.5) * 260];
    for (const s of [-1, 1]) {
      at.makeScale(5, 62, 5).setPosition(x + s * 11, 0, z);
      put(0x8fa3b0);
    }
    at.makeScale(9, 7, 60).setPosition(x, 48, z);
    put(0x8fa3b0);
    at.makeRotationX(0.3)
      .scale(new Vector3(5, 74, 5))
      .setPosition(x, 50, z - 26);
    put(k % 4 ? 0x9db0ba : 0xb5695a);
  }
  g.setAttribute("instanceTint", new InstancedBufferAttribute(tint, 3));
  mesh.name = "city:farland|towns";
  mesh.frustumCulled = false;
  return mesh;
}

const CELL = 16;
const ACROSS = LAND.size / CELL;
/** For every square of the fine map: 0 all land, 1 a shore runs through it, 2 all water. */
function squares(): Uint8Array {
  const kinds = new Uint8Array(ACROSS * ACROSS);
  for (let j = 0; j < ACROSS; j += 1)
    for (let i = 0; i < ACROSS; i += 1) {
      let wet = 0;
      // One metre further than the square: the shoreline is smoother than the grid it was drawn on.
      for (let z = -1; z <= CELL; z += 1)
        for (let x = -1; x <= CELL; x += 1)
          if (isWater(LAND.x + i * CELL + x + 0.5, LAND.z + j * CELL + z + 0.5)) wet += 1;
      kinds[j * ACROSS + i] = wet === 0 ? 0 : wet === (CELL + 2) ** 2 ? 2 : 1;
    }
  return kinds;
}
/** The four strips round the fine map: x0, z0, x1, z1. */
const ROUND = (() => {
  const [x0, z0, x1, z1] = [FAR.x, FAR.z, FAR.x + FAR.size, FAR.z + FAR.size];
  const [a0, c0, a1, c1] = [LAND.x, LAND.z, LAND.x + LAND.size, LAND.z + LAND.size];
  return [
    [x0, z0, x1, c0],
    [x0, c1, x1, z1],
    [x0, c0, a0, c1],
    [a1, c0, x1, c1],
  ] as const;
})();
/** The water's surface at height 0, left out where it would only lie under streets. */
export function waterGeometry(): BufferGeometry {
  const kinds = squares();
  const position: number[] = [];
  const index: number[] = [];
  const put = (x0: number, z0: number, x1: number, z1: number): void => {
    const k = position.length / 3;
    position.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0);
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (let j = 0; j < ACROSS; j += 1)
    for (let i = 0; i < ACROSS; i += 1) {
      if (kinds[j * ACROSS + i] === 0) continue;
      const from = i;
      while (i + 1 < ACROSS && kinds[j * ACROSS + i + 1] !== 0) i += 1;
      put(
        LAND.x + from * CELL,
        LAND.z + j * CELL,
        LAND.x + (i + 1) * CELL,
        LAND.z + (j + 1) * CELL,
      );
    }
  for (const strip of ROUND) put(...strip);
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(position, 3));
  g.setAttribute(
    "normal",
    new Float32BufferAttribute(
      position.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute("uv", new Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  return g;
}

/** Flat meshes: inland squares, squares on a shore, and the land beyond the fine map. */
export function createLand(t: CityTextures): Mesh[] {
  const kinds = squares();
  // 8 x 8 tiles of 256 m, each with its two meshes, so that the back of the bird costs nothing.
  const TILES = 8;
  const per = ACROSS / TILES;
  const looks = [groundMaterial(t, false), groundMaterial(t, true)];
  const meshes: Mesh[] = [];
  for (let tz = 0; tz < TILES; tz += 1)
    for (let tx = 0; tx < TILES; tx += 1)
      for (const kind of [0, 1]) {
        const g = new PlaneGeometry(CELL * per, CELL * per, per, per).rotateX(-Math.PI / 2);
        g.translate(LAND.x + (tx + 0.5) * per * CELL, 0, LAND.z + (tz + 0.5) * per * CELL);
        const index = g.index?.array as ArrayLike<number>;
        const keep: number[] = [];
        for (let j = 0; j < per; j += 1)
          for (let i = 0; i < per; i += 1)
            if (kinds[(tz * per + j) * ACROSS + tx * per + i] === kind)
              for (let k = 0; k < 6; k += 1) keep.push(index[(j * per + i) * 6 + k] as number);
        if (keep.length === 0) continue;
        g.setIndex(keep);
        const mesh = new Mesh(g, looks[kind]);
        mesh.name = `city:ground-${tx}_${tz}|${kind ? "shore" : "inland"}`;
        mesh.receiveShadow = true;
        meshes.push(mesh);
      }
  const far = farMaterial(t);
  for (const [ax, az, bx, bz] of ROUND) {
    const g = new PlaneGeometry(bx - ax, bz - az).rotateX(-Math.PI / 2);
    g.translate((ax + bx) / 2, 0, (az + bz) / 2);
    const mesh = new Mesh(g, far);
    mesh.name = "city:farland|far";
    meshes.push(mesh);
  }
  meshes.push(horizon(t), farTowns());
  // The raised walk across from Boat Quay; its material leaves the water out, as it does for the shore.
  const walk = new PlaneGeometry(WALK.long, WALK.foot + 8, 79, 27);
  const at = walk.getAttribute("position");
  for (let i = 0; i < at.count; i += 1) {
    const [s, d] = [at.getX(i) + WALK.long / 2, at.getY(i) + (WALK.foot + 8) / 2 - 0.9];
    const [x, z] = [WALK.x + WALK.dx * s - WALK.dz * d, WALK.z + WALK.dz * s + WALK.dx * d];
    at.setXYZ(i, x, rise(x, z) || -0.05, z);
  }
  walk.computeVertexNormals();
  const raised = new Mesh(walk, looks[1]);
  raised.name = "city:ground-walk|shore";
  raised.receiveShadow = true;
  meshes.push(raised);
  return meshes;
}

/** The point and the sideways direction at every point of a line x, z, x, z ... */
function sideways(line: readonly (readonly [number, number])[]): (readonly [number, number])[] {
  return line.map((_, i) => {
    const a = line[Math.max(0, i - 1)] as readonly [number, number];
    const c = line[Math.min(line.length - 1, i + 1)] as readonly [number, number];
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    return [-(c[1] - a[1]) / l, (c[0] - a[0]) / l] as const;
  });
}

type Line = readonly (readonly [number, number])[];
/** The deck round the Merlion's mooring: a slab over the water, on posts. */
/** The Merlion's terrace, and the shore of Clifford Pier and its neighbours, stand on piles. */
const onDeck = (p: Vector3, r: Vector3): boolean =>
  (p.x + r.x > -8 && p.x + r.x < 70 && p.z + r.z < -10 && p.z + r.z > -52) ||
  (p.x > -100 && p.x < -30 && p.z > 222 && p.z < 440);
function deck(b: City, p: Vector3, r: Vector3): void {
  const along = r.clone().sub(p);
  const long = along.length();
  // Inland is the left of someone who walks from p to r.
  const back = V(-along.z / long, 0, along.x / long);
  const wall = (
    key: "concrete" | "plain",
    inset: number,
    y: number,
    up: number,
    color: number,
  ): void =>
    b.face(
      key,
      r.clone().addScaledVector(back, inset).setY(y),
      p.clone().sub(r),
      V(0, up, 0),
      color,
    );
  // A light kerb, the stained slab under it, and a beam in its shade.
  wall("concrete", 0, -0.16, 0.16, 0xe8e2d8);
  wall("concrete", 0.06, -0.62, 0.46, 0xa1978b);
  wall("concrete", 0.7, -1, 0.4, 0x5c564e);
  wall("concrete", 5, BED, -BED, 0x33342f);
  const n = Math.max(1, Math.round(long / 5));
  for (let i = 0; i < n; i += 1) {
    const c = p
      .clone()
      .addScaledVector(along, (i + 0.5) / n)
      .addScaledVector(back, 0.95);
    b.at(c.x, 0, c.z, Math.atan2(back.x, back.z), () =>
      b.box("concrete", 0, BED, 0, 0.8, -BED - 0.62, 0.8, { color: 0xa39c90 }),
    );
  }
}
/** A steel rail along a line. */
export function rail(b: City, line: Line, base = 0, color = 0xdfe1df): void {
  for (const [i, p] of line.slice(0, -1).entries()) {
    const q = line[i + 1] as Line[number];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const parts = Math.max(1, Math.ceil(long / 9));
    for (let k = 0; k < parts; k += 1) {
      const at = (t: number, y: number): Vector3 => {
        const [x, z] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
        return V(x, base + y + rise(x, z), z);
      };
      const [s, e] = [k / parts, (k + 1) / parts];
      b.district = tileOf("rail", p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s);
      for (const y of [0.3, 0.52, 0.74, 0.96]) b.bar("steel", at(s, y), at(e, y), 0.02, color, 4);
      b.bar("steel", at(s, 1.14), at(e, 1.14), 0.04, 0xeeefed, 6);
      const posts = Math.max(1, Math.round(long / parts / 1.8));
      for (let n = 0; n < posts; n += 1) {
        const t = s + ((e - s) * n) / posts;
        b.bar("steel", at(t, 0), at(t, 1.14), 0.028, color, 5);
      }
    }
  }
}

/** The river's bank across from Boat Quay: old dark stone under a white rail. */
const farBank = (x: number, z: number): boolean =>
  x > -547 && x < -250 && z > -252 && z < 34 && !(x < -500 && z > -100);
/** Boat Quay's own side, up to the river's bend. */
const nearBank = (x: number, z: number): boolean =>
  x > -640 && x < -500 && z > -262 && z < 41 && !farBank(x, z);
/** The stair that is cut into the far bank's wall beside the bridge. */
const STAIR = { x: -532.2, z: -228.9, yaw: Math.atan2(-0.518, -0.855) } as const;
const inStair = (x: number, z: number): boolean => x > -533.7 && x < -529 && z < -228.2 && z > -236;

/** The high wall stands this far out over the land's own edge. */
const PROUD = 0.32;
function buildQuays(b: City): void {
  const south = (x: number, z: number): boolean => x > -260 && x < 140 && z > 480;
  const granite = 0x868d92;
  for (const q of QUAYS) {
    for (let i = 0; i + 3 < q.length; i += 2) {
      const [ax, az, bx, bz] = q.slice(i, i + 4) as [number, number, number, number];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 0.01) continue;
      b.district = tileOf("quay", ax, az);
      // The lines run with the water at (dz, -dx), which is the side `face` shows for the way back.
      const parts = Math.ceil(long / (rise(ax, az) + rise(bx, bz) > 0 ? 4 : 12));
      for (let k = 0; k < parts; k += 1) {
        const [s, t] = [k / parts, (k + 1) / parts];
        const p = V(ax + (bx - ax) * s, 0, az + (bz - az) * s);
        const r = V(ax + (bx - ax) * t, 0, az + (bz - az) * t);
        if (onDeck(p, r)) deck(b, p, r);
        else {
          // The promenade before One Fullerton has a plain wall of stained concrete.
          const plain = p.x > -70 && p.x < 13 && p.z > 26 && p.z < 209;
          const far = farBank(p.x, p.z);
          const old = nearBank(p.x, p.z);
          const bay = south(p.x, p.z);
          const stone = bay
            ? granite
            : far
              ? 0x7d7669
              : old
                ? 0x787060
                : plain
                  ? 0x9b968b
                  : 0x7f8080;
          const key = bay ? "plain" : plain || old ? "concrete" : "stone";
          b.face(key, V(r.x, BED, r.z), p.clone().sub(r), V(0, -BED, 0), stone);
          const [h, g] = [rise(r.x, r.z), rise(p.x, p.z)];
          if (h + g > 0)
            b.quad(
              old ? "concrete" : "stone",
              [r, p, V(p.x, g, p.z), V(r.x, h, r.z)].map((v) =>
                v.clone().add(V(((bz - az) / long) * PROUD, 0, ((ax - bx) / long) * PROUD)),
              ) as [Vector3, Vector3, Vector3, Vector3],
              // Vary the joints along the raised walk instead of restarting each course.
              [r, p, p, r].map((v, j): [number, number] => [
                (v.x * WALK.dx + v.z * WALK.dz) / 3.7 + (j < 2 ? 0 : 0.035),
                (j < 2 ? 0 : j === 2 ? g : h) / 4.5 + rand(v.x, v.z) * 0.16,
              ]),
              stone,
            );
        }
      }
    }
    // A coping of granite along the water.
    const line = Array.from(
      { length: q.length / 2 },
      (_, i) => [q[i * 2], q[i * 2 + 1]] as [number, number],
    );
    // Narrow the projecting steps around the short returns at the south shore's jetties.
    const side = sideways(line).map((s, i): Line[number] => {
      const p = line[i] as Line[number];
      if (!south(...p)) return s;
      const a = line[i - 1] ?? p;
      const c = line[i + 1] ?? p;
      const scale = Math.min(
        1,
        Math.hypot(a[0] - p[0], a[1] - p[1]) / 2.5 || 1,
        Math.hypot(c[0] - p[0], c[1] - p[1]) / 2.5 || 1,
      );
      return [s[0] * scale, s[1] * scale];
    });
    const at = (i: number, out: number, y: number): Vector3 => {
      const [p, s] = [line[i], side[i]] as [Line[number], Line[number]];
      const high = rise(p[0], p[1]);
      const far = out > 0 && high > 0 ? out + PROUD : out;
      return V(p[0] - s[0] * far, y + high, p[1] - s[1] * far);
    };
    let run = 0;
    for (let i = 0; i + 1 < line.length; i += 1) {
      const long = at(i, 0, 0).distanceTo(at(i + 1, 0, 0));
      if (long < 0.01) continue;
      const [u0, u1] = [run / 3, (run += long) / 3];
      b.district = tileOf("quay", ...(line[i] as [number, number]));
      const bay = south(...(line[i] as [number, number]));
      const lip = (out: number, y: number, back: number, top: number, color: number): void =>
        b.quad(
          bay ? "plain" : "concrete",
          [at(i + 1, out, y), at(i, out, y), at(i, back, top), at(i + 1, back, top)],
          [
            [u1, 0],
            [u0, 0],
            [u0, 0.2],
            [u1, 0.2],
          ],
          color,
        );
      const old = nearBank(...(line[i] as [number, number]));
      const far = farBank(...(line[i] as [number, number]));
      if (bay) {
        const stone = granite;
        lip(-0.5, 0.05, -0.5, 0, stone);
        lip(0.08, 0.05, -0.5, 0.05, stone);
        lip(0.08, -0.65, 0.08, 0.05, stone);
        lip(0.45, -0.65, 0.08, -0.65, stone);
        lip(0.45, -1.4, 0.45, -0.65, stone);
        lip(0.82, -1.4, 0.45, -1.4, stone);
        lip(0.82, BED, 0.82, -1.4, stone);
        continue;
      }
      const edge = far ? 0xc4bfb4 : old ? 0x787060 : 0x7b7771;
      lip(0.08, 0.05, -0.5, 0.05, far ? 0xd2cec3 : old ? 0x6a6357 : 0x8f8b84);
      lip(0.08, -0.42, 0.08, 0.05, edge);
      lip(-0.5, 0.05, -0.5, 0, edge);
    }
  }

  // The straight quay from (11.4, 651.8) to (139.3, 733.5). Local -Z is water.
  b.district = tileOf("quay", 100, 700);
  b.at(11.4, 0, 651.8, Math.atan2(-81.7, 127.9), () => {
    const white = 0xdadbd7;
    const bow: Line = Array.from({ length: 13 }, (_, i) => {
      const x = (i - 6) * 5;
      const z = -0.6 - 8 * (1 - (x / 30) ** 2);
      if (i > 0 && i < 12) {
        b.lathe(
          "plain",
          116 + x,
          z + 0.7,
          [
            [0.28, BED],
            [0.28, -0.38],
          ],
          6,
          0x818589,
        );
        b.pillar(116 + x, BED, z + 0.7, 0.28, -0.38 - BED);
      }
      return [116 + x, z];
    });
    const deck: Line = [[86, 0.6], ...bow, [146, 0.6]];
    b.poly(
      "paving",
      deck.map(([x, z]) => V(x, 0.12, z)),
      white,
    );
    b.poly(
      "plain",
      deck.map(([x, z]) => V(x, -0.38, z)),
      0x75787b,
      [],
      true,
    );
    b.prism(deck, -0.38, 0.12);
    deck.forEach(([x, z], i) => {
      const [a, c] = deck[(i + 1) % deck.length] as Line[number];
      b.face("plain", V(a, -0.38, c), V(x - a, 0, z - c), V(0, 0.5, 0), white);
    });
    for (const x of [52, 74]) {
      b.box("plain", x, -2.45, -7, 3.8, 0.8, 12.6, { color: white, skip: "y" });
      b.solid(x, -2.45, -7, 3.8, 0.8, 12.6);
      for (const side of [-2.1, 2.1]) b.cylinder("plain", x + side, BED, -12, 0.16, 3.6, 6, white);
    }
    for (let x = 8; x < 150; x += 12) b.cylinder("plain", x, 0, 2, 0.085, 11, 6, white, 0.045);
  });
}

/** Quay lines as points, cut to what `test` keeps. */
const shores = (test: (x: number, z: number) => boolean): Line[] =>
  QUAYS.map((q) =>
    Array.from(
      { length: q.length / 2 },
      (_, i) => [q[i * 2] as number, q[i * 2 + 1] as number] as const,
    ).filter(([x, z]) => test(x, z)),
  ).filter((q) => q.length > 1);
/** The same line with a point at every stone. */
const blocks = (line: Line, size: number): Line =>
  line.flatMap((p, i) => {
    const q = line[i + 1];
    const long = q === undefined ? 0 : Math.hypot(q[0] - p[0], q[1] - p[1]);
    // Longer than that is a gap between two shores.
    const n = long > 110 ? 1 : Math.max(1, Math.round(long / size));
    return Array.from(
      { length: n },
      (_, k) =>
        [p[0] + (((q ?? p)[0] - p[0]) * k) / n, p[1] + (((q ?? p)[1] - p[1]) * k) / n] as const,
    );
  });
/** Steps from a shore down into the water. */
function steps(
  b: City,
  edge: Line,
  key: "concrete" | "stone",
  count: number,
  drop: number,
  wide: number,
  top: number,
  riser: number,
): void {
  const old = key === "stone";
  const stone = 1.75;
  const shore = old
    ? blocks(
        edge.filter(([x, z], i) => {
          const prev = edge[i - 1];
          return !prev || Math.hypot(x - prev[0], z - prev[1]) >= 1.6;
        }),
        stone,
      )
    : edge;
  // Look four stones each way at tight bends so the outer treads don't fold over.
  const side = old
    ? shore.map((_, i): Line[number] => {
        const a = shore[Math.max(0, i - 4)] as Line[number];
        const c = shore[Math.min(shore.length - 1, i + 4)] as Line[number];
        const yaw = Math.atan2(a[1] - c[1], c[0] - a[0]);
        return [Math.sin(yaw), Math.cos(yaw)];
      })
    : sideways(shore);
  const courses = old ? 13 : count;
  const tread = old ? 0.28 : wide;
  const height = old ? 0.18 : drop;
  const at = (i: number, out: number, y: number): Vector3 => {
    const [p, s] = [shore[i], side[i]] as [Line[number], Line[number]];
    return V(p[0] - s[0] * out, y, p[1] - s[1] * out);
  };
  for (let k = 0; k < courses; k += 1) {
    const near = k * tread;
    let run = 0;
    for (let i = 0; i + 1 < shore.length; i += 1) {
      const [p, q] = [shore[i], shore[i + 1]] as [Line[number], Line[number]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (long < 0.01 || long > 110) continue;
      const [u0, u1] = [run / 3, (run + long) / 3];
      run += long;
      const v = k * 0.37;
      const uv = (h: number): [number, number][] => [
        [u1, v],
        [u0, v],
        [u0, v + h],
        [u1, v + h],
      ];
      const g = i + 1;
      // A single dark bed shows through the joints.
      if (old && k === 0) {
        const toe = courses * tread + 0.15;
        b.quad(
          "plain",
          [at(g, toe, -2.95), at(i, toe, -2.95), at(i, 0, -0.5), at(g, 0, -0.5)],
          uv(1),
          0x544c41,
        );
      }
      // The last course just breaks the water at -2.3 m.
      const y = old ? -0.1 - height * k : -drop * (k + 1);
      const tilt = old && rand(i, k, 1) < 0.08 ? 0.018 : 0;
      const lip = (j: number): number => 0.02 + rand(j >> 1, k, 2) * 0.2;
      const f = near + tread + (old ? lip(i) : 0);
      const back = near;
      // Neighbours share the stagger of the joint, leaving a narrow gap.
      const end = (j: number, d: number, h: number): Vector3 => {
        const level = j === g ? h + tilt : h;
        const point = at(j, d, level);
        if (!old) return point;
        const gap = j === i ? 0.008 : -0.008;
        // Share the available length between the two ends, including on bends.
        const left = at(Math.max(0, j - 1), d, level);
        const right = at(Math.min(shore.length - 1, j + 1), d, level);
        const a = point.distanceTo(left);
        const c = point.distanceTo(right);
        const limit = Math.max(
          0,
          Math.min(0.33, 1.21 - Math.max(a, c) / 2, Math.min(a, c) / 2 - 0.43),
        );
        const offset = (rand(j, k, 4) * 2 - 1) * limit + gap;
        return point.lerp(offset > 0 ? right : left, Math.abs(offset) / (offset > 0 ? c : a));
      };
      const wet = k >= courses - 2;
      const tone = !old
        ? top
        : (wet
            ? [0x313122, 0x393923, 0x40402c, 0x48462e, 0x494a32]
            : [0x6c6257, 0x7a6f61, 0x867a6a, 0x918573, 0xb0a48f])[
            Math.floor((0.5 * rand(k, i >> 2, 3) + 0.5 * rand(i, k, 3)) * 5)
          ];
      b.quad(
        "concrete",
        [end(g, f, y), end(i, f, y), end(i, back, y), end(g, back, y)],
        uv(tread / 3),
        tone,
      );
      const foot = y - height - (old ? 0.08 : 0.02);
      b.quad(
        "concrete",
        [end(g, f, foot), end(i, f, foot), end(i, f, y), end(g, f, y)],
        uv(height / 3),
        old ? 0x575046 : riser,
      );
      if (old) {
        // Only the projecting stone needs an end face at each joint.
        for (const j of [i, g]) {
          if (j > 0 && j < shore.length - 1 && lip(i) < lip(j === i ? i - 1 : g)) continue;
          const [a, c] = j === i ? [f, back] : [back, f];
          b.quad(
            "concrete",
            [end(j, a, foot), end(j, c, foot), end(j, c, y), end(j, a, y)],
            uv(height / 3),
            0x575046,
          );
        }
        if (!wet && rand(i, k, 7) < 0.012) {
          const tuft = end(i, f - 0.04, y + 0.16);
          b.panel("broadLeaf", tuft.x, tuft.y, tuft.z, 0.4, 0.4, [0, 0, 1024, 1024], {
            yaw: Math.atan2(q[1] - p[1], p[0] - q[0]),
            both: true,
            color: 0x909553,
          });
        }
      }
    }
  }
}
/** Rails along the bay before the Merlion and One Fullerton. */
function buildRails(b: City): void {
  const inland = (line: Line): Line => {
    const side = sideways(line);
    return line.map(([x, z], i) => {
      const s = side[i] as Line[number];
      return [x + s[0] * 0.25, z + s[1] * 0.25] as const;
    });
  };
  for (const line of shores(
    (x, z) => x > 0.5 && x < 35 && z < -9 && z > -26 && !(x < 11.5 && z > -16.5),
  ))
    rail(b, inland(line));
  for (const line of shores((x, z) => x > -65 && x < 13 && z > 26 && z < 209))
    rail(b, inland(line));
  for (const line of shores((x, z) => farBank(x, z) && !inStair(x, z)))
    rail(b, inland(line), 0, 0xf0f0ea);
}
/** Granite steps go down into the bay before the Merlion, who stands on a round bastion of his own;
 * Boat Quay has a bank of rough old stone. */
function buildSteps(b: City): void {
  b.district = "quay-bank";
  for (const shore of shores(nearBank))
    steps(b, shore, "stone", 10, 0.17, 0.42, 0x8b8780, 0x55524b);
  b.at(STAIR.x, 0, STAIR.z, STAIR.yaw, () => {
    for (let k = 0; k < 12; k += 1)
      b.box("stone", 0, BED, 0.18 + 0.36 * k, 4.4, WALK.high - 0.27 * (k + 1) - BED, 0.36, {
        color: k % 2 ? 0x55524b : 0x625f57,
      });
  });
  // What stands on the raised walk stands on solids.
  for (let s = 0; s < WALK.long; s += 9) {
    const back = 6.6 * Math.min(1, Math.max(0, (s + 5 - 129) / 9));
    for (const [from, to] of [
      [0, WALK.flat],
      [WALK.flat, 14],
      [14, WALK.foot],
    ] as const) {
      const at = (t: number, d: number): readonly [number, number] => [
        WALK.x + WALK.dx * t - WALK.dz * (d + back),
        WALK.z + WALK.dz * t + WALK.dx * (d + back),
      ];
      const ring = [at(s, from), at(s + 9, from), at(s + 9, to), at(s, to)];
      const high = rise(...at(s + 4.5, (from + to) / 2));
      if (high > 0.1) b.prism(ring, 0, high);
    }
  }
  const shore = shores((x, z) => x > -1 && x < 14 && z > -14 && z < 27)[0];
  if (shore === undefined) throw new Error("No shore before the Merlion in city.json");
  b.district = "quay-steps";
  steps(b, shore, "concrete", 5, 0.38, 0.85, 0x9b958c, 0x7d7871);
  b.lathe(
    "stone",
    MERLION.x + 0.9,
    MERLION.z,
    [
      [5, BED],
      [4.75, 0.02],
    ],
    44,
    0x5d5853,
  );
  b.lathe(
    "concrete",
    MERLION.x + 0.9,
    MERLION.z,
    [
      [4.95, 0],
      [4.95, 0.14],
      [0, 0.141],
    ],
    44,
    0x8a8379,
  );
}

/** Dashes between the lanes. */
function buildPaint(b: City): void {
  // The Padang bend is a filled junction on the land map, with no lane centre in PAINT.
  // Trace its two kerbs and the gallery apron clockwise, leaving the side street open.
  b.district = "near-padang";
  const asphalt: Vector3[] = [];
  for (const [kind, points] of [
    [
      "outer",
      [
        [-315, -282],
        [-314.7, -272],
        [-315, -260],
        [-315.6, -249],
        [-316.4, -240],
        [-316, -235],
        [-313, -231],
        [-306, -226],
      ],
    ],
    [
      "inner",
      [
        [-326.8, -232],
        [-324.1, -236],
        [-323.9, -243],
        [-324.9, -251],
        [-327, -256],
        [-332, -259],
        [-338, -259.3],
        [-347, -258.5],
      ],
    ],
    [
      "apron",
      [
        [-344.6, -261.6],
        [-337, -265],
        [-330, -269],
        [-326.2, -272.2],
        [-323.8, -277],
        [-324.4, -282],
      ],
    ],
    [
      "lane",
      [
        [-319.5, -282],
        [-319.6, -272],
        [-319.9, -261],
        [-320.1, -250],
        [-320, -240],
        [-318, -233],
        [-315, -229],
      ],
    ],
  ] as const) {
    // Uniform Catmull-Rom, then sample by distance so the stones stay one metre long.
    const knots = points.map(([x, z]) => V(x, 0.04, z));
    let prev = knots[0] as Vector3;
    const sampled = [prev];
    let left = 1;
    for (let i = 0; i < knots.length - 1; i += 1) {
      const p = knots[i] as Vector3;
      const q = knots[i + 1] as Vector3;
      const a = knots[i - 1] ?? p;
      const c = knots[i + 2] ?? q;
      const start = q.clone().sub(a).multiplyScalar(0.5);
      const end = c.clone().sub(p).multiplyScalar(0.5);
      const delta = q.clone().sub(p);
      const cubic = start.clone().add(end).addScaledVector(delta, -2);
      const square = delta.multiplyScalar(3).addScaledVector(start, -2).sub(end);
      for (let j = 1; j <= 32; j += 1) {
        const t = j / 32;
        const v = p
          .clone()
          .addScaledVector(start, t)
          .addScaledVector(square, t * t)
          .addScaledVector(cubic, t ** 3);
        const step = prev.distanceTo(v);
        if (step >= left) {
          sampled.push(prev.clone().lerp(v, left / step));
          left += 1;
        }
        left -= step;
        prev = v;
      }
    }
    if (left < 0.98) sampled.push(prev);
    if (kind !== "lane") asphalt.push(...sampled);
    const normals = sideways(sampled.map((v) => [v.x, v.z]));
    if (kind === "outer") {
      // Follow the back of the kerb through the bend, level with its top.
      const walk = sampled.map((p, i) => {
        const [nx, nz] = normals[i] as readonly [number, number];
        return V(p.x - 4.2 * nx, 0.16, p.z - 4.2 * nz);
      });
      b.poly(
        "paving",
        [
          ...sampled.map((p, i) => {
            const [nx, nz] = normals[i] as readonly [number, number];
            return V(p.x - 0.2 * nx, 0.16, p.z - 0.2 * nz);
          }),
          ...walk.reverse(),
        ],
        0xc1c2c2,
      );
    }
    if (kind === "inner")
      b.poly(
        "plain",
        [
          ...sampled,
          V(-346, 0.04, -252),
          V(-337, 0.04, -253),
          V(-336, 0.04, -245),
          V(-331, 0.04, -242),
          V(-328, 0.04, -234),
        ],
        0x6e784c,
      );
    for (let i = 0; i < sampled.length - 1; i += 1) {
      const p = sampled[i] as Vector3;
      const q = sampled[i + 1] as Vector3;
      const [nx, nz] = normals[i] as readonly [number, number];
      const [mx, mz] = normals[i + 1] as readonly [number, number];
      if (kind === "lane") {
        if (i % 6 === 1 && i + 2 < sampled.length) {
          const d = (sampled[i + 2] as Vector3).clone().sub(p).setLength(2);
          b.face(
            "paint",
            V(p.x + 0.05 * nx, 0.08, p.z + 0.05 * nz),
            d,
            V(d.z * 0.05, 0, -d.x * 0.05),
            0xe4e1d6,
          );
        }
        continue;
      }
      const stone =
        kind === "outer" ? 0x939597 : kind === "inner" && i % 2 === 0 ? 0x282929 : 0xd3d1c9;
      b.quad(
        "plain",
        [
          V(p.x - 0.2 * nx, 0.16, p.z - 0.2 * nz),
          V(p.x, 0.16, p.z),
          V(q.x, 0.16, q.z),
          V(q.x - 0.2 * mx, 0.16, q.z - 0.2 * mz),
        ],
        [],
        stone,
      );
      b.quad("plain", [p, q, V(q.x, 0.16, q.z), V(p.x, 0.16, p.z)], [], stone);
      if (kind === "apron" || (kind === "inner" && p.x < -330)) continue;
      for (const off of [0.25, 0.47])
        b.quad(
          "paint",
          [
            V(p.x + nx * off, 0.08, p.z + nz * off),
            V(p.x + nx * (off + 0.1), 0.08, p.z + nz * (off + 0.1)),
            V(q.x + mx * (off + 0.1), 0.08, q.z + mz * (off + 0.1)),
            V(q.x + mx * off, 0.08, q.z + mz * off),
          ],
          [],
          0xe9bb49,
        );
    }
  }
  // Cover the map's intermittent yellow paint only inside this junction.
  b.poly("asphalt", asphalt, 0xfcfeff);
  for (const way of PAINT) {
    const line = Array.from(
      { length: way.p.length / 2 },
      (_, i) => [way.p[i * 2] as number, way.p[i * 2 + 1] as number] as const,
    );
    for (let i = 0; i < line.length - 1; i += 1) {
      const [p, q] = [
        line[i] as readonly [number, number],
        line[i + 1] as readonly [number, number],
      ];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [dx, dz] = [(q[0] - p[0]) / (long || 1), (q[1] - p[1]) / (long || 1)];
      for (let at = 1.5; at + 2 < long; at += 6)
        for (let lane = 1; lane < way.l; lane += 1) {
          const off = (lane - way.l / 2) * 3.3;
          const [x, z] = [p[0] + dx * at - dz * off, p[1] + dz * at + dx * off];
          b.district = tileOf("paint", x, z);
          const [w, l] = [0.065, 2];
          b.quad(
            "paint",
            [
              V(x + dz * w, 0.012, z - dx * w),
              V(x - dz * w, 0.012, z + dx * w),
              V(x - dz * w + dx * l, 0.012, z + dx * w + dz * l),
              V(x + dz * w + dx * l, 0.012, z - dx * w + dz * l),
            ].reverse() as [Vector3, Vector3, Vector3, Vector3],
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
            0xe4e1d6,
            Array(4).fill(V(0, 1, 0)),
          );
        }
    }
  }
}

function buildBridges(b: City): void {
  for (const way of BRIDGES) {
    const pts = Array.from({ length: way.p.length / 3 }, (_, i) =>
      V(way.p[i * 3] as number, way.p[i * 3 + 1] as number, way.p[i * 3 + 2] as number),
    );
    // The turning lane between the two carriageways starts at their kerbs, not at their middles.
    if (way.n === "Esplanade Drive" && way.w < 5) {
      const [a, c] = [pts[0] as Vector3, pts.at(-1) as Vector3];
      const cut = 7.2 / a.distanceTo(c);
      pts.splice(0, pts.length, a.clone().lerp(c, cut), c.clone().lerp(a, cut));
    }
    const line = pts.map((p) => [p.x, p.z] as const);
    const side = sideways(line);
    const half = way.w / 2;
    const thick = way.f === 1 ? 0.45 : 1.1;
    // The open Jubilee rail starts flush with the paving.
    const dressed = way.n === "Esplanade Drive" || way.n === "Jubilee Bridge";
    // Share the preceding kerb's end direction at a map seam. Keep the original
    // cross-section for collision, including at the bend in Jubilee.
    const prev =
      dressed &&
      BRIDGES.find(
        (w) => w.n === way.n && w.w === way.w && w.p.at(-3) === way.p[0] && w.p.at(-1) === way.p[2],
      );
    const join =
      prev &&
      sideways([
        [prev.p.at(-6) as number, prev.p.at(-4) as number],
        line[0] as readonly [number, number],
      ])[0];
    // The road's edge is a band of brown pink stone over a pale ledge, the bridge below it in shade.
    const stone = way.n === "Esplanade Drive";
    const rail = stone ? 0.93 : dressed ? 0.03 : 1.05;
    let run = 0;
    let next = 14;
    b.district = tileOf("bridge", pts[0]?.x ?? 0, pts[0]?.z ?? 0, 512);
    for (let i = 0; i < pts.length - 1; i += 1) {
      const [p, q] = [pts[i] as Vector3, pts[i + 1] as Vector3];
      const [m, n] = [
        side[i] as readonly [number, number],
        side[i + 1] as readonly [number, number],
      ];
      const at = (c: Vector3, s: readonly [number, number], off: number, y: number): Vector3 =>
        V(c.x + s[0] * off, c.y + y, c.z + s[1] * off);
      const long = p.distanceTo(q);
      const tile = way.f === 1 ? 2.2 : 4;
      const start = i === 0 && join ? join : m;
      const strip = (
        key: "asphalt" | "paving" | "concrete" | "paint",
        a: number,
        ya: number,
        c: number,
        yc: number,
        color: number,
      ): void =>
        b.quad(
          key,
          [at(p, start, a, ya), at(p, start, c, yc), at(q, n, c, yc), at(q, n, a, ya)],
          [
            [a / tile, run / tile],
            [(c + Math.abs(yc - ya)) / tile, run / tile],
            [(c + Math.abs(yc - ya)) / tile, (run + long) / tile],
            [a / tile, (run + long) / tile],
          ],
          color,
        );
      // Off the ground a little, so the ramp's foot does not flicker with the street.
      const y = 0.03;
      // `side` points to the left seen from above with z down, so the deck runs from - to +.
      strip(
        way.f === 1 ? "paving" : "asphalt",
        -half,
        y,
        half,
        y,
        way.f === 1 ? 0xc9c9c6 : stone ? 0x9a9ea3 : 0xaeb2b8,
      );
      if (stone) {
        const line = (off: number, wide: number): void =>
          strip("paint", off - wide / 2, y + 0.02, off + wide / 2, y + 0.02, 0xd9dad6);
        for (const s of [1, -1]) line(s * (half - 0.5), 0.15);
        const lanes = Math.max(1, Math.round((way.w - 1) / 3.4));
        // Three metres of paint, then a gap of about six.
        if (Math.floor(run / 3) % 3 === 0)
          for (let k = 1; k < lanes; k += 1) line(-half + 0.5 + (k * (way.w - 1)) / lanes, 0.12);
      }
      for (const s of [1, -1]) {
        const [o, w] = [half * s, (half + 0.25) * s];
        const flip = dressed ? s < 0 : s > 0;
        const run2 = (a: number, ya: number, c: number, yc: number, color: number): void =>
          flip ? strip("concrete", a, ya, c, yc, color) : strip("concrete", c, yc, a, ya, color);
        if (stone) {
          run2(w, -0.35, w, y, 0xc9c6bd);
          run2(w, y, w, rail, 0xb09a8c);
          // Low planter, set back from the panel faces.
          run2(w, rail, w - s * 0.1, rail, 0xc9c6bd);
          run2(w - s * 0.1, rail, w - s * 0.1, 1.12, 0x95867a);
          run2(w - s * 0.1, 1.12, o - s * 0.55, 1.12, 0x524637);
          run2(o - s * 0.55, 1.12, o - s * 0.55, rail, 0x95867a);
          run2(o - s * 0.55, rail, o, rail, 0xc9c6bd);
          run2(o, rail, o, y, 0xb2b4b2);
        } else if (dressed) {
          run2(w, rail - thick, w, rail, 0xdad7cf);
          run2(w, rail, o, rail, 0xdad7cf);
        } else {
          run2(w, -thick, w, rail, 0x6a6861);
          run2(w, rail, o, rail, 0xc6c8c6);
          run2(o, rail, o, y, 0xb2b4b2);
        }
      }
      if (!dressed) strip("concrete", -half - 0.25, -thick, half + 0.25, -thick, 0xa9a59b);
      const [lo, hi] = [Math.min(p.y, q.y), Math.max(p.y, q.y)];
      if (hi > 0.25) {
        const quad = [half + 0.25, -half - 0.25].map(
          (o) => [at(p, m, o, 0), at(q, n, o, 0)] as const,
        );
        const [[a0, a1], [c0, c1]] = quad as unknown as [
          readonly [Vector3, Vector3],
          readonly [Vector3, Vector3],
        ];
        b.prism(
          [a0, a1, c1, c0].map((c) => [c.x, c.z] as const),
          lo - thick,
          (lo + hi) / 2 + 0.03,
        );
      }
      run += long;
      next -= long;
      // skyline.ts sets the haunches and piers of these two.
      if (next < 0 && lo > 2.4 && !dressed) {
        next = way.f === 1 ? 22 : 30;
        for (const off of way.w > 9 ? [-half * 0.55, half * 0.55] : [0]) {
          const c = at(p, m, off, 0);
          const foot = isWater(c.x, c.z) ? BED : 0;
          const r = way.f === 1 ? 0.35 : 0.85;
          b.cylinder("concrete", c.x, foot, c.z, r, p.y - thick - foot, 14, 0xc9c4b8);
          b.pillar(c.x, foot, c.z, r, p.y - thick - foot);
        }
        if (way.w > 9) {
          const yaw = Math.atan2(-m[1], m[0]);
          b.box("concrete", p.x, p.y - thick - 0.9, p.z, way.w * 0.8, 0.9, 1.6, {
            color: 0xc4bfb3,
            yaw,
          });
        }
      }
    }
  }
}

export function buildGround(b: City): void {
  buildQuays(b);
  buildRails(b);
  buildSteps(b);
  buildPaint(b);
  buildBridges(b);
}
