// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/mission.mjs --out mission
// Plays the core jokes with real clicks and keys: a full song at a sleeper's window, a dropping on the phone man,
// pigeons robbing the food back, and losing all feathers.
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(2000);
  const have = () => page.evaluate(() => uwu.tasks.list.filter((t) => t.have > 0).map((t) => `${t.id} ${t.have}/${t.need}`).join(", "));
  const hud = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").match(/\d+ feathers.*/)?.[0].slice(0, 170));
  // The window sill of the first sleeper, looking in.
  await page.evaluate(() => {
    const t = uwu.residents.targets.find((x) => x.id === "sleep-1");
    const p = uwu.city.perches.filter((q) => q.name === "A sleeper's window sill").sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y, a.z - t.z) - Math.hypot(b.x - t.x, b.y - t.y, b.z - t.z))[0];
    uwu.flight.place(p.x, p.y, p.z, p.yaw, "perch");
    uwu.view.set(Math.atan2(t.x - p.x, t.z - p.z), -0.15);
  });
  await page.waitForTimeout(500);
  await shot("sill");
  // Sings like a player who watches the bar: clicks when the beat is due.
  for (let i = 0; i < 7; i += 1) {
    if (i > 0) await page.waitForFunction(() => uwu.song.phase >= 0.98 && uwu.song.phase < 1.12, null, { timeout: 4000, polling: "raf" });
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(90);
    console.log(`call ${i + 1}: step ${await page.evaluate(() => uwu.song.step)}, sleeper ${await page.evaluate(() => { const t = uwu.residents.targets.find((x) => x.id === "sleep-1"); return `${t.mood} ${t.meter.toFixed(2)}`; })}`);
  }
  await page.waitForTimeout(500);
  await shot("woken");
  await page.waitForTimeout(1400);
  await shot("angry");
  console.log("song:", await have(), "|", await hud());
  // Straight above the phone man.
  await page.evaluate(() => { const t = uwu.residents.targets.find((x) => x.id === "phone-man"); uwu.flight.place(t.members[0].x, 4.2, t.members[0].z, 0, "perch"); uwu.view.set(0, -1.1); });
  await page.waitForTimeout(300);
  await page.keyboard.press("KeyX");
  await page.waitForTimeout(900);
  await shot("poop");
  console.log("poop:", await have(), "|", await hud());
  // Steals and just stands there.
  await page.evaluate(() => { const f = uwu.pigeons.foods[3]; uwu.flight.place(f.x + 0.4, 0.12, f.z + 0.4, 0, "walk"); });
  await page.waitForTimeout(150);
  await page.keyboard.press("KeyF");
  await page.keyboard.press("Space");
  await page.keyboard.down("KeyS");
  await page.waitForTimeout(6000);
  await page.keyboard.up("KeyS");
  console.log("robbed:", await page.evaluate(() => `carrying ${uwu.pigeons.carrying}`), "|", await hud());
  // Sits in front of the reader and takes every slipper.
  await page.evaluate(() => { uwu.visit("reader"); uwu.residents.offend("reader"); });
  let least = 5;
  for (let i = 0; i < 26; i += 1) {
    await page.waitForTimeout(500);
    if (i % 4 === 3) await page.evaluate(() => { uwu.visit("reader"); uwu.residents.offend("reader"); });
    least = Math.min(least, await page.evaluate(() => Number(document.querySelector("[aria-label$=feathers]")?.ariaLabel?.[0] ?? 5)));
    if (await page.evaluate(() => /Out of feathers/.test(document.body.innerText))) { console.log("out of feathers at", i / 2, "s"); break; }
  }
  await shot("feathers");
  console.log("least feathers seen", least, "|", await hud());
  console.log(log.filter((l) => /^\[(error|pageerror)/.test(l)).slice(0, 6).join("\n").slice(0, 1200));
};
