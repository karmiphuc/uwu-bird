// How the bird moves. Pure numbers: no Three.js, no DOM, so it can be tested on its own.
//
// Arcade flight with real manners: height is speed, speed is height. Folding the wings trades
// one for the other, flapping buys more of either, and spreading everything stops in the air: he hovers
// where he is, and drifts only where the player looks up or down.
import type { ISolids } from "../world/contracts.js";
import { BOUNDS, WATER } from "../world/layout.js";
import { inRing, onRing, overBox, solidsNear } from "../world/solids.js";

export type FlightMode = "fly" | "perch" | "walk" | "tumble";
export interface IControls {
  /** Heading and climb the player looks at, in radians. */
  yaw: number;
  pitch: number;
  /** -1..1: W/S and A/D. */
  thrust: number;
  bank: number;
  dive: boolean;
  /** Pressed this step: one strong wing beat upward. */
  flap: boolean;
}
export const FLIGHT = {
  radius: 0.17,
  cruise: 12,
  /** Up here the wind carries: the bay is a kilometre wide. */
  high: { from: 14, to: 70, bonus: 14 },
  glide: 9,
  slow: 2.6,
  dive: 34,
  /** How quickly the flight path follows the look, per second. */
  turn: 4.6,
  gravity: 9.8,
  flapLift: 3.4,
  walk: 1.7,
} as const;

