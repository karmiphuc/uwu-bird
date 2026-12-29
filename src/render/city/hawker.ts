// The open-sided food centre: a double roof on columns, stalls along the east side, tables between.
import { Vector3 } from "three";
import { HAWKER } from "../../world/layout.js";
import { menu, stallSign } from "./atlas.js";
import { type City, dish, stool, table, tray } from "./furniture.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const MAROON = 0x7f3a2c;
const STALLS = 8;

/** Local frame: counter at z = 0 facing +Z (the tables), kitchen behind. */
function stall(b: City, i: number, span: number): void {
  const tx = (i % 2) * 512;
  const ty = (Math.floor(i / 2) % 2) * 512;
  b.box("plaster", -span / 2, 0, -2, 0.12, 3.6, 3.9, { color: 0xeae5d9 });
  // Tiles 20 cm wide: the pattern is laid again and again, never stretched.
  const tiles = (
    cx: number,
    y0: number,
    z: number,
    w: number,
    rows: number,
    color?: number,
  ): void => {
    const n = Math.round(w / 0.82);
    for (let c = 0; c < n; c += 1)
      for (let r = 0; r < rows; r += 1)
        b.panel(
          "peranakan",
          cx - w / 2 + ((c + 0.5) * w) / n,
          y0 + 0.205 + r * 0.41,
          z,
          w / n,
          0.41,
          [tx, ty, 512, 256],
          { color },
        );
  };
  b.face(
    "plaster",
    V(-span / 2 + 0.07, 0, -3.87),
    V(span - 0.14, 0, 0),
    V(0, 3.6, 0),
    [0xd9e8e4, 0xf0e4c4, 0xe9d3cd, 0xd3dfec][i % 4],
  );
  tiles(0, 0.85, -3.86, span - 0.14, 4);
  b.box("steel", 0, 0, 0, span - 0.2, 0.9, 0.6);
  tiles(0, 0.04, 0.306, span - 0.22, 2);
  b.box("steel", 0, 0.9, 0.04, span - 0.16, 0.05, 0.76);
  // Display shelf with food, lit from its top rail.
  b.box("steel", -0.7, 1.55, -0.02, 1.75, 0.05, 0.5);
  b.box("lit", -0.7, 1.525, 0.05, 1.6, 0.02, 0.08);
  for (const x of [-1.55, 0.15]) b.box("steel", x, 0.95, 0.2, 0.03, 0.6, 0.03);
  b.box("steel", -0.7, 1.235, -0.1, 1.7, 0.012, 0.3);
  for (let k = 0; k < 4; k += 1) {
    dish(b, -1.35 + k * 0.42, 0.952, 0.02, k + i * 3);
    dish(b, -1.35 + k * 0.42, 1.248, -0.1, k * 2 + i);
  }
  tray(b, 0.75, 0.952, 0.1, 0, i * 2);
  b.box("gloss", 1.35, 0.95, 0.05, 0.26, 0.24, 0.24, { color: 0xc8352a });
  // Behind: hob, pots, a shelf of jars.
  b.box("steel", 0, 0, -3.3, span - 0.4, 0.85, 0.8);
  for (let k = 0; k < 3; k += 1)
    b.lathe(
      "steel",
      -1 + k,
      -3.3,
      [
        [0.24, 0.85],
        [0.26, 1.2],
        [0.25, 1.21],
        [0, 1.24],
      ],
      14,
      0xe8e8e4,
    );
  b.box("steel", 0, 2, -3.68, span - 0.5, 0.04, 0.34);
  for (let k = 0; k < 9; k += 1)
    b.cylinder(
      "gloss",
      -1.5 + k * 0.36,
      2.04,
      -3.68,
      0.07,
      0.2 + (k % 3) * 0.06,
      8,
      [0xc93a26, 0xe8d9a0, 0x7a4a2a, 0x3f7f5b][k % 4],
    );
  b.box("metal", 0, 2.55, 0.28, span - 0.1, 0.98, 0.22, { color: 0x4a4a46 });
  b.panel("signs", 0, 3.04, 0.396, span - 0.2, 0.9, stallSign(i));
  b.panel("signs", 0.95, 2.1, 0.3, 1.1, 0.82, menu(i), { both: true });
  b.box("lit", 0, 3.45, -1.6, 1.8, 0.05, 0.1);
  b.solid(0, 0, 0.05, span, 0.95, 0.76);
  b.solid(0, 2.55, 0.28, span, 0.98, 0.24);
  b.solid(0, 0, -2.3, span, 3.6, 3.4);
  if (i % 3 === 1)
    b.perch(`stall:${i}`, 0.4, 3.53, 0.28, 0, i === 4 ? "Top of the satay sign" : undefined);
}

