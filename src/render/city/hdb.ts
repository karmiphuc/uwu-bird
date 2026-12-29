// Three slabs of public housing. Long side +Z: bedroom windows, aircon units, laundry poles.
// Long side -Z: open corridors with doors and plants. Underneath: the void deck.
import { Vector3 } from "three";
import { BLOCKS, HDB, type IBlock, SLEEPER_WINDOWS } from "../../world/layout.js";
import { laundry, plate, shutter, windowCell } from "./atlas.js";
import { rand } from "./builder.js";
import { type City, stool, table } from "./furniture.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const FRONT = 5.5;
const INNER = -4.1;
const ROOM = { depth: 3.2, half: 2 };
const FRAME = 0xd9dcd8;

interface IHole {
  x: number;
  w: number;
  y: number;
  h: number;
  depth: number;
}

function windowFrame(b: City, h: IHole, y: number, z: number, panes: number): void {
  const t = 0.045;
  const y0 = y + h.y;
  b.box("metal", h.x, y0, z, h.w, t, 0.07, { color: FRAME, skip: "xX" });
  b.box("metal", h.x, y0 + h.h - t, z, h.w, t, 0.07, { color: FRAME, skip: "xX" });
  for (let i = 0; i <= panes; i += 1) {
    const x = h.x - h.w / 2 + t / 2 + ((h.w - t) * i) / panes;
    b.box("metal", x, y0 + t, z, t, h.h - 2 * t, 0.06, { color: FRAME, skip: "yY" });
  }
}

/** A condenser on its ledge, fan to the front. */
function aircon(b: City, x: number, y: number, z: number): void {
  b.box("concrete", x, y - 0.1, z + 0.28, 1.15, 0.1, 0.62, { color: 0xd8d3c8 });
  b.box("metal", x, y + 0.03, z + 0.26, 0.84, 0.6, 0.32, { color: 0xe9e8e0 });
  b.at(x - 0.12, y + 0.33, z + 0.421, 0, () => {
    b.tube("metal", [V(0, 0, 0), V(0, 0, 0.008)], 0.24, 16, 0x3a3d3d, true);
    for (let i = 0; i < 3; i += 1)
      b.box("metal", 0, -0.23 + i * 0.22, 0.01, 0.46, 0.012, 0.012, { color: 0xcfcfc8 });
  });
  b.tube(
    "plain",
    [V(x + 0.42, y + 0.2, z + 0.2), V(x + 0.55, y + 0.3, z + 0.08), V(x + 0.55, y + 2.2, z + 0.05)],
    0.028,
    6,
    0xdedbd0,
  );
}

function laundryPole(b: City, x: number, y: number, z: number, seed: number): void {
  const reach = 2.5;
  b.bar("wood", V(x, y, z), V(x, y + 0.12, z + reach), 0.021, 0xc9a566, 6);
  let at = 0.35;
  let i = 0;
  while (at < reach - 0.35) {
    const size = 0.5 + rand(seed, i, 2) * 0.28;
    const cy = y + 0.05 * (at / reach) - size / 2 + 0.03;
    b.panel("cloth", x, cy, z + at + size / 2, size, size, laundry(rand(seed, i) * 16), {
      flip: rand(seed, i, 4) > 0.5,
      yaw: Math.PI / 2 + (rand(seed, i, 3) - 0.5) * 0.35,
    });
    at += size + 0.05;
    i += 1;
  }
}

