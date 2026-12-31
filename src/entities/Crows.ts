// The two crows, the koel's mate and the eggs on screen.
import { Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry, type Vector3 } from "three";
import { CROW, KOEL_HEN } from "../render/bird/looks.js";
import { type IBirdPose, REST, createBird, standHeight } from "../render/bird/model.js";
import type { Crows, ICrow } from "../sim/crows.js";
import { CROW_NEST } from "../world/layout.js";

const SEEN = 120;
const PERCHED: IBirdPose = {
  ...REST,
  fold: 1,
  tailFan: 0.05,
  legs: 1,
  bodyPitch: 0.6,
  headPitch: -0.5,
};
/** Low in the bowl, only back and head over the rim. */
const SITTING: IBirdPose = { ...REST, fold: 1, tailFan: 0.05, bodyPitch: 0.12 };

function eggMesh(color: number): Mesh {
  const egg = new Mesh(
    new SphereGeometry(0.0165, 20, 14),
    new MeshStandardMaterial({ color, roughness: 0.55 }),
  );
  egg.scale.set(1, 1, 1.32);
  egg.castShadow = egg.receiveShadow = true;
  return egg;
}
/** What the koel carries: greyish olive, as real ones are. */
export const koelEgg = (): Mesh => eggMesh(0x767b52);

export class CrowsNest {
  readonly root = new Group();
  readonly #sim: Crows;
  readonly #birds;
  readonly #mate = createBird(KOEL_HEN);
  readonly #hers = koelEgg();
  readonly #laid = koelEgg();
  #time = 0;
  constructor(sim: Crows, mateYaw: number) {
    this.#sim = sim;
    this.#birds = sim.birds.map(() => ({
      ...createBird(CROW),
      pose: { ...SITTING },
      yaw: 0,
      roll: 0,
      gape: 0,
    }));
    const { x, y, z } = sim.mate;
    this.#mate.root.position.set(x, y + standHeight(KOEL_HEN, PERCHED.bodyPitch), z);
    this.#mate.root.rotation.set(-PERCHED.bodyPitch, mateYaw, 0, "YXZ");
    this.#hers.position.set(0, -0.022, 0.066);
    this.#mate.rig.head.add(this.#hers);
    // Theirs are blue-green. His lies among them.
    const theirs = [0.35, 2.6].map((a) => {
      const egg = eggMesh(0x4f877b);
      egg.position.set(Math.cos(a) * 0.034, 0, Math.sin(a) * 0.034);
      egg.rotation.y = a;
      return egg;
    });
    this.#laid.position.set(0.004, 0.004, -0.038);
    const clutch = new Group();
    clutch.position.set(CROW_NEST.x, CROW_NEST.y - 0.12, CROW_NEST.z);
    clutch.add(...theirs, this.#laid);
    this.root.add(this.#mate.root, clutch, ...this.#birds.map((b) => b.root));
  }
  caw(crow: ICrow): void {
    const bird = this.#birds[this.#sim.birds.indexOf(crow)];
    if (bird !== undefined) bird.gape = 0.45;
  }
  /** Once per drawn frame; `ahead` is the time since the rules last ran. */
  update(camera: Vector3, ahead: number, dt: number): void {
    this.#time += dt;
    const { egg, mate } = this.#sim;
    this.#hers.visible = egg === "mate";
    this.#laid.visible = egg === "nest";
    this.#mate.root.visible =
      Math.hypot(mate.x - camera.x, mate.y - camera.y, mate.z - camera.z) < SEEN;
    if (this.#mate.root.visible)
      this.#mate.rig.pose({ ...PERCHED, headYaw: Math.sin(this.#time * 0.8) * 0.6 });
    this.#sim.birds.forEach((c, i) => {
      const bird = this.#birds[i];
      if (bird === undefined) return;
      const { root, rig, pose: p } = bird;
      root.position.set(c.x + c.vx * ahead, c.y + c.vy * ahead, c.z + c.vz * ahead);
      root.visible = root.position.distanceTo(camera) < SEEN;
      if (!root.visible) return;
      const speed = Math.hypot(c.vx, c.vy, c.vz);
      const flying = speed > 0.3;
      bird.gape = Math.max(0, bird.gape - dt);
      const ease = (now: number, to: number, rate: number): number =>
        MathUtils.damp(now, to, rate, dt);
      if (flying) {
        const yaw = Math.atan2(c.vx, c.vz);
        const swing = Math.atan2(Math.sin(yaw - bird.yaw), Math.cos(yaw - bird.yaw));
        bird.yaw = yaw;
        bird.roll = ease(bird.roll, dt > 0 ? MathUtils.clamp((-swing / dt) * 0.3, -1, 1) : 0, 6);
      } else bird.roll = ease(bird.roll, 0, 6);
      // Folded for the stoop itself, else steady beats.
      const beat = Math.sin(c.phase);
      const rising = Math.max(0, Math.cos(c.phase));
      const power = flying ? 0.85 : 0;
      p.flap = 0.1 + power * beat;
      p.bend = -0.3 * rising * power;
      p.fold = ease(p.fold, flying ? rising * 0.2 : 1, flying ? 22 : 7);
      p.tailFan = ease(p.tailFan, flying ? 0.35 : 0.05, 8);
      p.headYaw = flying ? 0 : Math.sin(this.#time * 0.9) * 0.7;
      p.gape = Math.min(1, bird.gape * 6);
      p.bodyPitch = ease(p.bodyPitch, flying ? 0 : SITTING.bodyPitch, 7);
      rig.pose(p);
      const climb = flying ? Math.asin(MathUtils.clamp(c.vy / speed, -1, 1)) : 0;
      root.rotation.set(-climb - p.bodyPitch, bird.yaw, bird.roll, "YXZ");
    });
  }
}
