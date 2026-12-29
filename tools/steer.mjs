// node tools/play.mjs --url http://127.0.0.1:5199/main.html --script tools/steer.mjs --out steer
// Mouse steering, walking off the ground, perching and going home, by real input.
export default async ({ page, shot, log }) => {
  const hud = (what) => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").split("R home ")[1]).then((t) => console.log(`${what}: ${t}`));
  await page.waitForFunction(() => /km\/h/.test(document.body.innerText), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.mouse.move(800, 450);
  await page.mouse.click(800, 450);
  await page.waitForTimeout(600);
  console.log("mouse captured:", await page.evaluate(() => document.pointerLockElement !== null));
  await page.keyboard.press("Space");
  await page.waitForTimeout(700);
  await shot("before");
  for (let i = 1; i <= 12; i += 1) await page.mouse.move(800 + i * 30, 450);
  await page.waitForTimeout(400);
  await shot("right");
  await hud("steered right");
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(1160, 450 + i * 28);
  await page.keyboard.down("s");
  await page.waitForTimeout(6000);
  await shot("landed");
  await hud("braked down to the ground");
  await page.keyboard.up("s");
  await page.keyboard.down("w");
  await page.waitForTimeout(1200);
  await shot("walk");
  await hud("walking");
  await page.keyboard.up("w");
  await page.keyboard.press("r");
  await page.waitForTimeout(500);
  await hud("home");
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  await page.keyboard.press("e");
  await page.waitForTimeout(500);
  await hud("perched again with E");
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).join("\n"));
};
