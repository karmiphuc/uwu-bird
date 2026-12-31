// What makes a koel a koel and a pigeon a pigeon: proportions and plumage. Metres, linear colour.
export type Rgb = readonly [number, number, number];
export type FeatherPart = "contour" | "covert" | "primary" | "secondary" | "tertial" | "tail";
export interface IBirdLook {
  /** Whole-bird scale; 1 is the koel's 0.43 m. */
  size: number;
  /** Body girth, head size, tail length and wing length against the koel's. */
  plump: number;
  head: number;
  tail: number;
  wing: number;
  /** `base`: its colour where it leaves the face. */
  bill: { length: number; depth: number; hook: number; colour: Rgb; base?: Rgb };
  eye: Rgb;
  leg: Rgb;
  legLength: number;
  roughness: number;
  /** 0..1: oil sheen on the feathers, green to violet as they turn. */
  sheen?: number;
  /**
   * Colour of one feather point. `z` is the place along the body (tail -0.1 .. bill 0.14, or the
   * feather's own index 0..1 for wing and tail), `side` -1 belly .. 1 back, `t` base..tip, `u` -1..1
   * across, `seed` 0..1 per feather.
   */
  paint(part: FeatherPart, z: number, side: number, t: number, u: number, seed: number): Rgb;
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
};
const scale = (a: Rgb, k: number): Rgb => [a[0] * k, a[1] * k, a[2] * k];

/** Male Asian koel: indigo back and wings, black head and belly, crimson eye, stout jade bill. */
export const KOEL: IBirdLook = {
  size: 1,
  plump: 1,
  head: 1,
  tail: 1,
  wing: 1,
  bill: {
    length: 1.02,
    depth: 1.22,
    hook: 1.35,
    colour: [0.3, 0.32, 0.24],
    base: [0.045, 0.062, 0.066],
  },
  eye: [0.42, 0.012, 0.016],
  leg: [0.13, 0.145, 0.15],
  legLength: 1,
  roughness: 0.4,
  sheen: 1,
  paint(part, z, side, t, _u, seed) {
    const black: Rgb = [0.0065, 0.0072, 0.009];
    const teal: Rgb = [0.008, 0.015, 0.02];
    // No two feathers alike: most are indigo, some lean to violet or bronze.
    const blue = mix([0.015, 0.029, 0.047], [0.026, 0.024, 0.034], seed * seed);
    const worn = 0.75 + seed * 0.5;
    if (part === "contour") {
      // The blue starts at the shoulders; the breast is dark teal, the head and belly black.
      const back =
        Math.max(0, Math.min(1, side * 2 + 0.3)) * Math.max(0, Math.min(1, (0.082 - z) * 45));
      const breast = Math.max(0, 1 - Math.abs(z - 0.055) * 22) * (1 - back);
      return scale(
        mix(mix(black, teal, breast), blue, back),
        worn * (t > 0.9 ? 0.45 : 0.7 + t * 0.45),
      );
    }
    if (part === "covert") return scale(blue, worn * (t > 0.92 ? 0.4 : 0.7 + t * 0.5));
    return scale(mix(black, blue, part === "tail" ? 0.6 : 0.8), worn);
  },
};
/** His mate: brown, spotted white above, barred below. */
export const KOEL_HEN: IBirdLook = {
  ...KOEL,
  roughness: 0.62,
  sheen: 0,
  eye: [0.26, 0.01, 0.01],
  paint(part, _z, side, t, u, seed) {
    const brown = scale([0.075, 0.05, 0.03], 0.8 + seed * 0.45);
    const buff: Rgb = [0.48, 0.4, 0.28];
    if (part === "contour") {
      if (side < -0.1) return Math.sin(t * 9) > 0.1 ? buff : brown;
      return t > 0.68 && Math.abs(u) < 0.6 ? buff : brown;
    }
    return Math.sin(t * (part === "tail" ? 42 : 30)) > 0.72 ? mix(brown, buff, 0.8) : brown;
  },
};
/** Rock pigeon of the void decks: slate head, oil-sheen neck, two dark wing bars. */
export const PIGEON: IBirdLook = {
  size: 0.86,
  plump: 1.3,
  head: 0.92,
  tail: 0.66,
  wing: 1.1,
  bill: { length: 0.8, depth: 0.62, hook: 0.5, colour: [0.07, 0.065, 0.065] },
  eye: [0.75, 0.2, 0.02],
  leg: [0.45, 0.09, 0.085],
  legLength: 0.85,
  roughness: 0.55,
  paint(part, z, side, t, _u, seed) {
    const grey = scale([0.23, 0.26, 0.31], 0.85 + seed * 0.3);
    if (part === "contour") {
      if (z > 0.105) return scale([0.075, 0.09, 0.115], 0.9 + seed * 0.2);
      if (z > 0.05)
        return scale(
          mix([0.024, 0.105, 0.07], [0.1, 0.04, 0.1], (0.075 - z) * 40 + (seed - 0.5) * 0.7),
          0.8 + t * 0.4,
        );
      return side > 0 ? scale(grey, 1.15) : scale(grey, 0.85);
    }
    if (part === "covert")
      return z > 0.3 && t > 0.55 && t < 0.95 ? [0.025, 0.027, 0.032] : scale(grey, 1.2);
    if (part === "tail") return t > 0.8 && t < 0.95 ? [0.03, 0.032, 0.038] : scale(grey, 0.8);
    return part === "secondary" && t > 0.5 && t < 0.8
      ? [0.03, 0.032, 0.038]
      : scale(grey, part === "primary" ? 0.45 : 0.95);
  },
};
/** House crow: black with a grey shawl. */
export const CROW: IBirdLook = {
  size: 1.02,
  plump: 1.14,
  head: 1.12,
  tail: 0.82,
  wing: 1.18,
  bill: { length: 1.5, depth: 1.3, hook: 1.4, colour: [0.014, 0.014, 0.016] },
  eye: [0.012, 0.009, 0.008],
  leg: [0.016, 0.016, 0.018],
  legLength: 1.35,
  roughness: 0.42,
  sheen: 0.35,
  paint(part, z, _side, t, _u, seed) {
    if (part === "contour" && z > 0.045 && z < 0.112)
      return scale([0.16, 0.145, 0.13], 0.85 + seed * 0.3);
    return scale([0.011, 0.012, 0.018], 0.8 + t * 0.5 + seed * 0.3);
  },
};
