// Puts the residents of `sim/residents.ts` on stage: bodies, moods, slippers in the air.
import {
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from "three";
import type { IBirdPoint, ISlipper, ITarget, Mood, Residents } from "../sim/residents.js";
import type { IPeople, IPerson, PersonClip } from "../world/contracts.js";

interface IActor {
  person: IPerson;
  target: ITarget;
  member: number;
  mood: Mood | undefined;
  /** A slipper about to leave the hand, in seconds. */
  throwing: number;
}
const HAND_LETS_GO = 0.45;

function slipperMesh(color: number): Group {
  const g = new Group();
  const sole = new Mesh(
    new CylinderGeometry(0.05, 0.05, 0.02, 18),
    new MeshStandardMaterial({ color, roughness: 0.8 }),
  );
  sole.scale.set(1, 1, 2.6);
  const strap = new Mesh(
    new TorusGeometry(0.042, 0.008, 8, 16, Math.PI),
    new MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.6 }),
  );
  strap.position.z = 0.04;
  g.add(sole, strap);
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** Metres from the lens. */
const OUT_OF_SIGHT = 300;

export class Crowd {
  readonly root = new Group();
  readonly #actors: IActor[] = [];
  readonly #slippers = new Map<number, Group>();
  readonly #spare: Group[] = [];
  readonly #residents: Residents;
  readonly #point = new Vector3();
  constructor(people: IPeople, residents: Residents) {
    this.#residents = residents;
    let seed = 1;
    for (const target of residents.targets)
      target.members.forEach((m, member) => {
        const person = people.create(m.kind, (seed += 7));
        person.root.position.set(m.x, m.y, m.z);
        person.root.rotation.y = m.yaw;
        this.root.add(person.root);
        this.#actors.push({ person, target, member, mood: undefined, throwing: -1 });
      });
    for (let i = 0; i < 12; i += 1) {
      const s = slipperMesh([0x2f5fa8, 0xb03a3a, 0x3c7a4d][i % 3] ?? 0x2f5fa8);
      s.visible = false;
      this.#spare.push(s);
      this.root.add(s);
    }
  }

  /** Starts a throw; the slipper leaves the hand a moment later. */
  throwFrom(target: ITarget, member: number): void {
    const actor = this.#actors.find((a) => a.target === target && a.member === member);
    if (actor === undefined) return;
    actor.throwing = HAND_LETS_GO;
    if (target.members[member]?.angry === "angry_stand")
      actor.person.play("throw_stand", { fade: 0.12 });
  }
  head(target: ITarget, out: Vector3): Vector3 {
    const actor = this.#actors.find((a) => a.target === target);
    return actor?.person.root.visible
      ? actor.person.headTop(out)
      : out.set(target.x, target.y, target.z);
  }
  /** Whose head is within `reach` of a point. */
  under(x: number, y: number, z: number, reach: number): ITarget | undefined {
    return this.#actors.find(
      (a) =>
        a.person.root.visible &&
        a.person.headTop(this.#point).distanceTo(new Vector3(x, y, z)) < reach,
    )?.target;
  }

