// The shophouse street: two rows of narrow two-storey houses over covered five-foot ways.
import { Vector3 } from "three";
import { SHOPHOUSES } from "../../world/layout.js";
import { shopSign, shutter, tallSign } from "./atlas.js";
import { rand } from "./builder.js";
import { type City, stool, table } from "./furniture.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const PAINT = [
  0xe9b7a6, 0xa9cfc6, 0xf0d9a2, 0xbfcfe6, 0xe8a88f, 0xcfe0b6, 0xf3e7cf, 0xd9b3cf, 0x9fc4d4,
  0xf2c98a, 0xb8d8b0, 0xe6c2c2, 0xefe3b8, 0x9db9d9, 0xe0a57a, 0xc4dcd8, 0xf0c7b0, 0xd2c6e4,
];
const SHUTTER_PAINT = [
  0x2f7d74, 0x8c3b2e, 0x2f5d8a, 0x56743a, 0x7a4a7d, 0xd9a441, 0x256b8f, 0xb4503f, 0xf4f1e6,
];
const FRUIT = [0xe07a2a, 0xc8322b, 0x7fae3a, 0xf0c93a, 0xa9c94f];
const TRIM = 0xfaf6ec;
const WAY = 2.3;
const FLOOR1 = 4.2;
const EAVES = 8.5;
const LEAF = [0, 0, 1024, 1024] as const;

export function bicycle(
  b: City,
  x: number,
  y: number,
  z: number,
  yaw: number,
  color: number,
): void {
  b.at(x, y, z, yaw, () => {
    for (const wx of [-0.52, 0.52]) {
      const rim = (a: number, r: number): Vector3 =>
        V(wx + Math.cos(a) * r, 0.34 + Math.sin(a) * r, 0);
      b.tube(
        "gloss",
        Array.from({ length: 21 }, (_, n) => rim((n / 20) * Math.PI * 2, 0.32)),
        0.017,
        5,
        0x1d1d1d,
      );
      for (let s = 0; s < 8; s += 1)
        b.bar("steel", V(wx, 0.34, 0), rim(s * 0.785, 0.31), 0.003, 0xffffff, 3);
    }
    const frame: [Vector3, Vector3][] = [
      [V(-0.52, 0.34, 0), V(-0.18, 0.72, 0)],
      [V(-0.52, 0.34, 0), V(-0.05, 0.32, 0)],
      [V(-0.05, 0.32, 0), V(-0.2, 0.86, 0)],
      [V(-0.05, 0.32, 0), V(0.38, 0.74, 0)],
      [V(-0.18, 0.74, 0), V(0.38, 0.78, 0)],
      [V(0.36, 0.94, 0), V(0.52, 0.34, 0)],
    ];
    for (const [p, q] of frame) b.bar("gloss", p, q, 0.018, color);
    b.bar("steel", V(0.34, 0.96, -0.27), V(0.34, 0.96, 0.27), 0.013);
    b.box("gloss", -0.21, 0.86, 0, 0.24, 0.05, 0.14, { color: 0x2a211c });
    b.box("metal", 0.62, 0.7, 0, 0.26, 0.2, 0.32, { color: 0xb8b8b0 });
  });
}

/** A street lamp whose arm reaches toward local +Z. */
export function lamp(
  b: City,
  x: number,
  z: number,
  yaw = 0,
  height = 4.6,
  perch?: string,
  name?: string,
): void {
  b.at(x, 0, z, yaw, () => {
    const dark = 0x2f3a37;
    b.lathe(
      "metal",
      0,
      0,
      [
        [0.17, -0.2],
        [0.15, 0.3],
        [0.075, 0.42],
        [0.055, height],
      ],
      10,
      dark,
    );
    b.tube(
      "metal",
      [
        V(0, height - 0.05, 0),
        V(0, height + 0.25, 0.12),
        V(0, height + 0.3, 0.55),
        V(0, height + 0.24, 0.8),
      ],
      0.035,
      8,
      dark,
    );
    b.box("metal", 0, height + 0.16, 0.95, 0.2, 0.09, 0.5, { color: dark });
    b.box("gloss", 0, height + 0.145, 0.95, 0.15, 0.016, 0.42, { color: 0xfff4da });
    b.pillar(0, 0, 0, 0.1, height + 0.2);
    if (perch !== undefined) b.perch(perch, 0, height + 0.26, 0.95, 0, name);
  });
}

