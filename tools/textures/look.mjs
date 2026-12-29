// Camera tour of the city stage, for tools/play.mjs. Named views, far and close, bird height.
// node tools/play.mjs --out tour --script tools/textures/look.mjs \
//   --url http://127.0.0.1:5202/src/stage/city.html --views green,street   (no --views = all)
export const VIEWS = {
  shoreback: [20, 6, 200, -20, 12, 60],
  shorewest: [-150, 14, 150, -40, 20, 210],
  carpark: [99, 2.6, -66, 90, 0.8, -78],
  carclose: [88.5, 1.6, -76, 84, 0.7, -80],
  busstop: [14, 2.2, -62, 23, 1.6, -57],
  roost: [-13, 7.9, 6.8, -15.2, 7.3, 4.6],
  kopi: [82.6, 1.7, 24.5, 78, 1.1, 21],
  walk: [3, 1.8, 6, -3, 1.2, -14],
  green: [-6, 5, 41, 0, 5, 0],
  greenlow: [3, 0.9, 14, -14, 2.4, 4],
  bench: [-13.2, 1.5, 6.2, -14.2, 0.9, 9.2],
  crown: [-12.4, 8, 8.4, -18, 9, 0],
  lawn: [-7, 0.35, -2, -15, 0.6, 4],
  play: [19, 4, -20, 30, 1.6, -31],
  pavilion: [-3, 3, 33, -12, 2.6, 24],
  flats: [-20, 14, -30, -26, 17, -72],
  sleeper: [-46.6, 9, -68.4, -48.2, 7.3, -75],
  sleeperin: [-47.4, 7.9, -72.2, -48.4, 7.0, -76],
  windows: [-32, 14, -67, -28, 14.4, -72.5],
  corridor: [-34, 13, -92, -28, 11, -83],
  deck: [-26, 1.7, -69.5, -34, 1.2, -76.5],
  chess: [-16.4, 1.8, -73.6, -18, 0.8, -76.1],
  street: [88, 5, 62, 88, 4.4, 20],
  shopfront: [86, 3.6, 26, 78, 4.2, 22],
  shopclose: [80.6, 6.4, 13.4, 78, 6.2, 13],
  fiveft: [77.2, 1.8, 31, 77, 1.6, 12],
  hawker: [58, 3.4, -4, 82, 2.4, -26],
  stalls: [87.4, 2.4, -21, 94, 2, -24],
  food: [77.4, 1.25, -23.1, 78, 0.74, -24],
  prom: [30, 4, 62, -40, 3, 86],
  statue: [-42, 5, 97, -52, 5, 88],
  lion: [-49.6, 7.6, 93, -52, 6.8, 88.6],
  bay: [10, 9, 72, 20, 34, 236],
  deckfar: [30, 60, 150, 50, 120, 236],
  skydeck: [84, 143, 226, 40, 137, 238],
  lotus: [-10, 18, 178, -30, 9, 212],
  theatre: [-80, 22, 176, -104, 7, 216],
  gardens: [-60, 9, 30, -100, 20, -10],
  supertree: [-90, 6, 2, -100, 24, -8],
  dome: [-96, 8, 52, -130, 9, 44],
  high: [40, 70, 130, -10, 0, -30],
  north: [60, 34, -130, 0, 10, 0],
};
export default async ({ page, shot, log, args }) => {
  const at = args.indexOf("--views");
  const names = at < 0 ? Object.keys(VIEWS) : args[at + 1].split(",");
  const began = Date.now();
  await page.waitForFunction(() => globalThis.cityStage?.ready === true, null, { timeout: 45000 }).catch(() => log.push("[look] never ready"));
  log.push(`[look] ready after ${Date.now() - began} ms, city load ${await page.evaluate(() => globalThis.cityStage?.loadMs)} ms`);
  await page.waitForTimeout(1500);
  for (const name of names) {
    const v = VIEWS[name];
    if (v === undefined) throw new Error(`No view "${name}"`);
    const mark = log.length;
    await page.evaluate((p) => globalThis.cityStage.view(...p), v);
    await page.waitForTimeout(args.includes("--measure") ? 4200 : 1300);
    await shot(name);
    log.splice(mark, 0, `[look] view ${name}`);
  }
};
