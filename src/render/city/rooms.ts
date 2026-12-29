// The hotel rooms behind the open windows, seen from outside and from the bed: floor, walls,
// wardrobe, curtains, and the bedside lamp a woken sleeper switches on.
import { Color, type Group, LatheGeometry, Mesh, Vector2, Vector3 } from "three";
import { MeshStandardNodeMaterial } from "three/webgpu";
import { SLEEPER_WINDOWS } from "../../world/layout.js";
import type { City } from "./furniture.js";

const V = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const ROOM = { depth: 3.2, half: 2 };
const FRAME = 0xd9dcd8;

/** Local frame: the wall's outer face is z = 0, the room lies behind it, its floor is y = 0. */
function sleeperRoom(b: City, index: number): void {
  const [x, y] = [0, 0];
  const z1 = -0.2;
  const z0 = z1 - ROOM.depth;
  const h = 2.8;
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
        side * (1.28 + i * 0.075),
        y + 0.35,
        z1 - 0.09,
        0.045,
        1.95,
        6,
        [0xe9dcc0, 0xa9c3cf, 0xd9a79a][index % 3],
        0.036,
      );
  b.bar("steel", V(-1.75, 2.33, z1 - 0.09), V(1.75, 2.33, z1 - 0.09), 0.012);
  // The window itself: slid open, its two panes parked at one end, a sill to land on.
  b.box("metal", x, y + 0.6 - 0.03, 0.02, 2.56, 0.05, 0.3, { color: FRAME });
  b.box("metal", x, y + 2.08, -0.1, 2.4, 0.03, 0.08, { color: FRAME });
  for (const dx of [-1.18, 1.18])
    b.box("metal", x + dx, y + 0.62, -0.1, 0.03, 1.47, 0.08, { color: FRAME });
}


export interface ILamp {
  readonly shade: MeshStandardNodeMaterial;
  readonly at: Vector3;
}
/** All six rooms and their lamps: a foot that belongs to the furniture, a shade that can glow. */
export function buildRooms(b: City, root: Group): Map<string, ILamp> {
  const lamps = new Map<string, ILamp>();
  const shape = new LatheGeometry(
    [
      new Vector2(0.15, 0),
      new Vector2(0.095, 0.21),
      new Vector2(0.088, 0.21),
      new Vector2(0.142, 0),
    ],
    20,
  );
  b.district = "rooms";
  SLEEPER_WINDOWS.forEach((w, index) =>
    b.at(w.x, w.y, w.z, w.yaw, () => {
      sleeperRoom(b, index);
      b.perch(
        `sill:${w.id}`,
        0.4,
        0.62,
        0.05,
        Math.PI,
        index === 0 ? "A sleeper's window sill" : undefined,
      );
      // Solid round the room, open where the window is.
      b.solid(0, 0, -0.1, 4, 0.6, 0.2);
      b.solid(0, 2.1, -0.1, 4, 0.7, 0.2);
      for (const side of [-1, 1]) {
        b.solid(side * 1.6, 0.6, -0.1, 0.8, 1.5, 0.2);
        b.solid(side * 2.1, 0, -1.7, 0.2, 2.8, 3.2);
      }
      b.solid(0, 0, -3.5, 4.4, 2.8, 0.2);
      b.solid(0, 2.8, -1.7, 4.4, 0.2, 3.4);
      b.solid(0, -0.2, -1.7, 4.4, 0.2, 3.4);
      const [x, y, z] = [-1.68, 0.46, -2.18];
      b.lathe(
        "gloss",
        x,
        z,
        [
          [0.075, y],
          [0.07, y + 0.02],
          [0.045, y + 0.05],
          [0.07, y + 0.13],
          [0.02, y + 0.21],
          [0.012, y + 0.3],
        ],
        14,
        0x5d8a8c,
      );
      const shade = new MeshStandardNodeMaterial({
        color: 0xf2e3c6,
        emissive: new Color(0xffb765),
        emissiveIntensity: 0,
        roughness: 0.9,
        side: 2,
      });
      const mesh = new Mesh(shape, shade);
      mesh.position.set(...b.world(x, y + 0.22, z));
      mesh.name = `lamp:${w.id}`;
      root.add(mesh);
      lamps.set(w.id, { at: V(...b.world(x, y + 0.36, z)), shade });
    }),
  );
  return lamps;
}
