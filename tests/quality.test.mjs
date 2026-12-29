import assert from "node:assert/strict";
import { test } from "node:test";
import { EMERGENCY_MS, shownFrames } from "../src/render/shownFrames.ts";

const window = (p95, gpuMs) => ({ window: 1, frames: 300, fps: 60, presented: { p95 }, frame: { p95: 6 }, gpuMs, gpuAgeFrames: 1, gpu: { samples: 9, p50: gpuMs } });

test("a wild graphics meter cannot take the shadows away", () => {
  const seen = shownFrames(window(16.7, 132), "high");
  assert.equal(seen.gpuMs, undefined);
  assert.equal(seen.gpu, undefined);
  assert.equal(seen.presented.p95, 16.7);
});
test("a stutter does not push medium down to low, a slow machine does", () => {
  assert.ok(shownFrames(window(25, 5), "medium").presented.p95 < 16.7);
  assert.ok(shownFrames(window(EMERGENCY_MS + 1, 5), "medium").presented.p95 > EMERGENCY_MS);
});
test("high steps down when pictures really come late", () => {
  assert.equal(shownFrames(window(25, 5), "high").presented.p95, 25);
});
