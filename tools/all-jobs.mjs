// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/all-jobs.mjs --out all
// Finishes the whole list. The bird is carried from place to place; every act itself is a real click or key
// and has to pass the game's own rules. Ends with a failure if a job cannot be done.
import { layEgg } from "./egg.mjs";

export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(1500);
  const t0 = Date.now();
  const have = (id) => page.evaluate((id) => { const t = uwu.tasks.list.find((x) => x.id === id); return [t.have, t.done]; }, id);
  const say = async (id) => { const [n, done] = await have(id); console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s ${done ? "done   " : "NOT YET"} ${id} ${n}`); };
  const wait = (ms) => page.waitForTimeout(ms);
  const click = async () => { await page.mouse.down(); await page.mouse.up(); };
  const beat = () => page.waitForFunction(() => uwu.song.step === 0 || (uwu.song.phase >= 0.98 && uwu.song.phase < 1.12), null, { timeout: 4000, polling: "raf" });
  const singUntil = async (id, most = 14) => {
    for (let i = 0; i < most; i += 1) {
      if (i > 0) await beat();
      await click();
      await wait(90);
      if (await page.evaluate((id) => uwu.residents.targets.find((x) => x.id === id).mood !== "calm", id)) return true;
    }
    return false;
  };
  const settle = () => page.waitForFunction(() => uwu.song.step === 0, null, { timeout: 5000 }).catch(() => {});

  for (const id of ["sleep-1", "sleep-2", "sleep-3", "sleep-4"]) {
    if (await page.evaluate((id) => uwu.residents.targets.find((x) => x.id === id).times === 0, id)) {
      await page.evaluate((id) => {
        const t = uwu.residents.targets.find((x) => x.id === id);
        const p = uwu.city.perches.find((q) => q.id === `sill:${id}`);
        uwu.flight.place(p.x, p.y, p.z, p.yaw, "perch");
        uwu.view.set(Math.atan2(t.x - p.x, t.z - p.z), -0.15);
      }, id);
      await wait(250);
      await singUntil(id);
      await settle();
    }
  }
  await say("sleepers");
  for (const [id, task] of [["zen", "zen"], ["wedding", "wedding"], ["students", "exam"]]) {
    await page.evaluate((id) => uwu.visit(id), id);
    await wait(250);
    await singUntil(id);
    await settle();
    await say(task);
  }
  // Full song, far from everybody, on the roost.
  if (!(await have("full"))[1]) {
    await page.keyboard.press("KeyR");
    await wait(300);
    for (let i = 0; i < 7; i += 1) { if (i > 0) await beat(); await click(); await wait(90); }
  }
  await say("full");
  await page.evaluate(() => { const m = uwu.residents.targets.find((x) => x.id === "phone-man").members[0]; uwu.flight.place(m.x, 4.2, m.z, 0, "perch"); uwu.view.set(0, -1.1); });
  await wait(300);
  await page.keyboard.press("KeyX");
  await wait(1200);
  await say("phone");
  // Three breakfasts, each eaten on the roost.
  for (let i = 0; i < 6 && !(await have("food"))[1]; i += 1) {
    await page.evaluate(() => { const f = uwu.pigeons.foods.find((x) => x.gone === 0); if (f) uwu.flight.place(f.x + 0.4, 0.12, f.z + 0.4, 0, "walk"); });
    await wait(200);
    await page.keyboard.press("KeyF");
    await wait(200);
    await page.keyboard.press("KeyR");
    await wait(2300);
  }
  await say("food");
  // Two crows on his tail, flown for real.
  await layEgg(page);
  await say("egg");
  // Three angry faces.
  for (const id of ["reader", "taichi", "chess"]) {
    await page.evaluate((id) => { uwu.visit(id); uwu.residents.offend(id); }, id);
    await page.waitForFunction((id) => uwu.residents.targets.find((x) => x.id === id).mood === "angry", id, { timeout: 5000 });
    await wait(100);
    await page.keyboard.press("KeyQ");
    await wait(500);
  }
  await say("mock");
  const names = await page.evaluate(() => { const seen = new Map(); for (const p of uwu.city.perches) if (p.name && !seen.has(p.name)) seen.set(p.name, p); return [...seen.values()]; });
  console.log(`${names.length} named lookouts`);
  for (const p of names) {
    if ((await have("lookouts"))[1]) break;
    await page.evaluate((p) => { uwu.flight.place(p.x, p.y, p.z, p.yaw, "perch"); uwu.view.set(p.yaw, 0.3); }, p);
    await wait(150);
    // Off and back on again with E, as a player does it.
    await page.keyboard.press("Space");
    await wait(120);
    await page.keyboard.press("KeyE");
    await wait(200);
  }
  await say("lookouts");
  // Circles an angry man with real wing beats until five slippers have missed.
  for (let round = 0; round < 6 && !(await have("dodge"))[1]; round += 1) {
    await page.evaluate(() => {
      const t = uwu.residents.targets.find((x) => x.id === "reader");
      uwu.residents.offend("reader");
      uwu.flight.place(t.x + 7, 3.2, t.z, 0, "perch");
      uwu.view.set(0, 0.05);
      clearInterval(globalThis.circling);
      globalThis.circling = setInterval(() => { const a = Math.atan2(uwu.flight.x - t.x, uwu.flight.z - t.z); const far = Math.hypot(uwu.flight.x - t.x, uwu.flight.z - t.z); uwu.view.set(a - Math.PI / 2 - (far - 7) * 0.12, (3.2 - uwu.flight.y) * 0.15); }, 30);
    });
    await page.keyboard.press("Space");
    await page.keyboard.down("KeyW");
    await wait(12000);
    await page.keyboard.up("KeyW");
  }
  await page.evaluate(() => clearInterval(globalThis.circling));
  await say("dodge");
  // The kiss: wait till they are about to, then one loud call.
  if (!(await have("kiss"))[1]) {
    await page.evaluate(() => uwu.visit("lovers-2"));
    await page.waitForFunction(() => { const t = uwu.residents.targets.find((x) => x.id === "lovers-2"); return t.mood === "calm" && t.meter > 0.86 && t.meter < 0.94; }, null, { timeout: 60000, polling: 50 });
    await singUntil("lovers-2", 5);
  }
  await wait(600);
  await say("kiss");
  await wait(1200);
  const text = await page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  await shot("ending");
  const won = /Singapore is awake/.test(text);
  console.log(won ? `WON: ${text.match(/Every job.*?again\./)?.[0]}` : "NO ENDING");
  const errors = log.filter((l) => /^\[(error|pageerror)/.test(l));
  if (errors.length > 0) console.log(errors.slice(0, 4).join("\n").slice(0, 1200));
  if (!won) throw new Error("the list cannot be finished");
};
