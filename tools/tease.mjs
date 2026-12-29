// node tools/play.mjs --url http://127.0.0.1:5199/main.html --script tools/tease.mjs --out tease
// From the roost: sing at the lovers below, get shouted at, take a slipper or dodge it.
export default async ({ page, shot, log }) => {
  const hud = (what) => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 700)).then((t) => console.log(`${what}: ${t}`));
  await page.waitForFunction(() => /km\/h/.test(document.body.innerText), null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  await page.mouse.click(800, 450);
  // Turn round and look down at the bench under the tree.
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(800 - i * 25, 450 + i * 22);
  await page.waitForTimeout(1200);
  await shot("before");
  await hud("before");
  for (let i = 0; i < 3; i += 1) {
    await page.waitForTimeout(i === 0 ? 0 : 740);
    await page.mouse.down();
    await page.mouse.up();
  }
  await page.waitForTimeout(700);
  await shot("snap");
  await hud("snap");
  for (let i = 0; i < 5; i += 1) {
    await page.waitForTimeout(900);
    await shot(`angry${i}`);
  }
  await hud("after");
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 8).join("\n").slice(0, 1500));
  console.log((log.filter((l) => /FRAME_BUDGET/.test(l)).at(-1) ?? "").slice(0, 60), (/"fps":[\d.]+/.exec(log.filter((l) => /FRAME_BUDGET/.test(l)).at(-1) ?? "") ?? [""])[0]);
};
