// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/stutter.mjs --out stutter [--only base,noshadow]
// Flies the same leg over the green again and again with one thing switched off each time.
export default async ({ page, log, args }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(2500);
  const cases = {
    warmup: "", base: "",
    still_shadows: "uwu.keepFocus = uwu.stage.focus; uwu.stage.focus = () => {}",
    shadows_back: "uwu.stage.focus = uwu.keepFocus",
    no_people: "uwu.crowd.root.visible = false", people_back: "uwu.crowd.root.visible = true",
    no_city_shadow: "uwu.cast = []; uwu.city.root.traverse((o) => { if (o.castShadow) { uwu.cast.push(o); o.castShadow = false; } })",
    city_shadow_back: "for (const o of uwu.cast) o.castShadow = true",
    no_shadows: "uwu.stage.key.castShadow = false",
  };
  const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : Object.keys(cases);
  for (const name of only) {
    await page.evaluate(`{ ${cases[name]} }`);
    await page.evaluate(() => { uwu.flight.place(-30, 9, 40, Math.PI * 0.85, "perch"); uwu.view.set(Math.PI * 0.85, -0.06); });
    await page.waitForTimeout(600);
    await page.keyboard.press("Space");
    await page.keyboard.down("KeyW");
    console.log(name.padEnd(17), await page.evaluate(() => new Promise((done) => {
      const gaps = []; let last = performance.now(); const start = last;
      const tick = (now) => { gaps.push(now - last); last = now;
        if (now - start < 3000) requestAnimationFrame(tick);
        else { const s = [...gaps].sort((a, b) => a - b); const at = (q) => s[Math.floor(q * (s.length - 1))].toFixed(0); done(`fps ${(gaps.length / 3).toFixed(0)} p50 ${at(0.5)} p90 ${at(0.9)} worst ${at(1)} ms, frames over 25 ms: ${gaps.filter((g) => g > 25).length}`); } };
      requestAnimationFrame(tick);
    })));
    await page.keyboard.up("KeyW");
  }
  console.log(log.filter((l) => /SHADOW|LONG|TN_FRAME_BUDGET/.test(l)).slice(-2).map((l) => l.slice(0, 1500)).join("\n"));
};
