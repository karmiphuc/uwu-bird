// What a prank looks like: rings of sound, flying feathers, spray, falling leaves, hearts, and air off the wingtips.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import { attribute } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

type Kind = "feather" | "leaf" | "heart" | "zed" | "drop" | "flash";
interface IKind {
  readonly count: number;
  readonly shape: () => BufferGeometry;
  readonly color: number;
  /** Shines by itself: its colour is light, not paint. */
  readonly glow?: number;
  readonly gravity: number;
  /** How fast the air stops it, per second. */
  readonly drag: number;
  readonly life: number;
  /** Radians a second; 0 keeps its face to the lens. */
  readonly spin: number;
}
function heart(): BufferGeometry {
  const s = new Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.9, 0.1, -0.45, 0.75, 0, 0.3);
  s.bezierCurveTo(0.45, 0.75, 0.9, 0.1, 0, -0.5);
  return new ShapeGeometry(s, 8);
}
function zed(): BufferGeometry {
  const s = new Shape();
  const line = [
    -0.4, 0.5, 0.4, 0.5, 0.4, 0.3, -0.1, -0.3, 0.4, -0.3, 0.4, -0.5, -0.4, -0.5, -0.4, -0.3, 0.1,
    0.3, -0.4, 0.3,
  ];
  for (let i = 0; i < line.length; i += 2)
    if (i === 0) s.moveTo(line[0] ?? 0, line[1] ?? 0);
    else s.lineTo(line[i] ?? 0, line[i + 1] ?? 0);
  return new ShapeGeometry(s);
}
/** A blade bent along its length, pointed at both ends. */
function blade(width: number): BufferGeometry {
  const g = new PlaneGeometry(width, 1, 2, 5);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i);
    p.setX(i, p.getX(i) * Math.sqrt(Math.max(0, 1 - (y * 2) ** 2)) + y * y * 0.12);
    p.setZ(i, y * y * 0.35);
  }
  g.computeVertexNormals();
  return g;
}
const KINDS: Record<Kind, IKind> = {
  feather: {
    color: 0x0b0d10,
    count: 48,
    drag: 3.2,
    gravity: -2.2,
    life: 2.6,
    shape: () => blade(0.34),
    spin: 5,
  },
  leaf: {
    color: 0x5f7a2c,
    count: 48,
    drag: 2.6,
    gravity: -2.6,
    life: 3,
    shape: () => blade(0.5),
    spin: 4,
  },
  heart: {
    color: 0xff0a3a,
    count: 24,
    drag: 1.2,
    glow: 1,
    gravity: 0.5,
    life: 1.9,
    shape: heart,
    spin: 0,
  },
  zed: {
    color: 0xffffff,
    count: 24,
    drag: 1,
    glow: 1.5,
    gravity: 0.25,
    life: 2.4,
    shape: zed,
    spin: 0,
  },
  drop: {
    color: 0xe4f0f2,
    count: 260,
    drag: 0.6,
    glow: 1.4,
    gravity: -9.8,
    life: 0.75,
    shape: () => new IcosahedronGeometry(0.5, 0),
    spin: 0,
  },
  flash: {
    color: 0xffffff,
    count: 32,
    drag: 0,
    glow: 14,
    gravity: 0,
    life: 0.16,
    shape: () => new CircleGeometry(0.5, 12),
    spin: 0,
  },
};
interface IFlake {
  readonly at: Vector3;
  readonly v: Vector3;
  size: number;
  left: number;
  turn: number;
}
/** One kind of small thing in the air, all in one draw. */
class Flakes {
  readonly mesh: InstancedMesh;
  readonly #kind: IKind;
  readonly #all: IFlake[];
  readonly #place = new Object3D();
  #next = 0;
  constructor(kind: IKind) {
    this.#kind = kind;
    const look = { color: kind.color, side: DoubleSide } as const;
    const material =
      kind.glow === undefined
        ? new MeshStandardMaterial({ ...look, roughness: 0.6 })
        : new MeshBasicMaterial(look);
    if (kind.glow !== undefined) material.color.multiplyScalar(kind.glow);
    this.mesh = new InstancedMesh(kind.shape(), material, kind.count);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.#all = Array.from({ length: kind.count }, () => ({
      at: new Vector3(),
      left: 0,
      size: 0,
      turn: 0,
      v: new Vector3(),
    }));
  }
  add(at: Vector3, v: Vector3, size: number, late: number): void {
    const f = this.#all[this.#next] as IFlake;
    this.#next = (this.#next + 1) % this.#all.length;
    f.at.copy(at);
    f.v.copy(v);
    f.size = size;
    f.left = this.#kind.life * (0.7 + late * 0.3);
    f.turn = late * 40;
  }
  update(dt: number, lens: Object3D): void {
    const { drag, gravity, life, spin } = this.#kind;
    let n = 0;
    for (const f of this.#all) {
      if (f.left <= 0) continue;
      f.left -= dt;
      const slow = Math.exp(-drag * dt);
      f.v.multiplyScalar(slow);
      f.v.y += gravity * dt;
      f.at.addScaledVector(f.v, dt);
      const o = this.#place;
      o.position.copy(f.at);
      if (spin === 0) o.quaternion.copy(lens.quaternion);
      else {
        f.turn += dt * spin;
        o.rotation.set(f.turn * 0.7, f.turn, Math.sin(f.turn * 0.6));
        // Rocking from side to side, as falling leaves and feathers do.
        o.position.x += Math.sin(f.turn) * 0.05;
      }
      const age = 1 - f.left / life;
      o.scale.setScalar(f.size * Math.min(1, age * 8 + 0.2, Math.max(0, f.left) * 4));
      o.updateMatrix();
      this.mesh.setMatrixAt(n, o.matrix);
      n += 1;
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
interface IRing {
  readonly mesh: Mesh<RingGeometry, MeshBasicMaterial>;
  age: number;
  life: number;
  size: number;
  strength: number;
}
const STEPS = 26;

export class Effects {
  readonly root = new Group();
  readonly #flakes = Object.fromEntries(
    Object.entries(KINDS).map(([k, v]) => [k, new Flakes(v)]),
  ) as Record<Kind, Flakes>;
  readonly #rings: IRing[];
  readonly #trail: Mesh;
  readonly #tips: { at: Vector3; up: number }[][] = [[], []];
  readonly #random: () => number;
  readonly #a = new Vector3();
  readonly #b = new Vector3();
  constructor(random: () => number) {
    this.#random = random;
    this.#rings = Array.from({ length: 9 }, () => {
      const mesh = new Mesh(
        new RingGeometry(0.986, 1, 96),
        new MeshBasicMaterial({
          blending: AdditiveBlending,
          color: 0xffffff,
          depthWrite: false,
          side: DoubleSide,
          transparent: true,
        }),
      );
      mesh.visible = false;
      return { age: 0, life: 0, mesh, size: 1, strength: 0 };
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(STEPS * 4 * 3), 3));
    g.setAttribute("fade", new BufferAttribute(new Float32Array(STEPS * 4), 1));
    const index: number[] = [];
    for (let wing = 0; wing < 2; wing += 1)
      for (let i = 0; i < STEPS - 1; i += 1) {
        const s = (wing * STEPS + i) * 2;
        index.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
      }
    g.setIndex(index);
    const air = new MeshBasicNodeMaterial({
      color: 0xffffff,
      depthWrite: false,
      side: DoubleSide,
      transparent: true,
    });
    air.opacityNode = attribute("fade", "float");
    this.#trail = new Mesh(g, air);
    this.#trail.frustumCulled = false;
    this.#trail.visible = false;
    this.root.add(
      this.#trail,
      ...this.#rings.map((r) => r.mesh),
      ...Object.values(this.#flakes).map((f) => f.mesh),
    );
  }
  /** Throws `count` things from a point, along `v` and `spread` metres a second every way. */
  burst(
    kind: Kind,
    at: { x: number; y: number; z: number },
    count: number,
    size: number,
    spread: number,
    v = { x: 0, y: 0, z: 0 },
    wide = 0,
  ): void {
    const r = (): number => this.#random() * 2 - 1;
    for (let i = 0; i < count; i += 1)
      this.#flakes[kind].add(
        this.#a.set(at.x + r() * wide, at.y + r() * wide * 0.4, at.z + r() * wide),
        this.#b.set(v.x + r() * spread, v.y + Math.abs(r()) * spread * 0.8, v.z + r() * spread),
        size * (0.7 + this.#random() * 0.6),
        this.#random(),
      );
  }
  /** Sound leaving the bill: `strength` 0..1 up the crescendo, `reach` metres. */
  sing(
    at: { x: number; y: number; z: number },
    strength: number,
    reach: number,
    gold: boolean,
  ): void {
    for (let i = 0; i < (gold ? 4 : 2); i += 1) {
      const ring = this.#rings.reduce((a, b) => (b.life - b.age < a.life - a.age ? b : a));
      ring.mesh.position.set(at.x, at.y, at.z);
      ring.mesh.material.color.setHex(gold ? 0xffc44d : 0xfff3d6).multiplyScalar(gold ? 2.4 : 1.6);
      Object.assign(ring, {
        age: -i * 0.09,
        life: 0.55 + strength * 0.5,
        size: Math.min(reach, 1.6 + strength * 4),
        strength: 0.16 + strength * 0.4,
      });
    }
  }
  /** Once per drawn frame. `rush` 0..1 is how hard the air tears at the wingtips of `bird`. */
  update(dt: number, lens: Object3D, bird: Object3D, rush: number): void {
    for (const f of Object.values(this.#flakes)) f.update(dt, lens);
    for (const r of this.#rings) {
      if (r.age < r.life) r.age += dt;
      const t = r.age / Math.max(r.life, 1e-3);
      r.mesh.visible = r.age > 0 && t < 1;
      if (!r.mesh.visible) continue;
      r.mesh.quaternion.copy(lens.quaternion);
      r.mesh.scale.setScalar(0.12 + r.size * (1 - (1 - t) ** 2.2));
      r.mesh.material.opacity = r.strength * (1 - t) ** 1.6;
    }
    this.#air(bird, rush);
  }
  #air(bird: Object3D, rush: number): void {
    const p = this.#trail.geometry.getAttribute("position") as BufferAttribute;
    const fade = this.#trail.geometry.getAttribute("fade") as BufferAttribute;
    let seen = false;
    bird.updateMatrixWorld();
    this.#tips.forEach((tips, wing) => {
      const at = this.#a.set((wing * 2 - 1) * 0.27, 0.02, -0.12).applyMatrix4(bird.matrixWorld);
      // A jump is no flight.
      if ((tips[0]?.at.distanceTo(at) ?? 0) > 4) tips.length = 0;
      tips.unshift({ at: at.clone(), up: rush });
      tips.length = Math.min(tips.length, STEPS);
      for (let i = 0; i < STEPS; i += 1) {
        const tip = tips[Math.min(i, tips.length - 1)];
        if (tip === undefined) continue;
        const s = (wing * STEPS + i) * 2;
        const wide = 0.004 + i * 0.0006;
        p.setXYZ(s, tip.at.x, tip.at.y + wide, tip.at.z);
        p.setXYZ(s + 1, tip.at.x, tip.at.y - wide, tip.at.z);
        const a = tip.up * 0.5 * (1 - i / (STEPS - 1)) ** 1.5 * Math.min(1, i / 3);
        fade.setX(s, a);
        fade.setX(s + 1, a);
        seen ||= a > 0.01;
      }
    });
    this.#trail.visible = seen;
    p.needsUpdate = fade.needsUpdate = true;
  }
}
