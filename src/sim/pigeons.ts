// Pigeons round dropped food, and the koel who robs them. Pure numbers, no Three.js.
import { PIGEON_SPOTS } from "../world/layout.js";
import type { IBirdPoint } from "./residents.js";

export type FoodKind = "puff" | "toast";
export const FOOD_NAME: Record<FoodKind, string> = { puff: "curry puff", toast: "kaya toast" };
export interface IFood {
  readonly id: number;
  readonly kind: FoodKind;
  readonly flock: number;
  x: number;
  y: number;
  z: number;
  /** Seconds until somebody drops the next one here; 0 while it lies there. */
  gone: number;
}
export interface IPigeon {
  readonly flock: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  mode: "ground" | "air" | "chase";
  /** Seconds left in this mode, or until the next idea on the ground. */
  left: number;
  walking: boolean;
  /** Where it is off to. */
  tx: number;
  ty: number;
  tz: number;
  /** Runs with pecks, steps and wingbeats. */
  phase: number;
  vy: number;
}
export type PigeonEvent =
  | { type: "steal"; food: IFood; points: number }
  | { type: "eat"; kind: FoodKind; points: number }
  | { type: "lost"; kind: FoodKind }
  | { type: "scare"; flock: number; count: number };

export const PIGEON = {
  perFlock: 9,
  walk: 0.55,
  fly: 8.5,
  chase: 9.4,
  chaseTime: 7,
  grab: 1.05,
  touch: 0.4,
  eatTime: 1.4,
  refill: 25,
  scare: 2.6,
} as const;

