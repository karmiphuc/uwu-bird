// node tools/play.mjs --url http://127.0.0.1:5210/ --script tools/real.mjs --out real
// The page a player opens: start, fly, sing, pause, go on. Uses nothing but the screen, mouse and keys.
export default async ({ page, shot, log }) => {
  const must = (ok, what) => { console.log(`${ok ? "ok" : "FAIL"}: ${what}`); if (!ok) throw new Error(what); };
  const t0 = Date.now();
  const text = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  await page.getByRole("button", { name: "Wake them up" }).waitFor({ timeout: 60000 });
  console.log(`title after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  must(!log.some((l) => l.includes("TN_STARTUP_LATE")), "the curtain lifted because all was ready, not because time ran out");
  await page.waitForTimeout(800);
  await shot("title");
  await page.getByRole("button", { name: "Wake them up" }).click();
  await page.waitForTimeout(700);
  must(await page.evaluate(() => document.pointerLockElement !== null), "mouse captured");
  await page.keyboard.press("Space");
  await page.keyboard.down("KeyW");
  for (let i = 1; i <= 12; i += 1) { await page.mouse.move(800 + i * 14, 450 - i * 3); await page.waitForTimeout(60); }
  await page.waitForTimeout(1500);
  await shot("fly");
  must(/[1-9]\d* km\/h, \d+ m up/.test(await text()), "flying");
  await page.mouse.down(); await page.mouse.up();
  await page.waitForTimeout(150);
  must(/UWU UWU|UWU(?! Bird)/.test((await text()).replace(/Sing the FULL UWU/, "")), "sang");
  await page.keyboard.up("KeyW");
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(500);
  must(/Paused/.test(await text()), "paused");
  await page.waitForTimeout(1300);
  await page.getByRole("button", { name: "Start again" }).click();
  await page.getByRole("button", { name: "Wake them up" }).waitFor({ timeout: 30000 });
  console.log("restarted: title shows again");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Wake them up" }).click();
  await page.waitForTimeout(1200);
  await shot("again");
  must(/\d+ km\/h, \d+ m up/.test(await text()), "playing again");
  must(/Singapore is [01]% awake.* 0 km\/h, 7 m up/.test(await text()), "from the start, on his own branch");
  await page.evaluate(() => document.exitPointerLock());
  await page.waitForTimeout(1800);
  await page.getByRole("button", { name: "Start again" }).click();
  await page.getByRole("button", { name: "Three-minute rampage" }).click({ timeout: 30000 });
  await page.waitForTimeout(2500);
  must(/2:5\d left to annoy everybody/.test(await text()), "the rampage's clock runs");
  const bad = log.filter((l) => /^\[(error|pageerror)|FALLBACK|LOST/.test(l));
  console.log(bad.slice(0, 6).join("\n").slice(0, 1500));
  must(bad.length === 0, "no errors, no Three.js fallback");
};
