// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/spots.mjs --out spots
// The awkward places: roof edge from below and above, the dive, the guide high up.
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(2000);
  const guide = () => page.evaluate(() => document.body.innerText.match(/[^\n]+, \d+ m( above| below)?(?=\n)/)?.[0]);
  const at = async (name, x, y, z, yaw, pitch, mode = "perch") => {
    await page.evaluate(([x, y, z, a, p, m]) => { uwu.flight.place(x, y, z, a, m); uwu.view.set(a, p); }, [x, y, z, yaw, pitch, mode]);
    await page.waitForTimeout(900);
    await shot(name);
    console.log(name, "|", await guide());
  };
  await at("market-edge", -466, 4.2, 722, 3.4, 0.1);
  await at("market-in", -452, 3, 700, 0.25, 0.1);
  await at("market-roof", -455, 9.5, 708, 3.4, -0.35);
  for (const [name, x, y, z, yaw, pitch] of [["dive", -60, 75, 60, 1.2, -0.7], ["dive-side", 60, 60, 20, 2.2, -0.5]]) {
    await page.evaluate(([x, y, z, a, p]) => { uwu.flight.place(x, y, z, a, "perch"); uwu.view.set(a, p); }, [x, y, z, yaw, pitch]);
    await page.waitForTimeout(200);
    await page.keyboard.press("Space");
    await page.keyboard.down("ShiftLeft");
    await page.waitForTimeout(900);
    if (name === "dive-side") await page.evaluate(() => uwu.view.set(uwu.flight.yaw + 0.7, -0.5));
    await shot(name);
    console.log(name, "|", await guide());
    await page.keyboard.up("ShiftLeft");
  }
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
