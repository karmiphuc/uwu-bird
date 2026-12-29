// node tools/play.mjs --size 2560x1440 --url "http://127.0.0.1:5199/main.html?test=1&tier=high" --script tools/looks.mjs --out look-high
// Time per finished picture and stills of three places, to compare quality settings. Run it larger than the
// screen, so that every setting is over 16.7 ms and the times can be compared.
export default async ({ page, shot, log }) => {
  await page.evaluate(() => {
    const g = (globalThis.gpuLog = []);
    const submit = GPUQueue.prototype.submit;
    let asked = false;
    GPUQueue.prototype.submit = function (buffers) {
      submit.call(this, buffers);
      if (asked) return;
      asked = true;
      setTimeout(() => { asked = false; this.onSubmittedWorkDone().then(() => g.push(performance.now())); }, 0);
    };
  });
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 25000 });
  await page.waitForTimeout(1500);
  const row = [];
  for (const id of ["lovers-1", "students", "wedding"]) {
    await page.evaluate((id) => uwu.visit(id), id);
    await page.waitForTimeout(1500);
    const ms = await page.evaluate(async () => { gpuLog.length = 0; await new Promise((r) => setTimeout(r, 2000)); return (gpuLog.at(-1) - gpuLog[0]) / (gpuLog.length - 1); });
    row.push(`${id} ${ms.toFixed(1)} ms`);
    await shot(id);
  }
  console.log(row.join(", "), "errors", log.filter((l) => /^\[(error|pageerror)/.test(l)).length);
};
