// node --test tests/sim.test.mjs : the flying and the song, without a browser.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

// The game imports "./x.js" for "./x.ts", as its bundler wants; plain Node needs telling.
registerHooks({
  resolve: (name, context, next) =>
    name.startsWith(".") && name.endsWith(".js") ? next(name.replace(/\.js$/, ".ts"), context) : next(name, context),
});
const { Flight, FLIGHT, angleTo } = await import("../src/sim/flight.ts");
const { CALL, Song } = await import("../src/sim/call.ts");

const DT = 1 / 60;
const idle = { yaw: 0, pitch: 0, thrust: 0, bank: 0, dive: false, flap: false };
const wall = { minX: -20, maxX: 20, minY: 0, maxY: 30, minZ: 10, maxZ: 14 };
const roof = { minX: -5, maxX: 5, minY: 0, maxY: 6, minZ: -5, maxZ: 5 };
const run = (f, seconds, c = idle) => {
  for (let t = 0; t < seconds; t += DT) f.step(DT, c);
};

test("turns the short way round", () => {
  assert.ok(Math.abs(angleTo(3, -3) - (Math.PI * 2 - 6)) < 1e-9);
});
test("cruises near the set speed and follows the look", () => {
  const f = new Flight({ boxes: [], pillars: [] });
  f.place(0, FLIGHT.high.from - 5, 0, 0);
  run(f, 4, { ...idle, yaw: Math.PI / 2, thrust: 1 });
  assert.ok(Math.abs(f.speed - FLIGHT.cruise) < 0.6, `speed ${f.speed}`);
  assert.ok(f.x > 20 && Math.abs(f.vz) < 0.5, `x ${f.x} vz ${f.vz}`);
});
test("a dive is much faster than cruising", () => {
  const f = new Flight({ boxes: [], pillars: [] });
  f.place(0, 120, 0, 0);
  run(f, 2.5, { ...idle, pitch: -1, dive: true });
  assert.ok(f.speed > 18, `speed ${f.speed}`);
});
test("never goes through a wall, even diving at it", () => {
  for (const speed of [0, 1]) {
    const f = new Flight({ boxes: [wall], pillars: [] });
    f.place(0, 15, -30, 0);
    for (let t = 0; t < 8; t += DT) {
      f.step(DT, { ...idle, thrust: 1, dive: speed === 1 });
      assert.ok(!(f.z > wall.minZ && f.z < wall.maxZ && Math.abs(f.x) < 20 && f.y < 30), `inside at ${f.x} ${f.y} ${f.z}`);
      assert.ok(Math.abs(f.x) > 20 || f.y > 30 || f.z < wall.minZ, `behind at ${f.x} ${f.y} ${f.z}`);
    }
  }
});
test("S hovers on the spot, sinks when he looks down, and stays quick on the turn", () => {
  const f = new Flight({ boxes: [], pillars: [] });
  f.place(0, 20, 0, 0);
  run(f, 2, { ...idle, thrust: -1 });
  const [x, y, z] = [f.x, f.y, f.z];
  run(f, 3, { ...idle, thrust: -1 });
  assert.ok(Math.hypot(f.x - x, f.y - y, f.z - z) < 0.2, `drifted to ${f.x}, ${f.y}, ${f.z}`);
  run(f, 1, { ...idle, thrust: -1, yaw: 1.5 });
  assert.ok(Math.abs(f.yaw - 1.5) < 0.05);
  run(f, 2, { ...idle, thrust: -1, pitch: -0.9 });
  assert.ok(f.y < y - 2, `only sank to ${f.y}`);
});
test("lands on a roof when slow, walks, and takes wing at the edge", () => {
  const f = new Flight({ boxes: [roof], pillars: [] });
  f.place(0, 8, -2, 0);
  run(f, 3, { ...idle, thrust: -1, pitch: -0.7 });
  assert.equal(f.mode, "walk");
  assert.ok(Math.abs(f.y - 6 - FLIGHT.radius) < 0.02, `y ${f.y}`);
  let left = false;
  for (let t = 0; t < 8 && !left; t += DT) {
    f.step(DT, { ...idle, thrust: 1 });
    left = f.mode === "fly";
  }
  assert.ok(left, `still ${f.mode} at z ${f.z}`);
});
test("a slipper tumbles the bird, then it flies on", () => {
  const f = new Flight({ boxes: [], pillars: [] });
  f.place(0, 20, 0, 0);
  f.hit(1, 0);
  run(f, 0.5);
  assert.equal(f.mode, "tumble");
  run(f, 1);
  assert.equal(f.mode, "fly");
  assert.ok(f.y > 10);
});
test("the song climbs to the full call on the beat", () => {
  const s = new Song();
  let last = s.press();
  for (let i = 1; i < CALL.steps; i += 1) {
    const { beat } = s;
    for (let t = 0; t < beat - DT / 2; t += DT) s.update(DT);
    last = s.press();
  }
  assert.equal(last.kind, "note");
  assert.ok(last.kind === "note" && last.full && last.step === CALL.steps);
});
test("off the beat the voice cracks; silence ends the song", () => {
  const s = new Song();
  s.press();
  for (let t = 0; t < 0.35; t += DT) s.update(DT);
  assert.equal(s.press().kind, "crack");
  for (let t = 0; t < 1; t += DT) s.update(DT);
  s.press();
  for (let t = 0; t < 1.2; t += DT) s.update(DT);
  assert.equal(s.singing, false);
});
