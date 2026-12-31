// node tools/play.mjs --size 1280x720 --url "http://127.0.0.1:5199/main.html?test=1" --script tools/assist.mjs --out assist
// What helps the player: the lens off a wall at his back, E onto a perch some metres away, the mark where a
// dropping lands, G for another job, the right mouse to look round without turning. Fails if one does not work.
export default async ({ page, shot }) => {
  const must = (ok, what) => { console.log(`${ok ? "ok" : "FAIL"}: ${what}`); if (!ok) throw new Error(what); };
  const wait = (ms) => page.waitForTimeout(ms);
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 90000 });
  await wait(3500);

  // On every sill, whichever way he looks, the lens keeps its distance and he stays in the picture.
  const sills = await page.evaluate(() => uwu.city.perches.filter((p) => /^sill:sleep-[1-4]$/.test(p.id)).map((p) => p.id));
  must(sills.length === 4, "four sills");
  for (const id of sills)
    for (const turn of [0, 1.57, 3.14, 4.71]) {
      await page.evaluate(([id, turn]) => {
        const p = uwu.city.perches.find((q) => q.id === id);
        uwu.flight.place(p.x, p.y, p.z, p.yaw, "perch");
        uwu.view.set(p.yaw + turn, -0.1);
      }, [id, turn]);
      await wait(1100);
      const [far, x, y] = await page.evaluate(() => {
        const { camera: c, flight: f } = uwu;
        const v = c.position.clone().set(f.x, f.y, f.z);
        const d = v.distanceTo(c.position);
        v.project(c);
        return [d, v.x, v.y];
      });
      must(far > 0.7 && Math.abs(x) < 1 && Math.abs(y) < 1, `${id} turned ${turn}: lens ${far.toFixed(2)} m off, bird in the picture`);
    }

  // Flying past a perch: a ring shows it, E sits him down on it.
  await page.evaluate(() => {
    const p = uwu.city.perches.find((q) => q.name && Math.hypot(q.x, q.z) > 60 && !q.id.startsWith("sill"));
    globalThis.goal = p;
    uwu.flight.place(p.x - 2.6, p.y + 1.2, p.z, Math.PI / 2, "fly");
    uwu.view.set(Math.PI / 2, 0);
  });
  await page.waitForFunction(() => /perch/.test(document.body.innerText), null, { timeout: 1000, polling: 20 });
  await page.keyboard.press("KeyE");
  await wait(300);
  must(await page.evaluate(() => uwu.flight.mode === "perch" && Math.hypot(uwu.flight.x - goal.x, uwu.flight.z - goal.z) < 0.1), "E from the air lands on the perch");

  // Over somebody's head the mark is on the ground and bright.
  await page.evaluate(() => {
    const p = uwu.city.pillars.filter((q) => q.radius === 0.2 && q.minY === 0).sort((a, b) => Math.hypot(a.x - 12, a.z + 12) - Math.hypot(b.x - 12, b.z + 12))[0];
    uwu.flight.place(p.x, 5, p.z, 0, "perch");
    uwu.view.set(0.6, -1);
  });
  await wait(700);
  await shot("mark");
  must(await page.evaluate(() => uwu.droppings.mark.visible && uwu.droppings.mark.material.opacity === 1), "the mark is bright under the bird");

  // G leads to other jobs in turn.
  const led = () => page.evaluate(() => uwu.led());
  const names = new Set([await led()]);
  for (let i = 0; i < 4; i += 1) { await page.keyboard.press("KeyG"); await wait(150); names.add(await led()); }
  must(names.size >= 4, `G leads to ${[...names].join(", ")}`);

  // With the right mouse held the look turns and the flight does not.
  await page.evaluate(() => { uwu.flight.place(150, 30, 0, 0, "fly"); uwu.view.set(0, 0); });
  await page.keyboard.down("KeyW");
  await wait(300);
  await page.mouse.down({ button: "right" });
  for (let i = 1; i <= 10; i += 1) { await page.mouse.move(640 + i * 40, 360); await wait(30); }
  const yaws = await page.evaluate(() => [uwu.flight.yaw, uwu.camera.getWorldDirection(uwu.camera.position.clone()).x]);
  await shot("round");
  await page.mouse.up({ button: "right" });
  await wait(300);
  const later = await page.evaluate(() => uwu.camera.getWorldDirection(uwu.camera.position.clone()).x);
  await page.keyboard.up("KeyW");
  must(Math.abs(yaws[0]) < 0.1 && Math.abs(yaws[1]) > 0.3, `looks round (${yaws[1].toFixed(2)}) and flies straight (${yaws[0].toFixed(2)})`);
  must(Math.abs(later) < 0.1, "the look comes back");
};
