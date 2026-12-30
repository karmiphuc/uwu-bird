// Who is out there and how much of a koel they can take. Pure numbers, no Three.js.
//
// Sleepers and quiet people fill up with noise until they snap. Lovers fill up by themselves, with
// romance: the later the bird cuts in, the better the joke. Whoever snapped throws slippers.
import type { PersonClip, PersonKind } from "../world/contracts.js";
import { type IAnchor, anchor } from "../world/layout.js";

export type TargetKind = "sleep" | "lovers" | "quiet";
export type Mood = "calm" | "startled" | "angry" | "kissing";
export interface IMember {
  kind: PersonKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  calm: PersonClip;
  startle: PersonClip;
  angry: PersonClip;
  /** Lovers only: the clip that is scrubbed from apart to the kiss. */
  lean?: PersonClip;
}
export interface ITarget {
  readonly id: string;
  readonly kind: TargetKind;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly members: readonly IMember[];
  /** Noise it takes: 1 is a light sleeper. */
  readonly calmness: number;
  readonly throws: boolean;
  meter: number;
  mood: Mood;
  /** Seconds left in this mood. */
  left: number;
  nextThrow: number;
  /** Already laughed at in this fit of anger. */
  mocked: boolean;
  times: number;
}
export interface ISlipper {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  /** Closest it has come to the bird, metres. */
  closest: number;
  over: boolean;
}
export type ResidentEvent =
  | {
      type: "snap";
      target: ITarget;
      points: number;
      romance: number;
      first: boolean;
      /** Set when it was not the bird but an angry neighbour who did it. */
      by?: ITarget;
    }
  | { type: "kiss"; target: ITarget }
  | { type: "calm"; target: ITarget }
  | { type: "throw"; target: ITarget; member: number }
  | { type: "hit"; slipper: ISlipper }
  | { type: "dodge"; slipper: ISlipper };

export const RULES = {
  romance: 26,
  startled: 1.1,
  angry: 13,
  kiss: 5,
  forget: 0.035,
  throwEvery: 2.6,
  throwRange: 24,
  hit: 0.34,
  dodge: 1.5,
  /** How far an angry shout carries, and what it does to a light sleeper right beside it. */
  shout: { reach: 23, power: 0.62 },
} as const;
export interface IBirdPoint {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Resting birds are easy targets; the thrower aims straight. */
  still: boolean;
}

const at = (a: IAnchor, side = 0): { x: number; y: number; z: number; yaw: number } => ({
  x: a.x + Math.cos(a.yaw) * side,
  y: a.y,
  z: a.z - Math.sin(a.yaw) * side,
  yaw: a.yaw,
});
const target = (
  id: string,
  kind: TargetKind,
  name: string,
  members: IMember[],
  calmness: number,
  throws: boolean,
): ITarget => {
  const mean = (k: "x" | "y" | "z"): number =>
    members.reduce((s, m) => s + m[k], 0) / members.length;
  return {
    id,
    kind,
    name,
    members,
    calmness,
    throws,
    x: mean("x"),
    y: mean("y") + 1,
    z: mean("z"),
    meter: 0,
    mood: "calm",
    left: 0,
    nextThrow: 0,
    mocked: false,
    times: 0,
  };
};
const bed = (id: string, name: string, kind: PersonKind, calmness: number): ITarget =>
  target(
    id,
    "sleep",
    name,
    [{ ...at(anchor(id)), kind, calm: "sleep_bed", startle: "startle_bed", angry: "angry_bed" }],
    calmness,
    true,
  );
