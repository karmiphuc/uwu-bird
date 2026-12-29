// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/tour.mjs --out tour
// Flies through the city with real keys and measures every frame on the way. Finds stutter and walls.
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(2500);
  const legs = [
    ["green", [-30, 9, 40], Math.PI * 0.85], ["street", [88, 5, 62], Math.PI], ["block", [-20, 24, -30], Math.PI], ["bay", [10, 12, 60], 0.15], ["gardens", [-60, 14, 10], -Math.PI / 2 - 0.2], ["hawker", [50, 3, -24], Math.PI / 2],
  ];
  for (const [name, [x, y, z], yaw] of legs) {
    await page.evaluate(([px, py, pz, a]) => { uwu.flight.place(px, py, pz, a, "perch"); uwu.view.set(a, -0.06); }, [x, y, z, yaw]);
    await page.waitForTimeout(250);
    await page.keyboard.press("Space");
    await page.keyboard.down("KeyW");
    const run = page.evaluate(() => new Promise((done) => {
      const gaps = []; let last = performance.now(); const start = last; let bumps = 0; let mode = "";
      const tick = (now) => { gaps.push(now - last); last = now; if (uwu.flight.mode === "tumble" && mode !== "tumble") bumps += 1; mode = uwu.flight.mode;
        if (now - start < 3200) requestAnimationFrame(tick);
        else { const s = [...gaps].sort((a, b) => a - b); const at = (q) => s[Math.floor(q * (s.length - 1))].toFixed(1); done(`fps ${(gaps.length / 3.2).toFixed(0)} median ${at(0.5)} p95 ${at(0.95)} worst ${at(1)} ms, mode ${mode}, tumbles ${bumps}, km/h ${(uwu.flight.speed * 3.6).toFixed(0)}`); } };
      requestAnimationFrame(tick);
    }));
    await page.waitForTimeout(1500);
    await shot(name);
    console.log(name, await run);
    await page.keyboard.up("KeyW");
  }
  // A dive from the roof, seen from behind.
  await page.evaluate(() => { uwu.flight.place(-20, 40, -30, 0.4, "perch"); uwu.view.set(0.4, -0.7); });
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await page.keyboard.down("ShiftLeft");
  await page.waitForTimeout(900);
  await shot("dive");
  await page.keyboard.up("ShiftLeft");
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
