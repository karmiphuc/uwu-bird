// The one map of the game. Pure data: no Three.js, no DOM. The city builder, the people and the
// rules all read these tables, so a bench and the couple sitting on it can never drift apart.
//
// Metres. +X east, +Y up, +Z south (toward the bay). Ground is y = 0. A yaw is `rotation.y`:
// yaw 0 faces +Z, and yaw turns anticlockwise seen from above.

export const WATER = { level: -1.6, edgeZ: 80 } as const;
/** Where the bird may fly. Past the edge a sea breeze turns it round. */
export const BOUNDS = { minX: -175, maxX: 165, minZ: -140, maxZ: 262, maxY: 175 } as const;

/** Morning sun: azimuth from north over east, elevation, both in degrees. */
export const SUN = { azimuth: 116, elevation: 17 } as const;

export interface IBlock {
  id: string;
  number: string;
  x: number;
  z: number;
  /** Metres along the long axis, and across it. */
  length: number;
  depth: number;
  /** Storeys above the open void deck. */
  floors: number;
  /** "x": the long side runs east-west and the bedroom side faces +Z. "z": bedroom side faces +X. */
  axis: "x" | "z";
  tint: number;
}
/** Void deck 3.6 m, every storey above it 2.8 m. */
export const HDB = { deck: 3.6, storey: 2.8 } as const;
export const BLOCKS: readonly IBlock[] = [
  {
    id: "b118",
    number: "118",
    x: -28,
    z: -78,
    length: 64,
    depth: 11,
    floors: 12,
    axis: "x",
    tint: 0xe9c9a6,
  },
  {
    id: "b119",
    number: "119",
    x: 44,
    z: -84,
    length: 52,
    depth: 11,
    floors: 14,
    axis: "x",
    tint: 0xb9d3d6,
  },
  {
    id: "b120",
    number: "120",
    x: -96,
    z: -88,
    length: 56,
    depth: 11,
    floors: 10,
    axis: "z",
    tint: 0xe7b7a8,
  },
];

/**
 * An open bedroom window on a block's +Z side with a real room behind it (bed, lamp, wardrobe).
 * `floor` counts storeys above the void deck from 0. Opening 2.4 m wide, 1.5 m high, sill 0.6 m
 * above the room's floor. The room is 4 m wide, 3.2 m deep.
 */
export interface ISleeperWindow {
  id: string;
  block: string;
  x: number;
  floor: number;
}
export const SLEEPER_WINDOWS: readonly ISleeperWindow[] = [
  { id: "sleep-1", block: "b118", x: -48, floor: 1 },
  { id: "sleep-2", block: "b118", x: -20, floor: 3 },
  { id: "sleep-3", block: "b118", x: -38, floor: 5 },
  { id: "sleep-4", block: "b118", x: -6, floor: 8 },
  { id: "sleep-5", block: "b119", x: 32, floor: 2 },
  { id: "sleep-6", block: "b119", x: 58, floor: 6 },
];

export type AnchorKind =
  /** Bench, seat 0.45 m high, 1.7 m wide, backrest 0.28 m behind the hips. Origin: floor under the middle of the seat. */
  | "bench"
  /** Round stool 0.45 m high in front of a table (top 0.74 m, its centre 0.62 m in front). Origin: floor under the hips. */
  | "stool"
  /** Bed 2.0 x 1.2 m, mattress top 0.55 m. Origin: floor under its middle, head toward -Z, pillow included. */
  | "bed"
  /** Mat on the ground, 1.8 x 1.6 m. */
  | "mat"
  /** Bare floor. */
  | "stand";
