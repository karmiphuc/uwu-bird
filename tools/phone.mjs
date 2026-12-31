// node tools/phone.mjs [http://127.0.0.1:5199/]: a friend's link on a phone, and the title in a small window.
import { chromium, devices } from "playwright";

const url = process.argv[2] ?? "http://127.0.0.1:5199/";
const fails = [];
const ok = (what, good) => {
  console.log(good ? "ok  " : "FAIL", what);
  if (!good) fails.push(what);
};
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-webgpu"] });
const phone = await (await browser.newContext({ ...devices["iPhone 14"], defaultBrowserType: undefined })).newPage();
const heavy = [];
phone.on("request", (r) => /\.(glb|webp|wav|ogg)|worker\.ts/.test(r.url()) && heavy.push(r.url()));
await phone.goto(`${url}?beat=4321`);
await phone.getByText("has 4321 points").waitFor();
await phone.waitForTimeout(1500);
ok("a phone is told what it needs, with the friend's score", true);
ok("and loads no city for it", heavy.length === 0);
if (heavy.length > 0) console.log(heavy.slice(0, 5));
ok("the picture of the trailer is there", (await phone.request.get(new URL("trailer.jpg", url).href)).ok());
ok("nothing sticks out sideways", await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
await phone.screenshot({ path: "shots/phone.png" });
await phone.getByText("I have a mouse and keys").click();
await phone.locator("canvas").waitFor();
ok("it can be played all the same", true);
await phone.close();
for (const [width, height] of [[640, 360], [1024, 600], [1280, 720]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto(url);
  const start = page.getByText(/Wake them up|Keep going/);
  await start.waitFor({ timeout: 90000 });
  const whole = await page.evaluate(() =>
    [...document.querySelectorAll("h1, button, p")].every((e) => {
      const b = e.getBoundingClientRect();
      return b.width === 0 || (b.left >= 0 && b.top >= 0 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1);
    }),
  );
  ok(`the title fits ${width}x${height}`, whole);
  await page.screenshot({ path: `shots/title-${width}.png` });
  await page.close();
}
await browser.close();
process.exitCode = fails.length === 0 ? 0 : 1;
