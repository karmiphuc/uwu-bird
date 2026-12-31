// Cuts the trailer from what tools/film.mjs filmed: shots on the beat, titles over them, the game's own sounds
// where they were heard, music under it all.
// node tools/film-cut.mjs --shots DIR --music FILE --out trailer.mp4
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";

const args = process.argv.slice(2);
const opt = (name) => args[args.indexOf(`--${name}`) + 1];
const [dir, music, out] = [opt("shots"), opt("music"), opt("out")];
const FPS = 60;
/** Shot, seconds of it, and where in it to begin. The music is at 120 a minute; it drops at 16 s and stops at 28 s. */
const CUT = [
  ["dawn", 4], ["asleep", 2], ["koel", 2],
  ["takeoff", 1.5], ["bay", 3], ["hotel", 1.5], ["sing", 2],
  ["awake", 2], ["kiss", 2], ["poop", 1.5], ["steal", 1, 0.15], ["slipper", 1.5], ["crows", 1.5, 0.5], ["full", 1.5], ["sunrise", 3],
];
/** From, to, and what stands there. */
const TITLES = [
  [0.7, 3.6, "<p>Singapore, 6.50 am</p>"],
  [4.2, 5.8, "<p>Everyone is asleep.</p>"],
  [6.2, 7.9, "<p>Not for long.</p>"],
  [9.8, 12.2, "<p>You are the uwu bird.</p>"],
  [28, 30, "<h1>Uwu Bird</h1><p>Play it free in your browser</p><small>karmiphuc.github.io/uwu-bird</small>"],
];
const total = CUT.reduce((s, [, n]) => s + n, 0);

const work = `${dir}/cut`;
mkdirSync(work, { recursive: true });
const browser = await chromium.launch({ executablePath: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [i, [, , html]] of TITLES.entries()) {
  await page.setContent(`<style>body{margin:0;height:1080px;display:flex;flex-direction:column;justify-content:${i === TITLES.length - 1 ? "center" : "flex-end"};padding:0 110px ${i === TITLES.length - 1 ? 0 : 96}px;box-sizing:border-box;color:#fff;font:800 64px/1.15 "Avenir Next";text-shadow:0 2px 6px #000a,0 0 40px #0008}h1{font-size:210px;font-weight:900;line-height:.95;margin:0 0 22px}p{margin:0}small{font-size:44px;font-weight:700;color:#ffc65c;margin-top:16px}</style>${html}`);
  await page.screenshot({ omitBackground: true, path: `${work}/title${i}.png` });
}
await browser.close();

const inputs = [];
const filters = [];
let n = 0;
const input = (...a) => (inputs.push(...a), n++);
const cues = [];
let start = 0;
for (const [i, [shot, seconds, from = 0]] of CUT.entries()) {
  const first = Math.round(from * FPS) + 1;
  const last = first + Math.round(seconds * FPS) - 1;
  const file = `${dir}/${shot}/${String(last).padStart(4, "0")}.jpg`;
  if (!existsSync(file)) throw new Error(`${shot} is too short: no ${file}`);
  const k = input("-framerate", String(FPS), "-start_number", String(first), "-t", String(seconds), "-i", `${dir}/${shot}/%04d.jpg`);
  filters.push(`[${k}:v]scale=1920:1080:flags=lanczos,setsar=1,format=yuv420p[s${i}]`);
  for (const c of JSON.parse(readFileSync(`${dir}/${shot}/cues.json`, "utf8")))
    // The points' chime belongs to the game's score, which is not in the picture here.
    if (c.t >= from && c.t < from + seconds && !/^(point|done)$/.test(c.sound)) cues.push({ ...c, t: start + c.t - from });
  start += seconds;
}
filters.push(`${CUT.map((_, i) => `[s${i}]`).join("")}concat=n=${CUT.length}:v=1[v0]`);
for (const [i, [a, b]] of TITLES.entries()) {
  const k = input("-loop", "1", "-t", String(b - a), "-framerate", String(FPS), "-i", `${work}/title${i}.png`);
  const end = b >= total ? "" : `,fade=out:st=${b - a - 0.3}:d=0.3:alpha=1`;
  filters.push(`[${k}:v]format=rgba,fade=in:st=0:d=${i === TITLES.length - 1 ? 0.12 : 0.35}:alpha=1${end},setpts=PTS+${a}/TB[t${i}]`, `[v${i}][t${i}]overlay=eof_action=pass[v${i + 1}]`);
}
filters.push(`[v${TITLES.length}]fade=in:st=0:d=0.5,fade=out:st=${total - 0.35}:d=0.35[video]`);
const song = input("-i", music);
filters.push(`[${song}:a]volume=0.75,aresample=48000[a0]`);
for (const [i, c] of cues.entries()) {
  const k = input("-i", `${import.meta.dirname}/../assets/audio/${c.sound}.wav`);
  const gain = c.volume * (c.sound.startsWith("koel") ? 1.5 : c.sound.startsWith("flap") ? 0.8 : 1.3);
  filters.push(`[${k}:a]aresample=48000,volume=${gain.toFixed(3)},adelay=${Math.round(c.t * 1000)}:all=1[a${i + 1}]`);
}
filters.push(`${Array.from({ length: cues.length + 1 }, (_, i) => `[a${i}]`).join("")}amix=inputs=${cues.length + 1}:duration=longest:normalize=0,atrim=0:${total},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[audio]`);
execFileSync("ffmpeg", ["-v", "error", "-y", ...inputs, "-filter_complex", filters.join(";"), "-map", "[video]", "-map", "[audio]", "-t", String(total), "-r", String(FPS), "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", out], { stdio: "inherit" });
console.log(`${out}: ${total} s, ${cues.length} sounds`);
