// Steady cost of single views, for tools/play.mjs: each view stands still for two whole windows and
// only the last TN_FRAME_BUDGET window counts. Same --url and --views as look.mjs.
import { VIEWS } from "./look.mjs";
export default async ({ page, log, args }) => {
  const at = args.indexOf("--views");
  const names = at < 0 ? ["green", "street", "hawker", "prom"] : args[at + 1].split(",");
  await page.waitForFunction(() => globalThis.cityStage?.ready === true, null, { timeout: 45000 });
  for (const name of names) {
    await page.evaluate((p) => globalThis.cityStage.view(...p), VIEWS[name]);
    const from = log.length;
    const windows = () => log.slice(from).filter((l) => l.includes("TN_FRAME_BUDGET:"));
    for (let i = 0; i < 90 && windows().length < 3; i += 1) await page.waitForTimeout(200);
    const line = windows().at(-1);
    if (line === undefined) {
      console.log(`${name}: no window`);
      continue;
    }
    const d = JSON.parse(line.slice(line.indexOf("TN_FRAME_BUDGET:") + 16));
    const p = d.passes ?? {};
    const n = (v) => (typeof v === "number" ? Math.round(v * 10) / 10 : v);
    console.log(
      `${name}: fps ${d.fps} frame ms ${n(d.presented?.p50)}/${n(d.presented?.p95)} gpu p50 ${n(d.gpu?.p50)} (main ${n(d.gpuMain)} shadow ${n(d.gpuShadow)} other ${n(d.gpuOther)} n=${d.gpu?.samples}) draws main ${p.main?.draws?.p50} shadow ${p.shadow?.draws?.p50} ktri main ${n((p.main?.triangles?.p50 ?? 0) / 1000)} shadow ${n((p.shadow?.triangles?.p50 ?? 0) / 1000)} scale ${d.surface?.resolutionScale} js ${n(d.frame?.p50)}`,
    );
  }
};