const seat = (id: string, kind: PersonKind, calm: PersonClip): IMember => ({
  ...at(anchor(id)),
  kind,
  calm,
  startle: "startle_sit",
  angry: "angry_sit",
});
const mat = (id: string, kind: PersonKind): IMember => ({
  ...at(anchor(id)),
  kind,
  calm: "zen",
  startle: "startle_mat",
  angry: "angry_mat",
});
const stand = (id: string, kind: PersonKind, calm: PersonClip, side = 0): IMember => ({
  ...at(anchor(id), side),
  kind,
  calm,
  startle: "startle_stand",
  angry: "angry_stand",
});
const couple = (
  id: string,
  where: "bench" | "mat" | "stand",
  left: PersonKind,
  right: PersonKind,
): IMember[] => {
  const on = where === "bench" ? "sit" : where;
  const half = (side: 1 | -1, kind: PersonKind): IMember => ({
    ...at(anchor(id), side * 0.26),
    kind,
    calm: `lean_${where}_${side === 1 ? "l" : "r"}`,
    lean: `lean_${where}_${side === 1 ? "l" : "r"}`,
    startle: `startle_${on}`,
    angry: `angry_${on}`,
  });
  return [half(1, left), half(-1, right)];
};

export function createTargets(): ITarget[] {
  return [
    bed("sleep-1", "Uncle on staycation", "uncle", 0.8),
    bed("sleep-2", "Auntie on leave", "auntie", 1),
    bed("sleep-3", "Student hiding from exams", "student", 1.15),
    bed("sleep-4", "Grandpa with the bay view", "grandpa", 1.3),
    bed("sleep-5", "Office lady, day off", "officelady", 1),
    bed("sleep-6", "Jet-lagged guy", "guy", 0.9),
    target(
      "nap-bench",
      "sleep",
      "Raffles Place napper",
      [seat("nap-bench", "grandpa", "sleep_bench")],
      0.9,
      true,
    ),
    target(
      "lovers-1",
      "lovers",
      "Lovers under the rain tree",
      couple("lovers-1", "bench", "auntie", "uncle"),
      1,
      true,
    ),
    target(
      "lovers-2",
      "lovers",
      "Sunrise lovers",
      couple("lovers-2", "bench", "officelady", "officeman"),
      1,
      true,
    ),
    target(
      "lovers-3",
      "lovers",
      "Picnic for two",
      couple("lovers-3", "mat", "girl", "guy"),
      1,
      false,
    ),
    target(
      "wedding",
      "lovers",
      "Wedding photo shoot",
      couple("wedding", "stand", "bride", "groom"),
      1.2,
      false,
    ),
    target(
      "zen",
      "quiet",
      "Meditation circle",
      [mat("zen-1", "sporty"), mat("zen-2", "auntie"), mat("zen-3", "tourist")],
      1.5,
      false,
    ),
    target(
      "taichi",
      "quiet",
      "Tai chi group",
      [
        stand("taichi-1", "grandpa", "taichi"),
        stand("taichi-2", "grandma", "taichi"),
        stand("taichi-3", "auntie", "taichi"),
      ],
      1.6,
      true,
    ),
    target(
      "students",
      "quiet",
      "Students cramming",
      [seat("study-a", "studentgirl", "sit_study"), seat("study-b", "student", "sit_study")],
      1,
      true,
    ),
    target(
      "reader",
      "quiet",
      "Man with the newspaper",
      [seat("reader", "grandpa", "sit_read")],
      1.1,
      true,
    ),
    target(
      "chess",
      "quiet",
      "Chess uncles",
      [seat("chess-a", "uncle", "sit_chess"), seat("chess-b", "grandpa", "sit_chess")],
      1.3,
      true,
    ),
    target(
      "hawker-1",
      "quiet",
      "Breakfast uncles",
      [seat("hawker-00a", "uncle", "sit_eat"), seat("hawker-00b", "grandpa", "sit_eat")],
      1.2,
      true,
    ),
    target(
      "hawker-2",
      "quiet",
      "Kopi before work",
      [seat("hawker-11a", "officelady", "sit_eat"), seat("hawker-11b", "officeman", "sit_eat")],
      1,
      true,
    ),
    target(
      "hawker-3",
      "quiet",
      "Aunties at breakfast",
      [seat("hawker-20a", "auntie", "sit_eat"), seat("hawker-20b", "grandma", "sit_eat")],
      1.2,
      true,
    ),
    target(
      "phone-man",
      "quiet",
      "Very important call",
      [stand("phone-man", "officeman", "stand_phone")],
      0.9,
      true,
    ),
  ];
}

