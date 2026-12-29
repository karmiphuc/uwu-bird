// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/menus.mjs --out menus
// Title, start, Esc to pause, resume, all jobs done, keep flying.
export default async ({ page, shot, log }) => {
  const state = () => page.evaluate(() => ({ locked: document.pointerLockElement !== null, text: document.body.innerText.replace(/\s+/g, " ").slice(0, 90) }));
  const press = (name) => page.getByRole("button", { name }).click({ timeout: 60000 });
  await page.getByRole("button", { name: "Wake them up" }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  await shot("title");
  await press("Wake them up");
  await page.waitForTimeout(900);
  console.log("playing", JSON.stringify(await state()));
  await shot("play");
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(500);
  console.log("paused", JSON.stringify(await state()));
  await shot("pause");
  await page.waitForTimeout(1200);
  await press("Keep flying");
  await page.waitForTimeout(600);
  console.log("resumed", JSON.stringify(await state()));
  console.log("lookouts", await page.evaluate(() => JSON.stringify([...new Set(uwu.city.perches.map((p) => p.name).filter(Boolean))])));
  await page.evaluate(() => { for (const t of uwu.tasks.list) for (let i = 0; i < t.need; i += 1) uwu.tasks.add(t.id, `test${i}`); });
  await page.waitForTimeout(700);
  await shot("ending");
  await press("Keep annoying people");
  await page.waitForTimeout(500);
  console.log("after", JSON.stringify(await state()));
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
