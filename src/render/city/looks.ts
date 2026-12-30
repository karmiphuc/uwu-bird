// How each known tower really looks: its front (bay, storey, share of glass), the colours of wall and
// glass, and heights or slanting tops the map has wrong. Read off photographs taken from all sides;
// the shapes themselves come from the map. Everything not listed here is dressed by kind.
import type { IBuilding } from "../../world/land.js";
import { glaze } from "./facade.js";

type Patch = Partial<Pick<IBuilding, "b" | "t" | "s" | "c" | "r" | "rh" | "rd" | "rc">>;
/** `false` leaves the part out: skyline.ts builds it by hand. */
type Look = Patch | false | ((h: IBuilding) => Patch | false);

//                          bay storey  w     h   panes frame gloss mirror glass    dash
const financial = glaze(1.5, 4.2, 0.95, 0.74, 1, 0.05, 1, 0.92, 0x4f86b8);
const financialDark = glaze(1.5, 4.2, 0.95, 0.7, 1, 0.05, 1, 0.9, 0x34587e);
const balconies = glaze(4.4, 3.5, 0.92, 0.66, 3, 0.05, 0, 0.8, 0x3c556c);
const sail = glaze(3.2, 3.4, 0.9, 0.7, 2, 0.06, 0.6, 0.85, 0x8fa9b6);
const greenGlass = glaze(1.6, 4.1, 0.95, 0.72, 1, 0.05, 1, 0.9, 0x5f7a78);
const paleGlass = glaze(1.6, 4.1, 0.95, 0.66, 1, 0.05, 1, 0.88, 0x8ea6a6);
const asia = glaze(1.5, 4.2, 0.96, 0.78, 1, 0.04, 1, 0.92, 0x3f6a94, 0.16);
const ocean = glaze(3, 4.3, 1, 0.6, 4, 0.03, 0.5, 0.88, 0x7f9a9c);
export const SMOKE = glaze(1.5, 4, 0.94, 0.74, 1, 0.06, 1, 0.8, 0x3a4248);
const uob = glaze(2.9, 4.05, 0.58, 0.56, 1, 0.06, 0, 0.75, 0x4a5a66);
const facet = glaze(3, 4.2, 1, 0.66, 2, 0.03, 0.8, 0.9, 0x66757e);
const republic = glaze(3.1, 4.2, 0.78, 0.7, 2, 0.05, 0.6, 0.88, 0x2b3f56);
export const FINS = glaze(1.2, 4.2, 0.5, 0.96, 1, 0.02, 0.8, 0.8, 0x2f363c);
const garden = glaze(3, 4.2, 0.94, 0.78, 2, 0.04, 0.6, 0.85, 0x74888a);
const grille = glaze(2.6, 3.6, 0.86, 0.74, 1, 0.05, 0, 0.6, 0x3c4348);
const ribbon = glaze(6, 4, 1, 0.56, 4, 0.03, 0, 0.85, 0x4a6680);
export const GRID = glaze(2.6, 4.1, 0.66, 0.52, 1, 0.06, 0, 0.75, 0x46525c);
export const OFFICE = glaze(3, 5.5, 0.9, 0.7, 2, 0.05, 0.3, 0.8, 0x39464c);
const pinstripe = glaze(3.2, 4, 0.42, 0.98, 1, 0.04, 0, 0.8, 0x39485a);
const whitePunched = glaze(2.4, 3.9, 0.46, 0.52, 1, 0.06, 0, 0.75, 0x46525c);
const granite = glaze(4.4, 3.95, 0.9, 0.46, 3, 0.05, 0, 0.8, 0x46564e);
const whiteBand = glaze(6, 4, 1, 0.42, 4, 0.035, 0, 0.85, 0x3d5266);
const quay21 = glaze(2.9, 4, 0.74, 0.62, 1, 0.05, 0, 0.8, 0x50626a);
const lines = glaze(3, 4.4, 1, 0.84, 2, 0.03, 0.4, 0.85, 0x2c3238);
const gold = glaze(3.4, 3.5, 0.9, 0.66, 2, 0.05, 0, 0.85, 0x9a8a60);
const silver = glaze(1.5, 4.1, 0.9, 0.76, 1, 0.05, 1, 0.9, 0x7d97a4);
const drum = glaze(3.05, 3.25, 0.66, 0.5, 1, 0.06, 0, 0.6, 0x333c42);
const slots = glaze(3.6, 3.9, 0.6, 0.52, 2, 0.05, 0, 0.6, 0x464b50);
const stoneGrid = glaze(3, 4, 0.72, 0.5, 1, 0.05, 0, 0.85, 0x4f6a80);
const louvres = glaze(1.5, 3.8, 0.8, 0.6, 1, 0.05, 0, 0.7, 0x4c5a60);
const suntec = glaze(3, 4, 0.8, 0.52, 2, 0.05, 0, 0.8, 0x4d6b78);
const hotelFront = glaze(4.2, 3.2, 0.76, 0.6, 2, 0.05, 0, 0.6, 0x4a5458);
const jungle = glaze(3, 3.6, 0.96, 0.6, 2, 0.04, 0.4, 0.8, 0x4c6266);

