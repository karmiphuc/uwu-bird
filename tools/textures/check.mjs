// Runs the solids check on the stage: node tools/play.mjs --out check --url …/src/stage/city.html --script tools/textures/check.mjs
export default async ({ page }) => {
  await page.waitForFunction(() => globalThis.cityStage?.ready === true, null, { timeout: 45000 });
  const wrong = await page.evaluate(() => globalThis.cityStage.check());
  console.log(wrong.length === 0 ? "check: PASS" : `check: ${wrong.length} wrong\n${wrong.join("\n")}`);
};
