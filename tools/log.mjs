// node tools/play.mjs --size 1600x900 --url "http://127.0.0.1:5199/main.html?test=1&beat=4321" --script tools/log.mjs --out log
// The bird log: a sticker springs up, rank and list outlive a reload, a friend's dare is shown, and the card is made.
export default async ({ page, shot, log }) => {
  const must = (ok, what) => { console.log(`${ok ? "ok" : "FAIL"}: ${what}`); if (!ok) throw new Error(what); };
  const wait = (ms) => page.waitForTimeout(ms);
  const text = () => page.evaluate(() => document.body.innerText);
  const ready = () => page.getByRole("button", { name: /Wake them up|Keep going/ }).waitFor({ timeout: 90000 });
  await ready();
  must(/Beat your friend's 4321/.test(await text()), "the title names the friend's score");
  await shot("title");
  await page.getByRole("button", { name: /Wake them up|Keep going/ }).click();
  await wait(1500);
  // Sing the first guest awake.
  await page.evaluate(() => uwu.visit("sleep-1"));
  for (let i = 0; i < 40 && !/New sticker/i.test(await text()); i += 1) {
    await page.mouse.click(800, 450);
    await wait(690);
  }
  must(/New sticker/i.test(await text()), "waking the first guest brings a sticker");
  await shot("sticker");
  await wait(7000);
  await page.evaluate(() => document.exitPointerLock());
  await page.getByText("Paused").waitFor({ timeout: 5000 });
  await wait(600);
  await shot("pause");
  // The system's own share sheet cannot be pressed by a script: take the other way.
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [card] = await Promise.all([page.waitForEvent("download", { timeout: 8000 }), page.getByRole("button", { name: "Dare a friend" }).click()]);
  await card.saveAs("shots/log-card.png");
  must(/link copied|Your link/.test((await wait(400), await text())), "the card is saved and the link is there");
  const kept = await page.evaluate(() => localStorage.getItem("uwu-bird.log"));
  must(JSON.parse(kept).stats.wake >= 1 && JSON.parse(kept).tasks.sleepers.have >= 1, "log and list are kept");
  await page.reload();
  await ready();
  await wait(1500);
  must(/Keep going, \d+% awake/.test(await text()) && !/ 0 of 18/.test(await text()), "after a reload they are back");
  await shot("back");
  must(log.filter((l) => /^\[(error|pageerror)\]/.test(l)).length === 0, "no errors");
};