/** By the name of the part, else by the building it belongs to. */
export const LOOKS: Readonly<Record<string, Look>> = {
  // Marina Bay Financial Centre and the homes beside it: one family of blue glass.
  "Marina Bay Financial Centre Tower 1": {
    c: 0x35506c,
    r: 1,
    rd: 250,
    rh: 16,
    s: financial,
    t: 192,
  },
  "Marina Bay Financial Centre Tower 2": { c: 0x2b4460, r: 1, rd: 60, rh: 9, s: financialDark },
  "Marina Bay Financial Centre Tower 3": (h) => ({
    c: 0x2f4a68,
    s: h.t > 230 ? financial : financialDark,
    ...(h.t === 239 ? { r: 1, rd: 260, rh: 8 } : {}),
  }),
  "Marina Bay Residences": { c: 0x35506c, r: 1, rd: 250, rh: 14, s: financial, t: 227 },
  w116905047: { c: 0x39465a, s: balconies, t: 206 },
  w393092728: { c: 0xb9c3c8, s: balconies },
  "Marina Bay Tower": { c: 0xc3cdd0, r: 1, rd: 200, rh: 26, s: sail },
  "Central Park Tower": { c: 0xc3cdd0, r: 1, rd: 20, rh: 22, s: sail },
  "One Raffles Quay North Tower": { c: 0x4c5e5c, s: greenGlass },
  "One Raffles Quay South Tower": { c: 0x5c7674, s: paleGlass },
  "One Raffles Quay": { c: 0x5c7674, s: paleGlass },
  "Asia Square": (h) => (h.t < 30 ? { c: 0xc9d2d6, s: silver } : { c: 0xe8eef2, s: asia }),
  "Marina One Residences - Garden Tower": { c: 0x596a78, s: jungle },
  "Marina One Residences - Park Tower": { c: 0x596a78, s: jungle },
  "Marina One Offices": { c: 0x596a78, s: jungle },
  "IOI Central Boulevard Towers": { c: 0x8aa0ae, s: silver },
  "Ocean Financial Centre": { c: 0xdfe8e6, s: ocean },
  "OUE Bayfront": { c: 0x5b5f64, s: lines, t: 88 },
  "OUE Tower": false,
  "NTUC Centre": { c: 0x4c5e5c, s: greenGlass },
  // Raffles Place.
  "UOB Plaza Tower 1": { c: 0xcfd0cc, s: uob },
  "UOB Plaza Tower 2": { c: 0xcfd0cc, s: uob },
  "UOB Plaza": { c: 0xcfd0cc, s: uob },
  w335574380: { c: 0xcfd0cc, s: uob },
  "One Raffles Place Tower 1": false,
  "One Raffles Place Tower 2": { c: 0x9fb0bc, s: facet },
  "Republic Plaza": { c: 0x5a504c, s: republic },
  CapitaSpring: (h) => (h.b > 30 ? false : { c: 0x9da3a9, s: FINS }),
  CapitaGreen: (h) => ({ c: 0xd5dad8, s: garden, t: Math.min(h.t, 206) }),
  "OCBC Bank": (h) => ({ c: 0xd2ccbe, s: h.b > 10 ? grille : slots }),
  Maybank: { c: 0xc3d0dc, s: ribbon },
  BOC: { c: 0xeeeeea, s: whitePunched },
  "Six Battery Road": { c: 0x564840, s: granite },
  "Singapore Land Tower": { c: 0xe6e8e8, s: whiteBand },
  "Chevron House": { c: 0xeceeee, s: whiteBand },
  "Hitachi Tower": { c: 0xe6ebee, s: ribbon },
  "CIMB Plaza": { c: 0xe6ebee, s: ribbon },
  "MYP Centre": (h) => ({ c: 0xc9d6d4, s: h.b > 85 ? silver : greenGlass }),
  HSBC: { c: 0xe4e4de, s: quay21 },
  "The Arcade": { c: 0x8d8a86, s: slots },
  "Tung Centre": { c: 0x4c5e5c, s: greenGlass },
  "6 Raffles Quay": { c: 0x5a6a5c, s: greenGlass },
  "Hong Leong Building": { c: 0x6a5a50, s: granite },
  "18 Robinson": { c: 0x5c7486, s: facet },
  Samsung: { c: 0x9db0bc, s: silver },
  "Prudential Tower": { c: 0xb9b3aa, s: republic },
  "AIA Tower": { c: 0xc8c4b8, s: pinstripe },
  // Shenton Way and Tanjong Pagar side.
  "One Shenton Tower 1": { c: 0xd9cfae, s: gold, t: 192 },
  "One Shenton Tower 2": { c: 0x9fb0b8, s: balconies, t: 158 },
  "One Shenton": { c: 0xb3aa9c, s: louvres },
  "Capital Tower": (h) =>
    h.t < 170
      ? { c: 0xa8a099, s: stoneGrid }
      : { c: 0x5c6e7c, s: h.t > 240 ? silver : financialDark },
  "OUE Downtown Tower 2": { c: 0xd4cfc2, s: slots },
  "Downtown Gallery": { c: 0x7c93a6, s: silver },
  "Unity Tower One": { c: 0xb9bfc2, s: silver },
  "Unity Tower Two": { c: 0xb9bfc2, s: silver },
  "Fraser Tower": { c: 0x86a5bc, s: facet },
  "V on Shenton": { c: 0xb8c0c4, s: jungle },
  "W Singapore - Marina View": { c: 0xb8c0c4, s: jungle },
  w1431662719: { c: 0xb8c0c4, s: jungle },
  "Robinson 77": { c: 0x5d88ac, s: financial },
  "Pickering Operation Complex": { c: 0xeae9e4, s: slots },
  "One George Street": { c: 0x8c9296, s: louvres },
  // City Hall and Marina Centre.
  "Esplanade Theatres on the Bay": { c: 0xb48f80, s: 2 },
  "Swissôtel The Stamford": { c: 0xd8dada, s: drum },
  "Raffles City Tower": { c: 0xb9bfc4, s: ribbon },
  "Fairmont Singapore": { c: 0xd8dada, s: drum },
  "Millenia Tower": { c: 0xb59c90, r: 0, s: GRID, t: 188 },
  "Centennial Tower": { c: 0xb59c90, s: GRID },
  "Conrad Centennial": { c: 0xc7b49a, s: hotelFront },
  "Pan Pacific": { c: 0xd9d3c8, s: hotelFront },
  "Mandarin Oriental Hotel": { c: 0xe2ddd2, s: hotelFront },
  "Parkroyal Collection Marina Bay": { c: 0xe2ddd2, s: hotelFront },
  "Suntec Tower 4": { c: 0xc9cfcd, s: suntec },
  "Suntec Tower 5": { c: 0xc9cfcd, s: suntec },
  "Peninsula Plaza": { c: 0xc9c2b4, s: slots },
};

/** The part as it really looks, or nothing where it is built by hand. */
export function dressed(h: IBuilding): IBuilding | undefined {
  const look = LOOKS[h.n] ?? LOOKS[h.o ?? ""];
  if (look === undefined) return h;
  const patch = typeof look === "function" ? look(h) : look;
  return patch === false ? undefined : { ...h, ...patch };
}