export interface IAnchor {
  id: string;
  kind: AnchorKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const sleeperBeds: IAnchor[] = SLEEPER_WINDOWS.map((w) => {
  const block = BLOCKS.find((b) => b.id === w.block) as IBlock;
  return {
    id: w.id,
    kind: "bed",
    x: w.x,
    y: HDB.deck + HDB.storey * w.floor,
    z: block.z + block.depth / 2 - 1.25,
    // Head toward -X, so the sleeper lies along the window.
    yaw: Math.PI / 2,
  };
});

const HALF = Math.PI / 2;
/** Furniture the city builds and the people use. Bench couples sit 0.26 m either side of the middle. */
export const ANCHORS: readonly IAnchor[] = [
  ...sleeperBeds,
  // Void deck of 118: uncle asleep on a bench, two at the chess table.
  { id: "nap-bench", kind: "bench", x: -34, y: 0, z: -75.2, yaw: 0 },
  { id: "chess-a", kind: "stool", x: -18.62, y: 0, z: -76, yaw: HALF },
  { id: "chess-b", kind: "stool", x: -17.38, y: 0, z: -76, yaw: -HALF },
  // Void deck of 119: the study corner.
  { id: "study-a", kind: "stool", x: 39.38, y: 0, z: -81.4, yaw: HALF },
  { id: "study-b", kind: "stool", x: 47.38, y: 0, z: -81.4, yaw: HALF },
  // The green.
  { id: "lovers-1", kind: "bench", x: -14, y: 0, z: 9, yaw: Math.PI * 0.85 },
  { id: "reader", kind: "bench", x: 10, y: 0, z: -22, yaw: -0.5 },
  { id: "bench-3", kind: "bench", x: 30, y: 0, z: 6, yaw: -HALF },
  { id: "zen-1", kind: "mat", x: -30, y: 0, z: 22, yaw: HALF },
  { id: "zen-2", kind: "mat", x: -33.2, y: 0, z: 24.4, yaw: HALF },
  { id: "zen-3", kind: "mat", x: -33.2, y: 0, z: 19.6, yaw: HALF },
  { id: "taichi-1", kind: "stand", x: 8, y: 0, z: 30, yaw: HALF },
  { id: "taichi-2", kind: "stand", x: 5.4, y: 0, z: 31.8, yaw: HALF },
  { id: "taichi-3", kind: "stand", x: 5.4, y: 0, z: 28.2, yaw: HALF },
  // Promenade by the bay.
  { id: "lovers-2", kind: "bench", x: 18, y: 0, z: 71, yaw: 0 },
  { id: "promenade-2", kind: "bench", x: -12, y: 0, z: 71, yaw: 0 },
  { id: "promenade-3", kind: "bench", x: 48, y: 0, z: 71, yaw: 0 },
  // Gardens lawn: a picnic for two.
  { id: "lovers-3", kind: "mat", x: -72, y: 0, z: 22, yaw: 0.7 },
  // Pre-wedding photo shoot in the shophouse street.
  { id: "wedding", kind: "stand", x: 88, y: 0, z: 31, yaw: 0 },
  { id: "photographer", kind: "stand", x: 88, y: 0, z: 36, yaw: Math.PI },
  { id: "phone-man", kind: "stand", x: 82.5, y: 0, z: 14, yaw: HALF },
  // Hawker centre tables: seat a faces +X, seat b faces -X over the same table.
  ...[-31, -24, -17].flatMap((z, row) =>
    [70, 78, 86].flatMap((x, col): IAnchor[] => [
      { id: `hawker-${row}${col}a`, kind: "stool", x: x - 0.62, y: 0, z, yaw: HALF },
      { id: `hawker-${row}${col}b`, kind: "stool", x: x + 0.62, y: 0, z, yaw: -HALF },
    ]),
  ),
];
export const anchor = (id: string): IAnchor => {
  const found = ANCHORS.find((a) => a.id === id);
  if (found === undefined) throw new Error(`No anchor "${id}" in layout.ts`);
  return found;
};

/** Open-sided food centre: roof on columns, stalls along the east (+X) side with signs. */
export const HAWKER = {
  minX: 62,
  maxX: 98,
  minZ: -40,
  maxZ: -9,
  roof: 5.2,
  stallDepth: 4,
} as const;
/** Two rows of two-storey shophouses with five-foot ways, either side of a street. Units are 6 m wide. */
export const SHOPHOUSES = {
  street: { x: 88, minZ: 4, maxZ: 58, width: 14 },
  /** Fronts at these x. The west row faces +X, the east row faces -X. Both 12 m deep, 10 m high. */
  west: { frontX: 78, minZ: 4, units: 9 },
  east: { frontX: 98, minZ: 4, units: 9 },
} as const;
export const GREEN = { minX: -52, maxX: 52, minZ: -50, maxZ: 46 } as const;
export const PROMENADE = { minZ: 60, maxZ: 80 } as const;
export const PLAYGROUND = { x: 30, z: -30, radius: 9 } as const;
export const SUPERTREES = [
  { x: -100, z: -8, height: 38 },
  { x: -80, z: -26, height: 27 },
  { x: -120, z: -28, height: 31 },
  { x: -86, z: 8, height: 23 },
  { x: -118, z: 12, height: 33 },
] as const;
/** Glass conservatory: half an ellipsoid. */
export const DOME = { x: -130, z: 44, radiusX: 26, radiusZ: 15, height: 21 } as const;
/** Fountain statue on a short pier: half lion, half fish, water from its mouth toward the bay. */
export const STATUE = { x: -52, z: 88, height: 8.6 } as const;
/** Three leaning towers under one long sky deck, across the bay. */
export const SKYDECK = {
  x: 50,
  z: 236,
  spacing: 38,
  towerWidth: 24,
  towerDepth: 16,
  height: 132,
  deckLength: 128,
  deckWidth: 15,
} as const;
/** Lotus-shaped museum and spiky twin theatre domes on the far shore. */
export const LOTUS = { x: -26, z: 212, radius: 19, height: 22 } as const;
export const THEATRE = { x: -104, z: 216, radius: 21, height: 17 } as const;
export const FAR_SHORE_Z = 192;

export type TreeKind = "rain" | "palm" | "angsana" | "frangipani";
export interface ITree {
  x: number;
  z: number;
  height: number;
  crown: number;
  kind: TreeKind;
}
export const TREES: readonly ITree[] = [
  // The green: big spreading rain trees.
  { x: -18, z: 2, height: 14, crown: 11, kind: "rain" },
  { x: 16, z: -16, height: 15, crown: 11, kind: "rain" },
  { x: -36, z: -22, height: 13, crown: 10, kind: "rain" },
  { x: 36, z: 22, height: 14, crown: 10, kind: "rain" },
  { x: -38, z: 34, height: 12, crown: 9, kind: "rain" },
  { x: -4, z: -40, height: 11, crown: 6, kind: "angsana" },
  { x: 44, z: -46, height: 11, crown: 6, kind: "angsana" },
  { x: -58, z: -52, height: 11, crown: 6, kind: "angsana" },
  { x: 14, z: 42, height: 11, crown: 6, kind: "angsana" },
  { x: 56, z: -4, height: 10, crown: 5.5, kind: "angsana" },
  { x: 54, z: 40, height: 10, crown: 5.5, kind: "angsana" },
  { x: -60, z: 4, height: 12, crown: 6, kind: "angsana" },
  { x: -64, z: 44, height: 11, crown: 6, kind: "angsana" },
  { x: -68, z: -40, height: 11, crown: 6, kind: "angsana" },
  { x: 2, z: 12, height: 4.6, crown: 2.8, kind: "frangipani" },
  { x: 24, z: 34, height: 4.4, crown: 2.6, kind: "frangipani" },
  { x: -24, z: 40, height: 4.4, crown: 2.6, kind: "frangipani" },
  { x: -60, z: 24, height: 4.8, crown: 2.8, kind: "frangipani" },
  // Promenade palms.
  ...[-120, -104, -88, -72, -36, -22, 4, 32, 62, 78, 94, 110].map(
    (x, i): ITree => ({ x, z: 64, height: 9 + (i % 3) * 1.4, crown: 2.8, kind: "palm" }),
  ),
];
/** The house crow's nest is in this tree's crown; the koel's own roost is in the first tree. */
export const CROW_NEST = { x: 16, y: 12.4, z: -16 } as const;
export const ROOST = { x: -14.5, y: 7.4, z: 5.5, yaw: 0.9 } as const;
/** Where pigeons gather round dropped food. */
export const PIGEON_SPOTS = [
  { id: "pigeons-hawker", x: 57.5, z: -22 },
  { id: "pigeons-green", x: 2, z: -6 },
  { id: "pigeons-promenade", x: 34, z: 74 },
  { id: "pigeons-street", x: 88, z: 50 },
] as const;
