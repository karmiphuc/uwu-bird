// What stands beside the road: an open-air car park by Block 119, a covered bus stop, bicycle racks.
import { Vector3 } from "three";
import { rand } from "./builder.js";
import { plate } from "./atlas.js";
import type { City } from "./furniture.js";
import { bicycle, lamp } from "./street.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
/** The car park's asphalt; nothing grows here. */
export const CARPARK = { maxX: 112, maxZ: -69, minX: 77, minZ: -101 } as const;
export const BUS_STOP = { x: 22, z: -57.3 } as const;

/** Stations from boot to bumper: z, half width, belt line, top, half width of the top. */
type Station = readonly [number, number, number, number, number];
const SEDAN: readonly Station[] = [
  [-2.16, 0.7, 0.72, 0.76, 0.6],
  [-2.1, 0.82, 0.88, 0.94, 0.72],
  [-1.62, 0.87, 0.94, 1.02, 0.77],
  [-0.95, 0.88, 0.95, 1.41, 0.6],
  [-0.2, 0.88, 0.94, 1.47, 0.62],
  [0.42, 0.88, 0.92, 1.43, 0.6],
  [1.18, 0.88, 0.9, 0.99, 0.77],
  [1.78, 0.86, 0.8, 0.87, 0.74],
  [2.08, 0.79, 0.66, 0.72, 0.66],
  [2.17, 0.68, 0.5, 0.55, 0.56],
];
const HATCH: readonly Station[] = [
  [-1.86, 0.72, 0.8, 0.86, 0.62],
  [-1.8, 0.82, 0.96, 1.06, 0.72],
  [-1.5, 0.85, 0.98, 1.5, 0.62],
  [-0.8, 0.86, 0.97, 1.56, 0.63],
  [-0.1, 0.86, 0.96, 1.57, 0.63],
  [0.5, 0.86, 0.95, 1.5, 0.61],
  [1.2, 0.85, 0.93, 1.02, 0.74],
  [1.62, 0.82, 0.8, 0.88, 0.7],
  [1.86, 0.74, 0.64, 0.7, 0.62],
  [1.93, 0.64, 0.48, 0.53, 0.52],
];

