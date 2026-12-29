// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/route.mjs --out route [--rounds 2] [--off shadows,grass,people,pigeons,water,treeshade,cityshade,peopleshade,leafshade,smallshade,noshade]
// Carries the bird at 94 km/h, its fastest without diving, along one route through all districts, twice, and lists each picture the graphics chip
// finished late and where. Slow in round 1 only: first-use work. Slow in both: a cost of that place.
const off = {
  none: () => {},
  shadows: () => { uwu.stage.focus = () => {}; },
  grass: () => { uwu.city.root.getObjectByName("grass").visible = false; },
  people: () => { uwu.crowd.root.visible = false; },
  pigeons: () => { uwu.flocks.root.visible = false; },
  // Nothing of this kind casts a shadow.
  treeshade: () => { uwu.city.root.traverse((o) => { if (/leaf|tree|palm/i.test(o.name)) o.castShadow = false; }); },
  cityshade: () => { uwu.city.root.traverse((o) => { if (!/leaf|tree|palm/i.test(o.name)) o.castShadow = false; }); },
  peopleshade: () => { uwu.crowd.root.traverse((o) => { o.castShadow = false; }); },
  leafshade: () => { uwu.city.root.traverse((o) => { if (o.name.startsWith("leafshade")) o.castShadow = false; }); },
  smallshade: () => { uwu.city.root.traverse((o) => { if (/\|(gloss|lantern|metal|signs|cloth|windows|glass|shutters|wood)$/.test(o.name)) o.castShadow = false; }); },
  noshade: () => { uwu.stage.key.castShadow = false; },
  water: () => { uwu.city.root.traverse((o) => { if (o.name === "bay-water") o.visible = false; }); },
};
export default async ({ page, log, args }) => {
  const cases = args.includes("--off") ? args[args.indexOf("--off") + 1].split(",") : ["none"];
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
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 60000 });
  await page.waitForTimeout(3000);
  for (const name of cases) await page.evaluate(off[name]);
  const rounds = args.includes("--rounds") ? Number(args[args.indexOf("--rounds") + 1]) : 2;
  for (let round = 1; round <= rounds; round += 1) {
    const r = await page.evaluate(() => new Promise((done) => {
      const stops = [[-30, 9, 40], [60, 12, 60], [330, 40, 130], [560, 30, -60], [760, 60, 40], [985, 30, 475], [700, 215, 330], [330, 120, 330], [-60, 60, 330], [-170, 70, 420], [-420, 40, 740], [-350, 60, 420], [-560, 14, -40], [-420, 20, -150], [-160, 14, -190], [20, 22, -200], [0, 12, -40], [-30, 9, 40]];
      const legs = stops.slice(1).map((b, i) => ({ a: stops[i], b, n: Math.hypot(b[0] - stops[i][0], b[1] - stops[i][1], b[2] - stops[i][2]) }));
      const total = legs.reduce((s, l) => s + l.n, 0);
      gpuLog.length = 0;
      const start = performance.now(); const track = []; let last = start;
      const tick = (now) => {
        let far = ((now - start) / 1000) * 26;
        if (far >= total) { done({ track, gpu: [...gpuLog], total }); return; }
        const leg = legs.find((l) => (far <= l.n ? true : ((far -= l.n), false)));
        const p = leg.a.map((v, i) => v + ((leg.b[i] - v) * far) / leg.n);
        const yaw = Math.atan2(leg.b[0] - leg.a[0], leg.b[2] - leg.a[2]);
        uwu.flight.place(p[0], p[1], p[2], yaw, "fly"); uwu.view.set(yaw, -0.06);
        track.push([now, now - last, ...p.map(Math.round)]); last = now;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
    const place = (t) => r.track.findLast((k) => k[0] <= t)?.slice(2).join(",");
    const late = r.gpu.slice(1).map((t, i) => [Math.round(t - r.gpu[i]), place(t)]).filter(([ms]) => ms > 28);
    const slow = r.track.slice(1).filter((k) => k[1] > 28).map((k) => [Math.round(k[1]), k.slice(2).join(",")]);
    const worst = (list) => list.sort((a, b) => b[0] - a[0]).slice(0, 5).map(([ms, p]) => `${ms}@${p}`).join("  ");
    const over = (ms) => late.filter((l) => l[0] > ms).length;
    console.log(`${cases} round ${round}: ${r.track.length} frames; chip late over 28 ms ${over(28)}, over 45 ms ${over(45)}: ${worst(late)}; script late ${slow.length}: ${worst(slow)}`);
  }
  console.log(log.filter((l) => /^\[(error|pageerror)|FALLBACK|LOST/.test(l)).slice(0, 4).join("\n").slice(0, 800));
};
