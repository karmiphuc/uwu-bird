// node tools/play.mjs --uncapped --size 1920x1080 --url "http://127.0.0.1:5199/main.html?test=1&tier=high" --script tools/cost.mjs --out cost
// What a picture really costs: with the frame limit off, milliseconds per picture at six places, then with
// one part switched off at a time (three rounds, middle value), so that the dearest part shows.
const PLACES = { roost: [-30, 9, 40, 1.2], grove: [930, 24, 440, 1], quay: [-548, 7, -60, -1.9], cbd: [-90, 90, 420, -1.5], shells: [-110, 16, -190, 1.7], market: [-441, 3, 716, 3.4] };
const PARTS = process.env.PARTS?.split(",") ?? ["shadow", "grass", "water", "people", "pigeons", "leaves:far", "trunks", "town", "beyond", "hero", "near", "ground", "bridge|quay|paint", "car", "horizon"];
export default async ({ page, args }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 90000 });
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    globalThis.cost = (n = 45) => new Promise((done) => {
      const t = []; let i = 0;
      const tick = (now) => { t.push(now); if (i++ < n) requestAnimationFrame(tick); else done((t.at(-1) - t[5]) / (t.length - 6)); };
      requestAnimationFrame(tick);
    });
    globalThis.hide = (part, off) => {
      if (part === "shadow") { uwu.stage.key.castShadow = !off; return; }
      const roots = { people: [uwu.crowd.root], pigeons: [uwu.flocks.root] }[part];
      const list = roots ?? []; const re = new RegExp(part);
      if (!roots) uwu.city.root.traverse((o) => { if (o.isMesh || o.name === "grass") if (re.test(o.name)) list.push(o); });
      for (const o of list) { if (off) { o.userData.was = o.layers.mask; o.layers.mask = 0; if (roots || part === "grass") o.visible = false; } else { o.layers.mask = o.userData.was; if (roots || part === "grass") o.visible = true; } }
    };
  });
  const only = args.includes("--at") ? args[args.indexOf("--at") + 1].split(",") : Object.keys(PLACES);
  for (const name of only) {
    const r = await page.evaluate(async ([[x, y, z, a], parts]) => {
      uwu.flight.place(x, y, z, a, "perch"); uwu.view.set(a, -0.05);
      await new Promise((d) => setTimeout(d, 2500));
      const mid = (v) => v.sort((p, q) => p - q)[1];
      const all = [await cost(90)]; const cut = {};
      for (let round = 0; round < 3; round += 1) for (const p of parts) {
        const before = await cost(); hide(p, true); await cost(10); const off = await cost(); hide(p, false); await cost(10);
        (cut[p] ??= []).push(before - off); all.push(before);
      }
      return { all: all.sort((p, q) => p - q)[Math.floor(all.length / 2)], cut: Object.entries(cut).map(([p, v]) => [p, mid(v)]).sort((p, q) => q[1] - p[1]) };
    }, [PLACES[name], PARTS]);
    console.log(`${name}: ${r.all.toFixed(2)} ms | ${r.cut.filter((c) => c[1] > 0.15).map(([p, v]) => `${p} ${v.toFixed(1)}`).join(", ")}`);
  }
};
