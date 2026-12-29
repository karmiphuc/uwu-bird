// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/rob.mjs --out rob
// Robs a flock with the real F key, flies off, eats; then laughs at an angry man with the real Q key.
export default async ({ page, shot, log }) => {
  await page.waitForFunction(() => globalThis.uwu !== undefined, null, { timeout: 60000 });
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const ev = (f, a) => page.evaluate(f, a);
  const news = async (what) => console.log(what, await ev(() => JSON.stringify({ carrying: uwu.pigeons.carrying, chase: uwu.pigeons.birds.filter((b) => b.mode === "chase").length, tasks: uwu.tasks.list.filter((t) => t.have > 0).map((t) => `${t.id} ${t.have}/${t.need}`) })));
  await ev(() => { const f = uwu.pigeons.foods[3]; uwu.flight.place(f.x + 2.4, 0.9, f.z + 2.4, Math.PI * 1.25, "perch"); uwu.view.set(Math.PI * 1.25, -0.25); });
  await page.waitForTimeout(700);
  await shot("flock");
  await ev(() => { const f = uwu.pigeons.foods[3]; uwu.flight.place(f.x + 0.3, 0.12, f.z + 0.3, Math.PI * 1.25, "perch"); uwu.view.set(Math.PI * 1.25, -0.12); });
  await page.waitForTimeout(350);
  await shot("close");
  await page.keyboard.press("KeyF");
  await page.waitForTimeout(120);
  await news("stole");
  await page.keyboard.press("Space");
  await page.waitForTimeout(500);
  await shot("away");
  await page.waitForTimeout(1500);
  await shot("chase");
  await news("flying");
  await ev(() => uwu.flight.place(-18, 14, 2, 0, "perch"));
  await page.waitForTimeout(1900);
  await news("sat down");
  await ev(() => { uwu.visit("reader"); uwu.residents.offend("reader"); });
  await page.waitForTimeout(1350);
  await page.keyboard.press("KeyQ");
  await page.waitForTimeout(180);
  await shot("laugh");
  await news("laughed");
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
