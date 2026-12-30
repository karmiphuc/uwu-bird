#!/usr/bin/env node
// Writes this game's colour table to `public/grade.cube`.
//
// `src/render/grade.ts` loads whatever is in that file and looks it up; nothing else in the game
// knows what the grade is. Swap that file for a `.cube` exported from any grading tool and the
// stage reads that instead — this script exists so the shipped table is reproducible and its few
// numbers sit in one readable place, not because a `.cube` needs generating.
//
//   node tools/make-grade-lut.mjs                  the shipped grade
//   node tools/make-grade-lut.mjs --identity       a table that changes nothing, for checking the
//                                                  round trip through grade.ts
//   node tools/make-grade-lut.mjs --out other.cube
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Table edge length: 17 follows the tone curve below closely, and the file stays small. */
const SIZE = 17;

/**
 * Tones after a camera: [ours, theirs] of 255. Eight views of this city were set beside photographs from
 * the same spots; their darkest hundredth lies at 14 where ours lay at 36, their lightest at 242, not 226.
 */
const TONES = [
  [0, 0],
  [20, 5],
  [36, 16],
  [56, 36],
  [80, 63],
  [110, 98],
  [140, 135],
  [175, 180],
  [197, 206],
  [214, 225],
  [230, 240],
  [255, 255],
];
/** The grade itself, in display-referred [0, 1] — which is what a `.cube` is written against. */
const grade = (value) => {
  const v = value * 255;
  const i = Math.max(
    1,
    TONES.findIndex(([x]) => x >= v),
  );
  const [[x0, y0], [x1, y1]] = [TONES[i - 1], TONES[i]];
  return (y0 + ((v - x0) / (x1 - x0)) * (y1 - y0)) / 255;
};

function flag(name) {
  return process.argv.includes(`--${name}`);
}

function option(name, fallback) {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : process.argv[at + 1];
}

const identity = flag("identity");
const target = option(
  "out",
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "grade.cube"),
);

const lines = [
  "# Written by tools/make-grade-lut.mjs — edit that, not this file.",
  `# ${identity ? "Identity table: this game ungraded, to check the round trip." : "This game's grade."}`,
  "# Red varies fastest, which is the Cube LUT order and the x axis of the uploaded 3D texture.",
  `TITLE "${identity ? "identity" : "camera tones"}"`,
  `LUT_3D_SIZE ${SIZE}`,
  "",
];

// `LUTCubeLoader` copies each line's three numbers into x, y then z, so the loop below walks x
// fastest and an identity table is a straight ramp along every axis.
/** The curve makes colours stronger than any photograph has them, so a part goes back to grey. */
const MUTE = 0.2;
for (let texel = 0; texel < SIZE ** 3; texel += 1) {
  const r = (texel % SIZE) / (SIZE - 1);
  const g = (Math.floor(texel / SIZE) % SIZE) / (SIZE - 1);
  const b = (Math.floor(texel / SIZE ** 2) % SIZE) / (SIZE - 1);
  const graded = [
    identity ? r : grade(r),
    identity ? g : grade(g),
    identity ? b : grade(b),
  ];
  const grey = graded[0] * 0.2126 + graded[1] * 0.7152 + graded[2] * 0.0722;
  const mute = identity ? 0 : MUTE;
  lines.push(graded.map((value) => (value + (grey - value) * mute).toFixed(6)).join(" "));
}

mkdirSync(path.dirname(target), { recursive: true });
writeFileSync(target, `${lines.join("\n")}\n`, "utf8");
process.stdout.write(`wrote ${target} (${SIZE}^3, red varies fastest)\n`);
