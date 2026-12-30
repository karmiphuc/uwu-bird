// node --test tests/chaos.test.mjs : the chain, the flying tricks and the domino among neighbours.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) =>
    name.startsWith(".") && name.endsWith(".js") ? next(name.replace(/\.js$/, ".ts"), context) : next(name, context),
});
const { Chain, CHAIN } = await import("../src/sim/chain.ts");
const { Tricks, TRICKS } = await import("../src/sim/tricks.ts");
const { Flight } = await import("../src/sim/flight.ts");
const { Residents, RULES } = await import("../src/sim/residents.ts");
const { WATER } = await import("../src/world/layout.ts");

const DT = 1 / 60;
const far = { x: 0, y: 300, z: 0, vx: 0, vy: 0, vz: 0, still: false };

test("variety makes the chain grow, repeats do not, and time or a stop ends it", () => {
  const c = new Chain();
  assert.equal(c.add("wake", 100), 100);
  assert.equal(c.add("poop", 100), 200);
  assert.equal(c.add("poop", 100), 100, "the second of its kind is shared");
  assert.equal(c.times, 2);
  assert.equal(c.add("love", 100), 300);
  c.update(CHAIN.window + 0.1);
  assert.equal(c.times, 0);
  assert.equal(c.best, 3);
  assert.equal(c.add("love", 100), 100);
  assert.equal(c.stop(), 1);
  assert.equal(c.left, 0);
});
test("the same prank over and over cannot be farmed", () => {
  const c = new Chain();
  let sum = 0;
  for (let i = 0; i < 100; i += 1) sum += c.add("poop", 100);
  assert.ok(sum < 1700, `${sum}`);
});

const bay = { boxes: [], pillars: [], water: () => true };
const deck = { n: "Cavenagh Bridge", w: 6, p: [-20, 1.2, 0, 20, 1.2, 0] };
const fly = (world, decks, from, speed, seconds, extra = () => ({})) => {
  const f = new Flight(world);
  f.place(from.x, from.y, from.z, 0);
  const tricks = new Tricks(world, decks);
  const got = [];
  for (let t = 0; t < seconds; t += DT) {
    // Straight ahead at a set speed: only the tricks are on trial here.
    f.z += speed * DT;
    f.speed = speed;
    const more = extra(f, t);
    Object.assign(f, more);
    got.push(...tricks.update(DT, f, more.diving === true));
  }
  return got.map((g) => g.kind);
};
test("under the bridge counts once, over it never", () => {
  assert.deepEqual(fly(bay, [deck], { x: 0, y: -0.5, z: -12 }, 10, 2.4), ["bridge"]);
  assert.deepEqual(fly(bay, [deck], { x: 0, y: 2.5, z: -12 }, 10, 2.4), []);
});
test("skimming the bay pays once per skim, and only down low", () => {
  assert.deepEqual(fly(bay, [], { x: 0, y: WATER.level + 0.6, z: 0 }, 10, 6), ["skim"]);
  assert.deepEqual(fly(bay, [], { x: 0, y: WATER.level + 3, z: 0 }, 10, 6), []);
});
test("a close shave needs speed, a wall and no scrape", () => {
  const wall = { minX: 1, maxX: 5, minY: 0, maxY: 30, minZ: 5, maxZ: 25 };
  const street = { boxes: [wall], pillars: [] };
  const from = { x: 0, y: 10, z: 0 };
  assert.deepEqual(fly(street, [], from, 20, 2.5), ["shave"]);
  assert.deepEqual(fly(street, [], from, 9, 5), [], "too slow");
  assert.deepEqual(fly(street, [], { ...from, x: -2 }, 20, 2.5), [], "too far");
  assert.deepEqual(fly(street, [], from, 20, 2.5, (f) => ({ bumped: f.z > 22 && f.z < 23 ? 3 : 0 })), [], "scraped");
});
test("a deep dive pays its metres on the way out", () => {
  const down = (deep) => fly({ boxes: [], pillars: [] }, [], { x: 0, y: 100, z: 0 }, 1, 3, (_, t) => ({ y: 100 - Math.min(1, t / 2) * deep, diving: t < 2 }));
  assert.deepEqual(down(TRICKS.dive.drop + 5), ["dive"]);
  assert.deepEqual(down(TRICKS.dive.drop - 5), []);
});

test("an angry guest wakes a half-woken neighbour, but not a sound sleeper or the other wing", () => {
  const start = (warm) => {
    const r = new Residents(() => 0.5);
    const get = (id) => r.targets.find((t) => t.id === id);
    get("sleep-2").meter = warm;
    r.offend("sleep-1");
    for (let t = 0; t < RULES.startled + 0.2; t += DT) r.update(DT, far);
    return { get, events: r.events };
  };
  const { get, events } = start(0.5);
  assert.notEqual(get("sleep-2").mood, "calm");
  assert.equal(events.find((e) => e.type === "snap" && e.target.id === "sleep-2").by.id, "sleep-1");
  assert.equal(get("sleep-4").meter, 0);
  assert.equal(start(0).get("sleep-2").mood, "calm");
});
test("a new morning: everybody is calm and every joke is fresh", () => {
  const r = new Residents(() => 0.5);
  r.offend("zen");
  r.reset();
  assert.ok(r.targets.every((t) => t.mood === "calm" && t.times === 0 && t.meter === 0));
  assert.equal(r.events.length, 0);
});
