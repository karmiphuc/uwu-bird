// node tools/play.mjs --url http://127.0.0.1:5199/main.html --script tools/fly.mjs --out fly
// A short flight by real keys: sit, take off, cruise, dive, call three times on the beat.
export default async ({ page, shot, log }) => {
  const hud = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 300));
  await page.waitForFunction(() => /km\/h/.test(document.body.innerText), null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  await shot("perch");
  console.log(await hud());
  await page.mouse.click(700, 400);
  await page.waitForTimeout(780);
  await page.mouse.click(700, 400);
  await page.waitForTimeout(120);
  await shot("call");
  console.log(await hud());
  await page.keyboard.press("Space");
  await page.keyboard.down("w");
  await page.waitForTimeout(1200);
  await shot("cruise");
  console.log(await hud());
  await page.waitForTimeout(1500);
  await shot("cruise2");
  console.log(await hud());
  await page.keyboard.down("Shift");
  await page.waitForTimeout(700);
  await shot("dive");
  console.log(await hud());
  await page.keyboard.up("Shift");
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await page.waitForTimeout(1500);
  await shot("brake");
  console.log(await hud());
  await page.keyboard.up("s");
  console.log(log.filter((l) => /^\[(error|pageerror)|FRAME_BUDGET/.test(l)).slice(-6).join("\n").slice(0, 1800));
};