/** Local frame: front at z = 0 facing +Z, the house behind it, 6 m wide. */
function shophouse(b: City, i: number, id: string): void {
  const paint = PAINT[i % PAINT.length] as number;
  const louvre = SHUTTER_PAINT[(i * 5) % SHUTTER_PAINT.length] as number;
  const depth = 12;
  const tx = (i % 2) * 512;
  const ty = (Math.floor(i / 2) % 2) * 512;
  const back = -WAY + 0.03;

  // Ground floor, set back behind the five-foot way.
  b.box("floor", 0, -0.15, -WAY / 2 + 0.1, 6, 0.17, WAY + 0.2, {
    color: [0xd9c4b0, 0xc9d3cf, 0xe0c9a8][i % 3],
  });
  b.face("plaster", V(-3, 0, -WAY), V(6, 0, 0), V(0, FLOOR1, 0), paint);
  b.face("plaster", V(-3, FLOOR1 - 0.3, -WAY), V(6, 0, 0), V(0, 0, WAY), 0xf3eee2);
  if (i % 3 === 0) {
    b.panel("shutters", 0, 1.32, back, 1.5, 2.6, shutter(5), { color: louvre });
    for (const x of [-1.9, 1.9]) {
      b.panel("shutters", x, 1.9, back, 1.3, 1.6, shutter(1), { color: louvre });
      b.panel("peranakan", x, 0.5, back, 1.9, 0.95, [tx, ty, 512, 256]);
    }
  } else if (i % 3 === 1) {
    b.panel("shutters", -1.25, 1.45, back, 1.45, 2.9, shutter(7));
    b.panel("shutters", 0.2, 1.45, back, 1.45, 2.9, shutter(7), { flip: true });
    b.panel("shutters", 1.95, 1.3, back, 1.25, 2.6, shutter(5), { color: louvre });
  } else {
    // Open shop: a dark room with crates of fruit in front of it.
    b.face("plain", V(-2.4, 0.02, back), V(4.8, 0, 0), V(0, 2.9, 0), 0x2b2622);
    b.panel("shutters", 0, 3, back + 0.02, 4.9, 0.4, [8, 516, 240, 40]);
    for (let g = 0; g < 9; g += 1) {
      const x = -2 + g * 0.5;
      b.box("wood", x, 0.02, -WAY + 0.3, 0.44, 0.35, 0.5, { color: 0xc79a62 });
      for (let k = 0; k < 7; k += 1)
        b.ball(
          "gloss",
          x - 0.13 + (k % 3) * 0.13,
          k > 5 ? 0.49 : 0.42,
          -WAY + 0.17 + Math.floor(k / 3) * 0.13,
          0.068,
          FRUIT[(g + i) % 5],
          1,
          8,
        );
    }
  }
  for (const x of [-2.8, 2.8]) {
    b.box("plaster", x, 0, -0.22, 0.4, FLOOR1, 0.44, { color: TRIM });
    b.box("plaster", x, 0, -0.22, 0.4, 0.35, 0.54, { color: paint });
    b.box("plaster", x, FLOOR1 - 0.95, -0.22, 0.4, 0.12, 0.54, { color: TRIM });
    b.solid(x, 0, -0.22, 0.4, FLOOR1, 0.54);
    b.panel("peranakan", x, 0.95, 0.006, 0.38, 1.1, [tx, ty, 128, 384]);
  }
  // Beam and signboard over the walkway.
  b.box("plaster", 0, FLOOR1 - 0.75, -0.2, 6, 0.75, 0.4, { color: TRIM });
  b.box("wood", 0, FLOOR1 - 1.03, 0.04, 4.3, 0.98, 0.07, { color: 0x4a3626 });
  b.panel("signs", 0, FLOOR1 - 0.54, 0.082, 4.1, 0.88, shopSign(i));
  if (i % 2 === 0) {
    b.box("metal", 2.72, 4.7, 0.62, 0.1, 2.4, 0.66, { color: 0x3b3b3b });
    for (const s of [-1, 1])
      b.panel("signs", 2.72 + s * 0.056, 5.9, 0.62, 0.6, 2.32, tallSign(i), {
        yaw: (s * Math.PI) / 2,
      });
    b.bar("metal", V(2.72, 7.05, 0), V(2.72, 7.05, 0.95), 0.02, 0x3b3b3b);
    b.solid(2.72, 4.7, 0.62, 0.1, 2.4, 0.66);
    b.perch(`sign:${id}`, 2.72, 7.1, 0.62, 0);
  }

  // Upper floor: three tall louvred windows with fanlights, between pilasters.
  const y = FLOOR1 + 0.75;
  const wins = [-1.85, 0, 1.85];
  b.wall(
    "plaster",
    -3,
    3,
    FLOOR1,
    EAVES,
    0,
    wins.map((x) => ({ depth: 0.22, h: 2.35, w: 1.12, x, y })),
    paint,
  );
  for (const [k, x] of wins.entries()) {
    b.panel("windows", x, y + 1.17, -0.215, 1.12, 2.35, [((k + i) % 8) * 256, 0, 256, 256], {
      color: 0x8a8a8a,
    });
    if (rand(i, k) > 0.72)
      for (const s of [-1, 1])
        b.panel(
          "shutters",
          x + s * 0.72,
          y + 1.17,
          0.24,
          0.54,
          2.3,
          [((i + k) % 4) * 256 + (s < 0 ? 8 : 132), 10, 116, 492],
          { both: true, color: louvre, yaw: -s * 0.95 },
        );
    else
      b.panel("shutters", x, y + 1.17, -0.06, 1.1, 2.33, shutter((i + k) % 4), { color: louvre });
    const arch = (a: number, rx: number, ry: number, z: number): Vector3 =>
      V(x - Math.cos(a) * rx, y + 2.42 + Math.sin(a) * ry, z);
    b.tube(
      "plaster",
      Array.from({ length: 9 }, (_, n) => arch((n / 8) * Math.PI, 0.66, 0.42, 0.02)),
      0.06,
      6,
      TRIM,
    );
    for (let n = 0; n < 5; n += 1)
      b.bar(
        "plaster",
        V(x, y + 2.42, 0.012),
        arch(((n + 0.5) / 5) * Math.PI, 0.62, 0.4, 0.012),
        0.022,
        louvre,
        5,
      );
    b.ball("plaster", x, y + 2.88, 0.05, 0.1, TRIM, 1, 8);
    b.box("plaster", x, y - 0.1, 0.07, 1.42, 0.11, 0.2, { color: TRIM });
    b.panel("peranakan", x, FLOOR1 + 0.38, 0.012, 1.2, 0.5, [tx, ty, 512, 213]);
  }
  for (const x of [-2.85, -0.92, 0.92, 2.85]) {
    b.box("plaster", x, FLOOR1, 0.05, 0.26, EAVES - FLOOR1, 0.12, { color: TRIM, skip: "z" });
    b.box("plaster", x, EAVES - 0.5, 0.09, 0.3, 0.14, 0.2, { color: TRIM });
  }
  b.box("plaster", 0, FLOOR1 - 0.02, 0.08, 6, 0.12, 0.2, { color: TRIM });

  // Cornice in three steps with small brackets, then the clay roof.
  for (let s = 0; s < 3; s += 1)
    b.box("plaster", 0, EAVES + s * 0.1, 0.1 + s * 0.09, 6, 0.1, 0.24 + s * 0.18, { color: TRIM });
  for (let n = 0; n < 14; n += 1)
    b.box("plaster", -2.8 + n * 0.43, EAVES - 0.14, 0.12, 0.13, 0.15, 0.2, { color: TRIM });
  const ridge = 10.35;
  const eave = EAVES + 0.32;
  b.face("roof", V(-3, eave, 0.62), V(6, 0, 0), V(0, ridge - eave, -6.62));
  b.face("roof", V(3, eave, -12.5), V(-6, 0, 0), V(0, ridge - eave, 6.5));
  b.tube("roof", [V(-3, ridge + 0.02, -6), V(3, ridge + 0.02, -6)], 0.14, 8, 0xd8a080);
  b.face("plaster", V(3, 0, -depth), V(-6, 0, 0), V(0, eave + 0.1, 0), 0xe6dfd0);
  b.panel("shutters", 0, 1.2, -depth - 0.02, 1.1, 2.4, shutter(6), { yaw: Math.PI });
  for (const x of [-1.9, 1.9])
    b.panel("windows", x, 5.8, -depth - 0.02, 1.3, 1.2, [(i % 8) * 256, 256, 256, 256], {
      yaw: Math.PI,
    });
  b.solid(0, 0, (-depth - WAY) / 2, 6, FLOOR1, depth - WAY);
  b.solid(0, FLOOR1 - 0.78, -depth / 2, 6, eave - FLOOR1 + 0.78, depth);
  // The pitched roof as steps, close enough to land on.
  for (let s = 0; s < 4; s += 1)
    b.solid(0, eave, -6, 6, ((s + 1) * (ridge - eave)) / 4 - 0.1, 12.4 - (s + 0.6) * 3.1);

  if (i % 2) {
    b.ball("lantern", 0, 2.85, -1.1, 0.24, 0xc6281e, 0.86, 18);
    for (const ly of [2.6, 3.04]) b.cylinder("gloss", 0, ly, -1.1, 0.1, 0.05, 10, 0xe0b040);
    b.bar("metal", V(0, 3.09, -1.1), V(0, FLOOR1 - 0.3, -1.1), 0.008, 0x333333, 4);
  }
  for (let p = 0; p < 2 + (i % 3); p += 1) {
    const x = -2.1 + p * 0.55 + (i % 2) * 2.2;
    b.cylinder(
      "gloss",
      x,
      0.02,
      -0.35,
      0.15,
      0.34,
      12,
      [0x2f6b8c, 0xb4643c, 0x3f7d5a][p % 3],
      0.21,
    );
    for (const yaw of [0.2, 1.3, 2.4])
      b.panel("broadLeaf", x, 0.88, -0.35, 1.05, 1.1, LEAF, { yaw: yaw + p });
  }
  if (i % 5 === 2) bicycle(b, 1.7, 0.02, -0.85, 0.1, louvre);
  b.perch(`shop:${id}`, 1, EAVES + 0.3, 0.3, 0);
}

