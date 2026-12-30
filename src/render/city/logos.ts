// The names and emblems on the real towers. Drawn by `node tools/textures/make.mjs logos`; each place
// was read off a photograph: a ray from its camera through the sign to the modelled wall.
import type { Vector3 } from "three";
import places from "../../world/data/logos.json" with { type: "json" };
import type { Rect } from "./builder.js";
import type { City } from "./furniture.js";
import { V } from "./shapes.js";
import { tileOf } from "./towers.js";

export type Logo = keyof typeof places;
const ATLAS = 2048;

/** One sign, `wide` metres across, about `centre`; `across` and `up` say how its wall lies. */
export function logo(
  b: City,
  name: Logo,
  centre: Vector3,
  wide: number,
  across: Vector3,
  up: Vector3,
) {
  const [x, y, w, h] = places[name] as unknown as Rect;
  const half = across.clone().setLength(wide / 2);
  const rise = up.clone().setLength((wide * h) / w / 2);
  const [u0, u1, v0, v1] = [x / ATLAS, (x + w) / ATLAS, 1 - (y + h) / ATLAS, 1 - y / ATLAS];
  const at = (i: number, k: number): Vector3 =>
    centre.clone().addScaledVector(half, i).addScaledVector(rise, k);
  b.quad(
    "logos",
    [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)],
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
  );
}

/** On an upright wall in the space of `b.at`, facing local +z. */
export const flat = (b: City, name: Logo, x: number, y: number, z: number, wide: number): void =>
  logo(b, name, V(x, y, z), wide, V(1, 0, 0), V(0, 1, 0));

/** Name, middle of the wall behind it, the way it faces, width; a hotel also has a bare parapet behind. */
const SIGNS: readonly (readonly [Logo, number, number, number, number, number, number?])[] = [
  ["ubs", -244, 236.9, 575.2, 2.129, 15.5],
  ["anz", -243.8, 218.6, 396.5, 2.109, 8.2],
  ["keppel", -263.5, 228.7, 394.1, -3.012, 10],
  ["land", -269.9, 178.3, 214.6, 2.24, 6.6],
  ["straits", -229.4, 141.1, 199.7, 1.436, 14],
  ["straits", -241.4, 141.1, 186.3, 2.749, 14],
  ["capita", -726.8, 132.1, 91.3, 1.036, 13.6],
  ["spring", -509.8, 267, 301.3, -2.583, 20],
  ["hsbc", -173.8, 92.8, 198.7, 1.276, 22.5],
  ["hsbc", -196.5, 93.3, 177.8, 2.85, 22.5],
  ["oue", -158.4, 95.7, 453.5, 1.594, 15.5],
  ["merrill", -171.8, 82.4, 390.4, -2.787, 12.5],
  ["fullerton", -145.6, 44.2, 66.6, 1.571, 27.9],
  ["fullerton", -178.3, 41.7, 33.9, -2.064, 26],
  ["china", -260.6, 36.6, 106.9, -2.701, 13],
  ["commercial", -292.6, 162.9, 118.7, -2.716, 21],
  ["commercial", -275.8, 163.4, 149, 1.471, 32],
  ["raffles", -383.4, 277.4, 221, 3.055, 28],
  ["raffles", -425.1, 191.7, 229.3, -2.456, 24],
  ["dbs", -15.6, 228.6, 806.6, 2.893, 19.6],
  ["chartered", -38.8, 172.3, 706.2, 2.723, 7.2],
  ["pwc", -594.3, 127, 515.5, 1.017, 9.8],
  ["ocbc", -573.5, 197.2, 164.9, 2.69, 21],
  ["parkroyal", 285.7, 84.6, -535.8, 2.62, 40, 0xd3d1cb],
  ["pacific", 467.6, 151, -591.2, 0.203, 26, 0xe3ddcf],
  ["onefullerton", -51.79, 14.6, 124.5, 2.355, 9],
];

export function buildLogos(b: City): void {
  for (const [name, x, y, z, yaw, wide, bare] of SIGNS) {
    b.district = tileOf("town", x, z);
    b.at(x, 0, z, yaw, () => {
      if (bare !== undefined)
        b.box("concrete", 0, y - 2.6, 0.2, wide * 1.24, 5.6, 0.5, { color: bare });
      flat(b, name, 0, y, bare === undefined ? 0.35 : 0.6, wide);
    });
  }
}
