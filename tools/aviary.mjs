// node tools/play.mjs --url "http://127.0.0.1:5199/main.html?scene=aviary" --script tools/aviary.mjs --out av [--views a,b]
const VIEWS = {
  all: { x: 0, y: 0.45, z: 2.6, tx: 0, ty: 0.3, tz: 0, fov: 40 },
  koel: { x: 0.3, y: 0.26, z: -0.42, tx: 0, ty: 0.17, tz: 0, fov: 40 },
  head: { x: 0.36, y: 0.27, z: -0.02, tx: 0.05, ty: 0.245, tz: 0.06, fov: 22 },
  back: { x: -0.2, y: 0.42, z: -0.42, tx: 0, ty: 0.2, tz: 0, fov: 30 },
  sing: { x: 0.8, y: 0.3, z: -0.45, tx: 0.47, ty: 0.2, tz: 0.03, fov: 40 },
  flyup: { x: -0.6, y: 0.75, z: -1.0, tx: -0.6, ty: 0.5, tz: 0, fov: 42 },
  flydown: { x: 0.1, y: 0.62, z: 0.55, tx: 0.55, ty: 0.55, tz: -0.2, fov: 42 },
  hen: { x: 0.05, y: 0.3, z: 0.4, tx: -0.4, ty: 0.18, tz: 0.1, fov: 40 },
  pigeon: { x: -0.35, y: 0.22, z: 0.75, tx: -0.8, ty: 0.12, tz: 0.3, fov: 46 },
  crow: { x: 0.65, y: 0.2, z: -0.3, tx: 0.95, ty: 0.1, tz: 0.1, fov: 50 },
};
export default async ({ page, shot, args, log }) => {
  const i = args.indexOf("--views");
  const names = i < 0 ? Object.keys(VIEWS) : args[i + 1].split(",");
  await page.waitForFunction(() => globalThis.aviary !== undefined, null, { timeout: 60000 });
  await page.waitForTimeout(5000);
  for (const name of names) {
    await page.evaluate((v) => Object.assign(globalThis.aviary, v), VIEWS[name]);
    await page.waitForTimeout(700);
    await shot(name);
  }
  console.log(log.filter((l) => /error|baked/i.test(l)).slice(0, 12).join("\n"));
};