function sleeperRoom(b: City, x: number, y: number, index: number): void {
  const z1 = FRONT - 0.2;
  const z0 = z1 - ROOM.depth;
  const h = HDB.storey - 0.16;
  const paint = [0xe8dcc6, 0xcfdde0, 0xe6cfc8, 0xd6dfc8, 0xe3d6e2, 0xeadfb9][index % 6] as number;
  const wide = ROOM.half * 2;
  b.face("planks", V(x - 2, y, z1), V(wide, 0, 0), V(0, 0, -ROOM.depth), 0xd8b48c);
  b.face("plaster", V(x - 2, y + h, z0), V(wide, 0, 0), V(0, 0, ROOM.depth), 0xf6f3ea);
  b.face("plaster", V(x - 2, y, z0), V(wide, 0, 0), V(0, h, 0), paint);
  b.face("plaster", V(x - 2, y, z1), V(0, 0, -ROOM.depth), V(0, h, 0), paint);
  b.face("plaster", V(x + 2, y, z0), V(0, 0, ROOM.depth), V(0, h, 0), paint);
  // The wall under and beside the window, seen from inside.
  const w = 1.2;
  for (const [a, c, y0, y1] of [
    [2, w, 0, h],
    [-w, -2, 0, h],
    [w, -w, 0, 0.6],
    [w, -w, 2.1, h],
  ] as const)
    b.face("plaster", V(x + a, y + y0, z1), V(c - a, 0, 0), V(0, y1 - y0, 0), paint);
  // Wardrobe, door, bedside table with the lamp, picture, fan, rug.
  b.box("wood", x + 1.35, y, z0 + 0.32, 1.25, 2.1, 0.6, { color: 0xc49a6c });
  b.box("plain", x + 1.35, y + 0.05, z0 + 0.625, 0.012, 2, 0.012, { color: 0x59422b });
  for (const dx of [-0.07, 0.07])
    b.box("steel", x + 1.35 + dx, y + 1, z0 + 0.635, 0.018, 0.16, 0.02);
  b.box("wood", x - 0.9, y, z0 + 0.02, 0.92, 2.1, 0.05, { color: 0xe9e3d6 });
  b.ball("steel", x - 0.55, y + 1, z0 + 0.09, 0.03);
  b.box("wood", x - 1.68, y, z1 - 1.98, 0.46, 0.46, 0.4, { color: 0xb98d62 });
  b.panel("peranakan", x + 0.18, y + 1.5, z0 + 0.034, 0.42, 0.42, [
    512 * (index % 2),
    512 * (index % 3 === 0 ? 1 : 0),
    256,
    256,
  ]);
  b.box("plain", x + 0.18, y + 1.25, z0 + 0.024, 0.54, 0.5, 0.012, { color: 0xf6f1e4 });
  b.box("wood", x + 0.18, y + 1.27, z0 + 0.012, 0.62, 0.47, 0.02, { color: 0x4a3626 });
  b.box("plain", x + 0.3, y + 0.003, z0 + 1.0, 1.5, 0.012, 0.8, {
    color: [0x7f9bb0, 0xb0705f, 0x8a9a6a][index % 3],
  });
  // Curtains drawn aside.
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i += 1)
      b.cylinder(
        "plain",
        x + side * (1.28 + i * 0.075),
        y + 0.35,
        z1 - 0.09,
        0.045,
        1.95,
        6,
        [0xe9dcc0, 0xa9c3cf, 0xd9a79a][index % 3],
        0.036,
      );
  b.bar("steel", V(x - 1.75, y + 2.33, z1 - 0.09), V(x + 1.75, y + 2.33, z1 - 0.09), 0.012);
  // The window itself: slid open, its two panes parked at one end, a sill to land on.
  b.box("metal", x, y + 0.6 - 0.03, FRONT + 0.02, 2.56, 0.05, 0.3, { color: FRAME });
  b.box("metal", x, y + 2.08, FRONT - 0.1, 2.4, 0.03, 0.08, { color: FRAME });
  for (const dx of [-1.18, 1.18])
    b.box("metal", x + dx, y + 0.62, FRONT - 0.1, 0.03, 1.47, 0.08, { color: FRAME });
}

