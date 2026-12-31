// node --test tests/log.test.mjs : the bird log and the saved to-do list.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve: (name, context, next) =>
    name.startsWith(".") && name.endsWith(".js") ? next(name.replace(/\.js$/, ".ts"), context) : next(name, context),
});
const { BirdLog, RANKS, STICKERS, rankOf } = await import("../src/sim/log.ts");
const { Tasks } = await import("../src/sim/tasks.ts");

test("a sticker is told once, a rank when its points are reached", () => {
  const log = new BirdLog();
  assert.deepEqual(log.earned(), []);
  log.add("wake");
  assert.deepEqual(log.earned().map((e) => e.sticker?.id), ["first"]);
  log.add("wake");
  assert.deepEqual(log.earned(), []);
  log.add("points", RANKS[1][0]);
  assert.deepEqual(log.earned(), [{ rank: RANKS[1][1] }]);
  log.most("chain", 8);
  log.most("chain", 3);
  assert.equal(log.stats.chain, 8);
});
test("a log comes back without telling old news, and rubbish does no harm", () => {
  const log = new BirdLog();
  log.load({ wake: 3, points: 5000, chain: "8", km: Number.NaN, poop: -4, evil: 1 });
  assert.deepEqual(log.stats, { wake: 3, points: 5000 });
  assert.deepEqual(log.earned(), []);
  for (const bad of [null, undefined, "x", 4, []]) {
    log.load(bad);
    assert.deepEqual(log.stats, {});
  }
});
test("ranks fill up to the last", () => {
  assert.equal(rankOf(0).name, RANKS[0][1]);
  const top = rankOf(1e9);
  assert.equal(top.name, RANKS.at(-1)[1]);
  assert.equal(top.share, 1);
  assert.equal(new Set(STICKERS.map((s) => s.id)).size, STICKERS.length);
});
test("the to-do list comes back as it was", () => {
  const a = new Tasks();
  a.add("sleepers", "sleep-1");
  a.add("sleepers", "sleep-2");
  a.add("full");
  a.add("mock");
  const b = new Tasks();
  b.load(JSON.parse(JSON.stringify(a.saved)));
  assert.deepEqual(b.list, a.list);
  assert.equal(b.add("sleepers", "sleep-1"), false);
  assert.equal(b.has("sleepers", "sleep-2"), true);
  b.load({ sleepers: { have: "9", keys: 3 }, full: null, nothing: { have: 2 } });
  assert.equal(b.share, 0);
});
