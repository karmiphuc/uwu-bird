// node tools/play.mjs --url http://127.0.0.1:5210/ --script tools/real.mjs --out real
// The page a player opens: start, fly, sing, pause, go on. Uses nothing but the screen, mouse and keys.
export default async ({ page, shot, log }) => {
  const t0 = Date.now();
  const text = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  await page.getByRole("button", { name: "Wake them up" }).waitFor({ timeout: 60000 });
  console.log(`title after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await page.waitForTimeout(800);
  await shot("title");
  await page.getByRole("button", { name: "Wake them up" }).click();
  await page.waitForTimeout(700);
  console.log("mouse captured:", await page.evaluate(() => document.pointerLockElement !== null));
  await page.keyboard.press("Space");
  await page.keyboard.down("KeyW");
  for (let i = 1; i <= 12; i += 1) { await page.mouse.move(800 + i * 14, 450 - i * 3); await page.waitForTimeout(60); }
  await page.waitForTimeout(1500);
  await shot("fly");
  console.log("flying:", (await text()).match(/\d+ km\/h, \d+ m up/)?.[0]);
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(150);
  console.log("sang:", /UWU UWU|UWU(?! Bird)/.test((await text()).replace(/Sing the FULL UWU/, "")));
  await page.keyboard.up("KeyW");
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(500);
  console.log("paused:", /Paused/.test(await text()));
  await page.waitForTimeout(1300);
  await page.getByRole("button", { name: "Start again" }).click();
  await page.getByRole("button", { name: "Wake them up" }).waitFor({ timeout: 30000 });
  console.log("restarted: title shows again");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Wake them up" }).click();
  await page.waitForTimeout(1200);
  await shot("again");
  console.log("again:", (await text()).match(/\d+ km\/h, \d+ m up/)?.[0]);
  console.log(log.filter((l) => /^\[(error|pageerror)|FALLBACK|LOST/.test(l)).slice(0, 6).join("\n").slice(0, 1500));
};
