// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/stutter.mjs --out stutter [--only base,no_people]
// Flies the same leg over the green again and again with one thing switched off each time.
const cases = {
  warmup: () => {},
  base: () => {},
  still_shadows: () => { uwu.keepFocus = uwu.stage.focus; uwu.stage.focus = () => {}; },
  shadows_back: () => { uwu.stage.focus = uwu.keepFocus; },
  no_people: () => { uwu.crowd.root.visible = false; },
  people_back: () => { uwu.crowd.root.visible = true; },
  no_pigeons: () => { uwu.flocks.root.visible = false; },
  pigeons_back: () => { uwu.flocks.root.visible = true; },
  no_leafshade: () => { uwu.cast = []; uwu.city.root.traverse((o) => { if (o.castShadow && o.name.startsWith("leafshade")) { uwu.cast.push(o); o.castShadow = false; } }); },
  back1: () => { for (const o of uwu.cast) o.castShadow = true; },
  only_leafshade: () => { uwu.cast = []; uwu.city.root.traverse((o) => { if (o.castShadow && !o.name.startsWith("leafshade")) { uwu.cast.push(o); o.castShadow = false; } }); },
  back2: () => { for (const o of uwu.cast) o.castShadow = true; },
  no_shadows: () => { uwu.stage.key.castShadow = false; },
};
export default async ({ page, args, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(2500);
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : Object.keys(cases);
  for (const name of only) {
    await page.evaluate(cases[name]);
    await page.evaluate(() => { uwu.flight.place(-30, 9, 40, Math.PI * 0.85, "perch"); uwu.view.set(Math.PI * 0.85, -0.06); });
    await page.waitForTimeout(600);
    await page.keyboard.press("Space");
    await page.keyboard.down("KeyW");
    const { gaps, slow } = await page.evaluate(() => new Promise((done) => {
      const gaps = []; const slow = []; let last = performance.now(); const start = last;
      const tick = (now) => {
        const gap = now - last; gaps.push(gap); last = now;
        slow.push([Math.round(gap), JSON.stringify(uwu.stage.shadows.stats)]);
        if (now - start < 3000) requestAnimationFrame(tick);
        else done({ gaps, slow: [slow[5], ...slow.sort((a, b) => b[0] - a[0]).slice(0, 2)] });
      };
      requestAnimationFrame(tick);
    }));
    await page.keyboard.up("KeyW");
    const s = [...gaps].sort((a, b) => a - b);
    const at = (q) => s[Math.floor(q * (s.length - 1))].toFixed(0);
    console.log(name.padEnd(15), `fps ${(gaps.length / 3).toFixed(0)} p50 ${at(0.5)} p90 ${at(0.9)} worst ${at(1)} ms, over 25 ms: ${gaps.filter((g) => g > 25).length}`);
    if (args.includes("--stats")) for (const [ms, text] of slow) console.log(`   ${ms} ms ${text.slice(0, 900)}`);
  }
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 4).join("\n").slice(0, 800));
};
