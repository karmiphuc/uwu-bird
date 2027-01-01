// The residents. `loadPeople(ctx)` loads one rigged figure per kind (assets/people, built by
// tools/people/build.mjs) and hands out persons that keep the promises in world/contracts.ts.
import { type ICtx, poseMixers } from "@threenative/core";
import {
  type AnimationAction,
  type AnimationClip,
  AnimationMixer,
  type Bone,
  Color,
  type Material,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from "three";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";
import {
  cameraViewMatrix,
  mix,
  normalWorld,
  positionWorld,
  texture,
  uniform,
  vec3,
} from "three/tsl";
import { MeshStandardNodeMaterial } from "three/webgpu";
import { bend, skin } from "../../render/skin.js";
import type { IPeople, IPerson, PersonClip, PersonKind } from "../../world/contracts.js";
import { CLIP_PROPS, type IProps, createProps } from "./props.js";
import { RIGS } from "./rig.generated.js";

export const KINDS: readonly PersonKind[] = [
  "uncle",
  "auntie",
  "grandpa",
  "grandma",
  "guy",
  "girl",
  "student",
  "studentgirl",
  "officeman",
  "officelady",
  "bride",
  "groom",
  "tourist",
  "sporty",
];
/** These play to their end and hold it. */
const ONCE = /^(startle_|throw_|film_|lean_)/;
const IN_BED = /_bed$/;

interface ILayer {
  readonly name: PersonClip;
  readonly action: AnimationAction;
  weight: number;
  time: number;
  speed: number;
}
interface IModel {
  readonly scene: Object3D;
  readonly animations: readonly AnimationClip[];
}

/** Running totals of the crowd's pose call, for tools/people/cost.mjs. */
export const poseCost = { ms: 0, frames: 0, posed: 0 };

/** Seconds between two poses of somebody this far away. */
function interval(distance: number): number {
  if (distance < 14) return 0;
  if (distance < 30) return 1 / 30;
  if (distance < 70) return 1 / 15;
  return distance < 140 ? 1 / 7 : 1 / 3;
}

const scratch = {
  chest: new Quaternion(),
  head: new Quaternion(),
  parent: new Quaternion(),
  turn: new Quaternion(),
  a: new Vector3(),
  b: new Vector3(),
};
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);
const limit = (x: number, m: number): number => Math.max(-m, Math.min(m, x));

class Person implements IPerson {
  readonly root: Object3D;
  readonly mixer: AnimationMixer;
  readonly #clips = new Map<string, AnimationClip>();
  readonly #actions = new Map<PersonClip, AnimationAction>();
  readonly #layers: ILayer[] = [];
  readonly #bones = new Map<string, Object3D>();
  /** The figure at full, middle and far detail. */
  readonly #shapes: Object3D[][] = [[], [], []];
  #detail = 0;
  readonly #props: IProps;
  readonly #blanket: Object3D | undefined;
  readonly #last = new Vector3(Number.NaN, 0, 0);
  readonly #target = new Vector3();
  readonly #top: number;
  #fade = 0.25;
  #scrubbing = false;
  #wait = 0;
  #travelled = 0;
  #looking = false;
  #look = 0;
  #yaw = 0;
  #pitch = 0;
  /** Set by `update`, taken by the crowd's pose call. */
  due = false;

  constructor(
    readonly kind: PersonKind,
    model: IModel,
    materials: ReadonlyMap<string, Material>,
    seed: number,
  ) {
    this.root = cloneSkeleton(model.scene);
    this.root.name = `person ${kind}`;
    this.mixer = new AnimationMixer(this.root);
    for (const clip of model.animations) this.#clips.set(clip.name, clip);
    let blanket: Object3D | undefined;
    this.root.traverse((o) => {
      if ((o as Bone).isBone) this.#bones.set(o.name, o);
      if (!(o instanceof Mesh)) return;
      const material = materials.get((o.material as Material).name);
      if (material !== undefined) o.material = material;
      o.castShadow = true;
      o.receiveShadow = true;
      if ((o.material as Material).name === "blanket") blanket = o;
      // A lying or leaning figure leaves the box measured at rest.
      else {
        o.frustumCulled = false;
        const detail = Number(/_(\d)$/.exec(o.name)?.[1] ?? 0);
        this.#shapes[detail]?.push(o);
        o.visible = detail === 0;
      }
    });
    this.#blanket = blanket;
    const rig = RIGS[kind];
    if (rig === undefined) throw new Error(`People: no rig row for "${kind}"; run build.mjs.`);
    this.#top = rig.top;
    this.#props = createProps(rig, this.bone("hand_r"));
    this.play("stand_idle", { fade: 0, phase: (seed * 0.618) % 1 });
  }

  bone(name: string): Object3D {
    const found = this.#bones.get(name);
    if (found === undefined) throw new Error(`People: ${this.kind} has no joint "${name}".`);
    return found;
  }

