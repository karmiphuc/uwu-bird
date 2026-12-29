import { Scene, type SceneFrame } from "@threenative/core";
import type { IPhysicsContext } from "@threenative/physics";
import { type PerspectiveCamera, Vector3 } from "three";
import { Koel } from "../entities/Koel.js";
import { Song } from "../sim/call.js";
import { Flight, type IControls, angleTo } from "../sim/flight.js";
import { type GameState, INITIAL_STATE } from "../state.js";
import type { ICity } from "../world/contracts.js";
import { ROOST } from "../world/layout.js";
import { createStandin } from "../world/standin.js";
import { type GameCtx, type IStage, createStage, loadStage } from "./stage.js";

const LOOK_SPEED = 0.0023;
const SNAP = 1.6;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class Play extends Scene<GameState, IPhysicsContext> {
  static override readonly initialState: GameState = INITIAL_STATE;
  #sample: Awaited<ReturnType<typeof loadStage>> | undefined;
  #stage: IStage | undefined;
  #stopFrame: (() => void) | undefined;

  override async load(ctx: GameCtx): Promise<void> {
    this.#sample = await loadStage(ctx);
  }

  override enter(ctx: GameCtx): SceneFrame<GameState, IPhysicsContext> {
    const stage = createStage(ctx, this.#sample);
    this.#stage = stage;
    const city: ICity = createStandin();
    ctx.add(city.root);
    const flight = new Flight(city);
    const koel = new Koel();
    ctx.add(koel.root);
    ctx.entities.add("bird", koel.root);
    const song = new Song();
    const camera = ctx.camera as PerspectiveCamera;
    camera.near = 0.05;
    camera.far = 1200;
    ctx.add(camera);
    let yaw = 0;
    let pitch = 0;
    const home = (): void => {
      flight.place(ROOST.x, ROOST.y, ROOST.z, ROOST.yaw, "perch");
      yaw = ROOST.yaw;
      pitch = -0.1;
    };
    home();
    stage.finish();

    // The rules run in fixed steps; the picture is drawn between the last two of them.
    const from = new Vector3(flight.x, flight.y, flight.z);
    const to = from.clone();
    const at = new Vector3();
    const eye = new Vector3();
    const back = new Vector3();
    let stepped = performance.now();
    let drawn = stepped;
    let length = 1 / 60;
    let distance = 1.3;
    let elapsed = 0;
    this.#stopFrame = ctx.beforeRender(() => {
      const now = performance.now();
      const dt = clamp((now - drawn) / 1000, 0, 0.1);
      drawn = now;
      elapsed += dt;
      at.lerpVectors(from, to, clamp((now - stepped) / 1000 / length, 0, 1));
      koel.root.position.copy(at);
      koel.update(flight, dt);
      const flying = flight.mode === "fly" || flight.mode === "tumble";
      const wish = flying ? 1.75 + flight.speed * 0.022 : 1.2;
      distance += (wish - distance) * (1 - Math.exp(-4 * dt));
      back.set(-Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
      eye.copy(at);
      eye.y += 0.3;
      // The lens stops short of walls, trunks and the ground.
      let room = distance;
      for (let d = 0.25; d <= distance; d += 0.12) {
        const x = eye.x + back.x * d;
        const y = eye.y + back.y * d;
        const z = eye.z + back.z * d;
        const blocked = y < 0.12 && z < 80 || city.boxes.some((b) => x > b.minX - 0.12 && x < b.maxX + 0.12 && y > b.minY - 0.12 && y < b.maxY + 0.12 && z > b.minZ - 0.12 && z < b.maxZ + 0.12)
          || city.pillars.some((p) => y < p.maxY && Math.hypot(x - p.x, z - p.z) < p.radius + 0.12);
        if (blocked) {
          room = Math.max(0.35, d - 0.12);
          break;
        }
      }
      camera.position.copy(eye).addScaledVector(back, room);
      camera.lookAt(eye.x - back.x, eye.y - back.y, eye.z - back.z);
      const fov = 58 + clamp(flight.speed - 9, 0, 14) * 1.3;
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-5 * dt));
      camera.updateProjectionMatrix();
      stage.focus(at);
      city.update(camera, at, elapsed, dt);
    });

    const controls: IControls = { yaw, pitch, thrust: 0, bank: 0, dive: false, flap: false };
    return (frame, dt) => {
      const { input } = frame;
      const look = input.vector("look");
      yaw -= look.x * LOOK_SPEED;
      pitch = clamp(pitch - look.y * LOOK_SPEED, -1.25, 1.1);
      const move = input.vector("move");
      Object.assign(controls, { yaw, pitch, thrust: move.y, bank: move.x, dive: input.pressed("dive"), flap: input.justPressed("flap") });
      if (input.justPressed("home")) home();
      const grounded = flight.mode === "perch" || flight.mode === "walk";
      let prompt = "";
      const near = city.perches.find((p) => Math.hypot(p.x - flight.x, p.y - flight.y, p.z - flight.z) < SNAP);
      if (grounded) {
        prompt = "Space  take off";
        if (controls.flap || input.justPressed("perch") || (flight.mode === "perch" && move.y > 0.1)) {
          flight.yaw += angleTo(flight.yaw, yaw) * 0.6;
          flight.takeOff(Math.max(0.25, pitch));
        }
      } else if (near !== undefined && flight.speed < 14) {
        prompt = "E  perch";
        if (input.justPressed("perch")) flight.place(near.x, near.y, near.z, near.yaw, "perch");
      }
      song.update(dt);
      let mark = frame.state.getState().songMark;
      if (input.justPressed("call")) {
        const result = song.press();
        if (result.kind === "note") {
          koel.sing(result.step / 7);
          mark = result.full ? "full" : result.perfect ? "perfect" : "good";
        } else if (result.kind === "crack") mark = "crack";
      }
      from.copy(to);
      flight.step(dt, controls);
      to.set(flight.x, flight.y, flight.z);
      // Perching and going home are jumps, not flights.
      if (from.distanceTo(to) > 1.7) from.copy(to);
      stepped = performance.now();
      length = dt;
      frame.state.set({
        loaded: true, phase: "play", mode: flight.mode, speed: flight.speed, height: flight.y, x: flight.x, y: flight.y, z: flight.z,
        distance: flight.distance, prompt, songStep: song.step, songPhase: song.phase, songMark: mark,
      });
    };
  }

  override exit(ctx: GameCtx): void {
    this.#stopFrame?.();
    this.#stage?.dispose();
    super.exit(ctx);
  }
}
