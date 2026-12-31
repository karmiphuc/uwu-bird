// The trailer's camera: films the real game frame by frame with a clock of its own, so every picture is
// drawn in full quality and none is late. Each shot is a folder of numbered pictures and a list of its sounds.
// node tools/film.mjs --out DIR [--url http://127.0.0.1:5199/] [--shots dawn,kiss] [--every 15] [--size 1280x720] [--dpr 1.5]
// --every 15 keeps one picture in 15, to look a shot over; the default keeps all sixty a second.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { SHOTS, stagehand } from "./film-shots.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args[i + 1];
};
const [width, height] = opt("size", "1280x720").split("x").map(Number);
const out = opt("out");
const every = Number(opt("every", "1"));
const wanted = opt("shots", Object.keys(SHOTS).join(",")).split(",");
const FPS = 60;

/** Runs before the game: its clock is the wall's until `film.hold()`, then ours, one step at a time. */
const clapper = () => {
  const real = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), date: Date.now.bind(Date) };
  let held;
  let skew = 0;
  let id = 0;
  const queue = new Map();
  const run = (now) => {
    const all = [...queue.values()];
    queue.clear();
    for (const f of all) f(now);
  };
  const pump = () => {
    if (held === undefined) run(real.now());
    real.raf(pump);
  };
  real.raf(pump);
  performance.now = () => held ?? real.now();
  Date.now = () => (held === undefined ? real.date() : skew + held);
  window.requestAnimationFrame = (f) => {
    queue.set(++id, f);
    return id;
  };
  window.cancelAnimationFrame = (n) => queue.delete(n);
  const drawn = () => new Promise((done) => real.raf(() => done()));
  window.reel = {
    hold: () => {
      skew = real.date() - real.now();
      held = real.now();
    },
    step: async (ms) => {
      held += ms;
      await new Promise((done) => real.raf(() => done(run(held))));
      // What the HUD animates runs on the film's clock too.
      await drawn();
      for (const a of document.getAnimations()) {
        a.pause();
        a.currentTime = Number(a.currentTime ?? 0) + ms;
      }
      await drawn();
    },
  };
};

const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
  args: ["--enable-unsafe-webgpu", "--use-angle=metal", "--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
let bad = 0;
try {
  for (const name of wanted) {
    const shot = SHOTS[name];
    if (shot === undefined) throw new Error(`No shot "${name}"`);
    const dir = `${out}/${name}`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    // A fresh morning for each shot: nothing is left over from the one before.
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(opt("dpr", "1.5")) });
    page.on("pageerror", (e) => console.log(`[pageerror] ${e.message}`, (bad += 1)));
    page.on("console", (m) => {
      if (/FALLBACK|LOST|ENGINE_UNSUPPORTED/.test(m.text()) || m.type() === "error") console.log(`[${m.type()}] ${m.text().slice(0, 200)}`, (bad += 1));
    });
    await page.addInitScript(clapper);
    await page.addInitScript(stagehand);
    await page.goto(`${opt("url", "http://127.0.0.1:5199/")}main.html?test=1&tier=high`);
    await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 90000 });
    await page.addStyleTag({
      content: `#root *{visibility:hidden}canvas{visibility:visible!important}${shot.show ?? "#root .rounded-bl-sm{visibility:visible}"}${shot.show ? `${shot.show}{visibility:visible}` : ""}`,
    });
    await page.evaluate((n) => {
      window.cues = [];
      const { sounds } = uwu;
      const [play, at] = [sounds.play.bind(sounds), sounds.at.bind(sounds)];
      sounds.play = (sound, volume = 0.6, detune = 0) => (cues.push({ t: window.filmed, sound, volume, detune }), play(sound, volume, detune));
      sounds.at = (sound, source, volume = 0.8, ref = 4) => {
        const p = source.isObject3D ? source.position : source;
        const far = Math.max(ref, p.distanceTo(uwu.camera.position));
        cues.push({ t: window.filmed, sound, volume: (volume * ref) / far, detune: 0, x: p.x, z: p.z });
        at(sound, source, volume, ref);
      };
      window.filmed = -1;
      window.take = window.takes[n];
      uwu.film.lens = (camera) => window.take.lens?.(camera, window.filmed);
    }, name);
    const warm = shot.warm ?? 1.5;
    await page.evaluate(() => window.take.start?.());
    // The shadows, the light meter and the leaves settle in real time first.
    await page.waitForTimeout(2500);
    await page.evaluate((w) => (reel.hold(), (window.filmed = -w), window.take.start?.(true)), warm);
    const keys = [...(shot.keys ?? [])];
    const total = Math.round(shot.seconds * FPS);
    let saved = 0;
    for (let i = -Math.round(warm * FPS); i < total; i += 1) {
      const t = i / FPS;
      while (keys.length > 0 && keys[0][0] <= t) {
        const [, what, key] = keys.shift();
        if (key === "click") await page.mouse[what]();
        else await page.keyboard[what](key);
      }
      await page.evaluate(async ([at, ms]) => {
        window.filmed = at;
        window.take.frame?.(at);
        await reel.step(ms);
      }, [t, 1000 / FPS]);
      if (i >= 0 && i % every === 0) {
        saved += 1;
        await page.screenshot({ path: `${dir}/${String(saved).padStart(4, "0")}.jpg`, quality: 96, type: "jpeg" });
      }
    }
    writeFileSync(`${dir}/cues.json`, JSON.stringify(await page.evaluate(() => window.cues.filter((c) => c.t >= -0.3))));
    console.log(`${name}: ${saved} pictures`);
    await page.close();
  }
} finally {
  await browser.close();
}
process.exit(bad > 0 ? 1 : 0);
