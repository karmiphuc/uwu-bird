// Plain blocks in place of the city, from the same map: something to fly round until the real one is merged.
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
} from "three";
import type { IBox, ICity, IPerch, IPillar } from "./contracts.js";
import {
  BLOCKS,
  HAWKER,
  HDB,
  ROOST,
  SHOPHOUSES,
  SKYDECK,
  SUPERTREES,
  TREES,
  WATER,
} from "./layout.js";

export function createStandin(): ICity {
  const root = new Group();
  const boxes: IBox[] = [];
  const pillars: IPillar[] = [];
  const perches: IPerch[] = [{ id: "roost", ...ROOST, name: "The roost" }];
  const paint = (color: number, roughness = 0.85): MeshStandardMaterial =>
    new MeshStandardMaterial({ color, roughness });
  const place = (mesh: Mesh, x: number, y: number, z: number): void => {
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  };
  const solid = (
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    color: number,
  ): void => {
    boxes.push({ minX, maxX, minY, maxY, minZ, maxZ });
    place(
      new Mesh(new BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ), paint(color)),
      (minX + maxX) / 2,
      (minY + maxY) / 2,
      (minZ + maxZ) / 2,
    );
  };
  for (const b of BLOCKS) {
    const [w, d] = b.axis === "x" ? [b.length, b.depth] : [b.depth, b.length];
    solid(
      b.x - w / 2,
      b.x + w / 2,
      HDB.deck,
      HDB.deck + HDB.storey * b.floors,
      b.z - d / 2,
      b.z + d / 2,
      b.tint,
    );
  }
  solid(
    HAWKER.minX,
    HAWKER.maxX,
    HAWKER.roof,
    HAWKER.roof + 0.4,
    HAWKER.minZ,
    HAWKER.maxZ,
    0x9c4f3a,
  );
  const { west, east } = SHOPHOUSES;
  solid(west.frontX - 12, west.frontX, 0, 10, west.minZ, west.minZ + west.units * 6, 0xd9b98a);
  solid(east.frontX, east.frontX + 12, 0, 10, east.minZ, east.minZ + east.units * 6, 0x9fc4b4);
  for (const k of [-1, 0, 1])
    solid(
      SKYDECK.x + k * SKYDECK.spacing - 12,
      SKYDECK.x + k * SKYDECK.spacing + 12,
      0,
      SKYDECK.height,
      SKYDECK.z - 8,
      SKYDECK.z + 8,
      0xb9c4cc,
    );
  solid(
    SKYDECK.x - SKYDECK.deckLength / 2,
    SKYDECK.x + SKYDECK.deckLength / 2,
    SKYDECK.height,
    SKYDECK.height + 4,
    SKYDECK.z - 7.5,
    SKYDECK.z + 7.5,
    0xd8d8d2,
  );
  const column = (
    x: number,
    z: number,
    radius: number,
    height: number,
    crown: number,
    trunk: number,
    leaf: number,
  ): void => {
    pillars.push({ x, z, radius, minY: 0, maxY: height });
    place(
      new Mesh(new CylinderGeometry(radius * 0.8, radius, height, 12), paint(trunk)),
      x,
      height / 2,
      z,
    );
    const top = new Mesh(new SphereGeometry(crown, 20, 12), paint(leaf));
    top.scale.y = 0.4;
    place(top, x, height, z);
  };
  for (const t of TREES) column(t.x, t.z, 0.3, t.height * 0.75, t.crown * 0.7, 0x6b5a48, 0x4f7a35);
  for (const t of SUPERTREES) column(t.x, t.z, 1.6, t.height, 8, 0x7a4a6a, 0x6b4a7a);
  const ground = new Mesh(new PlaneGeometry(700, 400), paint(0x7f9460, 0.95));
  ground.rotation.x = -Math.PI / 2;
  place(ground, 0, 0, WATER.edgeZ - 200);
  const water = new Mesh(new PlaneGeometry(900, 500), paint(0x2c4a52, 0.12));
  water.rotation.x = -Math.PI / 2;
  place(water, 0, WATER.level, WATER.edgeZ + 250);
  ground.castShadow = water.castShadow = false;
  return { root, boxes, pillars, perches, update: () => undefined, setLamp: () => undefined };
}
