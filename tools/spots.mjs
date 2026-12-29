// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/spots.mjs --out spots
// The awkward places: roof edge from below and above, the dive, the guide high up, both sides of a window.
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
  await at("edge-out", 59.5, 4.6, -24, Math.PI / 2, 0.1);
  await at("edge-in", 64, 4.4, -24, -Math.PI / 2, 0.1);
  await at("on-roof", 68, 7.4, -24, Math.PI / 2, -0.35);
  for (const [name, x, y, z, yaw, pitch] of [["dive", -20, 45, -30, 0.4, -0.7], ["dive-side", 20, 45, 20, 2.2, -0.5]]) {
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
  // Flies at the roof from every side: it must stop him or carry him, never let him inside the tiles.
  console.log("roof:", await page.evaluate(() => { let inside = 0; for (let x = 61; x <= 99; x += 0.25) { const b = uwu.city.boxes.filter((b) => x > b.minX && x < b.maxX && b.minZ < -24 && b.maxZ > -24 && b.maxY > 5.2 && b.minY > 4.5); if (b.length === 0) inside += 1; } return `${inside} gaps in the roof`; }));
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