function car(
  b: City,
  x: number,
  z: number,
  yaw: number,
  paint: number,
  shape: readonly Station[],
  taxi: boolean,
): void {
  const roof0 = shape.findIndex((s) => s[3] > 1.3);
  const roof1 = roof0 + shape.filter((s) => s[3] > 1.3).length - 1;
  b.at(x, 0, z, yaw, () => {
    /** One side's outline at a station, from the sill to the middle of the top. */
    const row = (s: Station): Vector3[] => {
      const [d, w, belt, top, wr] = s;
      const low = Math.min(0.3, belt - 0.15);
      return [
        V(w * 0.9, 0.2, d),
        V(w, low, d),
        V(w * 1.015, (low + belt) / 2, d),
        V(w * 0.985, belt, d),
        V(wr, top - 0.045, d),
        V(wr * 0.84, top - 0.005, d),
        V(0, top + 0.02, d),
      ];
    };
    const rows = shape.map(row);
    const normal = (i: number, j: number): Vector3 => {
      const at = (p: number, q: number): Vector3 =>
        rows[Math.max(0, Math.min(rows.length - 1, p))]?.[Math.max(0, Math.min(6, q))] as Vector3;
      const n = at(i, j + 1)
        .clone()
        .sub(at(i, j - 1))
        .cross(
          at(i + 1, j)
            .clone()
            .sub(at(i - 1, j)),
        );
      if (j === 6) n.x = 0;
      return n.normalize();
    };
    const out = (i: number, j: number): Vector3 => {
      const n = normal(i, j);
      const p = rows[i]?.[j] as Vector3;
      return n.dot(V(p.x, p.y - 0.6, p.z * 0.1)) < 0 ? n.negate() : n;
    };
    const uv = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ] as const;
    for (let i = 0; i < rows.length - 1; i += 1)
      for (let j = 0; j < 6; j += 1) {
        const cabin = i >= roof0 && i < roof1;
        const screen = i === roof0 - 1 || i === roof1;
        const glazed = (j === 3 && cabin) || (j >= 4 && screen);
        const p = [rows[i]?.[j], rows[i + 1]?.[j], rows[i + 1]?.[j + 1], rows[i]?.[j + 1]] as [
          Vector3,
          Vector3,
          Vector3,
          Vector3,
        ];
        const n = [out(i, j), out(i + 1, j), out(i + 1, j + 1), out(i, j + 1)] as const;
        for (const s of [1, -1]) {
          const q = p.map((v) => V(v.x * s, v.y, v.z)) as [Vector3, Vector3, Vector3, Vector3];
          const m = n.map((v) => V(v.x * s, v.y, v.z)) as [Vector3, Vector3, Vector3, Vector3];
          const face = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0]));
          const flip = face.dot(m[0]) < 0;
          const order = flip ? [1, 0, 3, 2] : [0, 1, 2, 3];
          b.quad(
            glazed ? "glass" : "gloss",
            order.map((k) => q[k]) as unknown as typeof q,
            uv,
            glazed ? 0x8fa3a6 : paint,
            order.map((k) => m[k]) as unknown as typeof m,
          );
        }
      }
    const [tail, nose] = [shape[0] as Station, shape.at(-1) as Station];
    // Pillar between the doors, bumpers, lamps, plates, mirrors.
    for (const s of [1, -1]) {
      b.bar("gloss", V(s * 0.89, 0.93, -0.22), V(s * 0.635, 1.45, -0.22), 0.035, 0x22262a, 4);
      b.box("gloss", s * 0.98, 0.93, 0.92, 0.17, 0.12, 0.1, { color: paint });
      b.box("gloss", s * 0.55, 0.56, nose[0] - 0.09, 0.3, 0.12, 0.14, { color: 0xf4f7f8 });
      b.box("gloss", s * 0.6, 0.68, tail[0] + 0.04, 0.24, 0.14, 0.1, { color: 0xb01c1c });
      b.box("gloss", s * 0.9, 0.74, -0.45, 0.02, 0.025, 0.16, { color: 0xd8dcdc });
    }
    b.box("plain", 0, 0.2, nose[0] - 0.06, 1.15, 0.2, 0.14, { color: 0x24282a });
    b.box("plain", 0, 0.2, tail[0] + 0.05, 1.25, 0.16, 0.12, { color: 0x24282a });
    for (const d of [nose[0] + 0.012, tail[0] - 0.012])
      b.box("plain", 0, 0.46, d, 0.46, 0.11, 0.012, { color: 0x15181a });
    b.box("plain", 0, 0.18, 0, 1.5, 0.12, 3.4, { color: 0x15181a });
    for (const s of [1, -1])
      for (const d of [-1.28, 1.32]) {
        b.tube("plain", [V(s * 0.68, 0.31, d), V(s * 0.895, 0.31, d)], 0.315, 18, 0x1a1c1d, true);
        b.tube("steel", [V(s * 0.89, 0.31, d), V(s * 0.902, 0.31, d)], 0.2, 14, 0xc4c9ca, true);
      }
    if (taxi) b.box("lit", 0, 1.49, -0.1, 0.62, 0.15, 0.18, { color: 0xbfe8c0 });
    b.solid(0, 0, 0, 1.8, 1, shape === SEDAN ? 4.3 : 3.8);
    b.solid(0, 1, -0.2, 1.3, 0.47, 1.6);
  });
}

