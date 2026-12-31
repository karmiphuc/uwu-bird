// Two house crows and the egg they must not see coming. Pure numbers, no Three.js.
//
// One crow sits on the nest, the other circles over it. Whoever comes close, or sings loudly nearby, is chased.
// They are a little faster than a cruising koel, but not than one who climbs into the wind or dives, and they
// tire: whoever keeps moving gets away.
// Mechanics seen elsewhere, numbers our own: the telegraphed lunge with a leash (Skyward Sword decomp,
// d_a_e_ks.cpp:2323), giving up on distance or on time (jak-project, babak.gc:168).
import { CROW_NEST } from "../world/layout.js";
import type { IBirdPoint } from "./residents.js";

export const CROWS = {
  notice: 13,
  /** How far a loud call carries to them. */
  hear: 30,
  /** On the way home they only mind what is right beside them. */
  beside: 8,
  alarm: 1,
  chase: 13.4,
  turn: 2.5,
  lunge: { from: 6.5, speed: 16.5, turn: 1.8, time: 0.9 },
  recover: 2.2,
  peck: 0.45,
  dodge: 1.6,
  /** Too far behind for this long, or this far from the nest: not worth it. */
  lost: { gap: 20, time: 2 },
  leash: 70,
  /** Seconds of chasing until they have had enough. */
  patience: 18,
  /** Seconds they circle where they lost him before they turn for home. */
  search: 5,
  home: 8,
  /** Seconds on the nest until the egg is laid. Pecks interrupt, but nothing is lost. */
  lay: 2.6,
  reach: 4.5,
} as const;
export type CrowMode = "home" | "alarm" | "chase" | "lunge" | "recover" | "return";
export interface ICrow {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  mode: CrowMode;
  /** Seconds left in this mode. */
  left: number;
  lost: number;
  /** Seconds he has been at it. */
  tired: number;
  closest: number;
  /** Runs with the wingbeats. */
  phase: number;
}
export type CrowEvent =
  | { type: "alarm" | "giveup" | "dodge" | "taken" | "laid" }
  | { type: "caw"; crow: ICrow }
  | { type: "peck"; crow: ICrow };

export class Crows {
  readonly birds: readonly ICrow[] = [0, 1].map(() => ({
    closest: 0,
    left: 0,
    lost: 0,
    mode: "home",
    phase: 0,
    tired: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ...CROW_NEST,
  }));
  readonly events: CrowEvent[] = [];
  egg: "mate" | "bill" | "nest" = "mate";
  /** 0..1 */
  laying = 0;
  #round = 0;
  /** Where the mate sits with the egg. */
  readonly mate: { readonly x: number; readonly y: number; readonly z: number };
  constructor(mate: { x: number; y: number; z: number }) {
    this.mate = mate;
    this.reset();
  }

  reset(): void {
    this.birds.forEach((c, i) =>
      Object.assign(c, CROW_NEST, { left: 0, mode: "home", vx: 0, vy: 0, vz: i * 6 }),
    );
    const [, scout] = this.birds;
    if (scout !== undefined) Object.assign(scout, { x: CROW_NEST.x + 9, y: CROW_NEST.y + 6 });
    this.events.length = 0;
    this.lose();
  }
  /** The egg is back with the mate, laid or not. */
  lose(): void {
    this.egg = "mate";
    this.laying = 0;
  }
  get hunting(): boolean {
    return this.birds.some((c) => c.mode !== "home" && c.mode !== "return");
  }

