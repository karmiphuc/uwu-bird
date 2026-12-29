// VIEWS='name:x,y,z,yaw,pitch;...' node tools/play.mjs --url "http://127.0.0.1:5199/main.html?test=1" --script tools/postcards.mjs --out card
// Sets the bird down at places of the real map in the running game and takes a picture of each.
const PLACES = "roost:-32.6,6.6,15.6,1.62,-0.05;merlion:12,7,24,-2.2,-0.05;bay:60,40,90,1.5,-0.05;cbd:-20,60,120,-2.1,-0.05;esplanade:-20,22,-190,2.2,-0.1;quay:-548,7,-60,-1.9,-0.05;market:-420,12,745,-2.6,-0.15;sands:560,30,-60,0.35,0.1;grove:985,18,475,0.75,0.05;deck:700,205,215,-0.6,-0.15";
export default async ({ page, shot, log }) => {
  await page.getByRole("button", { name: "Wake them up" }).click({ timeout: 90000 });
  await page.waitForTimeout(2500);
  for (const place of (process.env.VIEWS ?? PLACES).split(";")) {
    const [name, at] = place.split(":");
    const [x, y, z, yaw, pitch] = at.split(",").map(Number);
    await page.evaluate(([x, y, z, a, p]) => { uwu.flight.place(x, y, z, a, "perch"); uwu.view.set(a, p); }, [x, y, z, yaw, pitch]);
    await page.waitForTimeout(1800);
    await shot(name);
  }
  console.log(log.filter((l) => /^\[(error|pageerror)|FALLBACK|LOST/.test(l)).slice(0, 6).join("\n").slice(0, 1500));
  console.log(log.filter((l) => l.includes("TN_FRAME_BUDGET")).slice(-2).map((l) => l.match(/"fps":[\d.]+/)?.[0]).join(" "));
};
