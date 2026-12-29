// Drive the game in the Mac's own Chrome (hidden) and save pictures, console and frame numbers.
// node tools/play.mjs --out name [--size 1600x900] [--url http://127.0.0.1:5199/] [--script file.mjs] [--headed] [--uncapped]
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? fallback : args[i + 1];
};
const [width, height] = opt("size", "1600x900").split("x").map(Number);
const out = opt("out", "shot");
mkdirSync("shots", { recursive: true });
const browser = await chromium.launch({
  executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: !args.includes("--headed"),
  args: ["--enable-unsafe-webgpu", "--use-angle=metal", "--enable-features=WebGPUDeveloperFeatures", "--autoplay-policy=no-user-gesture-required", "--mute-audio", ...(args.includes("--uncapped") ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : [])],
});
const log = [];
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(opt("dpr", "1")) });
  page.on("console", (m) => log.push(`[${m.type()}] ${m.text()}`));
  page.on("pageerror", (e) => log.push(`[pageerror] ${e.stack ?? e.message}`));
  await page.goto(opt("url", "http://127.0.0.1:5199/"), { waitUntil: "load" });
  const shot = async (name) => {
    await page.screenshot({ path: `shots/${out}-${name}.png` });
    console.log(`shots/${out}-${name}.png`);
  };
  const script = opt("script");
  if (script) {
    const mod = await import(pathToFileURL(resolve(script)).href);
    await mod.default({ page, shot, log, args });
  } else {
    await page.waitForTimeout(Number(opt("wait", "12000")));
    await shot("0");
  }
} catch (error) {
  console.log(`FAILED ${error.stack}`);
  code = 1;
} finally {
  writeFileSync(`shots/${out}.log`, log.join("\n"));
  await browser.close();
}
console.log(`${log.length} console lines, errors: ${log.filter((l) => /^\[(error|pageerror)\]/.test(l)).length}`);
process.exit(code);