export class Pigeons {
  readonly birds: IPigeon[] = [];
  readonly foods: IFood[] = [];
  readonly events: PigeonEvent[] = [];
  carrying: FoodKind | undefined;
  #eating = 0;
  /** The thief gets a head start before anybody can peck the loot away. */
  #lead = 0;
  readonly #random: () => number;
  constructor(random: () => number) {
    this.#random = random;
    PIGEON_SPOTS.forEach((spot, flock) => {
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2 + flock;
        this.foods.push({
          id: this.foods.length,
          kind: (i + flock) % 2 === 0 ? "puff" : "toast",
          flock,
          x: spot.x + Math.cos(a) * 1.1,
          y: 0,
          z: spot.z + Math.sin(a) * 1.1,
          gone: 0,
        });
      }
      for (let i = 0; i < PIGEON.perFlock; i += 1) {
        const a = random() * Math.PI * 2;
        const r = 0.7 + random() * 2.2;
        const x = spot.x + Math.cos(a) * r;
        const z = spot.z + Math.sin(a) * r;
        this.birds.push({
          flock,
          x,
          y: 0,
          z,
          yaw: random() * 6.28,
          mode: "ground",
          left: random() * 2,
          walking: false,
          tx: x,
          ty: 0,
          tz: z,
          phase: random() * 6,
          vy: 0,
        });
      }
    });
  }

  /** A loud call or a slipper nearby puts them up. */
  scare(x: number, z: number, reach: number): void {
    PIGEON_SPOTS.forEach((spot, flock) => {
      if (Math.hypot(spot.x - x, spot.z - z) > reach) return;
      let count = 0;
      for (const b of this.birds)
        if (b.flock === flock && b.mode === "ground") {
          this.#rise(b);
          count += 1;
        }
      if (count > 0) this.events.push({ type: "scare", flock, count });
    });
  }
  /** What F would take right now. */
  reach(bird: IBirdPoint): IFood | undefined {
    if (this.carrying !== undefined) return undefined;
    return this.foods.find(
      (f) => f.gone === 0 && Math.hypot(f.x - bird.x, f.y - bird.y, f.z - bird.z) < PIGEON.grab,
    );
  }
  grab(bird: IBirdPoint): boolean {
    const food = this.reach(bird);
    if (food === undefined) return false;
    food.gone = PIGEON.refill;
    this.carrying = food.kind;
    this.#eating = 0;
    this.#lead = 1.2;
    const watched = this.birds.filter((b) => b.flock === food.flock && b.mode === "ground").length;
    // Snatching it from under their bills is worth more than picking up what they left.
    this.events.push({ type: "steal", food, points: watched >= 3 ? 150 : 80 });
    let chasers = 3;
    for (const b of this.birds)
      if (b.flock === food.flock) {
        this.#rise(b);
        if (chasers > 0) {
          chasers -= 1;
          b.mode = "chase";
          b.left = PIGEON.chaseTime;
        }
      }
    return true;
  }
  drop(): void {
    if (this.carrying === undefined) return;
    this.events.push({ type: "lost", kind: this.carrying });
    this.carrying = undefined;
  }

  #rise(b: IPigeon): void {
    const spot = PIGEON_SPOTS[b.flock] ?? PIGEON_SPOTS[0];
    b.mode = "air";
    b.left = 5 + this.#random() * 4;
    b.vy = 2.5;
    const a = this.#random() * Math.PI * 2;
    b.tx = spot.x + Math.cos(a) * 7;
    b.ty = 3 + this.#random() * 2.5;
    b.tz = spot.z + Math.sin(a) * 7;
  }
  #land(b: IPigeon): void {
    const spot = PIGEON_SPOTS[b.flock] ?? PIGEON_SPOTS[0];
    const a = this.#random() * Math.PI * 2;
    const r = 0.5 + this.#random() * 2.3;
    b.tx = spot.x + Math.cos(a) * r;
    b.ty = 0;
    b.tz = spot.z + Math.sin(a) * r;
  }

  update(dt: number, bird: IBirdPoint): void {
    for (const f of this.foods) f.gone = Math.max(0, f.gone - dt);
    this.#lead = Math.max(0, this.#lead - dt);
    if (this.carrying !== undefined) {
      // Eaten in peace: anywhere he sits still for a moment.
      this.#eating = bird.still ? this.#eating + dt : 0;
      if (this.#eating > PIGEON.eatTime) {
        this.events.push({ type: "eat", kind: this.carrying, points: 100 });
        this.carrying = undefined;
      }
    }
    const speed = Math.hypot(bird.vx, bird.vy, bird.vz);
    for (const b of this.birds) {
      b.left -= dt;
      const d = Math.hypot(b.x - bird.x, b.y - bird.y, b.z - bird.z);
      if (b.mode === "ground") {
        if (d < PIGEON.scare && speed > 9 && d < 1.2 + speed * 0.09) this.#rise(b);
        else this.#potter(b, dt);
        continue;
      }
      if (b.mode === "chase") {
        if (this.carrying === undefined || b.left <= 0) {
          b.mode = "air";
          b.left = 3 + this.#random() * 2;
        } else {
          b.tx = bird.x;
          b.ty = bird.y;
          b.tz = bird.z;
          if (d < PIGEON.touch && this.#lead === 0) this.drop();
        }
      }
      if (b.mode === "air" && b.left <= 0 && b.ty > 0) this.#land(b);
      this.#fly(b, dt);
    }
  }
  #potter(b: IPigeon, dt: number): void {
    b.phase += dt * (b.walking ? 13 : 5);
    if (b.left <= 0) {
      b.walking = this.#random() < 0.6;
      b.left = b.walking ? 3 : 0.8 + this.#random() * 2;
      if (b.walking) {
        // Off to some food if there is any, else just about.
        const mine = this.foods.filter((f) => f.flock === b.flock && f.gone === 0);
        const food = mine[Math.floor(this.#random() * mine.length)];
        const spot = PIGEON_SPOTS[b.flock] ?? PIGEON_SPOTS[0];
        const a = this.#random() * Math.PI * 2;
        const r = food === undefined ? this.#random() * 2.8 : 0.24 + this.#random() * 0.25;
        b.tx = (food?.x ?? spot.x) + Math.cos(a) * r;
        b.tz = (food?.z ?? spot.z) + Math.sin(a) * r;
      }
    }
    if (!b.walking) return;
    const dx = b.tx - b.x;
    const dz = b.tz - b.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) {
      b.walking = false;
      b.left = 0.8 + this.#random() * 2.5;
      return;
    }
    const want = Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    b.yaw += turn * Math.min(1, dt * 7);
    const go = Math.max(0, Math.cos(turn)) * PIGEON.walk * dt;
    b.x += Math.sin(b.yaw) * go;
    b.z += Math.cos(b.yaw) * go;
  }
  #fly(b: IPigeon, dt: number): void {
    b.phase += dt * 44;
    const dx = b.tx - b.x;
    const dy = b.ty - b.y;
    const dz = b.tz - b.z;
    const flat = Math.hypot(dx, dz);
    const landing = b.mode === "air" && b.ty === 0;
    if (landing && flat < 0.25 && b.y < 0.12) {
      b.y = 0;
      b.mode = "ground";
      b.walking = false;
      b.left = this.#random() * 2;
      return;
    }
    if (b.mode === "air" && !landing && flat < 1.5) {
      // Round and round over the spot, all the same way.
      const spot = PIGEON_SPOTS[b.flock] ?? PIGEON_SPOTS[0];
      const a = Math.atan2(b.z - spot.z, b.x - spot.x) + 0.7;
      b.tx = spot.x + Math.cos(a) * 7;
      b.tz = spot.z + Math.sin(a) * 7;
    }
    const want = Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    const rate = b.mode === "chase" ? 3.4 : landing ? 7 : 5;
    b.yaw += Math.max(-rate * dt, Math.min(rate * dt, turn));
    const pace =
      b.mode === "chase"
        ? PIGEON.chase
        : landing
          ? Math.min(PIGEON.fly, 0.5 + flat * 1.4)
          : PIGEON.fly;
    const go = (landing && Math.abs(turn) > 1 ? pace * 0.3 : pace) * dt;
    b.x += Math.sin(b.yaw) * go;
    b.z += Math.cos(b.yaw) * go;
    const climb = Math.max(-3.2, Math.min(4, dy * (landing ? 2.2 : 2.5)));
    b.vy += (climb - b.vy) * Math.min(1, dt * 6);
    b.y = Math.max(0, b.y + b.vy * dt);
  }
}
