// Contact sheet of captures: node tools/textures/sheet.mjs <out.jpg> <columns> a.png b.png …
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const store = readdirSync("node_modules/.pnpm").find((d) => d.startsWith("sharp@"));
const sharp = createRequire(import.meta.url)(resolve(`node_modules/.pnpm/${store}/node_modules/sharp`));
const [out, columns, ...files] = process.argv.slice(2);
const n = Number(columns);
const [w, h] = [960, 540];
const tiles = await Promise.all(files.map((f) => sharp(f).resize(w, h).toBuffer()));
await sharp({ create: { width: w * n, height: h * Math.ceil(files.length / n), channels: 3, background: "#222" } })
  .composite(tiles.map((input, i) => ({ input, left: (i % n) * w, top: Math.floor(i / n) * h })))
  .jpeg({ quality: 88 })
  .toFile(out);
