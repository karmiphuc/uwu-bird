import { CameraShake, Scene, type SceneFrame, debugValue } from "@threenative/core";
import type { IPhysicsContext } from "@threenative/physics";
import { MathUtils, type PerspectiveCamera, Vector3 } from "three";
import { Crowd, Droppings } from "../entities/Crowd.js";
import { CrowsNest, koelEgg } from "../entities/Crows.js";
import { Effects } from "../entities/Effects.js";
import { Flocks, foodMesh } from "../entities/Flocks.js";
import { Koel } from "../entities/Koel.js";
import { type SoundName, Sounds, loadSounds } from "../entities/Sounds.js";
import { loadPeople } from "../entities/people/index.js";
import { Song } from "../sim/call.js";
import { CHAIN, Chain, type Prank } from "../sim/chain.js";
import { Crows } from "../sim/crows.js";
import { Flight, type IControls, angleTo } from "../sim/flight.js";
import { FOOD_NAME, Pigeons } from "../sim/pigeons.js";
import { type IBirdPoint, type ITarget, Residents } from "../sim/residents.js";
import { BirdLog } from "../sim/log.js";
import { type TaskId, Tasks } from "../sim/tasks.js";
import { Tricks } from "../sim/tricks.js";
import {
  type GameState,
  type IBubble,
  type IMoment,
  type INews,
  INITIAL_STATE,
  type Round,
} from "../state.js";
import type { ICity, IPeople, IPerch } from "../world/contracts.js";
import { BRIDGES } from "../world/land.js";
import { CROW_NEST, MERLION, ROOST, SLEEPER_WINDOWS, WATER } from "../world/layout.js";
import { insideSolid, solidsNear } from "../world/solids.js";
import { createCity } from "../render/city/index.js";
import { type GameCtx, type IStage, createStage, loadStage } from "./stage.js";

const LOOK_SPEED = 0.0023;
/** A and D turn the view, and the bird with it, this many radians a second. */
const TURN = 1.7;
/** Share of the bird's lean that the picture takes on. */
const BANK = 0.16;
const SNAP = 1.6;
/** From the air E reaches a perch this far away. */
const SNAP_AIR = 3.4;
/** With the egg in the bill he finds the nest among the leaves from here. */
const SNAP_NEST = 4.5;
/**
 * Where the lens goes when a wall is at the sitting bird's back: turned and tipped off the look, the nearest
 * that has room. The steep lift for a wall close behind is seen elsewhere (OpenGothic, camera.cpp:843), the
 * places round him and the numbers are our own.
 */
const ASIDE = [
  [0, 0],
  [0, -0.45],
  [0.6, -0.1],
  [-0.6, -0.1],
  [0.6, -0.5],
  [-0.6, -0.5],
  [0, -0.9],
  [1.2, -0.2],
  [-1.2, -0.2],
  [1.9, -0.25],
  [-1.9, -0.25],
  [2.6, -0.3],
  [-2.6, -0.3],
] as const;
/** Seconds of a rampage. */
const RAMPAGE = 180;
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
/** What a passer-by says under a direct hit. */
const SPLAT = [
  "Aiyo! My hair!",
  "New shirt leh!",
  "Which bird?! WHICH BIRD?!",
  "Wah, so lucky ah me.",
  "I just washed!",
] as const;
/** Where the mate waits with the egg: a low bough of a frangipani by the river, a short flight from the crows. */
const MATE = { x: -117.8, y: 2, z: -205.4 } as const;
/** The man on the park bench sleeps without a bedside lamp. */
const hasLamp = (t: ITarget): boolean => SLEEPER_WINDOWS.some((w) => w.id === t.id);
/**
 * The title's picture: the lens glides over the bay from `from` to `to` and back, on the lit city behind the
 * Merlion. When the game starts it swoops down past `over` to the bird.
 */
