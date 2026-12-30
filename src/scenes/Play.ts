import { Scene, type SceneFrame, debugValue } from "@threenative/core";
import type { IPhysicsContext } from "@threenative/physics";
import { MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { Crowd, Droppings } from "../entities/Crowd.js";
import { Flocks, foodMesh } from "../entities/Flocks.js";
import { Koel } from "../entities/Koel.js";
import { type SoundName, Sounds, loadSounds } from "../entities/Sounds.js";
import { loadPeople } from "../entities/people/index.js";
import { Song } from "../sim/call.js";
import { Flight, type IControls, angleTo } from "../sim/flight.js";
import { FOOD_NAME, Pigeons } from "../sim/pigeons.js";
import { type IBirdPoint, type ITarget, Residents } from "../sim/residents.js";
import { type TaskId, Tasks } from "../sim/tasks.js";
import { type GameState, type IBubble, type INews, INITIAL_STATE } from "../state.js";
import type { ICity, IPeople } from "../world/contracts.js";
import { ROOST, SLEEPER_WINDOWS, WATER } from "../world/layout.js";
import { insideSolid } from "../world/solids.js";
import { createCity } from "../render/city/index.js";
import { type GameCtx, type IStage, createStage, loadStage } from "./stage.js";

const LOOK_SPEED = 0.0023;
const SNAP = 1.6;
const SHOUTS: Record<ITarget["kind"], readonly string[]> = {
  sleep: [
    "Wah lau eh! Six a.m. leh!",
    "SHUT UP LAH!",
    "Every morning also like that!",
    "Front desk! Got bird!",
    "Aiyo, my sleep!",
  ],
  lovers: [
    "Seriously?! NOW?!",
    "Eh bird, can you don't?",
    "Babe, ignore it... BABE!",
    "Kena disturbed by koel again...",
  ],
  quiet: [
    "Oi! Quiet lah!",
    "Siao bird!",
    "I cannot concentrate already!",
    "Who teach you sing one?!",
  ],
};
/** The man on the park bench sleeps without a bedside lamp. */
const hasLamp = (t: ITarget): boolean => SLEEPER_WINDOWS.some((w) => w.id === t.id);
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

export class Play extends Scene<GameState, IPhysicsContext> {
  static override readonly initialState: GameState = INITIAL_STATE;
  #sample: Awaited<ReturnType<typeof loadStage>> | undefined;
  #stage: IStage | undefined;
  #city: ICity | undefined;
  #people: IPeople | undefined;
  #sounds: Map<SoundName, AudioBuffer> | undefined;
  #stopFrame: (() => void) | undefined;

  override async load(ctx: GameCtx): Promise<void> {
    // The sky first: the city reads the sun it sets.
    this.#sample = await loadStage(ctx);
    [this.#city, this.#people, this.#sounds] = await Promise.all([
      createCity(ctx),
      loadPeople(ctx),
      loadSounds(ctx),
    ]);
  }

  override enter(ctx: GameCtx): SceneFrame<GameState, IPhysicsContext> {
    const city = this.#city;
    if (city === undefined || this.#people === undefined || this.#sounds === undefined)
      throw new Error("Play did not finish loading.");
    const stage = createStage(ctx, this.#sample);
    this.#stage = stage;
    const flight = new Flight(city);
    const koel = new Koel();
    ctx.add(koel.root);
    ctx.entities.add("bird", koel.root);
    const song = new Song();
    const sounds = new Sounds(ctx, this.#sounds);
    const residents = new Residents(() => ctx.random());
    const crowd = new Crowd(this.#people, residents);
    const droppings = new Droppings();
    ctx.add(crowd.root);
    ctx.add(droppings.root);
    const pigeons = new Pigeons(() => ctx.random());
    const flocks = new Flocks(pigeons);
    ctx.add(flocks.root);
    const tasks = new Tasks();
    const camera = ctx.camera as PerspectiveCamera;
    camera.near = 0.05;
    camera.far = 4000;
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
    stage.addScenery(city.root);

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
      // In a dive the lens goes in close: the lens angle opens with the speed and would shrink the bird to a dot.
      const wish = flying ? 1.75 + flight.speed * 0.022 - flight.tuck * 2.4 : 1.2;
      distance = MathUtils.damp(distance, wish, 4, dt);
      back.set(
        -Math.sin(yaw) * Math.cos(pitch),
        -Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      );
      eye.copy(at);
      eye.y += 0.3;
      // The lens stops short of walls, trunks and the ground.
      let room = distance;
      for (let d = 0.25; d <= distance; d += 0.12) {
        const x = eye.x + back.x * d;
        const y = eye.y + back.y * d;
        const z = eye.z + back.z * d;
        const blocked =
          y < (city.water?.(x, z) ? WATER.level : 0) + 0.12 || insideSolid(city, x, y, z, 0.12);
        if (blocked) {
          room = Math.max(0.35, d - 0.12);
          break;
        }
      }
      camera.position.copy(eye).addScaledVector(back, room);
      camera.lookAt(eye.x - back.x, eye.y - back.y, eye.z - back.z);
      // With nothing close, a farther near plane: 5 cm leaves far towers no depth to tell a band from its wall.
      const { x, y, z } = camera.position;
      camera.near = room > 0.9 && y > 1.5 && !insideSolid(city, x, y, z, 0.9) ? 0.4 : 0.05;
      const fov = 58 + clamp(flight.speed - 9, 0, 14) * 1.3;
      camera.fov = MathUtils.damp(camera.fov, fov, 5, dt);
      camera.updateProjectionMatrix();
      stage.focus(at);
      city.update(camera, at, elapsed, dt);
      crowd.update(dt, camera.position, at);
      flocks.update(camera.position);
    });

    // Where each open job is; the arrow points to the nearest place.
    const places: Partial<
      Record<TaskId, () => readonly { x: number; y: number; z: number; name: string }[]>
    > = {
      sleepers: () =>
        residents.targets.filter(
          (t) => t.id.startsWith("sleep-") && t.id < "sleep-5" && t.times === 0,
        ),
      kiss: () => residents.targets.filter((t) => t.kind === "lovers"),
      zen: () => residents.targets.filter((t) => t.id === "zen"),
      wedding: () => residents.targets.filter((t) => t.id === "wedding"),
      exam: () => residents.targets.filter((t) => t.id === "students"),
      phone: () => residents.targets.filter((t) => t.id === "phone-man"),
      food: () =>
        pigeons.foods
          .filter((f) => f.gone === 0)
          .map((f) => ({ x: f.x, y: 0, z: f.z, name: "Pigeons with breakfast" })),
      // Lookouts are everywhere, so they only lead the way once nobody is left to annoy.
      lookouts: () =>
        tasks.list.some((t) => !t.done && t.id !== "lookouts" && t.id in places)
          ? []
          : city.perches.flatMap((p) =>
              p.name === undefined || seen.has(p.name)
                ? []
                : [{ x: p.x, y: p.y, z: p.z, name: p.name }],
            ),
    };
    const seen = new Set<string>();
    let minutes = 0;
    let ended = false;
    let score = 0;
    let feathers = 5;
    let healing = 0;
    let poopWait = 0;
    let beatWait = 0;
    let newsId = 0;
    let news: (INews & { left: number })[] = [];
    let bubbles: { target: ITarget; text: string; left: number }[] = [];
    const say = (text: string, points: number, tone: INews["tone"]): void => {
      score = Math.max(0, score + points);
      news = [{ id: (newsId += 1), text, points, tone, left: 4.5 }, ...news].slice(0, 4);
    };
    const finish = (done: boolean): void => {
      if (!done) return;
      sounds.play("done", 0.6);
      say(tasks.finished ? "SINGAPORE IS AWAKE" : "Task done", tasks.finished ? 2000 : 300, "good");
    };
    const me: IBirdPoint = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, still: true };
    const head = new Vector3();
    const events = (): void => {
      for (const e of residents.events.splice(0)) {
        if (e.type === "snap") {
          const { target: t } = e;
          const lines = SHOUTS[t.kind];
          bubbles = [
            ...bubbles.filter((b) => b.target !== t),
            { target: t, text: lines[Math.floor(ctx.random() * lines.length)] ?? "Oi!", left: 4 },
          ];
          sounds.play("point", 0.5);
          if (hasLamp(t)) city.setLamp(t.id, true);
          say(
            t.kind === "lovers"
              ? e.romance > 0.82
                ? `Kiss ruined at the last second: ${t.name}`
                : `Mood ruined: ${t.name}`
              : t.kind === "sleep"
                ? `Awake: ${t.name}`
                : `Peace broken: ${t.name}`,
            e.points,
            "good",
          );
          if (["sleep-1", "sleep-2", "sleep-3", "sleep-4"].includes(t.id))
            finish(tasks.add("sleepers", t.id));
          if (t.kind === "lovers" && e.romance > 0.82) finish(tasks.add("kiss"));
          if (t.id === "zen") finish(tasks.add("zen"));
          if (t.id === "wedding") finish(tasks.add("wedding"));
          if (t.id === "students") finish(tasks.add("exam"));
        } else if (e.type === "throw") crowd.throwFrom(e.target, e.member);
        else if (e.type === "calm") {
          if (hasLamp(e.target)) city.setLamp(e.target.id, false);
        } else if (e.type === "dodge") {
          say("Slipper dodged", 40, "joke");
          finish(tasks.add("dodge"));
        } else if (e.type === "hit") {
          sounds.play("slap", 0.9);
          pigeons.drop();
          feathers -= 1;
          say("Slipper!", -30, "bad");
          const n = Math.hypot(e.slipper.vx, e.slipper.vz) || 1;
          flight.hit(-e.slipper.vx / n, -e.slipper.vz / n);
          if (feathers <= 0) {
            say("Out of feathers. Back to the roost.", -100, "bad");
            feathers = 5;
            home();
          }
        }
      }
    };

    const robbery = (): void => {
      for (const e of pigeons.events.splice(0)) {
        if (e.type === "steal") {
          koel.hold(foodMesh(e.food.kind));
          sounds.play("peck", 0.7);
          say(`Stole a ${FOOD_NAME[e.food.kind]}`, e.points, "good");
        } else if (e.type === "eat") {
          koel.hold(undefined);
          sounds.play("peck", 0.7);
          feathers = Math.min(5, feathers + 1);
          say(`Ate a ${FOOD_NAME[e.kind]}`, e.points, "good");
          finish(tasks.add("food"));
        } else if (e.type === "lost") {
          koel.hold(undefined);
          say(`Lost the ${FOOD_NAME[e.kind]}`, 0, "bad");
        } else {
          const b = pigeons.birds.find((p) => p.flock === e.flock);
          if (b !== undefined) sounds.at("flap-2", new Vector3(b.x, 1, b.z), 1, 6);
        }
      }
    };
    // main.html?test=1 lets tools/visit.mjs put the bird in front of somebody.
    if (debugValue("test") !== undefined)
      Object.assign(globalThis, {
        uwu: {
          flight,
          song,
          residents,
          tasks,
          pigeons,
          city,
          crowd,
          flocks,
          stage,
          renderer: ctx.renderer.raw,
          view: { set: (y: number, p: number): void => void ([yaw, pitch] = [y, p]) },
          visit: (id: string): void => {
            const t = residents.targets.find((other) => other.id === id);
            const m = t?.members[0];
            if (t === undefined || m === undefined) return;
            flight.place(
              t.x + Math.sin(m.yaw) * 2.6,
              t.y + 0.5,
              t.z + Math.cos(m.yaw) * 2.6,
              m.yaw + Math.PI,
              "perch",
            );
            yaw = m.yaw + Math.PI;
            pitch = -0.2;
          },
        },
      });
    const controls: IControls = { yaw, pitch, thrust: 0, bank: 0, dive: false, flap: false };
    return (frame, dt) => {
      const { input } = frame;
      const { phase } = frame.state.getState();
      if (phase !== "play") {
        // Title and ending: the morning goes on by itself while the camera circles the tree.
        stepped = performance.now();
        length = dt;
        from.copy(to);
        yaw += dt * 0.07;
        pitch = -0.12;
        residents.update(dt, me);
        residents.events.length = 0;
        pigeons.update(dt, me);
        frame.state.set({ loaded: true });
        return;
      }
      minutes += dt / 60;
      const look = input.vector("look");
      yaw -= look.x * LOOK_SPEED;
      pitch = clamp(pitch - look.y * LOOK_SPEED, -1.25, 1.1);
      const move = input.vector("move");
      Object.assign(controls, {
        yaw,
        pitch,
        thrust: move.y,
        bank: move.x,
        dive: input.pressed("dive"),
        flap: input.justPressed("flap"),
      });
      if (input.justPressed("home")) home();
      const grounded = flight.mode === "perch" || flight.mode === "walk";
      let prompt = "";
      const near = city.perches.find(
        (p) => Math.hypot(p.x - flight.x, p.y - flight.y, p.z - flight.z) < SNAP,
      );
      if (grounded) {
        prompt = "Space  take off";
        // However he got there: E, or braking down onto it.
        if (near?.name !== undefined && !seen.has(near.name)) {
          seen.add(near.name);
          say(`Lookout: ${near.name}`, 60, "good");
          finish(tasks.add("lookouts", near.name));
        }
        if (
          controls.flap ||
          input.justPressed("perch") ||
          (flight.mode === "perch" && move.y > 0.1)
        ) {
          flight.yaw += angleTo(flight.yaw, yaw) * 0.6;
          flight.takeOff(Math.max(0.25, pitch));
        }
      } else if (near !== undefined && flight.speed < 14) {
        prompt = "E  perch";
        if (input.justPressed("perch")) {
          flight.place(near.x, near.y, near.z, near.yaw, "perch");
        }
      }
      song.update(dt);
      let mark = frame.state.getState().songMark;
      if (input.justPressed("call")) {
        const result = song.press();
        if (result.kind === "note") {
          koel.sing(result.step / 7);
          mark = result.full ? "full" : result.perfect ? "perfect" : "good";
          sounds.play(result.full ? "koel-full" : (`koel-${result.step}` as SoundName), 0.75);
          residents.noise(flight.x, flight.y, flight.z, result.reach, result.power);
          if (result.step >= 4) pigeons.scare(flight.x, flight.z, 6);
          if (result.full) {
            say("FULL UWU", 100, "good");
            finish(tasks.add("full"));
          }
        } else if (result.kind === "crack") {
          mark = "crack";
          sounds.play("crack", 0.5);
        }
      }
      from.copy(to);
      flight.step(dt, controls);
      to.set(flight.x, flight.y, flight.z);
      // Perching and going home are jumps, not flights.
      if (from.distanceTo(to) > 1.7) from.copy(to);
      stepped = performance.now();
      length = dt;
      const still = flight.mode === "perch" || flight.mode === "walk";
      Object.assign(me, {
        x: flight.x,
        y: flight.y,
        z: flight.z,
        vx: still ? 0 : flight.vx,
        vy: still ? 0 : flight.vy,
        vz: still ? 0 : flight.vz,
        still,
      });
      poopWait -= dt;
      if (input.justPressed("poop") && poopWait <= 0) {
        poopWait = 0.9;
        droppings.drop(me.x, me.y, me.z, me.vx, Math.min(0, me.vy), me.vz);
      }
      droppings.step(
        dt,
        (x, y, z) => flight.floorAt(x, y, z),
        (x, y, z) => {
          const victim = crowd.under(x, y, z, 0.45);
          if (victim === undefined) return false;
          say(`Direct hit: ${victim.name}`, 120, "joke");
          residents.offend(victim.id);
          if (victim.id === "phone-man") finish(tasks.add("phone"));
          return true;
        },
        (where) => sounds.at("splat", where.clone(), 0.8, 3),
      );
      if (input.justPressed("grab")) pigeons.grab(me);
      if (input.justPressed("mock")) {
        koel.sing(0.3);
        sounds.play("hen", 0.7);
        const laugh = residents.mock(me.x, me.y, me.z);
        if (laugh !== undefined) {
          say(`Laughed at: ${laugh.target.name}`, laugh.points, "joke");
          finish(tasks.add("mock"));
        }
      }
      residents.update(dt, me);
      pigeons.update(dt, me);
      robbery();
      const snack = pigeons.reach(me);
      if (snack !== undefined) prompt = `F  steal the ${FOOD_NAME[snack.kind]}`;
      else if (pigeons.carrying !== undefined)
        prompt = still ? "Eating..." : "Get away and perch to eat";
      crowd.step(dt, me, (hand) => sounds.at("whoosh", hand.clone(), 0.8, 4));
      events();
      // A rest on a perch mends one feather at a time.
      healing = flight.mode === "perch" && feathers < 5 ? healing + dt : 0;
      if (healing > 5) {
        healing = 0;
        feathers += 1;
      }
      beatWait -= dt * (flight.speed < 5 ? 1.6 : 1);
      if (flight.mode === "fly" && flight.effort > 0.35 && beatWait <= 0) {
        beatWait = 0.21;
        sounds.play(
          (["flap-1", "flap-2", "flap-3"] as const)[Math.floor(ctx.random() * 3)] ?? "flap-1",
          0.16 + flight.effort * 0.16,
        );
      }
      sounds.wind(still ? 0 : clamp((flight.speed - 5) / 22, 0, 1) ** 1.4 * 0.7);
      for (const n of news) n.left -= dt;
      news = news.filter((n) => n.left > 0);
      for (const b of bubbles) b.left -= dt;
      bubbles = bubbles.filter((b) => b.left > 0);
      const shown: IBubble[] = [];
      for (const b of bubbles) {
        crowd.head(b.target, head);
        head.y += 0.25;
        const d = head.distanceTo(camera.position);
        head.project(camera);
        if (head.z < 1 && Math.abs(head.x) < 1.1 && Math.abs(head.y) < 1.1 && d < 60)
          shown.push({
            id: b.target.id,
            text: b.text,
            x: (head.x + 1) / 2,
            y: (1 - head.y) / 2,
            size: clamp(9 / d, 0.75, 1.5),
            angry: true,
          });
      }
      let guide:
        | { name: string; d: number; angle: number; side: "" | "above" | "below" }
        | undefined;
      for (const task of tasks.list) {
        if (task.done) continue;
        for (const p of places[task.id as TaskId]?.() ?? []) {
          const flat = Math.hypot(p.x - me.x, p.z - me.z);
          const d = Math.hypot(flat, p.y - me.y);
          if (guide === undefined || d < guide.d)
            guide = {
              name: p.name,
              d,
              side: flat > Math.abs(p.y - me.y) ? "" : p.y < me.y ? "below" : "above",
              angle: -angleTo(yaw, Math.atan2(p.x - me.x, p.z - me.z)),
            };
        }
      }
      const over = tasks.finished && !ended;
      if (over) ended = true;
      const focus = residents.nearest(me.x, me.y, me.z, yaw);
      frame.state.set({
        loaded: true,
        phase: over ? "ending" : "play",
        minutes,
        lookouts: seen.size,
        guideName: guide?.name ?? "",
        guideDistance: guide?.d ?? -1,
        guideAngle: guide?.angle ?? 0,
        guideSide: guide?.side ?? "",
        mode: flight.mode,
        speed: flight.speed,
        height: flight.y,
        x: flight.x,
        y: flight.y,
        z: flight.z,
        distance: flight.distance,
        prompt,
        songStep: song.step,
        songPhase: song.phase,
        songMark: mark,
        carrying: pigeons.carrying ?? "",
        score,
        feathers,
        awake: Math.round(tasks.share * 100),
        tasks: tasks.list.map((t) => ({ ...t })),
        news: news.map(({ left: _, ...n }) => n),
        bubbles: shown,
        meterName: focus?.name ?? "",
        meter: focus?.meter ?? -1,
        meterHot: focus?.kind === "lovers",
      });
    };
  }

  override exit(ctx: GameCtx): void {
    this.#stopFrame?.();
    this.#stage?.dispose();
    super.exit(ctx);
  }
}
