import { mkdirSync } from "node:fs";
import { KINDS } from "./kinds.mjs";
import { buildPerson, sharp } from "./person.mjs";
for (const n of process.argv.slice(2)) {
  console.time(n);
  const p = await buildPerson(n, structuredClone(KINDS[n]));
  mkdirSync("shots", { recursive: true });
  const { colour: c, hair: h } = p.pics;
  await sharp(c.data, { raw: { width: c.w, height: c.h, channels: 3 } }).png().toFile(`shots/atlas-${n}.png`);
  await sharp(h.data, { raw: { width: h.w, height: h.h, channels: 4 } }).png().toFile(`shots/atlas-${n}-hair.png`);
  console.timeEnd(n);
  console.log(n, "tris", p.opaque.idx.length / 3, p.hair.idx.length / 3, "verts", p.opaque.pos.length / 3, p.hair.pos.length / 3, "soles", p.soles, "factor", p.factor, JSON.stringify(p.face), JSON.stringify(p.outfitPieces), JSON.stringify(p.opaque.report), JSON.stringify(p.hair.report));
}