const AERIAL = {
  from: new Vector3(48, 11, -92),
  to: new Vector3(104, 17, -66),
  look: new Vector3(-46, 25, 40),
  over: new Vector3(16, 9, -12),
  /** Seconds there and back, and seconds of the swoop. */
  glide: 90,
  swoop: 2.6,
};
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
    const seat = city.perches.reduce((a, b) =>
      Math.hypot(a.x - MATE.x, a.y - MATE.y, a.z - MATE.z) <=
      Math.hypot(b.x - MATE.x, b.y - MATE.y, b.z - MATE.z)
        ? a
        : b,
    );
    const crows = new Crows(seat);
    const nest = new CrowsNest(crows, seat.yaw);
    ctx.add(nest.root);
    const effects = new Effects(() => ctx.random());
    ctx.add(effects.root);
    /** The trailer's own camera, for `tools/film.mjs`. */
    const film: { lens?: (camera: PerspectiveCamera) => void } = {};
    /** A held breath: the world runs slow for some real seconds, and the lens leans in. */
    let slowed = 0;
    let lean = 0;
    const slow = (pace: number, seconds: number, zoom = 0): void => {
      if (ctx.state.getState().calm) return;
      ctx.timeScale = pace;
      slowed = seconds;
      lean = zoom;
    };
    const tasks = new Tasks();
    const chain = new Chain();
    const tricks = new Tricks(city, BRIDGES);
    const shake = new CameraShake({
      amplitude: new Vector3(0.03, 0.05, 0),
      rotationAmplitude: new Vector3(0, 0, 0.025),
      frequency: 7,
      decay: 7,
      curve: Math.sin,
    });
    const camera = ctx.camera as PerspectiveCamera;
    camera.near = 0.05;
    camera.far = 4000;
    ctx.add(camera);
    let yaw = 0;
    let pitch = 0;
    const home = (): void => {
      flight.place(ROOST.x, ROOST.y, ROOST.z, ROOST.yaw, "perch");
      // Along the branch: the Merlion, the bay and the Esplanade in the first sun.
      yaw = 2.35;
      pitch = -0.06;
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
    let above = 0.3;
    let beside = 0;
    let turn = 0;
    let tip = 0;
    let bank = 0;
    /** Somebody shouts behind him: the lens looks round at them for a moment. The mouse takes it back. */
    let glance: { at: Vector3; left: number } | undefined;
    /** A perch jumped to: what is left of the way there, for the eye only. */
    const slip = new Vector3();
    /** 1 over the bay, 0 behind the bird. */
    let away = 1;
    const sky = new Vector3();
    const gaze = new Vector3();
    const close = new Vector3();
    let elapsed = 0;
    let glided = 0;
    this.#stopFrame = ctx.beforeRender(() => {
      const now = performance.now();
      const dt = clamp((now - drawn) / 1000, 0, 0.1);
      drawn = now;
      elapsed += dt;
      // Behind the curtain the lens waits by the bird: it lifts when every shadow map is drawn, and the maps
      // round him are not drawn for a lens that looks elsewhere. It took ten seconds longer.
      const open = ctx.startup.phase === "ready";
      if (open) glided += dt;
      if (slowed > 0 && (slowed -= dt) <= 0) {
        ctx.timeScale = 1;
        lean = 0;
      }
      at.lerpVectors(from, to, clamp((now - stepped) / 1000 / length, 0, 1));
      slip.multiplyScalar(Math.exp(-11 * dt));
      at.add(slip);
      koel.root.position.copy(at);
      koel.update(flight, dt);
      const flying = flight.mode === "fly" || flight.mode === "tumble";
      // In a dive the lens goes in close: the lens angle opens with the speed and would shrink the bird to a dot.
      const wish = flying ? 1.14 + flight.speed * 0.013 - flight.tuck * 1.1 : 1.1;
      distance = MathUtils.damp(distance, wish, 4, dt);
      eye.copy(at);
      // Seen a little from above in the air: from straight behind, wings are two thin lines.
      above = MathUtils.damp(above, flying ? 0.4 : 0.3, 4, dt);
      eye.y += above;
      const aim = (side: number, up: number): void => {
        const [a, b] = [yaw + side, clamp(pitch + up, -1.25, 1.1)];
        back.set(-Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b));
      };
      // The lens stops short of walls, trunks and the ground.
      const free = (): number => {
        for (let d = 0.25; d <= distance; d += 0.12) {
          const x = eye.x + back.x * d;
          const y = eye.y + back.y * d;
          const z = eye.z + back.z * d;
          if (y < (city.water?.(x, z) ? WATER.level : 0) + 0.12 || insideSolid(city, x, y, z, 0.12))
            return Math.max(0.35, d - 0.12);
        }
        return distance;
      };
      if (glance !== undefined && (flying || (glance.left -= dt) <= 0)) glance = undefined;
      let [side, up] = [0, 0];
      if (glance !== undefined) {
        const [dx, dy, dz] = [glance.at.x - eye.x, glance.at.y - eye.y, glance.at.z - eye.z];
        side = angleTo(yaw, Math.atan2(dx, dz));
        up = Math.atan2(dy, Math.hypot(dx, dz)) - pitch;
      }
      if (!flying) {
        let best = 0;
        const [s0, u0] = [side, up];
        for (const [s, u] of ASIDE) {
          aim(s0 + s, u0 + u);
          const space = free();
          if (space > best + 0.05) [best, side, up] = [space, s0 + s, u0 + u];
          if (space > 0.95) break;
        }
      }
      turn = MathUtils.damp(turn, side, 5, dt);
      tip = MathUtils.damp(tip, up, 5, dt);
      aim(turn, tip);
      // Sitting down he moves out of the middle, so that whoever he looks at can be seen past him.
      const shift = 0.42;
      const [sx, sz] = [-Math.cos(yaw + turn), Math.sin(yaw + turn)];
      const clear =
        !flying &&
        !insideSolid(city, at.x + sx * shift, eye.y, at.z + sz * shift, 0.15) &&
        !insideSolid(city, at.x + sx * shift * 0.5, eye.y, at.z + sz * shift * 0.5, 0.15);
      beside = MathUtils.damp(beside, clear ? shift : 0, 5, dt);
      eye.x += sx * beside;
      eye.z += sz * beside;
      const room = free();
      camera.position.copy(eye).addScaledVector(back, room);
      camera.lookAt(eye.x - back.x, eye.y - back.y, eye.z - back.z);
      camera.rotateX((0.3 - above) * 0.55);
      const { calm, phase } = ctx.state.getState();
      // The horizon leans into the turn with him.
      bank = MathUtils.damp(bank, flying && !calm ? flight.roll * BANK : 0, 5, dt);
      camera.rotateZ(bank);
      const playing = phase === "play";
      away = calm ? Number(!playing) : clamp(away + (playing ? -dt : dt) / AERIAL.swoop, 0, 1);
      if (away > 0 && open) {
        const far = MathUtils.smootherstep(away, 0, 1);
        const wave = calm ? 0.5 : 0.5 - Math.cos((glided / AERIAL.glide) * Math.PI * 2) * 0.5;
        sky.lerpVectors(AERIAL.from, AERIAL.to, wave);
        close.copy(camera.position);
        gaze
          .copy(eye)
          .addScaledVector(back, -4)
          .lerp(AERIAL.look, far ** 1.5);
        // A curve through a point beside the tree, so that the lens comes round and never through it.
        const bend = eye.add(AERIAL.over);
        camera.position
          .copy(close)
          .multiplyScalar((1 - far) ** 2)
          .addScaledVector(bend, 2 * far * (1 - far))
          .addScaledVector(sky, far ** 2);
        camera.lookAt(gaze);
      }
      const jolt = shake.update(dt);
      camera.position.add(jolt.position);
      camera.rotateZ(jolt.rotation.z);
      // With nothing close, a farther near plane: 5 cm leaves far towers no depth to tell a band from its wall.
      const { x, y, z } = camera.position;
      camera.near = room > 0.9 && y > 1.5 && !insideSolid(city, x, y, z, 0.9) ? 0.4 : 0.05;
      const fov = 58 + clamp(flight.speed - 9, 0, 14) * 1.3 - lean;
      camera.fov = MathUtils.damp(camera.fov, fov, lean > 0 ? 12 : 5, dt);
      camera.updateProjectionMatrix();
      film.lens?.(camera);
      stage.focus(at);
      droppings.aim(
        at,
        flight,
        (x, y, z) => flight.floorAt(x, y, z),
        (x, z) => (playing && city.water?.(x, z) !== true ? crowdAt(x, z) : Infinity),
      );
      city.update(camera, at, elapsed, dt);
      crowd.update(dt, camera.position, at);
      flocks.update(camera.position);
      effects.update(
        dt * ctx.timeScale,
        camera,
        koel.root,
        flying ? clamp((flight.speed - 13) / 10, 0, 1) : 0,
      );
      nest.update(camera.position, clamp((now - stepped) / 1000, 0, length), dt);
    });

    /** Metres along the ground to the nearest person who can be hit. Passers-by stand as thin pillars. */
    const crowdAt = (x: number, z: number): number =>
      Math.min(
        ...solidsNear(city, x, z)
          .pillars.filter((p) => p.radius === 0.2)
          .map((p) => Math.hypot(p.x - x, p.z - z)),
        ...residents.targets.flatMap((t) => t.members.map((m) => Math.hypot(m.x - x, m.z - z))),
      );

    // Where each open job is; the arrow points to the nearest place.
    const places: Partial<
      Record<TaskId, () => readonly { x: number; y: number; z: number; name: string }[]>
    > = {
      sleepers: () =>
        residents.targets.filter(
          (t) => t.id.startsWith("sleep-") && t.id < "sleep-5" && !tasks.has("sleepers", t.id),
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
      egg: () =>
        crows.egg === "mate"
          ? [{ ...crows.mate, name: "Your mate, with an egg" }]
          : crows.egg === "bill"
            ? [
                {
                  ...CROW_NEST,
                  name: `The crows' nest, ${crows.birds[0]?.mode === "home" ? "guarded" : "empty now"}`,
                },
              ]
            : [],
      // Lookouts are everywhere, so they only lead the way once nobody is left to annoy.
      lookouts: () =>
        pick !== "lookouts" &&
        tasks.list.some((t) => !t.done && t.id !== "lookouts" && t.id in places)
          ? []
          : city.perches.flatMap((p) =>
              p.name === undefined || seen.has(p.name)
                ? []
                : [{ x: p.x, y: p.y, z: p.z, name: p.name }],
            ),
    };
    // A rampage leads to whoever has not been annoyed yet.
    const victims = (): readonly { x: number; y: number; z: number; name: string }[] => {
      const fresh = [...residents.targets.filter((t) => t.times === 0), ...(places.egg?.() ?? [])];
      return fresh.length > 0 ? fresh : (places.food?.() ?? []);
    };
    let seen = new Set<string>();
    /** The job the player chose with G; none follows the nearest. */
    let pick: TaskId | undefined;
    /** Where he flies on to while the player looks round. */
    let held: { yaw: number; pitch: number } | undefined;
    let round: Round = "list";
    let playing = false;
    let timeLeft = 0;
    /** The list's points and lookouts, put aside during a rampage. */
    let aside: { score: number; seen: Set<string> } | undefined;
    /** Pranks done at least once: their lessons are over. */
    const knows = new Set<Prank>();
    let minutes = 0;
    let ended = false;
    let score = 0;
    let feathers = 5;
    let healing = 0;
    let poopWait = 0;
    let beatWait = 0;
    let flashes = 0;
    let sighs = 0;
    let listed = false;
    let newsId = 0;
    let news: (INews & { left: number })[] = [];
    let bubbles: { id: string; text: string; left: number; head(out: Vector3): void }[] = [];
    const shout = (id: string, lines: readonly string[], head: (out: Vector3) => void): void => {
      const text = lines[Math.floor(ctx.random() * lines.length)] ?? "Oi!";
      bubbles = [...bubbles.filter((b) => b.id !== id), { id, text, left: 4, head }];
    };
    /** A place's spot in the picture, 0..1 both ways, or none behind the lens. */
    const inView = (p: Vector3, up: number): { x: number; y: number } | undefined => {
      p.y += up;
      p.project(camera);
      return p.z > 1 ? undefined : { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
    };
    /** Nothing solid between the bird and somebody not too far off. */
    const inSight = (t: ITarget): boolean => {
      const far = Math.hypot(t.x - me.x, t.y - me.y, t.z - me.z);
      crowd.head(t, head);
      for (let k = 0.3; k < far - 0.6; k += 0.3) {
        const [a, b] = [k / far, 1 - k / far];
        const y = head.y * a + (me.y + 0.3) * b;
        if (insideSolid(city, head.x * a + me.x * b, y, head.z * a + me.z * b, 0)) return false;
      }
      return far < 25;
    };
    const diary = new BirdLog();
    let moments: (IMoment & { left: number })[] = [];
    let saveIn = 0;
    let km = 0;
    /** Log and list as they are now; a rampage leaves the list alone. */
    const saved = (): string =>
      JSON.stringify({
        minutes: Math.round(minutes * 10) / 10,
        score: aside?.score ?? score,
        seen: [...(aside?.seen ?? seen)],
        stats: diary.stats,
        tasks: tasks.saved,
      });
    /** The last visit's, from the player's own computer. */
    const restore = (text: string): void => {
      let old: Record<string, unknown> = {};
      try {
        old = Object(JSON.parse(text)) as typeof old;
      } catch {
        // Spoilt or cut short: a new log.
      }
      diary.load(old.stats);
      tasks.load(old.tasks);
      score = Number(old.score) || 0;
      minutes = Number(old.minutes) || 0;
      seen = new Set(Array.isArray(old.seen) ? old.seen.map(String) : []);
      ended = tasks.finished;
    };
    const proud = (kind: IMoment["kind"], title: string, text: string, sticker = ""): void => {
      moments.push({ id: (newsId += 1), kind, left: 3.4, sticker, text, title });
    };
    const say = (text: string, points: number, tone: INews["tone"]): void => {
      score = Math.max(0, score + points);
      if (points > 0) diary.add("points", points);
      // The same again adds up in one line.
      const bare = (line: string): string => line.replace(/ ×\d+$/, "");
      const again = news.find((n) => bare(n.text) === bare(text));
      const line = {
        id: (newsId += 1),
        text,
        points: points + (again?.points ?? 0),
        tone,
        left: 4.5,
      };
      news = [line, ...news.filter((n) => n !== again)].slice(0, 4);
    };
    const prank = (kind: Prank, text: string, points: number, tone: INews["tone"]): void => {
      const worth = chain.add(kind, points);
      knows.add(kind);
      diary.add(kind);
      diary.most("chain", chain.times);
      // Each step of the chain rings higher.
      sounds.play("point", 0.5, (chain.times - 1) * 150);
      say(chain.times > 1 ? `${text} ×${chain.times}` : text, worth, tone);
    };
    const job = (id: TaskId, key?: string): void => {
      if (round !== "list" || !tasks.add(id, key)) return;
      const what = tasks.list.find((t) => t.id === id)?.text ?? "";
      if (tasks.finished) say("SINGAPORE IS AWAKE", 2000, "good");
      else say("Job done", 300, "good");
      proud(
        "job",
        what,
        `${tasks.list.filter((t) => t.done).length} of ${tasks.list.length} jobs done`,
      );
    };
    /** Hit from above this very moment: they shout about that, not about the song. */
    const soiled = new Set<string>();
    const me: IBirdPoint = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, still: true };
    const head = new Vector3();
    /** A slipper or a beak: a feather gone, the chain broken, and a tumble along (dx, dz). */
    const struck = (what: string, dx: number, dz: number): void => {
      pigeons.drop();
      effects.burst("feather", me, 16, 0.085, 2.4, { x: dx * 0.15, y: 1, z: dz * 0.15 });
      slow(0.12, 0.11);
      feathers -= 1;
      shake.trigger();
      const lost = chain.stop();
      say(lost > 1 ? `${what}! Chain of ×${lost} broken` : `${what}!`, -30, "bad");
      const n = Math.hypot(dx, dz) || 1;
      flight.hit(dx / n, dz / n);
      if (feathers > 0) return;
      say("Out of feathers. Back to the roost.", -100, "bad");
      feathers = 5;
      if (crows.egg === "bill") {
        crows.lose();
        koel.hold(undefined);
        say("Your mate has the egg again", 0, "bad");
      }
      home();
    };
    const events = (): void => {
      for (const e of residents.events.splice(0)) {
        if (e.type === "snap") {
          const { target: t } = e;
          const lines = soiled.delete(t.id) ? SPLAT : SHOUTS[t.kind];
          shout(t.id, lines, (out) => crowd.head(t, out));
          const spot = inView(crowd.head(t, head), 0);
          const seenNow = spot !== undefined && Math.abs(spot.x - 0.5) < 0.42;
          if (me.still && !seenNow && !ctx.state.getState().calm && inSight(t))
            glance ??= { at: crowd.head(t, new Vector3()), left: 2.4 };
          if (hasLamp(t)) city.setLamp(t.id, true);
          if (e.by !== undefined) prank("domino", `Domino: ${t.name}`, e.points, "joke");
          else if (t.kind === "lovers") {
            effects.burst("heart", { x: t.x, y: t.y + 1.3, z: t.z }, 9, 0.16, 2.4);
            if (e.romance > 0.82) slow(0.25, 0.8, 16);
            prank(
              "love",
              `${e.romance > 0.82 ? "Kiss ruined at the last second" : "Mood ruined"}: ${t.name}`,
              e.points,
              "good",
            );
          } else if (t.kind === "sleep") prank("wake", `Awake: ${t.name}`, e.points, "good");
          else prank("peace", `Peace broken: ${t.name}`, e.points, "good");
          if (["sleep-1", "sleep-2", "sleep-3", "sleep-4"].includes(t.id)) job("sleepers", t.id);
          if (t.kind === "lovers" && e.romance > 0.82) job("kiss");
          if (t.id === "zen") job("zen");
          if (t.id === "wedding") job("wedding");
          if (t.id === "students") job("exam");
        } else if (e.type === "throw") crowd.throwFrom(e.target, e.member);
        else if (e.type === "calm") {
          if (hasLamp(e.target)) city.setLamp(e.target.id, false);
        } else if (e.type === "dodge") {
          prank("dodge", "Slipper dodged", 40, "joke");
          job("dodge");
        } else if (e.type === "hit") {
          sounds.play("slap", 0.9);
          struck("Slipper", -e.slipper.vx, -e.slipper.vz);
        }
      }
    };

    const robbery = (): void => {
      for (const e of pigeons.events.splice(0)) {
        if (e.type === "steal") {
          koel.hold(foodMesh(e.food.kind));
          sounds.play("peck", 0.7);
          prank("steal", `Stole a ${FOOD_NAME[e.food.kind]}`, e.points, "good");
        } else if (e.type === "eat") {
          koel.hold(undefined);
          sounds.play("peck", 0.7);
          feathers = Math.min(5, feathers + 1);
          prank("eat", `Ate a ${FOOD_NAME[e.kind]}`, e.points, "good");
          job("food");
        } else if (e.type === "lost") {
          koel.hold(undefined);
          say(`Lost the ${FOOD_NAME[e.kind]}`, 0, "bad");
        } else {
          const b = pigeons.birds.find((p) => p.flock === e.flock);
          if (b !== undefined) sounds.at("flap-2", new Vector3(b.x, 1, b.z), 1, 6);
        }
      }
    };
    const nestEvents = (): void => {
      for (const e of crows.events.splice(0)) {
        if (e.type === "alarm" || e.type === "caw") {
          const c = e.type === "caw" ? e.crow : crows.birds[0];
          if (c === undefined) continue;
          nest.caw(c);
          sounds.at("caw", new Vector3(c.x, c.y, c.z), 1, 9);
          shout("crow", ["KAAAK!", "KAAK! KAAK!"], (out) => out.set(c.x, c.y, c.z));
        } else if (e.type === "peck") {
          nest.caw(e.crow);
          sounds.play("peck", 0.9);
          struck("Pecked", e.crow.vx, e.crow.vz);
        } else if (e.type === "dodge") prank("dodge", "Crow dodged", 40, "joke");
        else if (e.type === "giveup") prank("dodge", "The crows gave up", 80, "joke");
        else if (e.type === "taken") {
          koel.hold(koelEgg());
          say("Now into the crows' nest with it", 0, "good");
        } else {
          koel.hold(undefined);
          effects.burst("heart", CROW_NEST, 10, 0.1, 1.6, { x: 0, y: 1, z: 0 });
          slow(0.3, 0.9, 12);
          sounds.play("hen", 0.7);
          prank("egg", "The crows will raise your chick", 600, "good");
          job("egg");
        }
      }
    };
    // main.html?test=1 lets tools/film.mjs take the lens, and tools/visit.mjs put the bird in front of somebody.
    if (debugValue("test") !== undefined)
      Object.assign(globalThis, {
        uwu: {
          flight,
          song,
          residents,
          tasks,
          pigeons,
          crows,
          city,
          crowd,
          flocks,
          droppings,
          camera,
          led: (): string => ctx.state.getState().guideJob,
          stage,
          renderer: ctx.renderer.raw,
          aerial: AERIAL,
          film,
          sounds,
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
    /** Everybody calm, nothing in the bill, no points, back on the branch. */
    const fresh = (): void => {
      score = 0;
      feathers = 5;
      chain.stop();
      chain.best = 0;
      song.stop();
      pigeons.drop();
      pigeons.events.length = 0;
      koel.hold(undefined);
      ctx.timeScale = 1;
      slowed = lean = 0;
      residents.reset();
      crows.reset();
      for (const w of SLEEPER_WINDOWS) city.setLamp(w.id, false);
      news = [];
      moments = [];
      bubbles = [];
      home();
    };
    const begin = (next: Round): void => {
      if (next === "rampage") {
        aside ??= { score, seen };
        fresh();
        // His own tree is no discovery.
        seen = new Set(
          city.perches.flatMap((p) =>
            p.name !== undefined && Math.hypot(p.x - ROOST.x, p.z - ROOST.z) < SNAP ? [p.name] : [],
          ),
        );
        timeLeft = RAMPAGE;
      } else if (aside !== undefined) {
        ({ score, seen } = aside);
        aside = undefined;
      }
      round = next;
    };
    /** Seconds these two lessons are still shown; whoever holds the key has soon learnt it. */
    const drill = { dive: 10, hover: 14 };
    /** One lesson at a time, only where it can be tried at once. */
    const lesson = (focus: ITarget | undefined, still: boolean): string => {
      if (still && flight.distance < 3)
        return "Space to take off, then hold W and steer with the mouse";
      const nestAt = Math.hypot(CROW_NEST.x - me.x, CROW_NEST.y - me.y, CROW_NEST.z - me.z);
      if (crows.laying > 0) return "";
      if (crows.hunting)
        return still ? "Crows! Space to get away" : "Keep moving! Shift to dive and lose the crows";
      if (crows.egg === "bill" && nestAt < 60)
        return crows.birds[0]?.mode === "home"
          ? "The crows guard their nest. Go close to lure them out, then lose them"
          : "The nest is empty! Land on it and sit still";
      if (chain.times === 2 && knows.size < 4)
        return "Different pranks in a row multiply your points";
      if (!still && flight.distance > 60 && drill.hover > 0) {
        drill.hover -= 1 / 60;
        return "Hold S to hover on the spot. Look down to sink";
      }
      if (!still && flight.distance > 200 && me.y > 22 && drill.dive > 0) {
        drill.dive -= 1 / 60;
        return "Hold Shift to dive, W to carry the speed on";
      }
      // The crowd round the Merlion is right under his tree.
      const crowded = Math.hypot(me.x - MERLION.x, me.z - MERLION.z) < 45 && me.y < 16;
      if (!still && crowded && !knows.has("poop")) return "X to poop on somebody's head";
      if (focus === undefined) return "";
      const d = Math.hypot(focus.x - me.x, focus.y - me.y, focus.z - me.z);
      if (focus.mood === "angry") {
        if (still && focus.throws && !knows.has("dodge"))
          return "Slippers! Take off and keep moving";
        return d < 12 && !focus.mocked && !knows.has("laugh") ? "Q to laugh at them" : "";
      }
      const flat = Math.hypot(focus.x - me.x, focus.z - me.z);
      if (!still && !knows.has("poop") && flat < 5 && me.y > focus.y + 1.5)
        return "X over a head to poop on it";
      if (d > 13 || focus.mood === "startled") return "";
      if (focus.kind === "lovers") {
        if (knows.has("love")) return "";
        return focus.meter > 0.82
          ? "Now! Click to sing"
          : "Wait for the romance to fill up, then sing";
      }
      if (knows.has("wake") || knows.has("peace")) return "";
      if (song.step > 0) return "Click again when the bar is in the green";
      return !still && flight.speed > 5
        ? "Hold S to hover here, then Click to sing"
        : "Click to sing";
    };
    const controls: IControls = { yaw, pitch, thrust: 0, bank: 0, dive: false, flap: false };
    return (frame, dt) => {
      const { input } = frame;
      const { phase, round: wanted } = frame.state.getState();
      const { restored } = frame.state.getState();
      if (restored !== "") {
        if (!playing) restore(restored);
        frame.state.set({
          awake: Math.round(tasks.share * 100),
          restored: "",
          score,
          stats: diary.stats,
          tasks: tasks.list.map((t) => ({ ...t })),
        });
      }
      if (phase !== "play") {
        if (playing && phase === "title") {
          // "Start again" was asked for in the middle of a game.
          fresh();
          tasks.reset();
          pick = undefined;
          seen = new Set();
          aside = undefined;
          minutes = flight.distance = 0;
          ended = false;
          frame.state.set({ save: saved() });
        }
        playing = false;
        // Title and ending: the morning goes on by itself under the gliding camera.
        stepped = performance.now();
        length = dt / ctx.timeScale;
        to.set(flight.x, flight.y, flight.z);
        from.copy(to);
        residents.update(dt, me);
        residents.events.length = 0;
        pigeons.update(dt, me);
        frame.state.set({ loaded: true });
        return;
      }
      if (!playing) begin(wanted);
      playing = true;
      if (round === "list") minutes += dt / 60;
      else timeLeft = Math.max(0, timeLeft - dt);
      chain.update(dt);
      const look = input.vector("look");
      if (Math.hypot(look.x, look.y) > 6) glance = undefined;
      if (input.pressed("peek")) held ??= { yaw, pitch };
      else if (held !== undefined) {
        ({ yaw, pitch } = held);
        held = undefined;
      }
      yaw -= look.x * LOOK_SPEED;
      pitch = clamp(pitch - look.y * LOOK_SPEED, -1.25, 1.1);
      const move = input.vector("move");
      if (flight.mode === "fly" && held === undefined) yaw -= move.x * TURN * dt;
      Object.assign(controls, {
        yaw: held?.yaw ?? yaw,
        pitch: held?.pitch ?? pitch,
        thrust: move.y,
        bank: move.x,
        dive: input.pressed("dive"),
        flap: input.justPressed("flap"),
      });
      if (flight.mode === "fly") {
        if (move.y < -0.1) drill.hover -= dt * 12;
        if (controls.dive) drill.dive -= dt * 12;
      }
      if (input.justPressed("home")) home();
      if (input.justPressed("list")) listed = !listed;
      if (input.justPressed("job")) {
        const open = tasks.list.flatMap((t) =>
          t.done || !(t.id in places) ? [] : [t.id as TaskId],
        );
        const now = frame.state.getState().guideJob;
        pick = open[(open.findIndex((id) => id === (pick ?? now)) + 1) % open.length];
      }
      const grounded = flight.mode === "perch" || flight.mode === "walk";
      let prompt = "";
      let near: IPerch | undefined;
      let gap = 1;
      for (const p of city.perches) {
        const nest = p.id === "crow-nest" && crows.egg === "bill";
        const reach = nest ? SNAP_NEST : grounded ? SNAP : SNAP_AIR;
        const d = Math.hypot(p.x - flight.x, p.y - flight.y, p.z - flight.z) / reach;
        if (p !== seat && d < gap) [near, gap] = [p, d];
      }
      let perchAt: { x: number; y: number } | undefined;
      if (grounded) {
        prompt = "Space  take off";
        // However he got there: E, or braking down onto it.
        if (near?.name !== undefined && !seen.has(near.name)) {
          seen.add(near.name);
          diary.most("views", seen.size);
          prank("lookout", `Lookout: ${near.name}`, 60, "good");
          job("lookouts", near.name);
        }
        if (
          controls.flap ||
          input.justPressed("perch") ||
          (flight.mode === "perch" && move.y > 0.1)
        ) {
          if (near !== undefined && /frangipani|branch|roost|crow/.test(near.id))
            effects.burst("leaf", me, 7, 0.09, 0.8, { x: 0, y: 0, z: 0 }, 0.35);
          flight.yaw += angleTo(flight.yaw, yaw) * 0.6;
          flight.takeOff(Math.max(0.25, pitch));
        }
      } else if (near !== undefined && flight.speed < 18) {
        prompt = "E  perch";
        perchAt = inView(head.set(near.x, near.y, near.z), 0);
        if (input.justPressed("perch")) {
          slip.set(flight.x - near.x, flight.y - near.y, flight.z - near.z);
          flight.place(near.x, near.y, near.z, near.yaw, "perch");
          // Down into the nest, or its own floor would hide him.
          if (near.id === "crow-nest") pitch = Math.min(pitch, -0.5);
        }
      }
      song.update(dt);
      let mark = frame.state.getState().songMark;
      if (input.justPressed("call")) {
        const result = song.press();
        if (result.kind === "note") {
          koel.sing(result.step / 7);
          effects.sing(
            {
              x: me.x + Math.sin(flight.yaw) * 0.2,
              y: me.y + 0.1,
              z: me.z + Math.cos(flight.yaw) * 0.2,
            },
            result.step / 7,
            result.reach,
            result.full,
          );
          mark = result.full ? "full" : result.perfect ? "perfect" : "good";
          sounds.play(result.full ? "koel-full" : (`koel-${result.step}` as SoundName), 0.75);
          residents.noise(flight.x, flight.y, flight.z, result.reach, result.power);
          if (result.step >= 4) {
            pigeons.scare(flight.x, flight.z, 6);
            crows.hear(me);
          }
          if (result.full) {
            prank("song", "FULL UWU", 100, "good");
            job("full");
            diary.add("full");
            const fans = city.film(me.x, me.y, me.z, 35);
            if (fans > 0) {
              diary.most("fans", fans);
              flashes = 2.5;
              prank(
                "fame",
                fans === 1 ? "Somebody films you" : `${fans} people film you`,
                Math.min(200, 40 + fans * 2),
                "joke",
              );
            }
          }
        } else if (result.kind === "crack") {
          mark = "crack";
          sounds.play("crack", 0.5);
        }
      }
      from.copy(to);
      const flown = flight.distance;
      flight.step(dt, controls);
      km += (flight.distance - flown) / 1000;
      for (const t of tricks.update(dt, flight, controls.dive))
        prank(t.kind, t.text, t.points, "joke");
      to.set(flight.x, flight.y, flight.z);
      // Perching and going home are jumps, not flights.
      if (from.distanceTo(to) > 1.7) from.copy(to);
      stepped = performance.now();
      length = dt / ctx.timeScale;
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
      // Phones flash among those who film; hearts and snores rise from who is near.
      if ((flashes -= dt) > 0 && ctx.random() < 0.4) {
        const a = ctx.random() * Math.PI * 2;
        const far = 6 + ctx.random() * 16;
        effects.burst(
          "flash",
          {
            x: me.x + Math.sin(a) * far,
            y: 1.55 + ctx.random() * 0.25,
            z: me.z + Math.cos(a) * far,
          },
          1,
          0.3,
          0,
        );
      }
      if ((sighs -= dt) <= 0) {
        sighs = 0.55;
        for (const t of residents.targets) {
          if (t.mood !== "calm" || Math.hypot(t.x - me.x, t.y - me.y, t.z - me.z) > 45) continue;
          if (t.kind === "lovers" && ctx.random() < t.meter)
            effects.burst(
              "heart",
              crowd.head(t, head),
              1,
              0.07 + t.meter * 0.09,
              0.15,
              { x: 0, y: 0.35, z: 0 },
              0.2,
            );
          else if (t.kind === "sleep" && ctx.random() < 0.6)
            effects.burst(
              "zed",
              crowd.head(t, head),
              1,
              0.13,
              0.12,
              { x: 0.1, y: 0.35, z: 0 },
              0.08,
            );
        }
      }
      if (
        !still &&
        flight.speed > 6 &&
        me.y < WATER.level + 1.1 &&
        city.water?.(me.x, me.z) === true
      )
        effects.burst(
          "drop",
          { x: me.x - me.vx * 0.03, y: WATER.level + 0.05, z: me.z - me.vz * 0.03 },
          7,
          0.013,
          1.5,
          { x: me.vx * 0.45, y: 0.9, z: me.vz * 0.45 },
          0.12,
        );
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
          if (victim === undefined) {
            const p = city.hit(x, y, z, me);
            if (p === undefined) return false;
            prank("poop", `Direct hit: ${p.name}`, 60, "joke");
            shout(`${p.x}:${p.z}`, SPLAT, (out) => out.set(p.x, p.y, p.z));
            // Friends are quick with a phone.
            city.film(p.x, p.y, p.z, 5);
            return true;
          }
          prank("poop", `Direct hit: ${victim.name}`, 120, "joke");
          soiled.add(victim.id);
          residents.offend(victim.id);
          if (victim.id === "phone-man") job("phone");
          return true;
        },
        (where) => sounds.at("splat", where.clone(), 0.8, 3),
      );
      // One bill, one thing in it.
      if (input.justPressed("grab") && crows.egg !== "bill")
        if (pigeons.carrying !== undefined || !crows.take(me)) pigeons.grab(me);
      if (input.justPressed("mock")) {
        koel.sing(0.3);
        sounds.play("hen", 0.7);
        const laugh = residents.mock(me.x, me.y, me.z);
        if (laugh !== undefined) {
          prank("laugh", `Laughed at: ${laugh.target.name}`, laugh.points, "joke");
          job("mock");
        }
      }
      residents.update(dt, me);
      pigeons.update(dt, me);
      robbery();
      crows.update(dt, me);
      nestEvents();
      const snack = pigeons.reach(me);
      if (crows.laying > 0 && crows.egg === "bill" && still)
        prompt = `Hold still... ${Math.round(crows.laying * 100)}%`;
      else if (pigeons.carrying === undefined && crows.canTake(me)) prompt = "F  take the egg";
      else if (snack !== undefined && crows.egg !== "bill")
        prompt = `F  steal the ${FOOD_NAME[snack.kind]}`;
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
        b.head(head);
        head.y += 0.25;
        const d = head.distanceTo(camera.position);
        head.project(camera);
        if (head.z < 1 && Math.abs(head.x) < 1.1 && Math.abs(head.y) < 1.1 && d < 60)
          shown.push({
            id: b.id,
            text: b.text,
            x: (head.x + 1) / 2,
            y: Math.max(0.12, (1 - head.y) / 2),
            size: clamp(9 / d, 0.75, 1.5),
            angry: true,
          });
      }
      let guide:
        | {
            name: string;
            job: string;
            at: { x: number; y: number; z: number };
            d: number;
            angle: number;
            side: "" | "above" | "below";
          }
        | undefined;
      const picked = tasks.list.some((t) => t.id === pick && !t.done);
      const goals =
        crows.egg === "bill"
          ? [{ job: "egg", all: places.egg?.() ?? [] }]
          : round === "rampage"
            ? [{ job: "", all: victims() }]
            : tasks.list.flatMap((t) =>
                t.done || (picked && t.id !== pick)
                  ? []
                  : [{ job: t.id, all: places[t.id as TaskId]?.() ?? [] }],
              );
      for (const [job, p] of goals.flatMap((g) => g.all.map((q) => [g.job, q] as const))) {
        const flat = Math.hypot(p.x - me.x, p.z - me.z);
        const d = Math.hypot(flat, p.y - me.y);
        if (guide === undefined || d < guide.d)
          guide = {
            name: p.name,
            job,
            at: p,
            d,
            side: flat > Math.abs(p.y - me.y) ? "" : p.y < me.y ? "below" : "above",
            angle: -angleTo(yaw, Math.atan2(p.x - me.x, p.z - me.z)),
          };
      }
      // Where in the picture: over the place, or at the side to turn to.
      const spot = guide === undefined ? undefined : inView(head.copy(guide.at), 1.9);
      const edge = spot === undefined || spot.x < 0.08 || spot.x > 0.92;
      const won = round === "list" && tasks.finished && !ended;
      if (won) ended = true;
      const over = won || (round === "rampage" && timeLeft === 0);
      if (won) diary.add("awake");
      if (over && round === "rampage") diary.most("rampage", score);
      for (const { sticker, rank } of diary.earned())
        if (sticker !== undefined) proud("sticker", sticker.name, sticker.how, sticker.id);
        else proud("rank", rank ?? "", "What Singapore calls you now");
      const [moment] = moments;
      if (moment !== undefined) {
        if (moment.left === 3.4) {
          sounds.play("done", 0.6, moment.kind === "job" ? 0 : 200);
          effects.burst("flash", me, 12, 0.05, 2.2, { x: me.vx, y: 0.8 + me.vy, z: me.vz }, 0.2);
        }
        moment.left -= dt;
        if (moment.left <= 0) moments = moments.slice(1);
      }
      if ((saveIn -= dt) <= 0 || over) {
        saveIn = 3;
        diary.add("km", km);
        km = 0;
        frame.state.set({ save: saved() });
      }
      const focus = residents.nearest(me.x, me.y, me.z, yaw);
      const hint = lesson(focus, still);
      const [crow] = crows.hunting
        ? crows.birds
            .filter((c) => c.mode !== "home" && c.mode !== "return")
            .sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))
        : [];
      // While they shout, the bubble has that place.
      const mood =
        focus === undefined || bubbles.some((b) => b.id === focus.id)
          ? undefined
          : inView(crowd.head(focus, head), 0.32);
      if (hint.startsWith("Space")) prompt = "";
      /** Lower down at both sides: the jobs and the points stand in those corners. */
      const top = (x: number, y: number): number => (x < 0.3 || x > 0.76 ? 0.38 : y);
      frame.state.set({
        loaded: true,
        phase: over ? "ending" : "play",
        round,
        timeLeft,
        chain: chain.times,
        chainLeft: chain.left / CHAIN.window,
        chainBest: chain.best,
        hint,
        minutes,
        lookouts: seen.size,
        guideName: guide?.name ?? "",
        guideDistance: guide?.d ?? -1,
        guideAngle: guide?.angle ?? 0,
        guideSide: guide?.side ?? "",
        guideX: edge ? Number((guide?.angle ?? 0) > 0) : spot.x,
        guideY: edge ? 0.45 : clamp(spot.y, top(spot.x, 0.16), 0.8),
        guideEdge: edge,
        guideJob: guide?.job ?? "",
        listed,
        mode: flight.mode,
        speed: flight.speed,
        height: flight.y,
        x: flight.x,
        y: flight.y,
        z: flight.z,
        distance: flight.distance,
        prompt,
        threat: crow === undefined ? -9 : -angleTo(yaw, Math.atan2(crow.x - me.x, crow.z - me.z)),
        threatHot: crow?.mode === "lunge",
        songStep: song.step,
        songPhase: song.phase,
        songMark: mark,
        carrying: pigeons.carrying ?? (crows.egg === "bill" ? "egg" : ""),
        score,
        feathers,
        awake: Math.round(tasks.share * 100),
        tasks: tasks.list.map((t) => ({ ...t })),
        news: news.map(({ left: _, ...n }) => n),
        moment: moments.map(({ left: _, ...m }) => m)[0] ?? null,
        stats: diary.stats,
        bubbles: shown,
        meterName: focus?.name ?? "",
        meter: focus?.meter ?? -1,
        meterHot: focus?.kind === "lovers",
        meterX: mood === undefined ? -1 : clamp(mood.x, 0.1, 0.9),
        meterY: mood === undefined ? -1 : clamp(mood.y, top(mood.x, 0.2), 0.72),
        perchX: perchAt?.x ?? -1,
        perchY: perchAt?.y ?? -1,
      });
    };
  }

  override exit(ctx: GameCtx): void {
    this.#stopFrame?.();
    this.#stage?.dispose();
    super.exit(ctx);
  }
}
