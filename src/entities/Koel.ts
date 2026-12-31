// The player's bird on screen: turns the flight numbers into wingbeats, tail work and song.
import { type Group, MathUtils, type Object3D } from "three";
import { KOEL } from "../render/bird/looks.js";
import {
  type BirdRig,
  type IBirdPose,
  REST,
  createBird,
  standHeight,
} from "../render/bird/model.js";
import { FLIGHT, type Flight } from "../sim/flight.js";

const PERCH_PITCH = 0.62;
const WALK_PITCH = 0.22;
export class Koel {
  readonly root: Group;
  readonly #rig: BirdRig;
  readonly #pose: IBirdPose = { ...REST };
  #beat = 0;
  #stride = 0;
  #sing = 0;
  #strength = 0;
  #time = 0;
  #held: Object3D | undefined;
  constructor() {
    const { root, rig } = createBird(KOEL);
    this.root = root;
    this.#rig = rig;
  }
  /** Puts something in the bill, or takes it out. */
  hold(thing: Object3D | undefined): void {
    this.#held?.removeFromParent();
    this.#held = thing;
    if (thing === undefined) return;
    thing.position.set(0, -0.022, 0.066);
    thing.rotation.set(0, 0.5, 0);
    thing.scale.setScalar(0.8);
    this.#rig.head.add(thing);
  }
  /** Throws the head back and opens the bill; `strength` 0..1 is how far into the crescendo it is. */
  sing(strength: number): void {
    this.#sing = 0.5;
    this.#strength = strength;
  }
  /** Once per drawn frame. */
  update(f: Flight, dt: number): void {
    const p = this.#pose;
    this.#time += dt;
    this.#sing = Math.max(0, this.#sing - dt);
    const ease = (now: number, to: number, rate: number): number =>
      MathUtils.damp(now, to, rate, dt);
    const flying = f.mode === "fly" || f.mode === "tumble";
    const slow = flying ? Math.max(0, 1 - f.speed / 6) : 0;
    // Wingbeats: quick when slow or climbing, a held glide in between.
    this.#beat += dt * Math.PI * 2 * (3.3 + slow * 3.6 + f.effort);
    const power = flying ? f.effort : 0;
    const down = Math.sin(this.#beat);
    const rising = Math.max(0, Math.cos(this.#beat));
    p.flap = 0.14 + Math.min(1, power * 1.35) * (down * 0.92 + 0.12);
    p.bend = power * (-0.32 * rising - 0.06) - 0.03;
    p.twist = power * (0.2 * rising - 0.14 * (1 - rising)) + slow * 0.35;
    p.fold = ease(p.fold, flying ? Math.max(f.tuck, power * rising * 0.24) : 1, flying ? 22 : 9);
    p.tailFan = ease(p.tailFan, flying ? 0.18 + slow * 0.75 : 0.05 + this.#sing * 0.4, 8);
    p.tailPitch = ease(p.tailPitch, flying ? slow * 0.35 : f.mode === "walk" ? 0.12 : 0.04, 6);
    p.legs = ease(p.legs, flying ? slow * 0.7 : 1, 9);
    const body = flying ? slow * 0.65 : f.mode === "walk" ? WALK_PITCH : PERCH_PITCH;
    p.bodyPitch = ease(p.bodyPitch, body, 9);
    if (f.mode === "walk") this.#stride += f.speed * dt * 26;
    p.stride = f.mode === "walk" ? Math.sin(this.#stride) * Math.min(1, f.speed) : 0;
    // The body tips; the head stays level, looks about when idle and rises when he sings.
    const singing =
      this.#sing > 0
        ? Math.sin(Math.min(1, (0.5 - this.#sing) / 0.09) * 1.57) * Math.min(1, this.#sing / 0.12)
        : 0;
    const glance = flying
      ? 0
      : Math.sign(Math.sin(this.#time * 0.9)) * 0.5 * Number(Math.sin(this.#time * 0.37) > 0);
    p.headPitch = ease(
      p.headPitch,
      singing > 0 ? 0.2 + this.#strength * 0.35 : -p.bodyPitch * 0.85,
      16,
    );
    p.headYaw = ease(p.headYaw, singing > 0 ? 0 : glance, 14);
    p.gape = singing;
    p.puff = singing * (0.5 + this.#strength * 0.5);
    p.reach = singing * 0.012;
    this.#rig.pose(p);
    const standing = f.mode === "perch" || f.mode === "walk";
    // `flight` keeps the middle of a sphere; a standing bird has its feet at the bottom of it.
    const lift = standing
      ? standHeight(KOEL, p.bodyPitch) - (f.mode === "walk" ? FLIGHT.radius : 0)
      : 0;
    this.root.position.y += lift;
    this.root.rotation.set(-f.pitch - p.bodyPitch, f.yaw, f.roll, "YXZ");
  }
}
