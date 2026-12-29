// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/gpu.mjs --out gpu
// Asks the graphics chip itself when each picture was finished. The browser's frame counter can say 60
// while the chip is far behind, so this is the number that counts.
export default async ({ page, log }) => {
  await page.evaluate(() => {
    const g = (globalThis.gpuLog = { done: [], late: [], submits: 0 });
    const submit = GPUQueue.prototype.submit;
    let asked = false;
    GPUQueue.prototype.submit = function (buffers) {
      submit.call(this, buffers);
      g.submits += 1;
      if (asked) return;
      asked = true;
      // Once per frame, after everything of that frame was handed over.
      queueMicrotask(() => setTimeout(() => {
        asked = false;
        const t = performance.now();
        this.onSubmittedWorkDone().then(() => { const n = performance.now(); g.done.push(n); g.late.push(n - t); });
      }, 0));
    };
  });
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(3000);
  const look = async (name) => {
    const r = await page.evaluate(() => new Promise((done) => {
      const g = globalThis.gpuLog; g.done.length = 0; g.late.length = 0; g.submits = 0;
      let frames = 0; const start = performance.now();
      const tick = (now) => { frames += 1; if (now - start < 3000) requestAnimationFrame(tick); else done({ frames, done: [...g.done], late: [...g.late], submits: g.submits }); };
      requestAnimationFrame(tick);
    }));
    const mid = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? -1;
    const gaps = r.done.slice(1).map((t, i) => t - r.done[i]);
    const tier = log.filter((l) => l.includes("TN_QUALITY_TIER")).at(-1)?.match(/TIER (\w+).*costMs=([\d.]+)/);
    console.log(name.padEnd(9), `browser ${(r.frames / 3).toFixed(0)}/s, chip finished ${(r.done.length / 3).toFixed(0)}/s, gap ${mid(gaps).toFixed(1)} ms worst ${Math.max(...gaps).toFixed(0)}, delay ${mid(r.late).toFixed(1)} ms, submits/frame ${(r.submits / r.frames).toFixed(1)}, engine says ${tier?.[1]} ${tier?.[2]} ms`);
  };
  await look("roost");
  for (const id of ["lovers-1", "sleep-1", "wedding", "hawker-1"]) {
    await page.evaluate((id) => uwu.visit(id), id);
    await page.waitForTimeout(1200);
    await look(id);
  }
  await page.evaluate(() => { uwu.flight.place(-30, 9, 40, Math.PI * 0.85, "perch"); uwu.view.set(Math.PI * 0.85, -0.06); });
  await page.keyboard.press("Space");
  await page.keyboard.down("KeyW");
  await look("flying");
  await page.keyboard.up("KeyW");
};
