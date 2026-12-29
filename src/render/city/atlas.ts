// Where each picture sits in the painted atlases of tools/textures/make.mjs, in texels.
import type { Rect } from "./builder.js";

const mod = (n: number, m: number): number => ((Math.floor(n) % m) + m) % m;
/** 20 shopfront signs, 4 wide to 1 high. */
export const shopSign = (i: number): Rect => [
  mod(i, 4) * 512,
  Math.floor(mod(i, 20) / 4) * 128,
  512,
  128,
];
/** 8 hawker stall signs, 4 to 1. */
export const stallSign = (i: number): Rect => [
  mod(i, 4) * 512,
  640 + Math.floor(mod(i, 8) / 4) * 128,
  512,
  128,
];
/** Square plates: 0-2 block numbers, then no feeding, no ball games, park, notices, court. */
export const plate = (i: number): Rect => [mod(i, 8) * 256, 896, 256, 256];
/** 16 upright signs, 1 wide to 4 high. */
export const tallSign = (i: number): Rect => [mod(i, 16) * 128, 1152, 128, 512];
/** 4 menu boards, 4 to 3. */
export const menu = (i: number): Rect => [mod(i, 4) * 512, 1664, 512, 384];
/** 32 curtained windows. */
export const windowCell = (i: number): Rect => [mod(i, 8) * 256, mod(i / 8, 4) * 256, 256, 256];
/** 16 things on a laundry pole. */
export const laundry = (i: number): Rect => [mod(i, 4) * 256, mod(i / 4, 4) * 256, 256, 256];
/** 0-3 louvred shutters, 4 roller, 5 carved half doors, 6 gated door, 7 shopfront. 1 wide to 2 high. */
export const shutter = (i: number): Rect => [
  mod(i, 4) * 256,
  Math.floor(mod(i, 8) / 4) * 512,
  256,
  512,
];
/** 4 far facades: glass, stone fins, flats, hotel. */
export const FACADE_CELL = 512;
