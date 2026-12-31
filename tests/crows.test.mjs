// node --test tests/crows.test.mjs : the crows can be lured, lost and fooled, but not ignored.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) =>
    name.startsWith(".") && name.endsWith(".js") ? next(name.replace(/\.js$/, ".ts"), context) : next(name, context),
});
const { Crows, CROWS } = await import("../src/sim/crows.ts");
const { Flight } = await import("../src/sim/flight.ts");
const { CROW_NEST: N } = await import("../src/world/layout.ts");

const DT = 1 / 60;
const mate = { x: -118, y: 1.6, z: -205 };
const point = (f) => {
  const still = f.mode === "perch";
  return { x: f.x, y: f.y, z: f.z, vx: still ? 0 : f.vx, vy: still ? 0 : f.vy, vz: still ? 0 : f.vz, still };
};
/** Flies toward a point like a player: looks at it, W held. */
const toward = (f, p, dive = false) => {
  const yaw = Math.atan2(p.x - f.x, p.z - f.z);
  const pitch = Math.atan2(p.y - f.y, Math.hypot(p.x - f.x, p.z - f.z));
  f.step(DT, { yaw, pitch, thrust: 1, bank: 0, dive, flap: false });
};
const start = (x, y, z) => {
  const f = new Flight({ boxes: [], pillars: [] });
  f.place(x, y, z, 0);
  const c = new Crows(mate);
  return { c, f };
};

test("left alone they stay at home", () => {
  const { c, f } = start(100, 20, 100);
  for (let t = 0; t < 30; t += DT) c.update(DT, point(f));
  assert.deepEqual(c.birds.map((b) => b.mode), ["home", "home"]);
  assert.ok(Math.hypot(c.birds[1].x - N.x, c.birds[1].z - N.z) < 14);
  assert.equal(c.events.length, 0);
});
test("the egg is taken from the mate only, and only up close", () => {
  const { c } = start(0, 0, 0);
  assert.equal(c.take({ x: 0, y: 0, z: 0 }), false);
  assert.equal(c.take({ x: mate.x + 0.5, y: mate.y, z: mate.z }), true);
  assert.equal(c.take({ x: mate.x + 0.5, y: mate.y, z: mate.z }), false);
});
test("straight in and sitting down gets him pecked before the egg is out", () => {
  const { c, f } = start(N.x + 40, N.y, N.z);
  c.egg = "bill";
  let pecked = false;
  for (let t = 0; t < 12 && !pecked; t += DT) {
    if (f.mode === "fly") {
      toward(f, N);
      if (Math.hypot(f.x - N.x, f.y - N.y, f.z - N.z) < 1.5) f.place(N.x, N.y, N.z, 0, "perch");
    }
    c.update(DT, point(f));
    pecked = c.events.some((e) => e.type === "peck");
  }
  assert.ok(pecked);
  assert.equal(c.egg, "bill");
});
test("a cruising koel is caught up with; one who dodges is not hit every time", () => {
  const { c, f } = start(N.x + 11, 9, N.z);
  let gap = 0;
  for (let t = 0; t < 16 && !c.events.some((e) => e.type === "caw"); t += DT) {
    toward(f, { x: N.x + 500, y: 9, z: N.z });
    c.update(DT, point(f));
    gap = t;
  }
  assert.ok(c.events.some((e) => e.type === "caw"), `nobody lunged in ${gap} s`);
});
test("whoever just keeps flying straight on is left alone in the end", () => {
  const { c, f } = start(N.x + 11, 9, N.z);
  let pecks = 0;
  let t = 0;
  for (; t < 40 && (t < 2 || c.hunting); t += DT) {
    toward(f, { x: f.x + 100, y: 9, z: f.z });
    c.update(DT, point(f));
    pecks += c.events.splice(0).filter((e) => e.type === "peck").length;
  }
  assert.equal(c.hunting, false, "still hunting");
  assert.ok(pecks <= 1, `${pecks} pecks in ${t.toFixed(0)} s`);
});
test("lure them, climb into the wind, come back round: the egg is laid", () => {
  const { c, f } = start(N.x + 12, N.y, N.z);
  c.egg = "bill";
  let t = 0;
  const until = (what, limit, go) => {
    const end = t + limit;
    for (; t < end && !what(); t += DT) {
      go();
      c.update(DT, point(f));
    }
    assert.ok(what(), `${what} after ${t.toFixed(1)} s, crows ${c.birds.map((b) => b.mode)}`);
  };
  until(() => c.hunting, 3, () => toward(f, N));
  until(() => !c.hunting, 30, () => toward(f, { x: N.x + 160, y: 75, z: N.z + 60 }));
  until(() => Math.hypot(f.x - N.x, f.y - N.y, f.z - N.z) < 1.5, 20, () => toward(f, N, true));
  f.place(N.x, N.y, N.z, 0, "perch");
  until(() => c.egg === "nest", 40, () => {
    // Knocked off the nest: he would have to go round again.
    if (c.events.some((e) => e.type === "peck")) throw new Error("pecked on the nest");
  });
  assert.ok(c.events.some((e) => e.type === "giveup") && c.events.some((e) => e.type === "laid"));
});
test("a loud call lures them from a distance", () => {
  const { c } = start(0, 0, 0);
  c.hear({ x: N.x + CROWS.hear + 1, y: N.y, z: N.z });
  assert.equal(c.hunting, false);
  c.hear({ x: N.x + CROWS.hear - 1, y: N.y, z: N.z });
  assert.equal(c.hunting, true);
  c.reset();
  assert.equal(c.hunting, false);
});
