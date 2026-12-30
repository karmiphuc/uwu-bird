// node tools/play.mjs --size 1280x720 --url "http://127.0.0.1:5199/main.html?test=1" --script tools/chaos.mjs --out chaos
// A whole rampage: tricks by real flight, a chain, a domino, a slipper, the clock running out, the saved record.
// The bird is carried to each place; every act is a real click or key. Fails if one of them does not count.
export default async ({ page, shot, log }) => {
  const must = (ok, what) => { console.log(`${ok ? "ok" : "FAIL"}: ${what}`); if (!ok) throw new Error(what); };
  const wait = (ms) => page.waitForTimeout(ms);
  const text = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  const seen = async (what, ms = 4000) => page.waitForFunction((w) => new RegExp(w).test(document.body.innerText.replace(/\s+/g, " ")), what, { timeout: ms, polling: 50 }).then(() => true, () => false);
  const click = async () => { await page.mouse.down(); await page.mouse.up(); };
  const beat = () => page.waitForFunction(() => uwu.song.step === 0 || (uwu.song.phase >= 0.98 && uwu.song.phase < 1.12), null, { timeout: 4000, polling: "raf" });
  const sing = async (n) => { for (let i = 0; i < n; i += 1) { if (i > 0) await beat(); await click(); await wait(90); } };
  /** From a point toward another, at the given pitch, with W held. */
  const fly = async (from, to, ms, keys = ["KeyW"]) => {
    await page.evaluate(([a, b]) => {
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      uwu.flight.place(a[0], a[1], a[2], yaw, "fly");
      uwu.view.set(yaw, Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])));
    }, [from, to]);
    for (const k of keys) await page.keyboard.down(k);
    await wait(ms);
    for (const k of keys) await page.keyboard.up(k);
  };

  await page.getByRole("button", { name: "Three-minute rampage" }).click({ timeout: 90000 });
  const t0 = Date.now();
  await wait(700);
  must(/left to annoy everybody/.test(await text()), "the clock runs");
  must(/Space to take off/.test(await text()), "first lesson shows");
  await shot("start");

  await sing(7);
  must(await seen("[2-9]\\d people film you", 2500), `the crowd films him: ${(await text()).match(/\d+ people film you/)?.[0]}`);
  await wait(1500);
  await page.evaluate(() => uwu.view.set(1.7, -0.45));
  await wait(400);
  await shot("fame");
  // Over the head of somebody who stands near the statue.
  await page.evaluate(() => { const p = uwu.city.pillars.filter((q) => q.radius === 0.2 && Math.abs(q.maxY - q.minY - 1.66) < 1e-6 && q.minY === 0).sort((a, b) => Math.hypot(a.x - 12, a.z + 12) - Math.hypot(b.x - 12, b.z + 12))[0]; uwu.flight.place(p.x, 4.4, p.z, 0, "perch"); uwu.view.set(0, -1.1); });
  await wait(250);
  await page.keyboard.press("KeyX");
  must(await seen("Direct hit: an? ", 2500), `hit: ${(await text()).match(/Direct hit: [a-z ]+/)?.[0]}`);
  await wait(900);
  await shot("hit");
  await wait(14500);
  await fly([-222, -0.6, 20], [-262, -0.6, 43], 2600);
  must(await seen("Under Cavenagh Bridge", 1500), "under Cavenagh Bridge");
  await fly([150, -1.6, 0], [150, -1.6, 200], 3200);
  must(await seen("Skimmed the bay ×2", 1500), "skimmed the bay, chain of two");
  await shot("skim");
  await fly([200, 120, 100], [230, 0, 130], 3200, ["ShiftLeft"]);
  await page.evaluate(() => uwu.view.set(0, 0.4));
  must(await seen("Dived \\d+ m ×3", 2500), "dive, chain of three");

  await page.evaluate(() => { const p = uwu.city.perches.find((q) => q.id === "sill:sleep-2"); const t = uwu.residents.targets.find((x) => x.id === "sleep-2"); uwu.flight.place(p.x, p.y, p.z, p.yaw, "perch"); uwu.view.set(Math.atan2(t.x - p.x, t.z - p.z), -0.15); });
  await wait(300);
  must(await seen("Click to sing"), "lesson at the window");
  await sing(7);
  await shot("wake");
  must(await seen("Awake: |Domino: ", 1000), "a guest is up");
  const domino = await page.waitForFunction(() => /Domino: /.test(document.body.innerText), null, { timeout: 9000, polling: 50 }).then(() => true, () => false);
  await shot("domino");
  console.log(`domino after one song: ${domino}; meters ${await page.evaluate(() => uwu.residents.targets.slice(0, 6).map((t) => `${t.mood} ${t.meter.toFixed(2)}`).join(", "))}`);
  must(domino, "the shouting woke a neighbour");

  await page.evaluate(() => { uwu.visit("reader"); uwu.residents.offend("reader"); });
  must(await seen("Take off and keep moving"), "warned of slippers");
  await shot("warned");
  await seen("Slipper", 12000);
  await shot("slipper");
  const s = await text();
  console.log(`after the slipper: ${s.slice(0, 260)}`);

  const left = 180000 - (Date.now() - t0) + 15000;
  must(await seen("Your best:", left), "time is up");
  await wait(300);
  await shot("result");
  const kept = await page.evaluate(() => Number(localStorage.getItem("uwu-bird.best")));
  must(kept > 0 && (await text()).includes(`${kept} points`), `record of ${kept} saved`);
  await page.getByRole("button", { name: "Back to the list" }).click();
  await wait(600);
  must(/Singapore is 0% awake/.test(await text()), "the list is untouched by the rampage");
  const bad = log.filter((l) => /^\[(error|pageerror)|FALLBACK|LOST/.test(l));
  must(bad.length === 0, `no errors ${bad.slice(0, 3).join(" ").slice(0, 600)}`);
};
