// The promises of IPerson, measured. node tools/play.mjs --url "...main.html?scene=people&kinds=uncle,grandma" --script tools/people/behave.mjs --out behave --size 600x700
import { readFileSync } from "node:fs";
import { sharp } from "./person.mjs";
const rigOf = (kind) => JSON.parse(readFileSync(new URL(`./data/rig/${kind}.json`, import.meta.url), "utf8"));
export default async ({ page, log }) => {
  await page.waitForFunction(() => globalThis.people !== undefined, null, { timeout: 45000 });
  await page.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }" });
  await page.waitForTimeout(3000);
  let bad = 0;
  const say = (ok, what, value) => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${what}: ${value}`); };
  const P = (f, ...a) => page.evaluate(([n, x]) => globalThis.people[n](...x), [f, a]);
  const now = async () => (await P("report"))[0];
  const wait = (ms) => page.waitForTimeout(ms);
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const pics = [];
  for (const kind of await page.evaluate(() => [...globalThis.people.kinds])) {
    const rig = rigOf(kind);
    await P("show", kind, "stand_idle"); await wait(500);
    const s = await now();
    say(Math.abs(s.top[1] - rig.height) < 0.06, `${kind} headTop against height ${rig.height}`, s.top[1].toFixed(3));
    say(s.l[0] > 0.1 && s.r[0] < -0.1 && Math.abs(s.l[1] - s.r[1]) < 0.08, `${kind} hands left and right`, `${s.l.map((x) => x.toFixed(2))} | ${s.r.map((x) => x.toFixed(2))}`);
    for (const [name, at] of [["left up", [2, 2.6, 1.5]], ["right down", [-2, 0.2, 1.5]], ["behind", [0.6, 1.5, -3]]]) {
      await P("look", ...at); await wait(900);
      await page.evaluate(() => Object.assign(globalThis.people.view, { x: 0.2, y: 1.6, z: 1.7, tx: 0, ty: 1.45, tz: 0, fov: 34 }));
      await wait(250); pics.push(await page.screenshot());
    }
    await P("unlook"); await wait(700);
    // One shot: ends and holds; the fade must not jump.
    const steps = await page.evaluate(async () => {
      const out = []; let last;
      globalThis.people.play("startle_stand", 0.25);
      const t0 = performance.now();
      while (performance.now() - t0 < 2600) {
        await new Promise(requestAnimationFrame);
        const r = globalThis.people.report()[0].r;
        if (last) out.push(Math.hypot(r[0] - last[0], r[1] - last[1], r[2] - last[2]));
        last = r;
      }
      return { max: Math.max(...out), end: Math.max(...out.slice(-20)) };
    });
    say(steps.max < 0.2, `${kind} biggest hand step in one frame while startled (m)`, steps.max.toFixed(3));
    say(steps.end < 1e-3, `${kind} holds still at the end of a one shot (m a frame)`, steps.end.toExponential(1));
    // Walking: the root moves at the pace given.
    await P("play", "stand_idle", 0.2); await wait(500);
    const a = await now(); await P("play", "walk", 0.2, 1.1); await wait(1500); const b = await now();
    say(Math.abs(b.at[2] - a.at[2] - 1.65) < 0.3, `${kind} walked in 1.5 s at 1.1 m/s`, (b.at[2] - a.at[2]).toFixed(2));
  }
  const cell = 300, tiles = await Promise.all(pics.map((p) => sharp(p).resize({ width: cell }).png().toBuffer({ resolveWithObject: true })));
  await sharp({ create: { width: cell * 6, height: tiles[0].info.height * Math.ceil(tiles.length / 6), channels: 3, background: "#222" } }).composite(tiles.map((t, i) => ({ input: t.data, left: (i % 6) * cell, top: Math.floor(i / 6) * t.info.height }))).png().toFile("shots/behave-sheet.png");
  console.log(bad ? `${bad} FAILED` : "all ok", "| page errors", log.filter((l) => /^\[error\]/.test(l)).length);
};