function busStop(b: City): void {
  const { x, z } = BUS_STOP;
  b.at(x, 0, z, Math.PI, () => {
    for (const dx of [-3.6, 0, 3.6]) {
      b.box("metal", dx, -0.1, -0.7, 0.14, 2.85, 0.14, { color: 0x6d7a78 });
      b.bar("metal", V(dx, 2.62, -0.7), V(dx, 2.86, 1.05), 0.05, 0x6d7a78, 8);
      b.solid(dx, 0, -0.7, 0.14, 2.7, 0.14);
    }
    b.box("metal", 0, 2.8, 0.15, 9, 0.12, 2.6, { color: 0xe6e3d8 });
    b.box("metal", 0, 2.7, 1.42, 9, 0.24, 0.05, { color: 0x3a8a6a });
    b.solid(0, 2.8, 0.15, 9, 0.12, 2.6);
    b.box("planks", 0, 0.42, -0.45, 5.4, 0.05, 0.4, { color: 0xd9b88c });
    for (const dx of [-2.3, 0, 2.3])
      b.box("metal", dx, -0.05, -0.45, 0.08, 0.47, 0.32, { color: 0x3a4543 });
    b.solid(0, 0, -0.45, 5.4, 0.47, 0.4);
    b.box("steel", 3, 0.7, -0.68, 1, 1.5, 0.06);
    b.panel("signs", 3, 1.45, -0.64, 0.9, 0.9, plate(6));
    b.box("lit", 0, 2.77, 0.1, 5, 0.03, 0.12);
    b.bar("metal", V(5.4, -0.1, 0.9), V(5.4, 3.1, 0.9), 0.045, 0x6d7a78, 8);
    b.box("gloss", 5.4, 2.4, 0.9, 0.06, 0.62, 0.5, { color: 0x2c6e9c });
    b.pillar(5.4, 0, 0.9, 0.06, 3.1);
    b.perch("bus-stop", -2, 2.92, 1.2, 0, "Bus stop roof");
  });
}

export function buildRoadside(b: City): void {
  b.district = "carpark";
  const { minX, maxX, minZ, maxZ } = CARPARK;
  const [cx, cz] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const flat = (
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    key: "asphalt" | "plain",
    color = 0xffffff,
  ): void => b.face(key, V(x - w / 2, y, z + d / 2), V(w, 0, 0), V(0, 0, -d), color);
  flat(cx, cz, maxX - minX, maxZ - minZ, -0.015, "asphalt", 0xe8e4dc);
  flat(
    94,
    (maxZ - 67.7) / 2 - 0.01,
    6.4,
    67.7 - 67.7 + Math.abs(maxZ + 67.7),
    -0.012,
    "asphalt",
    0xe8e4dc,
  );
  for (const [x, z, w, d] of [
    [cx, minZ, maxX - minX, 0.16],
    [minX, cz, 0.16, maxZ - minZ],
    [maxX, cz, 0.16, maxZ - minZ],
    [(minX + 90.8) / 2, maxZ, 90.8 - minX, 0.16],
    [(97.2 + maxX) / 2, maxZ, maxX - 97.2, 0.16],
  ] as const)
    b.box("concrete", x, -0.2, z, w, 0.32, d, { color: 0xc4beb1 });
  const paints = [0xe9ebec, 0x1f2326, 0x8b9196, 0x7b1f22, 0x24466e, 0xd8d2c2, 0x4c5a55, 0xb9bfc2];
  for (const [line, z] of [-97.4, -86.6, -80.6, -72.6].entries()) {
    for (let i = 0; i <= 12; i += 1)
      flat(minX + 2 + i * 2.55, z, 0.1, 4.9, -0.008, "plain", 0xece8dc);
    for (let i = 0; i < 12; i += 1) {
      const x = minX + 3.275 + i * 2.55;
      if (line === 3 && x > 89.5 && x < 98.5) continue;
      if (rand(i, line, 5) > 0.6) continue;
      const taxi = rand(i, line, 8) > 0.84;
      const color = taxi
        ? 0x2f7fc4
        : (paints[Math.floor(rand(i, line, 6) * paints.length)] as number);
      car(
        b,
        x + (rand(i, line, 7) - 0.5) * 0.25,
        z + (rand(i, line, 9) - 0.5) * 0.4,
        line % 2 ? Math.PI : 0,
        color,
        taxi || rand(i, line, 4) > 0.4 ? SEDAN : HATCH,
        taxi,
      );
    }
  }
  for (const x of [84, 105]) lamp(b, x, -83.6, 0, 6.2);
  b.district = "b118";
  busStop(b);
  for (let i = 0; i < 6; i += 1)
    bicycle(
      b,
      -57.5 + i * 0.55,
      0,
      -73.6,
      Math.PI / 2 + 0.06 * (i % 3),
      [0x2f6fb0, 0xb0412f, 0x3c7a5e, 0x222629, 0xd9a441, 0x7a4a7d][i] as number,
    );
}
