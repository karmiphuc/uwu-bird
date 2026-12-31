// The shots of the trailer, in the order they are seen. Everything is the game itself: real rules, real keys,
// only the lens stands elsewhere.

/** In the page, before the game. Each take: `start` sets the stage, `frame(t)` is called before each picture, `lens(camera, t)` aims. */
export const stagehand = () => {
  const mix = (a, b, k) => a + (b - a) * k;
  const ease = (t, from, to) => {
    const k = Math.max(0, Math.min(1, (t - from) / (to - from)));
    return k * k * (3 - 2 * k);
  };
  const look = (c, [x, y, z], [a, b, d], fov = 45, roll = 0) => {
    c.position.set(x, y, z);
    c.lookAt(a, b, d);
    if (roll !== 0) c.rotateZ(roll);
    c.fov = fov;
    c.near = 0.05;
    c.updateProjectionMatrix();
  };
  let koel;
  /** Where he is drawn, between two steps of the rules. */
  const bird = () => (koel ??= uwu.camera.parent.children.find((o) => o.isGroup && o.position.distanceTo(uwu.flight) < 0.5)).position;
  /** A lens that hangs behind, beside and above the bird, as his own heading turns. */
  const chase = (c, { back, side = 0, up, ahead = 0, fov = 50, roll = 0, lift = 0 }) => {
    const p = bird();
    const y = uwu.flight.yaw;
    const [fx, fz] = [Math.sin(y), Math.cos(y)];
    look(c, [p.x - fx * back - fz * side, p.y + up, p.z - fz * back + fx * side], [p.x + fx * ahead, p.y + lift, p.z + fz * ahead], fov, roll);
  };
  const target = (id) => uwu.residents.targets.find((t) => t.id === id);
  const fly = (x, y, z, yaw, pitch, speed = 14) => {
    uwu.flight.place(x, y, z, yaw, "fly");
    uwu.flight.speed = speed;
    uwu.flight.pitch = pitch;
    uwu.view.set(yaw, pitch);
  };
  // Which of their lines somebody shouts is left to chance; on film it is always the second one.
  const chance = Math.random;
  Math.random = () => (/\bshout\b/.test(new Error().stack) ? 0.3 : chance());
  /** The stage is set twice, in real time and on the film's clock; what happens only once waits for the second. */
  const did = new Set();
  const once = (what, when, act) => {
    if (when && !did.has(what)) act(did.add(what));
  };
  const SUN = 1.26;
  window.takes = {
    // The bay before anybody is up.
    dawn: {
      lens: (c, t) => look(c, [mix(-6, 34, ease(t, -2, 6)), mix(2.4, 9, ease(t, -1, 5)), mix(-34, -46, ease(t, -2, 6))], [500, 62, 190], 42),
    },
    // One guest of the Fullerton, fast asleep.
    asleep: {
      start: () => uwu.visit("sleep-1"),
      lens: (c, t) => {
        const s = target("sleep-1");
        look(c, [s.x + mix(2.9, 2.1, ease(t, -1, 3)), s.y + 0.55, s.z + 0.75], [s.x - 0.2, s.y - 0.2, s.z], 40);
      },
    },
    // Not for long.
    koel: {
      start: () => uwu.flight.place(-32.6, 6.6, 15.6, 1.62, "perch"),
      lens: (c, t) => {
        const p = bird();
        look(c, [p.x + mix(0.62, 0.5, ease(t, 0, 2)), p.y + 0.12, p.z + 0.3], [p.x + 0.03, p.y + 0.08, p.z], 32);
      },
    },
    takeoff: {
      start: () => {
        uwu.flight.place(-32.6, 6.6, 15.6, 1.62, "perch");
        uwu.view.set(1.4, 0.1);
      },
      lens: (c, t) => {
        const p = bird();
        look(c, [-29.4, 7.3, 17.2], [p.x, p.y, p.z], mix(38, 30, ease(t, 0.3, 2)));
      },
    },
    // Over the bay into the sunrise.
    bay: {
      start: () => fly(120, 9, 20, SUN, -0.12, 17),
      frame: (t) => uwu.view.set(SUN + Math.sin(t * 1.5) * 0.4, mix(-0.12, 0.1, ease(t, 0.4, 2.2))),
      lens: (c, t) => chase(c, { back: mix(1.5, 1.15, ease(t, 0, 3)), side: mix(0.5, -0.35, ease(t, 0, 3)), up: 0.18, ahead: 3, lift: 0.35, fov: 62, roll: uwu.flight.roll * 0.3 }),
    },
    // To the hotel.
    hotel: {
      start: () => fly(-96, 15, 6, -1.35, -0.05, 14),
      frame: () => uwu.view.set(-1.2, -0.12),
      lens: (c) => chase(c, { back: 1.3, side: 0.35, up: 0.35, ahead: 3, fov: 60, roll: uwu.flight.roll * 0.3 }),
    },
    // On the window sill, three calls.
    sing: {
      start: () => uwu.visit("sleep-1"),
      lens: (c, t) => {
        const s = target("sleep-1");
        const p = bird();
        look(c, [p.x + 0.55, p.y + 0.3, p.z + mix(-0.55, -0.4, ease(t, 0, 2))], [s.x, s.y, s.z + 0.1], 52);
      },
    },
    awake: {
      start: () => uwu.visit("sleep-1"),
      lens: (c, t) => {
        const s = target("sleep-1");
        look(c, [s.x + mix(1.75, 1.5, ease(t, 0, 2)), s.y + 0.35, s.z - 0.85], [s.x - 0.1, s.y + 0.12, s.z + 0.05], 46);
      },
    },
    kiss: {
      start: () => {
        uwu.visit("lovers-2");
        target("lovers-2").meter = 0.86;
      },
      lens: (c, t) => {
        const s = target("lovers-2");
        const y = s.members[0].yaw + mix(0.55, 0.3, ease(t, 0, 2));
        look(c, [s.x + Math.sin(y) * 1.75, s.y + 0.32, s.z + Math.cos(y) * 1.75], [s.x, s.y + 0.27, s.z], 34);
      },
    },
    // From the air on the phone man's head.
    poop: {
      start: () => fly(-554.75, 6.4, -36, -Math.PI / 2, 0, 9),
      lens: (c, t) => {
        const s = target("phone-man");
        const p = bird();
        const k = ease(t, 0.1, 0.8);
        // Over his back, then down with it.
        look(c, [mix(p.x + 1.1, s.x + 1.7, k), mix(p.y + 0.75, 3.1, k), s.z + mix(0.3, 1.1, k)], [mix(p.x - 1.4, s.x, k), mix(p.y - 1.6, 1.6, k), s.z], 52);
      },
    },
    steal: {
      start: (live) => {
        const f = uwu.pigeons.foods[6];
        // Too near for long, and they are gone before the film runs.
        if (!live) return uwu.flight.place(f.x - 14, 5, f.z + 6, 0, "perch");
        // From the side where nobody stands in the way.
        const inWay = (a) => {
          let n = 0;
          for (let d = -3; d < 12; d += 0.5) if (uwu.crowd.under(f.x - Math.sin(a) * d, 1.7, f.z - Math.cos(a) * d, 0.8)) n += 1;
          return n;
        };
        const ways = Array.from({ length: 24 }, (_, i) => 1.18 + ((i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI) / 12);
        const a = ways.reduce((best, w) => (inWay(w) < inWay(best) ? w : best));
        fly(f.x - Math.sin(a) * 9.7, 1.9, f.z - Math.cos(a) * 9.7, a, -0.16, 11);
      },
      lens: (c) => chase(c, { back: 1.2, side: 0.45, up: 0.3, ahead: 2, fov: 58 }),
    },
    slipper: {
      start: () => {
        const s = target("reader");
        const y = s.members[0].yaw;
        uwu.flight.place(s.x + Math.sin(y) * 4.2, 0.16, s.z + Math.cos(y) * 4.2, y + Math.PI, "perch");
        uwu.view.set(y + 2.2, 0.35);
      },
      frame: (t) => once("anger", t > -1.9, () => uwu.residents.offend("reader")),
      lens: (c) => {
        const s = target("reader");
        const y = s.members[0].yaw;
        const p = bird();
        look(c, [s.x + Math.sin(y) * 5.1 + Math.cos(y) * 0.35, 0.42, s.z + Math.cos(y) * 5.1 - Math.sin(y) * 0.35], [mix(s.x, p.x, 0.35), 0.75 + p.y * 0.3, mix(s.z, p.z, 0.35)], 48);
      },
    },
    crows: {
      start: () => fly(-140, 27, -190, 1.75, 0, 10),
      frame: (t) => {
        // Both already on his tail; from here on the rules fly them.
        once("tail", t > -0.6, () => {
          const f = uwu.flight;
          uwu.crows.birds.forEach((c, i) => {
            const side = i * 2 - 1;
            Object.assign(c, { lost: 0, mode: "chase", tired: 0, vx: f.vx, vy: f.vy, vz: f.vz, x: f.x - Math.sin(f.yaw) * (1.7 + i * 0.9) + side * 0.6, y: f.y + 0.5 - i * 0.3, z: f.z - Math.cos(f.yaw) * (1.7 + i * 0.9) - side * 0.9, left: 0.9 + i * 0.9 });
          });
        });
        uwu.view.set(1.75 + Math.sin(t * 2.4) * 0.35, t > 1.3 ? -0.55 : 0.06);
      },
      // Ahead of him, looking back at who follows.
      lens: (c, t) => chase(c, { back: -1.5, side: mix(1.5, 1, ease(t, 0, 2)), up: -0.15, ahead: -1.2, lift: 0.22, fov: 46, roll: uwu.flight.roll * -0.25 }),
    },
    // Seven calls at the Merlion: everybody films him.
    full: {
      start: () => {
        fly(23.4, 2.15, -14.6, 1.3, 0, 0);
      },
      lens: (c, t) => {
        const p = bird();
        // From over the water: the crowd at his back, the town in the first sun.
        look(c, [p.x + mix(1.7, 1.3, ease(t, -0.5, 2)), p.y - 0.2, p.z - 0.7], [p.x, p.y + 0.02, p.z + 0.15], 50);
      },
    },
    // Away into the sun, room for the name.
    sunrise: {
      start: () => fly(40, 14, -40, SUN, 0.05, 14),
      frame: () => uwu.view.set(SUN, 0.06),
      lens: (c, t) => {
        const p = bird();
        look(c, [p.x - mix(1.5, 7, ease(t, 0, 2.6)), p.y - 0.1, p.z - 0.4], [p.x + 40, p.y + 5, p.z + 13], 48);
      },
    },
  };
};

/** Seconds of each, and the real keys pressed at which second of it. */
const W = [-1.4, "down", "KeyW"];
export const SHOTS = {
  dawn: { seconds: 4 },
  asleep: { seconds: 2 },
  koel: { seconds: 2, keys: [[0.9, "down", "click"], [0.95, "up", "click"]] },
  takeoff: { seconds: 1.5, keys: [[0.35, "down", "Space"], [0.4, "up", "Space"], [0.45, "down", "KeyW"]] },
  bay: { seconds: 3, warm: 0.8, keys: [W] },
  hotel: { seconds: 1.5, warm: 0.8, keys: [W] },
  sing: { seconds: 2, keys: [0.52, 1.26].flatMap((t) => [[t, "down", "click"], [t + 0.05, "up", "click"]]) },
  awake: { seconds: 2, warm: 1.8, keys: [-1.48, -0.74, 0].flatMap((t) => [[t, "down", "click"], [t + 0.05, "up", "click"]]) },
  kiss: { seconds: 2, keys: [[0.5, "down", "click"], [0.55, "up", "click"]] },
  poop: { seconds: 2, warm: 0.5, keys: [[-0.1, "down", "KeyX"], [0, "up", "KeyX"]] },
  steal: { seconds: 1.5, warm: 0.3, keys: [[-0.3, "down", "KeyW"], ...[0.5, 0.58, 0.66, 0.74, 0.82, 0.9].flatMap((t) => [[t, "down", "KeyF"], [t + 0.04, "up", "KeyF"]])] },
  slipper: { seconds: 1.5, warm: 2, keys: [[0.75, "down", "Space"], [0.8, "up", "Space"], [0.85, "down", "KeyW"]] },
  crows: { seconds: 2, show: "#none", warm: 2.7, keys: [[-2.6, "down", "KeyW"], [1.2, "down", "ShiftLeft"]] },
  full: { seconds: 2, warm: 5, keys: [[-4.9, "down", "KeyS"], ...Array.from({ length: 7 }, (_, i) => [[-4.4 + i * 0.74, "down", "click"], [-4.35 + i * 0.74, "up", "click"]]).flat()] },
  sunrise: { seconds: 3, warm: 0.6, keys: [W] },
};
