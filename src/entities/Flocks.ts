// The pigeons and their breakfast on screen: one instanced mesh per baked pose.
import {
  type BufferGeometry,
  BoxGeometry,
  Color,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  type Vector3,
} from "three";
import { PIGEON as LOOK } from "../render/bird/looks.js";
import {
  type IBirdPose,
  REST,
  bakeBird,
  birdMaterials,
  standHeight,
} from "../render/bird/model.js";
import type { FoodKind, Pigeons } from "../sim/pigeons.js";

const GROUND: IBirdPose = {
  ...REST,
  fold: 1,
  tailFan: 0.04,
  tailPitch: 0.15,
  legs: 1,
  bodyPitch: 0.2,
  headPitch: -0.1,
};
const POSES: readonly IBirdPose[] = [
  { ...GROUND, stride: 0.55 },
  { ...GROUND, stride: -0.55, reach: 0.014 },
  { ...GROUND, bodyPitch: -0.42, headPitch: -1.25, reach: 0.02 },
  { ...REST, flap: 0.95, bend: 0.1, tailFan: 0.4 },
  { ...REST, flap: 0.15, bend: -0.12, tailFan: 0.4 },
  { ...REST, flap: -0.6, bend: 0.05, tailFan: 0.4 },
];
const LIFT = POSES.map((p) => (p.legs === 1 ? standHeight(LOOK, p.bodyPitch) : 0));
const SEEN = 75;

export function foodMesh(kind: FoodKind): Group {
  const g = new Group();
  if (kind === "puff") {
    const crust = new MeshStandardMaterial({ color: 0xb8772c, roughness: 0.62 });
    const body = new Mesh(new SphereGeometry(0.045, 28, 16), crust);
    body.scale.set(1.25, 0.62, 0.72);
    body.position.y = 0.024;
    g.add(body);
    // The pinched, twisted seam round one side.
    for (let i = 0; i < 11; i += 1) {
      const a = (i / 10) * Math.PI;
      const pinch = new Mesh(new SphereGeometry(0.0095, 10, 8), crust);
      pinch.position.set(Math.cos(a) * 0.055, 0.02, Math.sin(a) * 0.033);
      pinch.scale.set(1.2, 0.7, 0.8);
      pinch.rotation.y = -a;
      g.add(pinch);
    }
  } else {
    const bread = new MeshStandardMaterial({ color: 0x9a5a22, roughness: 0.85 });
    const kaya = new MeshStandardMaterial({ color: 0x9aa33a, roughness: 0.4 });
    const butter = new MeshStandardMaterial({ color: 0xf6dc83, roughness: 0.45 });
    [
      [0.007, 0.012, bread],
      [0.0155, 0.004, kaya],
      [0.0195, 0.004, butter],
      [0.028, 0.012, bread],
    ].forEach(([y, h, m], i) => {
      const slab = new Mesh(
        new BoxGeometry(0.1 - (i === 1 ? 0.004 : 0), h as number, 0.062),
        m as MeshStandardMaterial,
      );
      slab.position.y = y as number;
      slab.rotation.y = i * 0.03;
      g.add(slab);
    });
  }
  g.traverse((o) => (o.castShadow = o.receiveShadow = true));
  return g;
}

export class Flocks {
  readonly root = new Group();
  readonly #sim: Pigeons;
  readonly #poses: InstancedMesh[];
  readonly #foods: Group[];
  readonly #place = new Object3D();
  constructor(sim: Pigeons) {
    this.#sim = sim;
    const material = birdMaterials(LOOK).feathers;
    const tint = new Color();
    this.#poses = bakeBird(LOOK, POSES).map((shape: BufferGeometry) => {
      const mesh = new InstancedMesh(shape, material, sim.birds.length);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      for (let i = 0; i < sim.birds.length; i += 1) mesh.setColorAt(i, tint.setScalar(1));
      this.root.add(mesh);
      return mesh;
    });
    this.#foods = sim.foods.map((f) => {
      const g = foodMesh(f.kind);
      g.position.set(f.x, f.y, f.z);
      g.rotation.y = f.id * 1.7;
      this.root.add(g);
      return g;
    });
  }
  update(camera: Vector3): void {
    const count = POSES.map(() => 0);
    const o = this.#place;
    this.#sim.birds.forEach((b) => {
      if (Math.hypot(b.x - camera.x, b.y - camera.y, b.z - camera.z) > SEEN) return;
      const pose =
        b.mode === "ground"
          ? b.walking
            ? Math.sin(b.phase) > 0
              ? 0
              : 1
            : Math.sin(b.phase * 1.3) > 0.1
              ? 2
              : 0
          : ([3, 4, 5, 4][Math.floor(b.phase / 1.57) % 4] ?? 4);
      o.position.set(b.x, b.y + (LIFT[pose] ?? 0), b.z);
      o.rotation.set(
        b.mode === "ground" ? 0 : -Math.max(-0.5, Math.min(0.6, b.vy * 0.12)),
        b.yaw,
        0,
        "YXZ",
      );
      o.updateMatrix();
      const slot = count[pose] ?? 0;
      this.#poses[pose]?.setMatrixAt(slot, o.matrix);
      count[pose] = slot + 1;
    });
    this.#poses.forEach((mesh, i) => {
      mesh.count = count[i] ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    });
    this.#sim.foods.forEach((f, i) => {
      const g = this.#foods[i];
      if (g !== undefined) g.visible = f.gone === 0;
    });
  }
}