  #layer(name: PersonClip): ILayer {
    let action = this.#actions.get(name);
    if (action === undefined) {
      const clip = this.#clips.get(name);
      if (clip === undefined) throw new Error(`People: ${this.kind} has no clip "${name}".`);
      action = this.mixer.clipAction(clip);
      this.#actions.set(name, action);
    }
    action.enabled = true;
    action.play();
    return { name, action, weight: 0, time: 0, speed: 1 };
  }

  play(clip: PersonClip, options: { fade?: number; speed?: number; phase?: number } = {}): void {
    const top = this.#layers.at(-1);
    this.#scrubbing = false;
    if (top?.name === clip && !ONCE.test(clip)) {
      top.speed = options.speed ?? 1;
      return;
    }
    this.#fade = options.fade ?? 0.25;
    // The same one shot again: start it over.
    this.#push(clip, (options.phase ?? 0) * (this.#clips.get(clip)?.duration ?? 1), options.speed);
  }
  scrub(clip: PersonClip, at: number): void {
    const top = this.#layers.at(-1);
    if (top?.name !== clip) {
      this.#fade = 0.25;
      this.#push(clip, 0, 0);
    }
    const now = this.#layers.at(-1);
    if (now === undefined) return;
    this.#scrubbing = true;
    now.time = Math.max(0, Math.min(1, at)) * now.action.getClip().duration;
  }
  #push(clip: PersonClip, time: number, speed = 1): void {
    const old = this.#layers.findIndex((l) => l.name === clip);
    const from = old < 0 ? undefined : this.#layers.splice(old, 1)[0];
    const layer = this.#layer(clip);
    layer.time = time;
    layer.speed = speed;
    layer.weight = this.#layers.length === 0 || this.#fade <= 0 ? 1 : (from?.weight ?? 0);
    this.#layers.push(layer);
    this.#props.show(CLIP_PROPS[clip]);
    if (this.#blanket !== undefined) this.#blanket.visible = IN_BED.test(clip);
    this.#wait = 0;
    this.due = true;
  }

  lookAt(target: Vector3 | undefined): void {
    this.#looking = target !== undefined;
    if (target !== undefined) this.#target.copy(target);
  }
  headTop(out: Vector3): Vector3 {
    return out.set(0, this.#top, 0).applyMatrix4(this.bone("head").matrixWorld);
  }
  hand(side: "l" | "r", out: Vector3): Vector3 {
    const palm = RIGS[this.kind]?.palm[side] ?? [];
    return out
      .set(palm[12] ?? 0, palm[13] ?? 0, palm[14] ?? 0)
      .applyMatrix4(this.bone(`hand_${side}`).matrixWorld);
  }

  update(dt: number, cameraDistance: number): void {
    const p = this.root.position;
    if (!Number.isNaN(this.#last.x))
      this.#travelled += Math.hypot(p.x - this.#last.x, p.z - this.#last.z);
    this.#last.copy(p);
    this.#setDetail(cameraDistance);
    this.#wait += dt;
    if (this.#wait + 1e-4 < interval(cameraDistance)) return;
    const step = this.#wait;
    this.#wait = 0;
    this.#advance(step);
    this.due = true;
  }
  #setDetail(distance: number): void {
    // A metre or two of slack, so nobody flickers between two shapes on the line.
    const now = this.#detail;
    const near = now === 0 ? 11 : 9.5;
    const far = now === 2 ? 30 : 33;
    const detail = distance < near ? 0 : distance < far ? 1 : 2;
    if (detail === now || (this.#shapes[detail]?.length ?? 0) === 0) return;
    for (const o of this.#shapes[now] ?? []) o.visible = false;
    for (const o of this.#shapes[detail] ?? []) o.visible = true;
    this.#detail = detail;
  }
  #advance(dt: number): void {
    const top = this.#layers.at(-1);
    if (top === undefined) return;
    top.weight = this.#fade <= 0 ? 1 : Math.min(1, top.weight + dt / this.#fade);
    let below = 0;
    for (const l of this.#layers) if (l !== top) below += l.weight;
    for (let i = this.#layers.length - 1; i >= 0; i -= 1) {
      const l = this.#layers[i] as ILayer;
      if (l !== top) {
        l.weight = below > 0 ? (l.weight / below) * (1 - top.weight) : 0;
        if (l.weight <= 0.001) {
          l.action.stop();
          this.#layers.splice(i, 1);
          continue;
        }
      }
      const length = l.action.getClip().duration;
      if (!(l === top && this.#scrubbing)) {
        l.time += dt * l.speed * this.#gait(l.name, dt);
        l.time = ONCE.test(l.name)
          ? Math.min(l.time, length)
          : ((l.time % length) + length) % length;
      }
      l.action.time = Math.min(l.time, length - 1e-4);
      l.action.setEffectiveWeight(l.weight);
    }
    this.#travelled = 0;
    const want = this.#looking ? 1 : 0;
    this.#look += limit(want - this.#look, dt * 3);
  }
  /** Feet keep to the ground: the step rate follows how far the body really went. */
  #gait(name: PersonClip, dt: number): number {
    if ((name !== "walk" && name !== "run") || dt <= 0) return 1;
    const natural = RIGS[this.kind]?.speed[name] ?? 1;
    return this.#travelled < 1e-5
      ? 1
      : Math.min(2.2, Math.max(0.3, this.#travelled / dt / natural));
  }

  /** After the clips are posed: turns neck and head, within what a neck can do. */
  turnHead(): void {
    if (this.#look <= 0.001) return;
    const neck = this.bone("neck_01");
    const head = this.bone("head");
    const chest = neck.parent;
    if (chest === null) return;
    const { a, b, turn } = scratch;
    chest.getWorldQuaternion(scratch.chest);
    const back = scratch.parent.copy(scratch.chest).invert();
    a.copy(this.#target).sub(b.setFromMatrixPosition(head.matrixWorld)).applyQuaternion(back);
    const yaw = limit(Math.atan2(a.x, a.z), 1.15);
    const pitch = limit(-Math.atan2(a.y, Math.hypot(a.x, a.z)), 0.75);
    this.#yaw += (yaw - this.#yaw) * 0.18;
    this.#pitch += (pitch - this.#pitch) * 0.18;
    // The whole turn from the chest, shared by both joints, blended over what the clip does.
    for (const [bone, share] of [
      [neck, 0.42],
      [head, 0.58],
    ] as const) {
      turn.setFromAxisAngle(UP, this.#yaw * share);
      turn.multiply(scratch.head.setFromAxisAngle(RIGHT, this.#pitch * share));
      bone.quaternion.slerp(turn, this.#look);
    }
    neck.updateMatrixWorld(true);
  }
}

/** One material set per kind and shirt colour, so equal looks share a draw state. */
function dress(source: MeshStandardMaterial, tint: number): Material {
  const m = new MeshStandardNodeMaterial();
  m.name = source.name;
  m.map = source.map;
  m.normalMap = source.normalMap;
  m.roughnessMap = source.roughnessMap;
  m.metalness = 0;
  m.roughness = 1;
  m.side = source.side;
  if (source.map !== null && source.roughnessMap !== null) {
    const colour = uniform(new Color(tint));
    // The red of the roughness picture marks the shirt. As dark as the crowd: see `visitors.ts`.
    // Pale skin keeps its warmth in the low sun, where it would burn out to white.
    const bare = texture(source.map).rgb;
    const kept = mix(vec3(1), vec3(0.8, 0.7, 0.62), bare.g.sub(0.2).mul(3).clamp());
    m.colorNode = bare.mul(0.62).mul(mix(kept, colour, texture(source.roughnessMap).r));
    if (source.normalMap !== null) {
      const near = skin(source.roughnessMap, source.normalMap, bare, source.map);
      m.colorNode = m.colorNode.mul(near.colour);
      m.roughnessNode = near.roughness;
      m.normalNode = cameraViewMatrix.transformDirection(
        bend(normalWorld, positionWorld, near.relief),
      );
    }
  }
  return m;
}

export async function loadPeople(
  ctx: Pick<ICtx, "assets" | "beforeRender">,
  only: readonly PersonKind[] = KINDS,
): Promise<IPeople> {
  const models = new Map<PersonKind, IModel>();
  await Promise.all(
    only.map(async (kind) => {
      models.set(kind, await ctx.assets.model<IModel>(`people/${kind}.glb`));
    }),
  );
  const looks = new Map<string, ReadonlyMap<string, Material>>();
  const crowd: Person[] = [];
  const due: Person[] = [];
  ctx.beforeRender(() => {
    const start = performance.now();
    due.length = 0;
    for (const p of crowd)
      if (p.due && p.root.parent !== null) {
        p.due = false;
        p.root.updateWorldMatrix(true, false);
        due.push(p);
      }
    if (due.length === 0) return;
    poseMixers(due.map((p) => p.mixer));
    for (const p of due) p.turnHead();
    poseCost.ms += performance.now() - start;
    poseCost.frames += 1;
    poseCost.posed += due.length;
  });
  return {
    create(kind, seed) {
      const model = models.get(kind);
      if (model === undefined) throw new Error(`People: "${kind}" was not loaded.`);
      const tints = RIGS[kind]?.tints ?? [0xffffff];
      const tint = tints[Math.abs(Math.floor(seed)) % tints.length] ?? 0xffffff;
      const key = `${kind}|${tint}`;
      let look = looks.get(key);
      if (look === undefined) {
        const made = new Map<string, Material>();
        model.scene.traverse((o) => {
          if (!(o instanceof Mesh)) return;
          const source = o.material as MeshStandardMaterial;
          made.set(source.name, source.name === "person" ? dress(source, tint) : source);
        });
        look = made;
        looks.set(key, look);
      }
      const person = new Person(kind, model, look, seed);
      crowd.push(person);
      return person;
    },
  };
}
