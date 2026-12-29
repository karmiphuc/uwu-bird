// What a crowd costs. node tools/play.mjs --url "http://127.0.0.1:5201/main.html?scene=people&crowd=40" --script tools/people/cost.mjs --out crowd40 --size 1600x900
export default async ({ page, shot, log }) => {
  await page.waitForFunction(() => globalThis.people !== undefined, null, { timeout: 45000 });
  await page.waitForTimeout(700);
  await shot("early");
  await page.waitForTimeout(6000);
  await page.evaluate(() => Object.assign(globalThis.people.cost, { js: 0, frames: 0 }) && Object.assign(globalThis.people.pose, { ms: 0, frames: 0, posed: 0 }));
  const from = log.length;
  const fps = await page.evaluate(async () => {
    const t = [];
    await new Promise((done) => { const f = (n) => { t.push(n); t.length < 360 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
    const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
    return { median: d[d.length >> 1].toFixed(2), p95: d[Math.floor(d.length * 0.95)].toFixed(2) };
  });
  const c = await page.evaluate(() => ({ cost: { ...globalThis.people.cost }, pose: { ...globalThis.people.pose } }));
  console.log(`frame ms median ${fps.median} p95 ${fps.p95} | people update ${(c.cost.js / c.cost.frames).toFixed(3)} ms | pose+look ${(c.pose.ms / c.pose.frames).toFixed(3)} ms for ${(c.pose.posed / c.pose.frames).toFixed(1)} people a frame`);
  for (const l of log.slice(from).filter((l) => l.includes("TN_FRAME_BUDGET")).slice(-1)) console.log(l.slice(0, 1800));
  await shot("late");
};
