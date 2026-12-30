// What the three halves of the game promise each other. Types only.
import type { Object3D, PerspectiveCamera, Vector3 } from "three";

/** A solid the bird cannot enter: a box, or with `ring` an upright prism inside that box. Tops are landable. */
export interface IBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Outline as x, z, x, z ... for walls that do not run along an axis. */
  ring?: readonly number[];
}
/** A round solid: trunks, columns, supertrees. */
export interface IPillar {
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
}
/** A place worth sitting: a rail, a branch, an aircon ledge, a statue's head. */
export interface IPerch {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number /** Set on the notable ones the explorer collects. */;
  name?: string;
}
export interface ISolids {
  readonly boxes: readonly IBox[];
  readonly pillars: readonly IPillar[];
  /** Where the ground is water. Without it all is land. */
  readonly water?: (x: number, z: number) => boolean;
}
export interface ICity extends ISolids {
  readonly root: Object3D;
  readonly perches: readonly IPerch[];
  /** Once per drawn frame: wind, water, grass round the bird. */
  update(camera: PerspectiveCamera, bird: Vector3, elapsed: number, dt: number): void;
  /** Turns a sleeper's bedroom lamp on or off. `id` is an `ISleeperWindow` id. */
  setLamp(id: string, on: boolean): void;
  /** Passers-by within `reach` turn to a point and film it for a while. Says how many. */
  film(x: number, y: number, z: number, reach: number): number;
  /** Something fell on a passer-by's head: who it was and where the head is. He scolds the bird. */
  hit(
    x: number,
    y: number,
    z: number,
    bird: { x: number; z: number },
  ): { name: string; x: number; y: number; z: number } | undefined;
}

export type PersonKind =
  | "uncle"
  | "auntie"
  | "grandpa"
  | "grandma"
  | "guy"
  | "girl"
  | "student"
  | "studentgirl"
  | "officeman"
  | "officelady"
  | "bride"
  | "groom"
  | "tourist"
  | "sporty";
/** Origin = the anchor's origin in layout.ts (floor under the hips, bed middle, or between the feet). Faces +Z. */
export type PersonClip =
  // calm loops
  | "sleep_bed"
  | "sleep_bench"
  | "sit_idle"
  | "sit_read"
  | "sit_phone"
  | "sit_eat"
  | "sit_study"
  | "sit_chess"
  | "zen"
  | "taichi"
  | "stand_idle"
  | "stand_phone"
  | "stand_camera"
  | "walk"
  | "run"
  // lovers: `_l` is the one on the person's own left-hand side of the pair, i.e. at +X of the bench middle when yaw is 0.
  // `lean` clips are 1 s long from sitting apart (0) to the kiss (1); the game scrubs them.
  | "lean_bench_l"
  | "lean_bench_r"
  | "lean_stand_l"
  | "lean_stand_r"
  | "lean_mat_l"
  | "lean_mat_r"
  // reactions, one shot; `_sit` keeps the hips on the seat, `_bed` on the bed
  | "startle_sit"
  | "startle_stand"
  | "startle_bed"
  | "startle_mat"
  // angry loops
  | "angry_sit"
  | "angry_stand"
  | "angry_bed"
  | "angry_mat"
  | "cover_ears_sit"
  | "cover_ears_stand"
  // one shot, the hand lets go at 0.45 s
  | "throw_stand"
  | "film_bird";
export interface IPerson {
  readonly kind: PersonKind;
  readonly root: Object3D;
  /** Cross-fades to a clip. Loops unless it is a one shot. */
  play(clip: PersonClip, options?: { fade?: number; speed?: number; phase?: number }): void;
  /** Holds a clip at 0..1 of its length (the `lean_*` clips). */
  scrub(clip: PersonClip, at: number): void;
  /** Turns the head toward a world point, up to a natural limit; undefined lets go. */
  lookAt(target: Vector3 | undefined): void;
  /** World position of the top of the head, or a hand. */
  headTop(out: Vector3): Vector3;
  hand(side: "l" | "r", out: Vector3): Vector3;
  /** Once per drawn frame. Far people may skip frames by themselves. */
  update(dt: number, cameraDistance: number): void;
}
export interface IPeople {
  create(kind: PersonKind, seed: number): IPerson;
}
