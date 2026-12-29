// node --test tests/residents.test.mjs : sleepers, lovers, slippers and the to-do list.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) =>
    name.startsWith(".") && name.endsWith(".js") ? next(name.replace(/\.js$/, ".ts"), context) : next(name, context),
});
const { Residents, RULES } = await import("../src/sim/residents.ts");
const { Tasks } = await import("../src/sim/tasks.ts");
const { Song, CALL } = await import("../src/sim/call.ts");

const DT = 1 / 60;
const far = { x: 0, y: 100, z: 0, vx: 0, vy: 0, vz: 0, still: false };
const fresh = (seed = 0.5) => new Residents(typeof seed === "function" ? seed : () => seed);
const run = (r, seconds, bird = far) => {
  for (let t = 0; t < seconds; t += DT) r.update(DT, bird);
};
const get = (r, id) => r.targets.find((t) => t.id === id);

test("a full song from the window sill wakes every kind of sleeper; one shy call wakes nobody", () => {
  for (const id of ["sleep-1", "sleep-2", "sleep-3", "sleep-4", "nap-bench"]) {
    const r = fresh();
    const t = get(r, id);
    const song = new Song();
    const first = song.press();
    r.noise(t.x, t.y, t.z + 2, first.reach, first.power);
    assert.equal(t.mood, "calm", `${id} woke at the first call`);
    for (let i = 1; i < CALL.steps; i += 1) {
      for (let s = 0; s < song.beat - DT / 2; s += DT) song.update(DT);
      const { beat } = song;
      run(r, beat);
      const call = song.press();
      assert.equal(call.kind, "note");
      r.noise(t.x, t.y, t.z + 2, call.reach, call.power);
    }
    assert.notEqual(t.mood, "calm", `${id} slept through it, meter ${t.meter}`);
  }
});
test("lovers: the later the call, the more points", () => {
  const score = (wait) => {
    const r = fresh();
    run(r, wait);
    const t = get(r, "lovers-1");
    r.noise(t.x, t.y, t.z + 3, 15, 0.15);
    return r.events.find((e) => e.type === "snap" && e.target === t).points;
  };
  const [early, middle, late] = [score(2), score(RULES.romance * 0.6), score(RULES.romance * 0.92)];
  assert.ok(early < middle && middle < late, `${early} ${middle} ${late}`);
});
test("left alone, lovers kiss and then start over", () => {
  const r = fresh();
  run(r, RULES.romance + 0.5);
  assert.equal(get(r, "lovers-1").mood, "kissing");
  run(r, RULES.kiss + 0.5);
  assert.equal(get(r, "lovers-1").mood, "calm");
  assert.ok(get(r, "lovers-1").meter < 0.1);
});
test("the angry calm down, and the same joke pays half", () => {
  const r = fresh();
  r.offend("reader");
  run(r, RULES.startled + RULES.angry + 1);
  assert.equal(get(r, "reader").mood, "calm");
  r.offend("reader");
  const [first, second] = r.events.filter((e) => e.type === "snap").map((e) => e.points);
  assert.equal(second, first / 2);
});
test("slippers hit a sitting bird and can be dodged by a flying one", () => {
  let s = 7;
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let hits = 0;
  let dodges = 0;
  for (let i = 0; i < 40; i += 1) {
    const r = fresh(random);
    const sitting = { ...far, x: 0, y: 4, z: 10, still: true };
    r.release(0, 1.8, 0, sitting);
    run(r, 2, sitting);
    hits += r.events.filter((e) => e.type === "hit").length;
    // Turns hard the moment it is thrown.
    const q = fresh(random);
    const bird = { ...far, x: 0, y: 6, z: 10, vx: 9, vz: 0 };
    q.release(0, 1.8, 0, bird);
    bird.vx = 6;
    bird.vy = 5;
    for (let t = 0; t < 2; t += DT) {
      bird.x += bird.vx * DT;
      bird.y += bird.vy * DT;
      q.update(DT, bird);
    }
    dodges += q.events.filter((e) => e.type === "hit").length === 0 ? 1 : 0;
  }
  assert.ok(hits >= 36, `only ${hits} of 40 hit a sitting bird`);
  assert.ok(dodges >= 34, `only ${dodges} of 40 dodged`);
});
test("tasks count each sleeper once and finish", () => {
  const t = new Tasks();
  t.add("sleepers", "a");
  t.add("sleepers", "a");
  assert.equal(t.list.find((x) => x.id === "sleepers").have, 1);
  for (const task of t.list) for (let i = 0; i < task.need; i += 1) t.add(task.id, `k${i}`);
  assert.ok(t.finished);
  assert.equal(t.share, 1);
});
test("couples are adults", () => {
  for (const t of fresh().targets.filter((x) => x.kind === "lovers"))
    for (const m of t.members) assert.ok(!["student", "studentgirl"].includes(m.kind), `${t.id} uses ${m.kind}`);
});
