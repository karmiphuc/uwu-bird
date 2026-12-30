// The real ground: what lies at a point of Marina Bay. Data (c) OpenStreetMap contributors, ODbL 1.0,
// written by tools/osm/build.mjs. The origin is the Merlion; +X east, +Z south, metres.
import city from "./data/city.json" with { type: "json" };

/** A house or a part of one. `p` is the outline as x, z, x, z ... in decimetres. */
export interface IBuilding {
  readonly n: string;
  /** The building this is a part of; without a name on the map, its number there. */
  readonly o?: string;
  /** Lowest and highest point, metres. */
  readonly b: number;
  readonly t: number;
  /** Facade picture and paint. */
  readonly s: number;
  readonly c: number;
  /** Roof: 0 flat, 1 slope, 2 gable, 3 hip or pyramid, 4 dome, 5 round. */
  readonly r: number;
  readonly rh?: number;
  readonly rd?: number;
  readonly rc?: number;
  /** Heights between which the walls are left out for a front made by hand. */
  readonly cut?: readonly [number, number];
  /** An old terrace house. */
  readonly old?: number;
  readonly p: readonly number[];
  readonly h?: readonly (readonly number[])[];
}
/** `p` is x, height, z, x, height, z ...; `f` marks a foot bridge. */
export interface IBridge {
  readonly f?: number;
  readonly n: string;
  readonly w: number;
  readonly p: readonly number[];
}
export const BUILDINGS = city.buildings as readonly IBuilding[];
export const BEYOND = city.beyond as readonly { s: number; t: number; p: readonly number[] }[];
export const BRIDGES = city.bridges as readonly IBridge[];
/** Walls between land and water: x, z, x, z ... with the water always on the same hand. */
export const QUAYS = city.quays as readonly (readonly number[])[];
/** Streets that carry paint: number of lanes and the middle line. */
export const PAINT = city.paint as readonly { l: number; p: readonly number[] }[];
/** x and z in decimetres, then the kind: 0 broad, 1 palm, 2 rain tree. */
export const STREET_TREES = city.trees as readonly number[];
/** Tall blocks beyond the drawn ground: x, z, width, depth and height in metres. */
export const TALL = city.tall as readonly number[];
/** Crowns beyond the fine map: x, z, radius and height in metres. */
export const WOODS = city.woods as readonly number[];
/** The square the fine ground map covers, and the coarse one round it. */
export const LAND = city.land;
export const FAR = city.far;

const heroes = city.heroes as Readonly<Record<string, readonly number[]>>;
/** The real outline of a building that is sculpted by hand. */
export function outline(name: string): readonly (readonly [number, number])[] {
  const p = heroes[name];
  if (p === undefined) throw new Error(`No outline "${name}" in city.json`);
  return Array.from(
    { length: p.length / 2 },
    (_, i) => [p[i * 2], p[i * 2 + 1]] as [number, number],
  );
}

type Kind = "water" | "grass" | "road";
const cells = new Map<Kind, Uint8Array>();
/** One byte for each square metre of the map. */
function grid(kind: Kind): Uint8Array {
  const known = cells.get(kind);
  if (known !== undefined) return known;
  const out = new Uint8Array(LAND.size * LAND.size);
  city[kind].split(",").forEach((row, z) => {
    if (row === "") return;
    const v = row.split(" ").map((n) => Number.parseInt(n, 36));
    for (let i = 0; i < v.length; i += 2) {
      const from = z * LAND.size + (v[i] as number);
      out.fill(1, from, from + (v[i + 1] as number));
    }
  });
  cells.set(kind, out);
  return out;
}
const is = (kind: Kind, x: number, z: number): boolean => {
  const [i, j] = [Math.floor(x - LAND.x), Math.floor(z - LAND.z)];
  return i >= 0 && j >= 0 && i < LAND.size && j < LAND.size && grid(kind)[j * LAND.size + i] === 1;
};
export const isWater = (x: number, z: number): boolean => is("water", x, z);
export const isRoad = (x: number, z: number): boolean => is("road", x, z);
/** True where grass grows, with `margin` metres of it on every side. */
export function isGrass(x: number, z: number, margin = 0): boolean {
  if (!is("grass", x, z)) return false;
  if (margin === 0) return true;
  const d = margin * 0.7;
  return (
    is("grass", x + margin, z) &&
    is("grass", x - margin, z) &&
    is("grass", x, z + margin) &&
    is("grass", x, z - margin) &&
    is("grass", x + d, z + d) &&
    is("grass", x - d, z - d) &&
    is("grass", x + d, z - d) &&
    is("grass", x - d, z + d)
  );
}

/** The walk before the parliament stands higher than the river's other side; its lawn falls back to the street. */
export const WALK = {
  /** Where it starts, the way it runs and how far. */
  x: -455.2,
  z: -121.7,
  dx: -0.6109,
  dz: -0.7917,
  long: 158,
  /** Height, its flat width, and where the lawn behind has come down. */
  high: 1.7,
  flat: 11,
  foot: 19,
} as const;
export function rise(x: number, z: number): number {
  const [u, v] = [x - WALK.x, z - WALK.z];
  const s = u * WALK.dx + v * WALK.dz;
  // The wall steps back beside the bridge.
  const inland = -u * WALK.dz + v * WALK.dx - 6.6 * Math.min(1, Math.max(0, (s - 129) / 9));
  if (inland < -1 || inland > WALK.foot || s < 0 || s > WALK.long) return 0;
  const back = (WALK.foot - inland) / (WALK.foot - WALK.flat);
  return WALK.high * Math.min(1, back, s / 9, (WALK.long - s) / 9);
}
