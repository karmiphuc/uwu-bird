// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/casters.mjs --out casters
// Lists what casts shadows in the city, by triangles.
export default async ({ page }) => {
  await page.waitForFunction(() => globalThis.uwu !== undefined, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  console.log(await page.evaluate(() => {
    const rows = [];
    uwu.city.root.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry; const range = g.drawRange.count === Infinity ? (g.index?.count ?? g.attributes.position.count) : g.drawRange.count;
      const n = o.isInstancedMesh ? o.count : g.isInstancedBufferGeometry ? g.instanceCount : 1;
      rows.push({ name: o.name || o.constructor.name, cast: o.castShadow, layers: o.layers.mask, each: range / 3, n, tris: (range / 3) * n });
    });
    rows.sort((a, b) => b.tris - a.tris);
    const sum = (f) => Math.round(rows.filter(f).reduce((s, r) => s + r.tris, 0) / 1000);
    return [`casting ${sum((r) => r.cast)}k, on extra layers ${sum((r) => r.layers !== 1)}k, all ${sum(() => true)}k`, ...rows.slice(0, 28).map((r) => `${r.cast ? "casts" : "     "} layers ${r.layers} ${Math.round(r.tris / 1000)}k = ${Math.round(r.each)} x ${r.n}  ${r.name}`)].join("\n");
  }));
};
