// node tools/play.mjs --size 1280x720 --url "http://127.0.0.1:5199/main.html?test=1" --script tools/egg.mjs --out egg
// The egg and the crows by real flight: only the start beside the mate is given. The mouse is steered by a script,
// every act is a key. Fails if the egg cannot be taken, the crows do not come, or cannot be lost, or no egg is laid.
export const layEgg = async (page, shot = async () => {}) => {
  const must = (ok, what) => { console.log(`${ok ? "ok" : "FAIL"}: ${what}`); if (!ok) throw new Error(what); };
  const N = { x: -152, y: 11.6, z: -205 };
  const until = (what, ms) => page.waitForFunction(what, null, { timeout: ms, polling: 16 }).then(() => true, () => false);
  const steer = (to) => page.evaluate((to) => {
    clearInterval(globalThis.steering);
    globalThis.steering = setInterval(() => { const f = uwu.flight; uwu.view.set(Math.atan2(to.x - f.x, to.z - f.z), Math.atan2(to.y - f.y, Math.hypot(to.x - f.x, to.z - f.z))); }, 16);
  }, to);
  const t0 = Date.now();
  await page.evaluate(() => { const m = uwu.crows.mate; uwu.flight.place(m.x + 1.3, 0.12, m.z + 0.9, -2.2, "walk"); uwu.view.set(-2.2, 0.1); });
  await page.waitForTimeout(400);
  await shot("mate");
  await page.keyboard.press("KeyF");
  must(await until(() => uwu.crows.egg === "bill", 1000), "the mate hands over the egg");
  await page.waitForTimeout(500);
  await shot("bill");
  for (let go = 1; go <= 5; go += 1) {
    await steer(N);
    await page.keyboard.press("Space");
    await page.keyboard.down("KeyW");
    must(await until(() => uwu.crows.hunting, 12000), `the crows come for him, try ${go}`);
    await shot(`alarm${go}`);
    await steer({ x: N.x + 160, y: 75, z: N.z + 60 });
    await page.waitForTimeout(2500);
    await shot(`chase${go}`);
    must(await until(() => !uwu.crows.hunting, 40000), "they give up");
    const lost = Date.now();
    await steer({ ...N, y: N.y + 1 });
    await page.keyboard.down("ShiftLeft");
    await until(() => Math.hypot(uwu.flight.x + 152, uwu.flight.y - 11.6, uwu.flight.z + 205) < 22, 9000);
    await page.keyboard.up("ShiftLeft");
    await page.keyboard.up("KeyW");
    await page.keyboard.down("KeyS");
    const there = await until(() => Math.hypot(uwu.flight.x + 152, uwu.flight.y - 11.6, uwu.flight.z + 205) < 4.4 && uwu.flight.speed < 14, 9000);
    await page.evaluate(() => clearInterval(globalThis.steering));
    await page.keyboard.press("KeyE");
    await page.keyboard.up("KeyS");
    const sat = await until(() => uwu.flight.mode === "perch", 300);
    console.log(`${((Date.now() - lost) / 1000).toFixed(1)} s later near the nest ${there}, on it ${sat}, ${await page.evaluate(() => `${uwu.flight.speed.toFixed(1)} m/s at ${uwu.flight.x.toFixed(0)} ${uwu.flight.y.toFixed(0)} ${uwu.flight.z.toFixed(0)}, crows ${uwu.crows.birds.map((b) => b.mode)}`)}`);
    if (sat) await page.waitForTimeout(1200), await shot(`nest${go}`);
    if (sat && (await until(() => uwu.crows.egg === "nest", 5000))) break;
  }
  await page.evaluate(() => clearInterval(globalThis.steering));
  must(await page.evaluate(() => uwu.crows.egg === "nest"), `the egg lies in the crows' nest after ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  await page.waitForTimeout(300);
  await shot("laid");
};
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 90000 });
  await page.waitForTimeout(800);
  await layEgg(page, shot);
  const task = await page.evaluate(() => uwu.tasks.list.find((t) => t.id === "egg").done);
  const bad = log.filter((l) => /^\[(error|pageerror)|FALLBACK|LOST/.test(l));
  if (!task || bad.length > 0) throw new Error(`job done: ${task}; ${bad.slice(0, 3).join(" ").slice(0, 600)}`);
};
