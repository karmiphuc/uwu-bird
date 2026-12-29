// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/leaves.mjs --out leaves
// Switches off one kind of light on the leaves at a time, same view, to see which one burns them white.
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => {
    const found = new Map();
    uwu.city.root.traverse((o) => { for (const m of [o.material].flat()) if (m?.twoSidedFoliage) found.set(m.uuid, m); });
    globalThis.leafy = [...found.values()];
    return leafy.map((m) => ({ type: m.type, color: m.color?.getHexString(), sub: m.subsurfaceColor?.toArray?.().map((v) => +v.toFixed(3)), rough: m.roughness, env: m.envMapIntensity, emissive: !!m.emissiveNode, map: m.map?.name || m.map?.image?.src?.slice(-30) }));
  });
  console.log(JSON.stringify(info));
  const tries = {
    base: () => {},
    nosub: () => leafy.forEach((m) => { m.userData.s = m.subsurfaceColor.clone(); m.subsurfaceColor.setScalar(0); m.needsUpdate = true; }),
    dark: () => leafy.forEach((m) => { m.color.multiplyScalar(0.3); }),
    nofoliage: () => leafy.forEach((m) => { m.twoSidedFoliage = false; m.needsUpdate = true; }),
  };
  for (const [name, change] of Object.entries(tries)) {
    await page.evaluate(`(${change})()`);
    await page.waitForTimeout(700);
    await shot(name);
  }
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