function voidDeck(b: City, block: IBlock, half: number): void {
  b.box("floor", 0, -0.2, 0, block.length + 1.6, 0.2, 13.4);
  b.box("concrete", 0, -0.22, 0, block.length + 1.9, 0.18, 13.7, { color: 0xb5afa2 });
  b.box("plaster", 0, HDB.deck - 0.28, 0, block.length, 0.28, 11, { color: 0xf1ede2 });
  const bays = Math.round(block.length / 4);
  const core = half - 9;
  for (let i = 0; i <= bays; i += 1) {
    const x = -half + 0.35 + ((block.length - 0.7) * i) / bays;
    for (const z of [4.95, 0.6, -4.95]) {
      if (z < 2 && Math.abs(Math.abs(x) - core) < 3.5) continue;
      if (z === 0.6 && i % 2) continue;
      b.box("plaster", x, -0.1, z, 0.42, HDB.deck - 0.18, 0.72, { color: 0xf3efe4, skip: "yY" });
      b.box("plaster", x, 0, z, 0.45, 1.15, 0.75, { color: block.tint, skip: "y" });
      b.solid(x, 0, z, 0.45, HDB.deck, 0.75);
    }
    b.box("plaster", x, HDB.deck - 0.62, 0, 0.36, 0.36, 10.6, { color: 0xece7da, skip: "Y" });
    if (i < bays && i % 2 === 0) {
      const lx = x + block.length / bays / 2;
      b.box("lit", lx, HDB.deck - 0.36, 1.8, 1.2, 0.05, 0.09);
      b.box("metal", lx, HDB.deck - 0.31, 1.8, 1.24, 0.04, 0.16);
    }
  }
  for (const side of [-1, 1]) {
    // Lift core and stairs, tiled to shoulder height, letterboxes on the front.
    const x = side * core;
    b.box("plaster", x, 0, -2.6, 6, HDB.deck, 5, { color: 0xf0ebdf, skip: "yY" });
    b.solid(x, 0, -2.6, 6, HDB.deck, 5);
    for (const dx of [-1.6, 0.1]) {
      b.box("steel", x + dx, 0, -0.09, 1.15, 2.15, 0.04, { color: 0xc3c7c6 });
      b.box("plain", x + dx, 0, -0.06, 0.02, 2.15, 0.012, { color: 0x3c3f3f });
      b.box("lit", x + dx, 2.3, -0.08, 0.3, 0.1, 0.03, { color: 0xff9a50 });
    }
    b.box("metal", x + 2.05, 0.75, -0.02, 1.5, 1.05, 0.2, { color: 0xbfc4c0 });
    for (let i = 0; i < 6; i += 1)
      for (let j = 0; j < 7; j += 1)
        b.box("metal", x + 1.42 + i * 0.25, 0.79 + j * 0.142, 0.085, 0.225, 0.118, 0.012, {
          color: (i + j) % 9 === 0 ? 0xd8d2b8 : 0x9ea6a2,
          skip: "z",
        });
    b.panel("signs", x - 2.55, 1.6, -0.08, 0.7, 0.7, plate(6));
    for (let i = 0; i < 12; i += 1)
      b.box("concrete", x + side * 3.4, i * 0.28, -4.6 + i * 0.3, 0.8, 0.28, 0.32, {
        color: 0xbab4a8,
      });
  }
  b.panel("signs", half - 14.5, 2.2, 5.33, 0.9, 0.9, plate(4));
  b.box("metal", half - 14.5, 1.74, 5.31, 0.92, 0.92, 0.02);
}

function roofTop(b: City, block: IBlock, half: number, top: number): void {
  b.box("concrete", 0, top, 0, block.length + 0.5, 0.22, 11.5, { color: 0xcfc9bc });
  for (const z of [-5.6, 5.6])
    b.box("plaster", 0, top + 0.2, z, block.length + 0.5, 1.05, 0.2, { color: 0xf3efe4 });
  for (const x of [-half - 0.15, half + 0.15])
    b.box("plaster", x, top + 0.2, 0, 0.2, 1.05, 11.2, { color: 0xf3efe4 });
  b.box("concrete", 0, top + 1.25, 5.6, block.length + 0.6, 0.08, 0.34, { color: 0xd8d3c8 });
  b.box("concrete", 0, top + 1.25, -5.6, block.length + 0.6, 0.08, 0.34, { color: 0xd8d3c8 });
  b.solid(0, top, 5.6, block.length + 0.6, 1.33, 0.34);
  b.solid(0, top, -5.6, block.length + 0.6, 1.33, 0.34);
  for (const side of [-1, 1]) {
    const x = side * (half - 9);
    b.box("plaster", x, top + 0.2, -1.5, 7, 3.4, 6, { color: 0xece6d8 });
    b.box("concrete", x, top + 3.6, -1.5, 7.6, 0.2, 6.6, { color: 0xcfc9bc });
    b.solid(x, top, -1.5, 7.6, 3.8, 6.6);
    for (let i = 0; i < 9; i += 1)
      b.box("metal", x - 2 + i * 0.02, top + 1.6 + i * 0.13, 1.53, 1.8, 0.05, 0.08, {
        color: 0x8b928f,
      });
    for (const dx of [-1.7, 1.7]) {
      b.cylinder("metal", x + dx, top + 3.8, -1.5, 1.25, 1.9, 18, 0xcdd3d1);
      b.pillar(x + dx, top + 3.8, -1.5, 1.25, 1.9);
    }
    b.bar("metal", V(x + 3, top + 3.7, 1), V(x + 3, top + 7.4, 1), 0.035, 0xb5bab8);
    for (let i = 0; i < 5; i += 1)
      b.bar(
        "metal",
        V(x + 2.3 + i * 0.05, top + 6.2 + i * 0.25, 1),
        V(x + 3.7 - i * 0.05, top + 6.2 + i * 0.25, 1),
        0.012,
        0xb5bab8,
        4,
      );
    b.perch(
      `antenna:${block.id}:${side}`,
      x + 3,
      top + 7.42,
      1,
      0,
      side > 0 && block.id === "b119" ? "Highest antenna in the estate" : undefined,
    );
  }
}