/** The row's open end: a wall up to the gable. `side` is the local x it stands at. */
function gable(b: City, side: number, paint: number): void {
  const eave = EAVES + 0.32;
  const x = side * 3.02;
  const corners = [V(x, 0, side > 0 ? -WAY : -12), V(x, 0, side > 0 ? -12 : -WAY)] as const;
  const [p, q] = corners;
  b.face("plaster", p, V(0, 0, q.z - p.z), V(0, FLOOR1 - 0.3, 0), paint);
  const front = side > 0 ? 0.1 : -12;
  const rear = side > 0 ? -12 : 0.1;
  b.face(
    "plaster",
    V(x, FLOOR1 - 0.3, front),
    V(0, 0, rear - front),
    V(0, eave - FLOOR1 + 0.3, 0),
    paint,
  );
  const uv = [
    [0, 0],
    [2, 0],
    [2, 0.6],
    [0, 0.6],
  ] as const;
  const peak = V(x, 10.33, -6);
  b.quad(
    "plaster",
    [V(x, eave, front), V(x, eave, rear), peak, peak],
    uv,
    paint,
    Array(4).fill(V(side, 0, 0)),
  );
}

export function buildStreet(b: City): void {
  const { west, east } = SHOPHOUSES;
  const rows = [
    {
      district: "shops-west",
      first: 0,
      units: west.units,
      x: west.frontX,
      yaw: Math.PI / 2,
      z: west.minZ,
    },
    {
      district: "shops-east",
      first: 9,
      units: east.units,
      x: east.frontX,
      yaw: -Math.PI / 2,
      z: east.minZ,
    },
  ];
  for (const row of rows) {
    b.district = row.district;
    for (let i = 0; i < row.units; i += 1)
      b.at(row.x, 0, row.z + 3 + i * 6, row.yaw, () => {
        shophouse(b, row.first + i, `${row.first ? "e" : "w"}${i}`);
        // Local +X runs north in the west row and south in the east row.
        const low = row.yaw > 0 ? 1 : -1;
        if (i === 0) gable(b, low, 0xe9dcc4);
        if (i === row.units - 1) gable(b, -low, 0xe3cdb8);
      });
  }

  b.district = "street";
  // Lanterns strung over the street, sagging a little.
  const sag = (x: number): number => 6.9 + 0.9 * ((x - 88) / 10) ** 2;
  for (const z of [12, 20, 28, 40, 48, 55]) {
    b.tube(
      "metal",
      Array.from({ length: 13 }, (_, n) => V(78 + n * 1.667, sag(78 + n * 1.667), z)),
      0.012,
      4,
      0x222222,
    );
    for (let n = 1; n < 10; n += 1) {
      const x = 78 + n * 2;
      const top = sag(x) - 0.06;
      b.lathe(
        "lantern",
        x,
        z,
        Array.from({ length: 9 }, (_, k): [number, number] => {
          const a = ((k - 4) / 4) * 1.25;
          return [0.27 * Math.cos(a) + 0.005, top - 0.26 + 0.27 * Math.sin(a)];
        }),
        18,
        n % 3 === 1 ? 0xe5b03c : 0xc9291f,
      );
      b.cylinder("gloss", x, top, z, 0.095, 0.05, 10, 0xe0b040);
      b.cylinder("gloss", x, top - 0.8, z, 0.014, 0.29, 5, 0xe0b040);
    }
  }
  b.perch("lantern-string", 87, sag(87) + 0.02, 28, 0, "The lantern string");
  for (const [i, z] of [9, 25, 43].entries())
    lamp(b, i % 2 ? 95.2 : 80.8, z, i % 2 ? -Math.PI / 2 : Math.PI / 2, 4.9, `streetlamp:${i}`);
  // The kopitiam spills onto the pavement with marble tables.
  for (const [i, z] of [19.5, 22.4, 27.4].entries()) {
    table(b, 79.7, z, "marble", i + 20);
    for (const [dx, dz] of [
      [-0.6, 0.1],
      [0.6, -0.1],
      [0.1, 0.62],
    ] as const)
      stool(b, 79.7 + dx, z + dz, 0x6e4326);
  }
  for (const [x, z] of [
    [96.3, 17],
    [96.3, 45],
    [79.8, 48],
  ] as const) {
    b.cylinder("concrete", x, -0.15, z, 0.5, 0.65, 18, 0xc9c1b1, 0.6);
    for (let k = 0; k < 5; k += 1)
      b.panel("broadLeaf", x, 1.2, z, 1.7, 1.5, LEAF, { yaw: k * 0.63 });
    b.pillar(x, 0, z, 0.6, 0.5);
  }
  bicycle(b, 80.6, 0, 36, 1.4, 0x3c7a5e);
  bicycle(b, 95.6, 0, 30.5, 1.7, 0xb0412f);
}
