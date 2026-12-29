// node --test tests/pigeons.test.mjs : stealing, being chased, eating, mocking.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) =>
    name.startsWith(".") && name.endsWith(".js") ? next(name.replace(/\.js$/, ".ts"), context) : next(name, context),
});
const { Pigeons, PIGEON } = await import("../src/sim/pigeons.ts");
const { Residents, RULES } = await import("../src/sim/residents.ts");
const DT = 1 / 60;
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const at = (f, speed = 0) => ({ x: f.x, y: 0.4, z: f.z, vx: speed, vy: 0, vz: 0, still: speed === 0 });
const types = (p) => p.events.map((e) => e.type);

test("food is stolen once, and only from close by", () => {
  const p = new Pigeons(seeded(3));
  const f = p.foods[0];
  assert.equal(p.grab({ ...at(f), x: f.x + 3 }), false);
  assert.equal(p.grab(at(f)), true);
  assert.equal(p.grab(at(f)), false);
  assert.equal(p.events.find((e) => e.type === "steal").points, 150);
});
test("a thief who dawdles is robbed back; one who flies off keeps it and eats it", () => {
  let robbed = 0;
  let kept = 0;
  for (let s = 1; s <= 20; s += 1) {
    const slow = new Pigeons(seeded(s));
    const a = { ...at(slow.foods[0], 3), y: 2 };
    slow.grab({ ...a, y: 0.3 });
    for (let t = 0; t < 7; t += DT) {
      a.x += a.vx * DT;
      slow.update(DT, a);
    }
    robbed += types(slow).includes("lost") ? 1 : 0;
    const fast = new Pigeons(seeded(s));
    const b = { ...at(fast.foods[0], 11), y: 0.5 };
    fast.grab(b);
    for (let t = 0; t < 8; t += DT) {
      b.x += b.vx * DT;
      b.y = Math.min(8, b.y + 2 * DT);
      fast.update(DT, b);
    }
    Object.assign(b, { vx: 0, still: true });
    for (let t = 0; t < PIGEON.eatTime + 0.2; t += DT) fast.update(DT, b);
    kept += types(fast).includes("eat") ? 1 : 0;
  }
  assert.ok(robbed >= 16, `robbed only ${robbed} of 20`);
  assert.ok(kept >= 19, `kept only ${kept} of 20`);
});
test("scared pigeons fly up, come back down and stay near their spot", () => {
  const p = new Pigeons(seeded(9));
  const away = { x: 500, y: 0, z: 0, vx: 0, vy: 0, vz: 0, still: true };
  const home = p.birds.filter((b) => b.flock === 1).map((b) => [b.x, b.z]);
  p.scare(home[0][0], home[0][1], 8);
  for (let t = 0; t < 2; t += DT) p.update(DT, away);
  assert.ok(p.birds.filter((b) => b.flock === 1).every((b) => b.y > 0.8));
  assert.ok(p.birds.filter((b) => b.flock === 0).every((b) => b.y === 0));
  for (let t = 0; t < 25; t += DT) p.update(DT, away);
  for (const b of p.birds) {
    assert.equal(b.mode, "ground");
    assert.ok(Math.hypot(b.x - p.foods[b.flock * 3].x, b.z - p.foods[b.flock * 3].z) < 6);
  }
});
test("mocking works on the angry only, once per fit of anger, and makes them throw sooner", () => {
  const r = new Residents(() => 0.5);
  const t = r.targets.find((x) => x.id === "reader");
  assert.equal(r.mock(t.x, t.y, t.z), undefined);
  r.offend("reader");
  const far = { x: 0, y: 200, z: 0, vx: 0, vy: 0, vz: 0, still: false };
  for (let s = 0; s < RULES.startled + 0.2; s += DT) r.update(DT, far);
  t.nextThrow = 2;
  assert.equal(r.mock(t.x, t.y, t.z + 4)?.target, t);
  assert.ok(t.nextThrow < 1);
  assert.equal(r.mock(t.x, t.y, t.z + 4), undefined);
});
