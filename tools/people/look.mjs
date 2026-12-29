// Pictures of the residents, several clips on one sheet.
// node tools/play.mjs --url "http://127.0.0.1:5201/main.html?scene=people&kinds=uncle" --script tools/people/look.mjs --out ppl --size 700x800 --kind uncle --clips sit_idle,sit_read [--at 0.3] [--views front,side]
//   --pair girl,guy --clips lean_bench,lean_mat   lovers    --faces   heads of every loaded kind    --bodies   every loaded kind standing
import { sharp } from "./person.mjs";
const V = {
  front: { x: 0.5, y: 1.35, z: 2.7, tx: 0, ty: 0.88, tz: 0.1, fov: 42 },
  side: { x: 2.6, y: 1.2, z: 0.6, tx: 0, ty: 0.85, tz: 0.1, fov: 42 },
  other: { x: -2.3, y: 1.4, z: 1.5, tx: 0, ty: 0.85, tz: 0.1, fov: 42 },
  back: { x: -0.8, y: 1.5, z: -2.6, tx: 0, ty: 0.9, tz: 0, fov: 42 },
  low: { x: 0.7, y: 0.8, z: 2.2, tx: 0, ty: 0.42, tz: 0.1, fov: 42 },
  bed: { x: 1.7, y: 1.75, z: 0.9, tx: 0, ty: 0.65, tz: -0.1, fov: 48 },
};
export default async ({ page, shot, args, log }) => {
  const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i < 0 ? d : args[i + 1]; };
  const list = (n, d) => opt(n, d).split(",");
  await page.waitForFunction(() => globalThis.people !== undefined, null, { timeout: 45000 }).catch(() => { console.log(log.slice(-25).join("\n")); throw new Error("the people scene did not start"); });
  await page.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }" });
  await page.waitForTimeout(3500);
  const pics = [];
  const snap = async (view, label) => {
    await page.evaluate((v) => Object.assign(globalThis.people.view, v), view);
    await page.waitForTimeout(Number(opt("hold", 450)));
    pics.push([await page.screenshot(), label]);
  };
  const kinds = await page.evaluate(() => [...globalThis.people.kinds]);
  const at = opt("at", undefined);
  const headOf = () => page.evaluate(() => globalThis.people.report()[0].top);
  const face = async (label, side = 0.16) => {
    await page.waitForTimeout(300);
    const [x, y, z] = await headOf();
    await snap({ x: x + side, y: y - 0.06, z: z + 0.75, tx: x, ty: y - 0.13, tz: z, fov: 30 }, label);
  };
  if (args.includes("--faces")) for (const k of kinds) {
    await page.evaluate((q) => globalThis.people.show(q, "stand_idle", 0.02), k);
    await face(k);
    await face(`${k} side`, 0.75);
  }
  // --matrix --clips a,b,c: one row per clip, one column per loaded kind.
  else if (args.includes("--matrix")) for (const clip of list("clips", "stand_idle")) for (const k of kinds) {
    await page.evaluate(([q, c, t]) => globalThis.people.show(q, c, t), [k, clip, Number(at ?? 0.3)]);
    await snap(/bed$/.test(clip) ? V.bed : clip === "zen" || /mat$/.test(clip) ? { ...V.front, x: 1.1, y: 1.1, z: 1.9, ty: 0.45 } : V.front, `${k} ${clip}`);
  }
  else if (args.includes("--bodies")) for (const k of kinds) {
    await page.evaluate((q) => globalThis.people.show(q, "stand_idle", 0.02), k);
    await snap(V.front, k);
    await snap(V.back, `${k} back`);
  }
  else for (const clip of list("clips", "stand_idle")) for (const t of at === undefined ? [undefined] : at.split(",").map(Number)) {
    const pair = opt("pair");
    if (pair) await page.evaluate(([a, b, c, q]) => globalThis.people.pair(a, b, c, q), [...pair.split(","), clip, t ?? 1]);
    else await page.evaluate(([k, c, q]) => globalThis.people.show(k, c, q ?? 0.3), [opt("kind", kinds[0]), clip, t]);
    for (const v of list("views", /bed$/.test(clip) ? "bed" : "front")) await snap(V[v], `${clip} ${t ?? ""} ${v}`);
  }
  const cols = Number(opt("cols", Math.min(args.includes("--matrix") ? kinds.length : 5, Math.ceil(Math.sqrt(pics.length * 1.6))))), cell = Number(opt("cell", 420));
  const tiles = await Promise.all(pics.map(async ([b, label]) => {
    const { data, info } = await sharp(b).resize({ width: cell }).png().toBuffer({ resolveWithObject: true });
    const text = Buffer.from(`<svg width="${cell}" height="24"><rect width="100%" height="100%" fill="#000a"/><text x="6" y="17" font-family="Helvetica" font-size="15" fill="#fff">${label}</text></svg>`);
    return { data: await sharp(data).composite([{ input: text, left: 0, top: 0 }]).png().toBuffer(), h: info.height };
  }));
  const h = tiles[0].h, out = `shots/${opt("out", "people")}-sheet.png`;
  await sharp({ create: { width: cols * cell, height: Math.ceil(tiles.length / cols) * h, channels: 3, background: "#222" } }).composite(tiles.map((t, i) => ({ input: t.data, left: (i % cols) * cell, top: Math.floor(i / cols) * h }))).png().toFile(out);
  console.log(out, tiles.length, "pictures");
  console.log(log.filter((l) => /error|warn|people loaded|TN_NATIVE|refus/i.test(l)).slice(0, 14).map((l) => l.slice(0, 260)).join("\n"));
};