export function buildHawker(b: City): void {
  b.district = "hawker";
  const { minX, maxX, minZ, maxZ, roof } = HAWKER;
  const w = maxX - minX;
  const d = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const rowZ = (i: number): number => minZ + 1 + (i * (d - 2)) / 4;
  b.box("floor", cx, -0.2, cz, w, 0.2, d);
  b.box("concrete", cx, -0.25, cz, w + 0.6, 0.23, d + 0.6, { color: 0xb3ada0 });
  const cols = [62.8, 74, 82, 92.6];
  for (let i = 0; i < 5; i += 1) {
    for (const x of cols) {
      b.box("concrete", x, 1.2, rowZ(i), 0.4, roof - 1.2, 0.4, { color: 0xe8e3d7, skip: "yY" });
      b.box("gloss", x, -0.1, rowZ(i), 0.42, 1.3, 0.42, { color: 0x3b8a83, skip: "y" });
      b.solid(x, 0, rowZ(i), 0.42, roof, 0.42);
    }
    b.box("metal", cx, roof - 0.35, rowZ(i), w, 0.35, 0.18, { color: MAROON });
  }
  for (const x of cols) b.box("metal", x, roof - 0.31, cz, 0.16, 0.26, d, { color: MAROON });

  // Four planes: a low roof either side and a raised one over the slot of light between them.
  const plane = (x0: number, x1: number, y0: number, y1: number): void => {
    const across = V(x1 - x0, y1 - y0, 0);
    b.face("roof", V(x0, y0 + 0.12, maxZ + 1), across, V(0, 0, -(d + 2)), 0xe2b49c, true);
    b.face("wood", V(x0, y0, minZ - 1), across, V(0, 0, d + 2), 0xd9b98e, true);
    // Narrow steps along the slope, so that neither the bird nor the lens gets into the tiles.
    const steps = Math.ceil((x1 - x0) / 0.8);
    const wide = (x1 - x0) / steps;
    for (let i = 0; i < steps; i += 1) {
      const t = (i + 0.5) / steps;
      b.solid(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - 0.12, cz, wide, 0.3, d + 2);
    }
  };
  plane(minX - 1.6, cx - 4, roof, roof + 2.1);
  plane(cx + 4, maxX + 1.6, roof + 2.1, roof);
  plane(cx - 5.2, cx, roof + 2.9, roof + 4.1);
  plane(cx, cx + 5.2, roof + 4.1, roof + 2.9);
  b.tube("roof", [V(cx, roof + 4.24, minZ - 1), V(cx, roof + 4.24, maxZ + 1)], 0.13, 8, 0xd8a080);
  for (const s of [-1, 1]) {
    b.box("wood", cx + s * 19.6, roof - 0.12, cz, 0.08, 0.3, d + 2, { color: MAROON });
    for (let i = 0; i < 5; i += 1)
      b.box("metal", cx + s * 4.4, roof - 0.2, rowZ(i), 0.14, 3.4, 0.14, { color: MAROON });
  }
  b.solid(cx, roof + 4.0, cz, 0.3, 0.37, d + 2);

  for (const x of [68, 79, 88.5])
    for (const z of [-33, -24.5, -16]) {
      b.bar("metal", V(x, roof - 0.1, z), V(x, 3.95, z), 0.02, 0xdedede);
      b.cylinder("metal", x, 3.82, z, 0.13, 0.16, 12, 0xe8e6de);
      for (let k = 0; k < 3; k += 1) {
        const a = k * 2.094;
        b.box("metal", x + Math.cos(a) * 0.42, 3.86, z - Math.sin(a) * 0.42, 0.66, 0.014, 0.15, {
          color: 0xe8e6de,
          yaw: a,
        });
      }
      b.box("lit", x + 3.2, 4.72, z, 0.09, 0.05, 1.3);
      b.box("metal", x + 3.2, 4.77, z, 0.18, 0.12, 1.36, { color: 0xe4e2d8 });
    }

  const span = d / STALLS;
  for (let i = 0; i < STALLS; i += 1)
    b.at(maxX - HAWKER.stallDepth, 0, minZ + span * (i + 0.5), -Math.PI / 2, () =>
      stall(b, i, span),
    );
  b.box("plaster", maxX - 0.05, 0, cz, 0.12, roof, d, { color: 0xeae5d9 });
  b.solid(maxX - 0.05, 0, cz, 0.12, roof, d);

  // The two free seats at every used table, and more tables beyond them.
  for (const x of [70, 78, 86]) {
    for (const z of [-31, -24, -17]) for (const dz of [-0.64, 0.64]) stool(b, x, z + dz, 0xd0492e);
    for (const z of [-37, -27.5, -20.5, -11.5]) {
      const shift = z > -30 && z < -15 ? 4 : 0;
      if (x + shift > 86.5) continue;
      table(b, x + shift, z, "hawker", x + z);
      const color = shift ? 0xe0a02f : 0x2f8a82;
      for (const [dx, dz] of [
        [-0.62, 0],
        [0.62, 0],
        [0, 0.64],
        [0, -0.64],
      ] as const)
        stool(b, x + shift + dx, z + dz, color);
    }
  }
  // More tables in the gaps, no game seats: umbrella-stand clutter of a busy morning.
  for (const x of [74, 82])
    for (const z of [-34.2, -14.2]) {
      table(b, x, z, "hawker", x * 3 + z);
      for (const [dx, dz] of [
        [-0.62, 0.05],
        [0.6, -0.08],
        [0.04, 0.64],
        [-0.06, -0.66],
      ] as const)
        stool(b, x + dx, z + dz, 0xd0492e);
    }
  // Cloth banners from the beams, potted palms by the columns, a stack of spare stools, drink crates.
  for (const [k, x] of [66, 71, 76, 81, 86].entries())
    for (const z of [rowZ(1), rowZ(3)]) {
      const color = [0xc8352a, 0xe0a02f, 0x2f8a82, 0xd8562f, 0x3f7fa8][k] as number;
      b.box("plain", x, roof - 1.25, z, 0.72, 0.9, 0.012, { color });
      b.box("plain", x, roof - 0.98, z, 0.56, 0.16, 0.016, { color: 0xf6efdc });
      b.box("wood", x, roof - 0.37, z, 0.8, 0.03, 0.03, { color: 0x9a6a42 });
    }
  for (const [x, z] of [
    [62.8, rowZ(0) + 0.6],
    [62.8, rowZ(4) - 0.6],
    [74, rowZ(4) + 0.55],
    [82, rowZ(4) + 0.55],
  ] as const) {
    b.lathe(
      "gloss",
      x,
      z,
      [
        [0.17, 0],
        [0.24, 0.36],
        [0.22, 0.36],
        [0, 0.32],
      ],
      16,
      0x2f6d73,
    );
    for (let k = 0; k < 7; k += 1)
      b.panel(
        "broadLeaf",
        x + Math.sin(k * 0.9) * 0.1,
        0.72,
        z + Math.cos(k * 0.9) * 0.1,
        0.95,
        0.9,
        [512, 0, 512, 512],
        { yaw: k * 0.9 },
      );
  }
  for (let k = 0; k < 4; k += 1)
    b.box("gloss", 88.4 + (k % 2) * 0.46, Math.floor(k / 2) * 0.3, -10.6, 0.42, 0.28, 0.32, {
      color: k % 2 ? 0xc8352a : 0x2c6e9c,
    });
  b.solid(88.63, 0, -10.6, 0.9, 0.6, 0.34);
  // Tray return and bins.
  for (const dz of [-1.08, 1.08]) b.box("steel", 63.4, 0, -20 + dz, 0.7, 1.5, 0.04);
  for (let k = 0; k < 5; k += 1) b.box("steel", 63.4, 0.05 + k * 0.36, -20, 0.68, 0.025, 2.12);
  for (let k = 0; k < 4; k += 1)
    tray(b, 63.4, 0.076 + k * 0.36, -20.5 + (k % 2) * 0.9, Math.PI / 2, k);
  b.solid(63.4, 0, -20, 0.7, 1.52, 2.2);
  for (const z of [-14, -28]) {
    b.cylinder("gloss", 63.3, 0, z, 0.28, 0.85, 14, 0x3b7a4d, 0.32);
    b.pillar(63.3, 0, z, 0.32, 0.85);
  }
  b.perch("hawker-beam", 78, roof, rowZ(2), 0, "Rafters of the hawker centre");
  b.perch("hawker-ridge", cx, roof + 4.37, cz, 0, "Hawker centre ridge");
  b.perch("hawker-return", 63.4, 1.52, -19.4, Math.PI / 2);
}