function buildBlock(b: City, block: IBlock): void {
  const half = block.length / 2;
  const top = HDB.deck + HDB.storey * block.floors;
  const sleepers = SLEEPER_WINDOWS.map((s, index) => ({ ...s, index })).filter(
    (s) => s.block === block.id,
  );
  const seed = block.x + block.z;
  voidDeck(b, block, half);
  const pitch = 3.55;
  const count = Math.floor((block.length - 2) / pitch);
  const first = (-(count - 1) * pitch) / 2;
  const pale = 0xf4f0e6;

  for (let f = 0; f < block.floors; f += 1) {
    const y = HDB.deck + HDB.storey * f;
    const open = sleepers
      .filter((s) => s.floor === f)
      .map((s) => ({ index: s.index, x: s.x - block.x }));
    const holes: (IHole & { cell?: number })[] = open.map((s) => ({
      depth: 0.2,
      h: 1.5,
      w: 2.4,
      x: s.x,
      y: 0.6,
    }));
    for (let i = 0; i < count; i += 1) {
      const x = first + i * pitch;
      if (open.some((s) => Math.abs(s.x - x) < 3.35)) continue;
      const small = i % 4 === 3;
      holes.push({
        cell: Math.floor(rand(i, f, seed) * 32),
        depth: 0.17,
        h: small ? 0.8 : 1.4,
        w: small ? 1 : 2.1,
        x,
        y: small ? 1.45 : 0.85,
      });
    }
    b.wall(
      "plaster",
      -half,
      half,
      y,
      y + HDB.storey,
      FRONT,
      holes.map((h) => ({ ...h, y: y + h.y })),
      f % 4 === 3 ? block.tint : pale,
    );
    // The floor slab shows as a thin line, painted in the block's colour.
    b.box("plaster", 0, y - 0.09, FRONT + 0.03, block.length, 0.16, 0.08, {
      color: block.tint,
      skip: "z",
    });
    for (const h of holes) {
      if (h.cell === undefined) continue;
      const z = FRONT - h.depth;
      b.panel("windows", h.x, y + h.y + h.h / 2, z + 0.01, h.w, h.h, windowCell(h.cell));
      windowFrame(b, h, y, z + 0.05, h.w > 1.5 ? 3 : 2);
      const i = Math.round((h.x - first) / pitch);
      if (h.w < 1.5) continue;
      b.box("concrete", h.x, y + h.y + h.h + 0.08, FRONT + 0.22, h.w + 0.5, 0.07, 0.46, {
        color: 0xe3ded2,
        skip: "z",
      });
      const chance = rand(i, f, seed + 5);
      if (i % 2 === 0) {
        aircon(b, h.x + 1.68, y + 0.35, FRONT);
        if (chance > 0.9 && b.perches.length < 60)
          b.perch(`ledge:${block.id}:${f}:${i}`, h.x + 1.68, y + 0.98, FRONT + 0.26, 0);
      }
      if (chance < 0.34) {
        const px = h.x - 0.75 + chance * 2;
        // Never across a sleeper's window: the bird needs the way in.
        if (
          open.length === 0 &&
          !sleepers.some((s) => Math.abs(s.x - block.x - px) < 2.2 && s.floor === f - 1)
        ) {
          laundryPole(b, px, y + 0.72, FRONT, i + f * 31 + seed);
          if (chance < 0.05) b.perch(`pole:${block.id}:${f}:${i}`, px, y + 0.87, FRONT + 2.4, 0);
        }
      }
      if (chance > 0.72)
        for (let p = 0; p < 3; p += 1) {
          const px = h.x - 0.6 + p * 0.55;
          b.cylinder("plain", px, y + h.y - 0.02, FRONT + 0.14, 0.09, 0.16, 8, 0xb4643c, 0.12);
          b.panel("broadLeaf", px, y + h.y + 0.34, FRONT + 0.14, 0.5, 0.5, [0, 0, 1024, 1024], {
            yaw: p,
          });
          b.panel("broadLeaf", px, y + h.y + 0.34, FRONT + 0.14, 0.5, 0.5, [0, 0, 1024, 1024], {
            yaw: p + 1.57,
          });
        }
    }
    for (const s of open) {
      sleeperRoom(b, s.x, y, s.index);
      const name = s.index === 0 ? "A sleeper's window sill" : undefined;
      const id = SLEEPER_WINDOWS[s.index]?.id ?? "";
      b.perch(`sill:${id}`, s.x + 0.4, y + 0.62, FRONT + 0.05, Math.PI, name);
      // Solid round the room, open where the window is.
      b.solid(s.x, y, FRONT - 0.1, 4, 0.6, 0.2);
      b.solid(s.x, y + 2.1, FRONT - 0.1, 4, 0.7, 0.2);
    }
    // Corridor: slab, parapet, the flats' doors and louvred windows.
    b.box("concrete", 0, y - 0.14, (-FRONT + INNER) / 2, block.length, 0.14, FRONT + INNER, {
      color: 0xd9d4c8,
    });
    b.box("plaster", 0, y, -FRONT + 0.06, block.length, 1.05, 0.12, {
      color: f % 4 === 3 ? block.tint : pale,
      skip: "y",
    });
    b.box("concrete", 0, y + 1.05, -FRONT + 0.06, block.length, 0.06, 0.2, { color: 0xd4cfc3 });
    b.solid(0, y, -FRONT + 0.06, block.length, 1.11, 0.2);
    b.solid(0, y - 0.14, (-FRONT + INNER) / 2, block.length, 0.14, FRONT + INNER);
    b.at(0, y, INNER, Math.PI, () => {
      b.face(
        "plaster",
        V(-half, 0, 0),
        V(block.length, 0, 0),
        V(0, HDB.storey - 0.14, 0),
        0xefe9dc,
      );
      const flats = Math.floor(block.length / 7);
      for (let i = 0; i < flats; i += 1) {
        const x = -half + 3.5 + (i * (block.length - 7)) / (flats - 1);
        const paint = [0xffffff, 0xa9c4b4, 0xd9b48a, 0x9fb4c9, 0xd8a69b][
          Math.floor(rand(i, f, seed) * 5)
        ];
        b.panel("shutters", x, 1.05, 0.02, 1.02, 2.1, shutter(6), { color: paint });
        b.panel("windows", x + 1.9, 1.55, 0.02, 1.6, 1.1, windowCell(rand(i, f, seed + 2) * 32));
        for (let k = 0; k < 4; k += 1)
          b.box("metal", x + 1.13 + k * 0.51, 1, 0.04, 0.04, 1.1, 0.04, { color: FRAME });
        b.box("lit", x - 1, 2.5, 0.06, 0.5, 0.06, 0.08);
        // Life outside the door: shoes, plants, a red altar shelf, sometimes a bicycle.
        if (rand(i, f, 3) > 0.45)
          b.box("wood", x - 0.98, 0, 0.17, 0.7, 0.75, 0.3, { color: 0xbf9468 });
        const pots = Math.floor(rand(i, f, 4) * 5);
        for (let p = 0; p < pots; p += 1) {
          const px = x + 0.9 + p * 0.42;
          b.box("concrete", px, 0, 1, 0.36, 0.45, 0.3, { color: 0xc9c2b4 });
          b.cylinder(
            "plain",
            px,
            0.45,
            1,
            0.09,
            0.22,
            10,
            [0xb4643c, 0x4a7fa5, 0xe4e0d4][p % 3],
            0.13,
          );
          for (const yaw of [0.35, 1.2, 2.5])
            b.panel("broadLeaf", px, 1.03, 0.94, 0.52, 0.8, [0, 0, 1024, 1024], {
              yaw: yaw + p * 0.1,
            });
        }
      }
    });
  }
  // The two gable ends, with the block's number painted three storeys high.
  for (const side of [-1, 1]) {
    b.at(side * half, HDB.deck, 0, (side * Math.PI) / 2, () => {
      const h = top - HDB.deck;
      b.face("plaster", V(-FRONT, 0, 0), V(FRONT * 2, 0, 0), V(0, h, 0), pale);
      b.box("plaster", 0, 0, 0.03, 4.6, h, 0.06, { color: block.tint, skip: "z" });
      b.panel("signs", 0, h - 5.2, 0.075, 6.4, 6.4, plate(Number(block.number) - 118));
      for (let f = 0; f < block.floors; f += 1)
        b.box("plaster", 0, f * HDB.storey - 0.09, 0.05, FRONT * 2, 0.14, 0.1, {
          color: 0xe6e0d2,
          skip: "z",
        });
      b.tube("plain", [V(3.9, 0, 0.1), V(3.9, h, 0.1)], 0.06, 8, 0xe6e2d6);
    });
  }
  // The body, less the rooms the bird can look into.
  const floors = new Set(sleepers.map((s) => s.floor));
  b.solid(0, HDB.deck - 0.62, (INNER + 2) / 2, block.length, top - HDB.deck + 0.62, 2 - INNER);
  let from = -1;
  for (let f = 0; f <= block.floors; f += 1) {
    if (f < block.floors && !floors.has(f)) {
      if (from < 0) from = f;
      continue;
    }
    if (from >= 0) {
      const y = HDB.deck + from * HDB.storey - (from === 0 ? 0.62 : 0);
      b.solid(0, y, (2 + FRONT) / 2, block.length, HDB.deck + f * HDB.storey - y, FRONT - 2);
      from = -1;
    }
    if (f === block.floors) break;
    const y = HDB.deck + f * HDB.storey;
    let edge = -half;
    for (const s of [...sleepers].filter((p) => p.floor === f).sort((p, q) => p.x - q.x)) {
      const x = s.x - block.x;
      b.solid((edge + x - 2) / 2, y, (2 + FRONT) / 2, x - 2 - edge, HDB.storey, FRONT - 2);
      for (const side of [-1, 1]) b.solid(x + side * 1.6, y, FRONT - 0.1, 0.8, HDB.storey, 0.2);
      edge = x + 2;
    }
    b.solid((edge + half) / 2, y, (2 + FRONT) / 2, half - edge, HDB.storey, FRONT - 2);
  }
  roofTop(b, block, half, top);
  b.perch(`roof:${block.id}`, -half + 2, top + 1.33, 5.6, 0, `Roof of Block ${block.number}`);
  b.perch(
    `corridor:${block.id}`,
    6,
    HDB.deck + HDB.storey * 2 + 1.11,
    -FRONT + 0.06,
    Math.PI,
    block.id === "b118" ? "Third-floor corridor" : undefined,
  );
}

export function buildHdb(b: City): void {
  for (const block of BLOCKS) {
    b.district = block.id;
    b.at(block.x, 0, block.z, block.axis === "z" ? Math.PI / 2 : 0, () => buildBlock(b, block));
  }
  // More tables under 118, so the uncle has neighbours' furniture round him.
  b.district = "b118";
  for (const x of [-48, 0]) {
    table(b, x, -76.5, "stone");
    for (const [dx, dz] of [
      [-0.62, 0],
      [0.62, 0],
      [0, 0.62],
      [0, -0.62],
    ] as const)
      stool(b, x + dx, -76.5 + dz, 0xb9b2a4);
  }
}
