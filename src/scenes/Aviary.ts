// A quiet room to look at the birds: main.html?scene=aviary. Not part of the game.
import { Scene, type SceneFrame } from "@threenative/core";
import type { IPhysicsContext } from "@threenative/physics";
import {
  CylinderGeometry,
  Mesh,
  MeshStandardMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  Vector3,
} from "three";
import { CROW, KOEL, KOEL_HEN, PIGEON } from "../render/bird/looks.js";
import {
  type IBirdPose,
  REST,
  bakeBird,
  birdMaterials,
  createBird,
  standHeight,
} from "../render/bird/model.js";
import { INITIAL_STATE, type GameState } from "../state.js";
import { type GameCtx, type IStage, createStage, loadStage } from "./stage.js";

const STAND: IBirdPose = {
  ...REST,
  fold: 1,
  tailFan: 0.04,
  tailPitch: 0.05,
  legs: 1,
  bodyPitch: 0.6,
  headPitch: -0.5,
};
const view = { x: 0.8, y: 0.35, z: 0.9, tx: 0, ty: 0.12, tz: 0, fov: 40 };
export class Aviary extends Scene<GameState, IPhysicsContext> {
  static override readonly initialState: GameState = INITIAL_STATE;
  #sample: Awaited<ReturnType<typeof loadStage>> | undefined;
  #stage: IStage | undefined;
  override async load(ctx: GameCtx): Promise<void> {
    this.#sample = await loadStage(ctx);
  }
  override enter(ctx: GameCtx): SceneFrame<GameState, IPhysicsContext> {
    const stage = createStage(ctx, this.#sample);
    this.#stage = stage;
    const floor = new Mesh(
      new PlaneGeometry(60, 60),
      new MeshStandardMaterial({ color: 0x8c877d, roughness: 0.85 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    ctx.add(floor);
    const poses: [typeof KOEL, IBirdPose, number, number, number, number][] = [
      [KOEL, STAND, 0, 0.12, 0, 0.5],
      [
        KOEL,
        { ...STAND, headPitch: 0.15, gape: 1, puff: 1, reach: 0.012, tailFan: 0.3 },
        0.45,
        0.12,
        0,
        0.9,
      ],
      [KOEL, { ...REST, flap: 0.65, bend: -0.25, twist: 0.1 }, -0.6, 0.5, 0, 0.6],
      [KOEL, { ...REST, flap: -0.35, bend: -0.25 }, 0.55, 0.55, -0.2, 0.6],
      [KOEL, { ...REST, fold: 0.72, tailFan: 0 }, 0, 0.62, -0.5, 1.2],
      [KOEL_HEN, STAND, -0.4, 0.12, 0.1, 0.2],
      [PIGEON, { ...STAND, bodyPitch: 0.2, tailPitch: 0.15, headPitch: -0.1 }, -0.75, 0, 0.35, 0.9],
      [CROW, { ...STAND, bodyPitch: 0.3, tailPitch: 0.2, headPitch: -0.2 }, 0.95, 0, 0.1, -0.4],
    ];
    for (const [look, pose, x, y, z, yaw] of poses) {
      const bird = createBird(look);
      bird.rig.pose(pose);
      bird.root.rotation.set(-pose.bodyPitch, yaw, 0, "YXZ");
      bird.root.position.set(x, y === 0 ? standHeight(look, pose.bodyPitch) : y, z);
      ctx.add(bird.root);
      if (y > 0 && y < 0.2) {
        const branch = new Mesh(
          new CylinderGeometry(0.012, 0.014, 0.5, 14),
          new MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.9 }),
        );
        branch.rotation.set(0, yaw, Math.PI / 2, "YXZ");
        branch.position.set(x, y - 0.012, z);
        branch.castShadow = branch.receiveShadow = true;
        ctx.add(branch);
        bird.root.position.y = y + standHeight(look, pose.bodyPitch);
      }
    }
    const flock = bakeBird(PIGEON, [
      { ...STAND, bodyPitch: 0.2, tailPitch: 0.15, headPitch: -0.1 },
      { ...REST, flap: 0.6 },
    ]);
    flock.forEach((g, i) => {
      const m = new Mesh(g, birdMaterials(PIGEON).feathers);
      m.castShadow = m.receiveShadow = true;
      m.position.set(-1.1 - i * 0.2, i === 0 ? standHeight(PIGEON, 0.2) : 0.5, 0.2);
      ctx.add(m);
      console.info(`baked triangles ${(g.index?.count ?? 0) / 3}`);
    });
    ctx.add(ctx.camera);
    stage.finish();
    (globalThis as { aviary?: typeof view }).aviary = view;
    const camera = ctx.camera as PerspectiveCamera;
    const at = new Vector3();
    return () => {
      camera.fov = view.fov;
      camera.near = 0.03;
      camera.updateProjectionMatrix();
      camera.position.set(view.x, view.y, view.z);
      camera.lookAt(at.set(view.tx, view.ty, view.tz));
      stage.focus(at);
    };
  }
  override exit(ctx: GameCtx): void {
    this.#stage?.dispose();
    super.exit(ctx);
  }
}
