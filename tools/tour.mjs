// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/tour.mjs --out tour
// Flies through the city with real keys and measures every frame on the way. Finds stutter and walls.
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(2500);
  const legs = [
    ["park", [-30, 9, 40], 1.2], ["hotel", [-100, 14, 60], -1.5], ["bay", [60, 30, 60], 1.6], ["towers", [-90, 90, 420], -1.5], ["quay", [-572, 5, 20], 3.1], ["market", [-441, 3, 716], 3.4], ["shells", [-110, 16, -190], 1.7], ["grove", [930, 24, 440], 1.0],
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
  // A dive from above the hotel, seen from behind.
  await page.evaluate(() => { uwu.flight.place(-60, 75, 60, 1.2, "perch"); uwu.view.set(1.2, -0.7); });
  await page.waitForTimeout(200);
  await page.keyboard.press("Space");
  await page.keyboard.down("ShiftLeft");
  await page.waitForTimeout(900);
  await shot("dive");
  await page.keyboard.up("ShiftLeft");
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