  /** In the fixed step: releases slippers that are due. */
  step(dt: number, bird: IBirdPoint, onThrow: (from: Vector3) => void): void {
    for (const a of this.#actors) {
      if (a.throwing < 0) continue;
      a.throwing -= dt;
      if (a.throwing >= 0) continue;
      const hand = a.person.hand("r", this.#point);
      this.#residents.release(hand.x, hand.y, hand.z, bird);
      onThrow(hand);
    }
  }

  /** Once per drawn frame. */
  update(dt: number, camera: Vector3, bird: Vector3): void {
    for (const a of this.#actors) {
      const { person, target } = a;
      const m = target.members[a.member];
      if (m === undefined) continue;
      const distance = Math.hypot(camera.x - m.x, camera.y - m.y - 1, camera.z - m.z);
      // Five pixels tall there. Sixty joints each are not worth moving for that.
      person.root.visible = distance < OUT_OF_SIGHT;
      if (!person.root.visible) continue;
      if (target.mood !== a.mood) {
        a.mood = target.mood;
        const calm = target.mood === "calm" || target.mood === "kissing";
        const clip: PersonClip = calm ? m.calm : target.mood === "startled" ? m.startle : m.angry;
        if (!(calm && m.lean !== undefined))
          person.play(clip, {
            fade: target.mood === "startled" ? 0.08 : 0.35,
            phase: calm ? (a.member * 0.37) % 1 : 0,
          });
      } else if (
        target.mood === "angry" &&
        a.throwing < 0 &&
        m.angry === "angry_stand" &&
        target.nextThrow < 1.4 &&
        target.nextThrow > 1.3
      )
        person.play(m.angry, { fade: 0.3 });
      if (m.lean !== undefined && (target.mood === "calm" || target.mood === "kissing")) {
        // Shy for a long while, then the last bit goes quickly.
        const t = target.mood === "kissing" ? 1 : target.meter;
        person.scrub(m.lean, t * t * (1.6 - 0.6 * t));
      }
      person.lookAt(target.mood === "startled" || target.mood === "angry" ? bird : undefined);
      person.update(dt, distance);
    }
    this.#draw(this.#residents.slippers);
  }
  #draw(slippers: readonly ISlipper[]): void {
    const alive = new Set(slippers.map((s) => s.id));
    for (const [id, mesh] of this.#slippers)
      if (!alive.has(id)) {
        mesh.visible = false;
        this.#spare.push(mesh);
        this.#slippers.delete(id);
      }
    for (const s of slippers) {
      let mesh = this.#slippers.get(s.id);
      if (mesh === undefined) {
        mesh = this.#spare.pop();
        if (mesh === undefined) continue;
        this.#slippers.set(s.id, mesh);
        mesh.visible = true;
      }
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.set(s.age * 11, s.age * 4, s.age * 2);
    }
  }
}

/** Droppings: fall, splat, stay a while. */
export class Droppings {
  readonly root = new Group();
  /** On the ground where one would come down: pale near people, bright right under somebody. */
  readonly mark = new Mesh(
    new RingGeometry(0.24, 0.32, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0xffffff, depthWrite: false, transparent: true }),
  );
  readonly #drops: { mesh: Mesh; vx: number; vy: number; vz: number; live: boolean }[] = [];
  #next = 0;
  constructor() {
    const material = new MeshStandardMaterial({ color: 0xe9e8dc, roughness: 0.35 });
    const shape = new SphereGeometry(0.018, 12, 8);
    for (let i = 0; i < 14; i += 1) {
      const mesh = new Mesh(shape, material);
      mesh.visible = false;
      mesh.castShadow = true;
      this.root.add(mesh);
      this.#drops.push({ mesh, vx: 0, vy: 0, vz: 0, live: false });
    }
    this.mark.visible = false;
    this.root.add(this.mark);
  }
  /** `people` says how far the nearest person stands from a point. */
  aim(
    from: Vector3,
    v: { vx: number; vy: number; vz: number },
    floor: (x: number, y: number, z: number) => number,
    people: (x: number, z: number) => number,
  ): void {
    const mark = this.mark;
    let [x, z, ground] = [from.x, from.z, floor(from.x, from.y, from.z)];
    const fall = Math.min(0, v.vy) - 0.5;
    // As high as a head: that is what it should hit.
    const high = (): number => from.y - 0.1 - ground - 1.6;
    for (let i = 0; i < 2; i += 1) {
      const t = (fall + Math.sqrt(fall * fall + 19.6 * Math.max(0, high()))) / 9.8;
      [x, z] = [from.x + v.vx * t, from.z + v.vz * t];
      ground = floor(x, from.y, z);
    }
    const near = high() > 0.3 && high() < 22 ? people(x, z) : Infinity;
    mark.visible = near < 6;
    if (!mark.visible) return;
    mark.position.set(x, ground + 0.03, z);
    mark.scale.setScalar(near < 0.5 ? 1.5 : 1);
    mark.material.opacity = near < 0.5 ? 1 : 0.45;
    mark.material.color.set(near < 0.5 ? 0xffa51f : 0xffffff);
  }
  drop(x: number, y: number, z: number, vx: number, vy: number, vz: number): void {
    const d = this.#drops[this.#next];
    this.#next = (this.#next + 1) % this.#drops.length;
    if (d === undefined) return;
    d.mesh.position.set(x, y - 0.1, z);
    d.mesh.scale.set(1, 1.6, 1);
    d.mesh.visible = true;
    Object.assign(d, { vx, vy: vy - 0.5, vz, live: true });
  }
  /** `floor` gives the height under a point; `victim` says whether somebody's head was in the way. */
  step(
    dt: number,
    floor: (x: number, y: number, z: number) => number,
    victim: (x: number, y: number, z: number) => boolean,
    splat: (at: Vector3) => void,
  ): void {
    for (const d of this.#drops) {
      if (!d.live) continue;
      const p = d.mesh.position;
      const before = p.y;
      d.vy -= 9.8 * dt;
      p.x += d.vx * dt;
      p.y += d.vy * dt;
      p.z += d.vz * dt;
      const ground = floor(p.x, before, p.z);
      if (victim(p.x, p.y, p.z)) {
        d.live = d.mesh.visible = false;
        splat(p);
      } else if (p.y <= ground + 0.004) {
        d.live = false;
        p.y = ground + 0.004;
        d.mesh.scale.set(3.2, 0.12, 2.6);
        splat(p);
      }
    }
  }
}