  /** A loud call at a point. */
  hear(bird: IBirdPoint): void {
    if (this.#off(bird) < CROWS.hear) this.#alarm();
  }
  canTake(bird: IBirdPoint): boolean {
    const { x, y, z } = this.mate;
    return this.egg === "mate" && Math.hypot(x - bird.x, y - bird.y, z - bird.z) < CROWS.reach;
  }
  take(bird: IBirdPoint): boolean {
    if (!this.canTake(bird)) return false;
    this.egg = "bill";
    this.events.push({ type: "taken" });
    return true;
  }

  #off(p: { x: number; y: number; z: number }): number {
    return Math.hypot(p.x - CROW_NEST.x, p.y - CROW_NEST.y, p.z - CROW_NEST.z);
  }
  #alarm(): void {
    if (this.hunting) return;
    for (const c of this.birds)
      Object.assign(c, { left: CROWS.alarm, lost: 0, mode: "alarm", tired: 0 });
    this.events.push({ type: "alarm" });
  }

  update(dt: number, bird: IBirdPoint): void {
    this.#round += dt * 0.7;
    // Nobody at home, nobody to notice: that is the gap to slip through.
    if (this.birds[0]?.mode === "home" && this.#off(bird) < CROWS.notice) this.#alarm();
    const wasHunting = this.hunting;
    this.birds.forEach((c, i) => {
      c.left -= dt;
      const d = Math.hypot(c.x - bird.x, c.y - bird.y, c.z - bird.z);
      if (c.mode === "home" || c.mode === "return") this.#goHome(c, i, d, dt);
      else if (c.mode === "alarm") {
        // Up off the nest first: the bird is warned.
        this.#steer(
          c,
          c.x + (bird.x - c.x) * 0.2,
          CROW_NEST.y + 5,
          c.z + (bird.z - c.z) * 0.2,
          5,
          5,
          dt,
        );
        if (c.left <= 0) Object.assign(c, { left: 0.4 + i * 0.7, mode: "chase" });
      } else this.#hunt(c, i, d, bird, dt);
    });
    if (wasHunting && !this.hunting) this.events.push({ type: "giveup" });

    const sitting = this.birds[0]?.mode === "home";
    if (this.egg === "bill" && bird.still && !sitting && this.#off(bird) < 1) {
      this.laying += dt / CROWS.lay;
      if (this.laying >= 1) {
        this.egg = "nest";
        this.events.push({ type: "laid" });
      }
    }
  }

  #goHome(c: ICrow, i: number, d: number, dt: number): void {
    if (c.mode === "return" && d < CROWS.beside) {
      Object.assign(c, { left: 0.5, lost: 0, mode: "chase", tired: CROWS.patience / 2 });
      return;
    }
    if (c.mode === "return" && c.left > 0) {
      this.#steer(c, c.x - c.vz, c.y, c.z + c.vx, 6, 1, dt);
      return;
    }
    if (i === 0) {
      if (c.mode === "home") return;
      const off = this.#off(c);
      this.#steer(c, CROW_NEST.x, CROW_NEST.y, CROW_NEST.z, Math.min(CROWS.home, 1 + off), 7, dt);
      if (off < 0.4) Object.assign(c, CROW_NEST, { mode: "home", vx: 0, vy: 0, vz: 0 });
      return;
    }
    const [x, z] = [Math.cos(this.#round) * 9, Math.sin(this.#round) * 9];
    this.#steer(c, CROW_NEST.x + x, CROW_NEST.y + 6, CROW_NEST.z + z, CROWS.home, 3, dt);
    if (this.#off(c) < 14) c.mode = "home";
  }

  #hunt(c: ICrow, i: number, d: number, bird: IBirdPoint, dt: number): void {
    c.lost = d > CROWS.lost.gap ? c.lost + dt : 0;
    c.tired += dt;
    if (
      c.lost > CROWS.lost.time ||
      this.#off(c) > CROWS.leash ||
      (c.tired > CROWS.patience && !bird.still)
    ) {
      Object.assign(c, { left: CROWS.search + i, mode: "return" });
      return;
    }
    if (c.mode === "lunge") {
      // Too fast to follow a turn, but a sitting bird cannot be missed.
      const { speed, turn } = CROWS.lunge;
      this.#steer(c, bird.x, bird.y, bird.z, bird.still ? 10 : speed, bird.still ? 12 : turn, dt);
      c.closest = Math.min(c.closest, d);
      if (d < CROWS.peck) {
        this.events.push({ type: "peck", crow: c });
        // One peck at a time: both draw breath.
        for (const o of this.birds)
          if (o.mode === "chase" || o.mode === "lunge")
            Object.assign(o, { left: CROWS.recover + 0.6, mode: "recover" });
      } else if (c.left <= 0) {
        if (c.closest < CROWS.dodge && !bird.still) this.events.push({ type: "dodge" });
        Object.assign(c, { left: CROWS.recover, mode: "recover" });
      }
      return;
    }
    if (c.mode === "recover") {
      this.#steer(c, bird.x, bird.y + 4, bird.z, 8, 1.6, dt);
      if (c.left <= 0) Object.assign(c, { left: 0, mode: "chase" });
      return;
    }
    // Each from his own side, and to where the bird will be.
    const ahead = Math.min(0.6, d / CROWS.chase);
    const side = d < 4 ? 0 : i * 2 - 1;
    this.#steer(
      c,
      bird.x + bird.vx * ahead + side,
      bird.y + bird.vy * ahead,
      bird.z + bird.vz * ahead + side,
      CROWS.chase,
      CROWS.turn,
      dt,
    );
    if (d < CROWS.lunge.from && c.left <= 0) {
      Object.assign(c, { closest: d, left: CROWS.lunge.time, mode: "lunge" });
      this.events.push({ type: "caw", crow: c });
    }
  }

  /** Turns the flight path toward a point, no faster than `turn` radians a second. */
  #steer(c: ICrow, x: number, y: number, z: number, pace: number, turn: number, dt: number): void {
    const [dx, dy, dz] = [x - c.x, y - c.y, z - c.z];
    const far = Math.hypot(dx, dy, dz) || 1;
    const speed = Math.hypot(c.vx, c.vy, c.vz);
    const now = speed + (pace - speed) * Math.min(1, dt * 3);
    if (speed < 0.5) {
      Object.assign(c, { vx: (dx / far) * now, vy: (dy / far) * now, vz: (dz / far) * now });
    } else {
      const [ax, ay, az] = [c.vx / speed, c.vy / speed, c.vz / speed];
      const [bx, by, bz] = [dx / far, dy / far, dz / far];
      const dot = Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz));
      const step = Math.min(Math.acos(dot), turn * dt);
      // The part of the way there that is square to the path; straight behind him, he turns to the right.
      let [px, py, pz] = [bx - ax * dot, by - ay * dot, bz - az * dot];
      if (Math.hypot(px, py, pz) < 1e-3) [px, py, pz] = [-az, 0, ax + 1e-6];
      const n = Math.hypot(px, py, pz);
      const [keep, bend] = [Math.cos(step) * now, (Math.sin(step) * now) / n];
      Object.assign(c, {
        vx: ax * keep + px * bend,
        vy: ay * keep + py * bend,
        vz: az * keep + pz * bend,
      });
    }
    c.x += c.vx * dt;
    c.y = Math.max(0.5, c.y + c.vy * dt);
    c.z += c.vz * dt;
    c.phase += dt * (16 + now * 0.8);
  }
}
