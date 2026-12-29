// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/visit.mjs --out visit [--ids lovers-1,zen] [--quiet]
// Sets the bird down in front of each victim, looks at them, annoys them, takes pictures and measures frames.
export default async ({ page, shot, log, args }) => {
  const i = args.indexOf("--ids");
  await page.waitForFunction(() => globalThis.uwu !== undefined, null, { timeout: 60000 });
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const ids = i < 0 ? await page.evaluate(() => globalThis.uwu.residents.targets.map((t) => t.id)) : args[i + 1].split(",");
  const frames = () => page.evaluate(() => new Promise((done) => {
    const gaps = [];
    let last = performance.now();
    const tick = (now) => {
      gaps.push(now - last);
      last = now;
      if (gaps.length < 60) requestAnimationFrame(tick);
      else { gaps.sort((a, b) => a - b); done(`median ${gaps[30].toFixed(1)} ms, slow ${gaps[57].toFixed(1)} ms`); }
    };
    requestAnimationFrame(tick);
  }));
  for (const id of ids) {
    await page.evaluate((q) => globalThis.uwu.visit(q), id);
    await page.waitForTimeout(500);
    console.log(id, await frames());
    if (args.includes("--quiet")) { await shot(id); continue; }
    await shot(`${id}-calm`);
    await page.evaluate((q) => globalThis.uwu.residents.offend(q), id);
    await page.waitForTimeout(450);
    await shot(`${id}-startled`);
    await page.waitForTimeout(1300);
    await shot(`${id}-angry`);
  }
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
