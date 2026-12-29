// Turns each bedroom lamp on and off while the city runs, and measures how bright the shade gets.
// node tools/play.mjs --out lamps --url …/src/stage/city.html --script tools/textures/lamps.mjs
export default async ({ page, shot, log }) => {
  await page.waitForFunction(() => globalThis.cityStage?.ready === true, null, { timeout: 45000 });
  await page.evaluate(() => globalThis.cityStage.view(-47.4, 7.9, -72.2, -48.4, 7.0, -76));
  await page.waitForTimeout(1500);
  await shot("off");
  for (const id of await page.evaluate(() => [1, 2, 3, 4, 5, 6].map((k) => `sleep-${k}`))) {
    const error = await page.evaluate((w) => { try { globalThis.cityStage.lamp(w, true); return ""; } catch (e) { return String(e); } }, id);
    console.log(`lamp ${id}: ${error || "on"}`);
  }
  await page.waitForTimeout(900);
  await shot("on");
  await page.evaluate(() => [1, 2, 3, 4, 5, 6].forEach((k) => globalThis.cityStage.lamp(`sleep-${k}`, false)));
  await page.waitForTimeout(900);
  await shot("off-again");
  log.push("[lamps] done");
};
