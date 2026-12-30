// Where the people of the game are. Pure data: no Three.js, no DOM. The city builder, the people and
// the rules all read these tables, so a bench and the couple sitting on it can never drift apart.
// The town itself, true to the metre, is in land.ts.
//
// Metres from the Merlion. +X east, +Y up, +Z south. Ground is y = 0. A yaw is `rotation.y`:
// yaw 0 faces +Z, and yaw turns anticlockwise seen from above.

export const WATER = { level: -2.3 } as const;
/** Where the bird may fly. Past the edge a sea breeze turns it round. */
export const BOUNDS = { minX: -680, maxX: 1330, minZ: -640, maxZ: 960, maxY: 340 } as const;

/** Morning sun: azimuth from north over east, elevation, both in degrees. */
export const SUN = { azimuth: 108, elevation: 44 } as const;

const HALF = Math.PI / 2;

/**
 * An open window of the Fullerton Hotel with a real room behind it (bed, lamp, wardrobe). The point is
 * the wall's outer face at the room's floor, `yaw` looks out. Opening 2.4 m wide, 1.5 m high, sill
 * 0.6 m above the floor. The room is 4 m wide, 3.2 m deep and 2.8 m high.
 */
export interface ISleeperWindow {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}
/** The two straight fronts toward Fullerton Road that hold the rooms: a plane x = const and its bays. */
export const FULLERTON = {
  floors: [7, 11, 15],
  fronts: [
    { bay: 5, bays: 4, from: 18.75, x: -140 },
    { bay: 5, bays: 6, from: 90.25, x: -141.2 },
  ],
} as const;
const room = (id: string, front: 0 | 1, bay: number, floor: number): ISleeperWindow => {
  const f = FULLERTON.fronts[front];
  const y = FULLERTON.floors[floor] as number;
  return { id, x: f.x, y, yaw: HALF, z: f.from + f.bay * (bay + 0.5) };
};
export const SLEEPER_WINDOWS: readonly ISleeperWindow[] = [
  room("sleep-1", 0, 0, 0),
  room("sleep-2", 0, 1, 2),
  room("sleep-3", 0, 3, 1),
  room("sleep-4", 1, 1, 0),
  room("sleep-5", 1, 3, 2),
  room("sleep-6", 1, 5, 1),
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
/** A spot given in a turned frame, as `Builder.at` turns it. */
const within = (
  f: { x: number; z: number; yaw: number },
  x: number,
  z: number,
): { x: number; z: number } => ({
  x: f.x + x * Math.cos(f.yaw) + z * Math.sin(f.yaw),
  z: f.z - x * Math.sin(f.yaw) + z * Math.cos(f.yaw),
});

/** Lau Pa Sat, the old octagonal market: its middle, its turn, and the middle of a side. */
export const LAU_PA_SAT = {
  x: -450,
  z: 689.5,
  yaw: 0.248,
  apothem: 33.4,
  eaves: 4.6,
  /** Tables with game seats, in the turned frame. */
  tables: { xs: [-9, 0, 9], zs: [14, 19.5, 25] },
  /** Stalls stand back to back: counters at local z = -8 and 8, this wide each, four a side. */
  stall: { depth: 4, front: 8, span: 5.5 },
} as const;

const sleeperBeds: IAnchor[] = SLEEPER_WINDOWS.map((w) => ({
  id: w.id,
  kind: "bed",
  ...within(w, 0, -1.25),
  y: w.y,
  // The sleeper lies along the window.
  yaw: w.yaw + HALF,
}));
/** Furniture the city builds and the people use. Bench couples sit 0.26 m either side of the middle. */
export const ANCHORS: readonly IAnchor[] = [
  ...sleeperBeds,
  // Raffles Place Park, between the banks.
  { id: "nap-bench", kind: "bench", x: -346, y: 0, z: 352, yaw: -HALF },
  { id: "chess-a", kind: "stool", x: -349.62, y: 0, z: 337, yaw: HALF },
  { id: "chess-b", kind: "stool", x: -348.38, y: 0, z: 337, yaw: -HALF },
  // The waterfront in front of the Esplanade theatres.
  { id: "study-a", kind: "stool", x: 47.38, y: 0, z: -230, yaw: HALF },
  { id: "study-b", kind: "stool", x: 55.38, y: 0, z: -230, yaw: HALF },
  // Esplanade Park, under the old rain trees.
  { id: "lovers-1", kind: "bench", x: -127, y: 0, z: -233, yaw: 0.8 },
  { id: "reader", kind: "bench", x: -161, y: 0, z: -186, yaw: 0.8 },
  { id: "bench-3", kind: "bench", x: -90, y: 0, z: -238, yaw: 0.2 },
  { id: "zen-1", kind: "mat", x: -188, y: 0, z: -150, yaw: HALF },
  { id: "zen-2", kind: "mat", x: -191.2, y: 0, z: -147.6, yaw: HALF },
  { id: "zen-3", kind: "mat", x: -191.2, y: 0, z: -152.4, yaw: HALF },
  { id: "taichi-1", kind: "stand", x: -137, y: 0, z: -185, yaw: HALF },
  { id: "taichi-2", kind: "stand", x: -139.6, y: 0, z: -183.2, yaw: HALF },
  { id: "taichi-3", kind: "stand", x: -139.6, y: 0, z: -186.8, yaw: HALF },
  // Merlion Park and the promenade in front of One Fullerton.
  { id: "lovers-2", kind: "bench", x: -14.5, y: 0, z: 62, yaw: 1.3 },
  { id: "promenade-2", kind: "bench", x: -23, y: 0, z: 92, yaw: 1.3 },
  { id: "promenade-3", kind: "bench", x: -31, y: 0, z: 118, yaw: 1.3 },
  // The lawn at Empress Place, by the river mouth: a picnic for two.
  { id: "lovers-3", kind: "mat", x: -221, y: 0, z: -56, yaw: 0.7 },
  // Boat Quay: a wedding shoot in front of the shophouses.
  { id: "wedding", kind: "stand", x: -574, y: 0, z: -92, yaw: HALF },
  { id: "photographer", kind: "stand", x: -570.6, y: 0, z: -92, yaw: -HALF },
  { id: "phone-man", kind: "stand", x: -566, y: 0, z: -36, yaw: HALF },
  // Lau Pa Sat: seat a faces local +X, seat b faces -X over the same table.
  ...LAU_PA_SAT.tables.zs.flatMap((z, row) =>
    LAU_PA_SAT.tables.xs.flatMap((x, col): IAnchor[] => [
      {
        id: `hawker-${row}${col}a`,
        kind: "stool",
        ...within(LAU_PA_SAT, x - 0.62, z),
        y: 0,
        yaw: HALF + LAU_PA_SAT.yaw,
      },
      {
        id: `hawker-${row}${col}b`,
        kind: "stool",
        ...within(LAU_PA_SAT, x + 0.62, z),
        y: 0,
        yaw: LAU_PA_SAT.yaw - HALF,
      },
    ]),
  ),
];
export const anchor = (id: string): IAnchor => {
  const found = ANCHORS.find((a) => a.id === id);
  if (found === undefined) throw new Error(`No anchor "${id}" in layout.ts`);
  return found;
};

/** The Merlion looks over the bay, thirteen degrees north of east: measured on a photograph from the bay. */
export const MERLION = { x: -1.8, z: 7.3, yaw: HALF + 0.23 } as const;

export type TreeKind = "rain" | "palm" | "angsana" | "frangipani" | "loose" | "lime";
export interface ITree {
  /** A palm with round, pleated leaves instead of feathers. */
  fan?: boolean;
  x: number;
  z: number;
  height: number;
  crown: number;
  kind: TreeKind;
}
/** Trees the bird sits in and flies through; the thousands of others are in land.ts. */
export const TREES: readonly ITree[] = [
  // Merlion Park.
  { x: -36.2, z: 16.8, height: 8.4, crown: 3.5, kind: "lime" },
  { x: -19, z: 15.4, height: 9.9, crown: 3.1, kind: "lime" },
  // The fan palms that stand behind the Merlion.
  { x: -3, z: 20, height: 10.2, crown: 2.6, fan: true, kind: "palm" },
  { x: -8.2, z: 16.6, height: 10.2, crown: 2.6, fan: true, kind: "palm" },
  { x: -24.8, z: 16.8, height: 7.2, crown: 3, kind: "lime" },
  { x: -20, z: -0.6, height: 7.6, crown: 1.9, kind: "loose" },
  { x: -21, z: -7.2, height: 8.7, crown: 1.9, kind: "loose" },
  { x: -34, z: 6, height: 8.5, crown: 2.1, kind: "loose" },
  // Esplanade Park.
  { x: -132, z: -239, height: 15, crown: 11, kind: "rain" },
  { x: -152, z: -205, height: 14, crown: 10, kind: "rain" },
  { x: -98, z: -258, height: 14, crown: 10, kind: "rain" },
  { x: -176, z: -138, height: 13, crown: 9, kind: "rain" },
  { x: -196, z: -164, height: 12, crown: 6, kind: "angsana" },
  { x: -118, z: -205.5, height: 4.6, crown: 2.8, kind: "frangipani" },
  { x: -164, z: -171, height: 4.4, crown: 2.6, kind: "frangipani" },
  // Empress Place, Raffles Place, the theatres.
  { x: -214, z: -62, height: 13, crown: 9, kind: "rain" },
  { x: -353, z: 353, height: 11, crown: 6, kind: "angsana" },
  { x: -337, z: 345, height: 11, crown: 6, kind: "angsana" },
  { x: 40, z: -233, height: 10, crown: 2.8, kind: "palm" },
  { x: 63, z: -233, height: 9, crown: 2.8, kind: "palm" },
  // Behind the dining sheds of Boat Quay.
  { x: -573, z: -121, height: 8.5, crown: 4.2, kind: "lime" },
  { x: -572.5, z: -103, height: 8, crown: 4, kind: "angsana" },
  // The row before One Fullerton, each where a photograph from across the bay shows it.
  { x: -45, z: 137.5, height: 13.5, crown: 5.1, kind: "loose" },
  { x: -33.6, z: 106, height: 11.5, crown: 5.1, kind: "loose" },
  { x: -28.1, z: 90.5, height: 12.4, crown: 4.8, kind: "loose" },
  { x: -20.1, z: 68.5, height: 14.5, crown: 5.6, kind: "loose" },
  { x: -15.8, z: 56, height: 13, crown: 5.1, kind: "loose" },
  { x: -14.7, z: 39.5, height: 11.4, crown: 4.5, kind: "loose" },
  { x: -20.5, z: 35, height: 14.3, crown: 4.9, kind: "loose" },
  { x: -17, z: 23, height: 14, crown: 4.6, kind: "loose" },
  { x: -38.6, z: 120, height: 6.8, crown: 3.2, kind: "loose" },
  { x: -29.5, z: 98.5, height: 7, crown: 3.9, kind: "loose" },
  { x: -98, z: 23.2, height: 13.4, crown: 5.4, kind: "loose" },
  // On the road before the Fullerton.
  { x: -82, z: 63.5, height: 15.4, crown: 2.8, kind: "palm" },
  { x: -78.7, z: 49.7, height: 14, crown: 2.8, kind: "palm" },
  { x: -76.7, z: 36.3, height: 15, crown: 2.8, kind: "palm" },
  { x: -76, z: 30.8, height: 14.8, crown: 2.8, kind: "palm" },
  { x: -102.8, z: 64.8, height: 14, crown: 2.6, kind: "loose" },
  { x: -105.2, z: 81, height: 16, crown: 4.2, kind: "loose" },
  { x: -102.8, z: 59.6, height: 15.6, crown: 3.2, kind: "loose" },
  { x: -97, z: 35, height: 16.8, crown: 4.2, kind: "loose" },
  // Round the Waterboat House and along the quay to Anderson Bridge.
  { x: -128, z: -3, height: 22, crown: 12, kind: "angsana" },
  { x: -131, z: -27, height: 21, crown: 11, kind: "angsana" },
  { x: -91, z: -9, height: 10, crown: 3.4, kind: "loose" },
  { x: -90, z: -40, height: 12, crown: 4, kind: "loose" },
  { x: -105, z: -47, height: 14, crown: 8, kind: "rain" },
  { x: -115, z: -56, height: 14, crown: 8, kind: "rain" },
  { x: -120, z: -66, height: 12, crown: 7.5, kind: "rain" },
];
/** The house crow's nest is in a crown of Esplanade Park; the koel's own roost looks at the Merlion. */
export const CROW_NEST = { x: -152, y: 11.6, z: -205 } as const;
export const ROOST = { x: -32.6, y: 6.6, z: 15.6, yaw: 1.62 } as const;
/** Where pigeons gather round dropped food. */
export const PIGEON_SPOTS = [
  { id: "pigeons-market", ...within(LAU_PA_SAT, 4.5, 29) },
  { id: "pigeons-park", x: -150, z: -187 },
  { id: "pigeons-merlion", x: -8.4, z: 27 },
  { id: "pigeons-quay", x: -570.5, z: -62 },
] as const;