export class Residents {
  readonly slippers: ISlipper[] = [];
  readonly events: ResidentEvent[] = [];
  #slipperId = 0;
  readonly targets: readonly ITarget[];
  readonly #random: () => number;
  constructor(random: () => number, targets: readonly ITarget[] = createTargets()) {
    this.targets = targets;
    this.#random = random;
  }

  /** A sound at a point: `reach` in metres, `power` is the share of a light sleeper's patience it eats up close. */
  noise(x: number, y: number, z: number, reach: number, power: number, by?: ITarget): void {
    for (const t of this.targets) {
      const d = Math.hypot(t.x - x, t.y - y, t.z - z);
      if (d >= reach || t.mood === "startled" || t.mood === "angry") continue;
      const near = 1 - (d / reach) ** 1.5;
      if (t.kind === "lovers") {
        // One clear call is enough: with lovers it is all about when.
        if (power * near > 0.055) this.#snap(t, by);
      } else {
        t.meter = Math.min(1, t.meter + (power * near * 1.35) / t.calmness);
        if (t.meter >= 1) this.#snap(t, by);
      }
    }
  }
  /** A new morning: everybody is calm and every joke is fresh again. */
  reset(): void {
    for (const t of this.targets)
      Object.assign(t, { times: 0, meter: 0, left: 0, mocked: false, mood: "calm" });
    this.slippers.length = this.events.length = 0;
  }
  /** The bird did something to them directly: a dropping, a stolen puff. */
  offend(id: string): void {
    const t = this.targets.find((other) => other.id === id);
    if (t !== undefined && t.mood !== "startled" && t.mood !== "angry") this.#snap(t);
  }