const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
/** Signed smallest turn from a to b. */
export const angleTo = (a: number, b: number): number => {
  const d = (b - a) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

export class Flight {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0;
  pitch = 0;
  /** Lean into the turn, radians. */
  roll = 0;
  speed = 0;
  mode: FlightMode = "fly";
  /** 0..1: how hard the wings beat. */
  effort = 0;
  /** 0 spread, 1 tucked. */
  tuck = 0;
  /** Extra upward speed from a wing beat; dies away. */
  lift = 0;
  /** Seconds of tumbling left after a slipper. */
  tumble = 0;
  /** Set for one step when a wall was hit; the speed it was hit at. */
  bumped = 0;
  distance = 0;

  private readonly world: ISolids;
  constructor(world: ISolids) {
    this.world = world;
  }

  place(x: number, y: number, z: number, yaw: number, mode: FlightMode = "fly"): void {
    Object.assign(this, {
      x,
      y,
      z,
      yaw,
      mode,
      pitch: 0,
      roll: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      lift: 0,
      tumble: 0,
    });
    this.speed = mode === "fly" ? FLIGHT.glide : 0;
  }

  takeOff(pitch = 0.35): void {
    this.mode = "fly";
    this.speed = 6.5;
    this.lift = 3.2;
    this.pitch = pitch;
    this.y += 0.06;
  }

  hit(dx: number, dz: number): void {
    this.mode = "tumble";
    this.tumble = 0.9;
    this.vx = dx * 5;
    this.vz = dz * 5;
    this.vy = 2.6;
  }

  step(dt: number, c: IControls): void {
    this.bumped = 0;
    if (this.mode === "perch") {
      this.speed = this.effort = 0;
      this.tuck = 1;
      this.roll *= 1 - Math.min(1, dt * 8);
      this.pitch *= 1 - Math.min(1, dt * 8);
      return;
    }
    if (this.mode === "walk") return this.#walk(dt, c);
    const ox = this.x;
    const oy = this.y;
    const oz = this.z;
    if (this.mode === "tumble") {
      this.tumble -= dt;
      this.vy -= FLIGHT.gravity * dt;
      this.roll += dt * 13;
      if (this.tumble <= 0) {
        this.mode = "fly";
        this.speed = 6;
        this.roll = 0;
        this.lift = 2;
        this.yaw = Math.atan2(this.vx, this.vz) || this.yaw;
      }
    } else this.#fly(dt, c);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;
    this.#edges(dt);
    this.#collide(ox, oy, oz);
    this.distance += Math.hypot(this.x - ox, this.y - oy, this.z - oz);
  }

  #fly(dt: number, c: IControls): void {
    const slow = c.thrust < -0.1;
    const { from, to, bonus } = FLIGHT.high;
    const wind = clamp((this.y - from) / (to - from), 0, 1) * bonus;
    const wanted = c.dive
      ? FLIGHT.dive
      : slow
        ? FLIGHT.slow * clamp(Math.abs(this.pitch) * 1.8 - 0.25, 0, 1)
        : c.thrust > 0.1
          ? FLIGHT.cruise + wind
          : FLIGHT.glide + wind * 0.4;
    const yawGoal = c.yaw + c.bank * -0.3;
    const before = this.yaw;
    const agility = FLIGHT.turn * (slow ? 1.5 : c.dive ? 0.62 : 1);
    this.yaw += angleTo(this.yaw, yawGoal) * Math.min(1, agility * dt);
    const pitchGoal = clamp(c.pitch, -1.25, 0.95);
    this.pitch += (pitchGoal - this.pitch) * Math.min(1, agility * dt);
    const turnRate = angleTo(before, this.yaw) / Math.max(dt, 1e-4);
    this.roll += (clamp(turnRate * -0.55, -1.15, 1.15) - this.roll) * Math.min(1, 7 * dt);
    // Down is fast, up costs: gravity along the path, then drag toward the wanted speed.
    this.speed -= Math.sin(this.pitch) * FLIGHT.gravity * (c.dive ? 1.25 : 0.55) * dt;
    const ease = c.dive ? 0.9 : slow ? 5 : this.speed > wanted ? 0.55 : 1.6;
    this.speed += (wanted - this.speed) * Math.min(1, ease * dt);
    this.speed = clamp(this.speed, slow ? 0 : 1.8, 42);
    if (c.flap) {
      this.lift = Math.min(6, this.lift + FLIGHT.flapLift);
      this.speed = Math.min(this.speed + 0.8, Math.max(this.speed, FLIGHT.cruise + 2));
    }
    this.lift *= Math.exp(-1.9 * dt);
    // A glide sinks a little; working wings hold the line.
    const sink = c.dive ? 0.2 : c.thrust > 0.1 || slow ? 0 : 0.75;
    const along = Math.cos(this.pitch) * this.speed;
    this.vx = Math.sin(this.yaw) * along;
    this.vz = Math.cos(this.yaw) * along;
    this.vy = Math.sin(this.pitch) * this.speed + this.lift - sink;
    const climbing = clamp(Math.sin(this.pitch) * 1.6, 0, 1);
    // A koel beats its wings all the time in level flight and only sails downhill.
    const level = this.pitch > -0.2 ? 0.5 : 0;
    const work = c.dive
      ? 0
      : Math.max(slow ? 1 : 0, c.thrust > 0.1 ? 0.7 : level, climbing, this.lift > 1.2 ? 1 : 0);
    this.effort += (work - this.effort) * Math.min(1, 9 * dt);
    this.tuck += ((c.dive ? 0.5 : 0) - this.tuck) * Math.min(1, 7 * dt);
  }

  #walk(dt: number, c: IControls): void {
    this.effort = 0;
    this.tuck = 1;
    this.roll = 0;
    this.pitch *= 1 - Math.min(1, dt * 8);
    const want = Math.hypot(c.thrust, c.bank) > 0.1;
    if (want) {
      const heading = c.yaw + Math.atan2(-c.bank, c.thrust);
      this.yaw += angleTo(this.yaw, heading) * Math.min(1, 10 * dt);
    }
    this.speed +=
      ((want ? FLIGHT.walk * (c.dive ? 1.8 : 1) : 0) - this.speed) * Math.min(1, 12 * dt);
    const ox = this.x;
    const oy = this.y;
    const oz = this.z;
    this.x += Math.sin(this.yaw) * this.speed * dt;
    this.z += Math.cos(this.yaw) * this.speed * dt;
    this.#collide(ox, oy, oz);
    // Walked off an edge: wings out.
    if (this.floorAt(this.x, this.y + 0.1, this.z) < this.y - 0.25) this.takeOff(0);
  }

  /** The highest surface under a point: ground, a box top or the water. */
  floorAt(x: number, y: number, z: number): number {
    let floor = this.world.water?.(x, z) ? WATER.level : 0;
    for (const b of solidsNear(this.world, x, z).boxes)
      if (b.maxY <= y + 0.05 && b.maxY > floor && overBox(b, x, z)) floor = b.maxY;
    return floor;
  }

  #edges(dt: number): void {
    const push = 14 * dt;
    if (this.x < BOUNDS.minX) this.x += Math.min(push, BOUNDS.minX - this.x);
    if (this.x > BOUNDS.maxX) this.x -= Math.min(push, this.x - BOUNDS.maxX);
    if (this.z < BOUNDS.minZ) this.z += Math.min(push, BOUNDS.minZ - this.z);
    if (this.z > BOUNDS.maxZ) this.z -= Math.min(push, this.z - BOUNDS.maxZ);
    if (this.y > BOUNDS.maxY) this.y = BOUNDS.maxY;
  }

  /** Slides along walls; lands on tops when slow. */
  #collide(ox: number, oy: number, oz: number): void {
    const r = FLIGHT.radius;
    const speedIn = this.speed;
    const near = solidsNear(this.world, this.x, this.z);
    for (const b of near.boxes) {
      if (
        this.x < b.minX - r ||
        this.x > b.maxX + r ||
        this.y < b.minY - r ||
        this.y > b.maxY + r ||
        this.z < b.minZ - r ||
        this.z > b.maxZ + r
      )
        continue;
      if (b.ring !== undefined) {
        this.#prism(b.ring, b.minY, b.maxY, oy, speedIn);
        continue;
      }
      const cx = clamp(this.x, b.minX, b.maxX);
      const cy = clamp(this.y, b.minY, b.maxY);
      const cz = clamp(this.z, b.minZ, b.maxZ);
      let nx = this.x - cx;
      let ny = this.y - cy;
      let nz = this.z - cz;
      const d = Math.hypot(nx, ny, nz);
      if (d >= r) continue;
      if (d > 1e-5) {
        nx /= d;
        ny /= d;
        nz /= d;
        this.x = cx + nx * r;
        this.y = cy + ny * r;
        this.z = cz + nz * r;
      } else {
        // Inside: leave by the face it came through, else by the nearest one.
        const out: [number, number, number, number][] = [
          [this.x - b.minX, -1, 0, 0],
          [b.maxX - this.x, 1, 0, 0],
          [this.y - b.minY, 0, -1, 0],
          [b.maxY - this.y, 0, 1, 0],
          [this.z - b.minZ, 0, 0, -1],
          [b.maxZ - this.z, 0, 0, 1],
        ];
        const came: [boolean, number][] = [
          [ox <= b.minX, 0],
          [ox >= b.maxX, 1],
          [oy <= b.minY, 2],
          [oy >= b.maxY, 3],
          [oz <= b.minZ, 4],
          [oz >= b.maxZ, 5],
        ];
        const side =
          came.find(([yes]) => yes)?.[1] ??
          out.reduce((best, o, i) => (o[0] < (out[best]?.[0] ?? Infinity) ? i : best), 0);
        const face = out[side] as [number, number, number, number];
        [, nx, ny, nz] = face;
        this.x += nx * (face[0] + r);
        this.y += ny * (face[0] + r);
        this.z += nz * (face[0] + r);
      }
      this.#touch(nx, ny, nz, speedIn);
    }
    for (const p of near.pillars) {
      if (this.y < p.minY - r || this.y > p.maxY + r) continue;
      const dx = this.x - p.x;
      const dz = this.z - p.z;
      const d = Math.hypot(dx, dz);
      const reach = p.radius + r;
      if (d >= reach || d < 1e-5) continue;
      this.x = p.x + (dx / d) * reach;
      this.z = p.z + (dz / d) * reach;
      this.#touch(dx / d, 0, dz / d, speedIn);
    }
    const water = this.world.water?.(this.x, this.z) === true;
    const ground = (water ? WATER.level + 0.12 : 0) + r;
    if (this.y < ground) {
      this.y = ground;
      if (water) {
        // Skims the bay instead of landing on it.
        this.pitch = Math.max(this.pitch, 0.06);
        this.lift = Math.max(this.lift, 0.8);
      } else this.#touch(0, 1, 0, speedIn);
    }
  }

  /** The same for an upright prism: out by the roof if it came from above, else by the nearest wall. */
  #prism(ring: readonly number[], minY: number, maxY: number, oy: number, speedIn: number): void {
    const r = FLIGHT.radius;
    const inside = inRing(ring, this.x, this.z);
    const [qx, qz] = onRing(ring, this.x, this.z);
    let nx = this.x - qx;
    let nz = this.z - qz;
    const flat = Math.hypot(nx, nz) || 1e-6;
    if (inside && (oy >= maxY || this.y > maxY)) {
      this.y = maxY + r;
      this.#touch(0, 1, 0, speedIn);
      return;
    }
    if (inside && (oy <= minY || this.y < minY)) {
      this.y = minY - r;
      this.#touch(0, -1, 0, speedIn);
      return;
    }
    if (inside) {
      nx /= -flat;
      nz /= -flat;
      this.x = qx + nx * r;
      this.z = qz + nz * r;
      this.#touch(nx, 0, nz, speedIn);
      return;
    }
    const ny = this.y - clamp(this.y, minY, maxY);
    const d = Math.hypot(nx, ny, nz);
    if (d >= r || d < 1e-6) return;
    this.x = qx + (nx / d) * r;
    this.y += (ny / d) * r - ny;
    this.z = qz + (nz / d) * r;
    this.#touch(nx / d, ny / d, nz / d, speedIn);
  }

  #touch(nx: number, ny: number, nz: number, speedIn: number): void {
    if (this.mode === "tumble") {
      this.vx *= 0.6;
      this.vz *= 0.6;
      this.vy = Math.abs(this.vy) * 0.35;
      return;
    }
    if (this.mode !== "fly") return;
    if (ny > 0.7) {
      if (speedIn < 7.2 && this.lift < 1) {
        this.mode = "walk";
        this.speed = Math.min(speedIn, FLIGHT.walk);
        this.lift = 0;
        return;
      }
      this.pitch = Math.max(this.pitch, 0.05);
      return;
    }
    // Lose the part of the speed that went into the wall and turn along it.
    const into =
      -(Math.sin(this.yaw) * nx + Math.cos(this.yaw) * nz) * Math.cos(this.pitch) -
      Math.sin(this.pitch) * ny;
    if (into <= 0) return;
    this.bumped = into * speedIn;
    this.speed = Math.max(2, speedIn * (1 - into * 0.75));
  }
}