  #snap(t: ITarget, by?: ITarget): void {
    const romance = t.kind === "lovers" ? (t.mood === "kissing" ? 1 : t.meter) : 0;
    const base =
      t.kind === "lovers"
        ? romance > 0.82
          ? 500
          : romance > 0.5
            ? 200
            : 60
        : t.kind === "sleep"
          ? 250
          : 180;
    t.times += 1;
    // The same joke twice is half as funny.
    const points = Math.round(base / Math.min(4, 2 ** (t.times - 1)) / 10) * 10;
    this.#mood(t, "startled", RULES.startled);
    t.nextThrow = 0.7;
    t.mocked = false;
    this.events.push({
      type: "snap",
      target: t,
      points,
      romance,
      first: t.times === 1,
      ...(by === undefined ? {} : { by }),
    });
  }
  #mood(t: ITarget, mood: Mood, left: number): void {
    t.mood = mood;
    t.left = left;
  }

  update(dt: number, bird: IBirdPoint): void {
    for (const t of this.targets) {
      t.left -= dt;
      if (t.mood === "calm") {
        if (t.kind !== "lovers") t.meter = Math.max(0, t.meter - RULES.forget * dt);
        else {
          t.meter += dt / RULES.romance;
          if (t.meter >= 1) {
            t.meter = 1;
            this.#mood(t, "kissing", RULES.kiss);
            this.events.push({ type: "kiss", target: t });
          }
        }
      } else if (t.left <= 0) {
        if (t.mood === "startled") {
          this.#mood(t, "angry", RULES.angry);
          // The shouting does the bird's work: half-woken neighbours are up as well.
          this.noise(t.x, t.y, t.z, RULES.shout.reach, RULES.shout.power, t);
        } else {
          if (t.mood === "angry") this.events.push({ type: "calm", target: t });
          t.meter = 0;
          this.#mood(t, "calm", 0);
        }
      } else if (t.mood === "angry" && t.throws) this.#aim(t, dt, bird);
    }
    this.#fly(dt, bird);
  }

  #aim(t: ITarget, dt: number, bird: IBirdPoint): void {
    t.nextThrow -= dt;
    const d = Math.hypot(t.x - bird.x, t.y - bird.y, t.z - bird.z);
    if (t.nextThrow > 0 || d > RULES.throwRange || d < 0.8) return;
    t.nextThrow = RULES.throwEvery * (0.8 + this.#random() * 0.5);
    const member = Math.floor(this.#random() * t.members.length);
    this.events.push({ type: "throw", target: t, member });
  }
  /** Lets a slipper fly from a hand at where the bird will be; people miss a little, more with distance. */
  release(x: number, y: number, z: number, bird: IBirdPoint): ISlipper {
    const d = Math.hypot(bird.x - x, bird.y - y, bird.z - z);
    const time = Math.max(0.28, d / 15);
    const miss = bird.still ? 0.12 : 0.25 + d * 0.028;
    const off = (): number => (this.#random() + this.#random() - 1) * miss;
    const slipper: ISlipper = {
      id: (this.#slipperId += 1),
      x,
      y,
      z,
      vx: (bird.x + bird.vx * time * 0.9 - x + off()) / time,
      vy: (bird.y + bird.vy * time * 0.9 - y + off()) / time + 4.9 * time,
      vz: (bird.z + bird.vz * time * 0.9 - z + off()) / time,
      age: 0,
      closest: Number.POSITIVE_INFINITY,
      over: false,
    };
    this.slippers.push(slipper);
    return slipper;
  }

  #fly(dt: number, bird: IBirdPoint): void {
    for (const s of this.slippers) {
      s.age += dt;
      s.vy -= 9.8 * dt;
      // The path of this step against the bird, so a fast slipper cannot skip through.
      const rx = s.x - bird.x;
      const ry = s.y - bird.y;
      const rz = s.z - bird.z;
      const wx = (s.vx - bird.vx) * dt;
      const wy = (s.vy - bird.vy) * dt;
      const wz = (s.vz - bird.vz) * dt;
      const k = Math.max(
        0,
        Math.min(1, -(rx * wx + ry * wy + rz * wz) / Math.max(1e-9, wx * wx + wy * wy + wz * wz)),
      );
      const d = Math.hypot(rx + wx * k, ry + wy * k, rz + wz * k);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.over) continue;
      if (d < RULES.hit) {
        s.over = true;
        s.vx *= -0.2;
        s.vz *= -0.2;
        this.events.push({ type: "hit", slipper: s });
      } else if (d > s.closest + 0.02) {
        s.over = true;
        // Sitting still while it sails past is luck, not style.
        if (s.closest < RULES.dodge && !bird.still) this.events.push({ type: "dodge", slipper: s });
      }
      s.closest = Math.min(s.closest, d);
    }
    for (let i = this.slippers.length - 1; i >= 0; i -= 1) {
      const s = this.slippers[i] as ISlipper;
      if (s.y < -2 || s.age > 6) this.slippers.splice(i, 1);
    }
  }

  /** Laughs at whoever is angry nearby. The closer, the ruder; it also gets the next slipper thrown sooner. */
  mock(
    x: number,
    y: number,
    z: number,
    reach = 12,
  ): { target: ITarget; points: number } | undefined {
    let best: ITarget | undefined;
    let near = reach;
    for (const t of this.targets) {
      const d = Math.hypot(t.x - x, t.y - y, t.z - z);
      if (t.mood === "angry" && !t.mocked && d < near) {
        near = d;
        best = t;
      }
    }
    if (best === undefined) return undefined;
    best.mocked = true;
    best.left = RULES.angry;
    best.nextThrow = Math.min(best.nextThrow, 0.5);
    return { target: best, points: near < 5 ? 150 : 80 };
  }

  /** The target the player is most likely thinking of: close, and in front. */
  nearest(x: number, y: number, z: number, yaw: number, reach = 26): ITarget | undefined {
    let best: ITarget | undefined;
    let score = reach;
    for (const t of this.targets) {
      const dx = t.x - x;
      const dz = t.z - z;
      const d = Math.hypot(dx, t.y - y, dz);
      const facing = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(d, 0.1);
      const s = d * (1.35 - 0.35 * facing);
      if (d < reach && s < score) {
        score = s;
        best = t;
      }
    }
    return best;
  }
}
