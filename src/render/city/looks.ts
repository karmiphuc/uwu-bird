// How each known tower really looks: its front (bay, storey, share of glass), the colours of wall and
// glass, and heights or slanting tops the map has wrong. Read off photographs taken from all sides;
// the shapes themselves come from the map. Everything not listed here is dressed by kind.
import type { IBuilding } from "../../world/land.js";
import { rand } from "./builder.js";
import { glaze } from "./facade.js";

type Patch = Partial<Pick<IBuilding, "b" | "t" | "s" | "c" | "r" | "rh" | "rd" | "rc" | "cut">>;
/** `false` leaves the part out: skyline.ts builds it by hand. */
type Look = Patch | false | ((h: IBuilding) => Patch | false);

//                          bay storey  w     h   panes frame gloss mirror glass    dash
export const FINANCIAL = glaze(1.5, 4.2, 1, 0.87, 1, 0.03, 1, 0.84, 0x4a8fc0);
const financialDark = glaze(1.5, 4.2, 1, 0.87, 1, 0.03, 1, 0.8, 0x2c5876);
/** The same where it faces its neighbours and not the sky. */
export const FINANCIAL_DEEP = glaze(3, 4.2, 1, 0.87, 2, 0.06, 1, 0.6, 0x10476b);
const lattice = glaze(1.5, 2.1, 0.86, 0.8, 1, 0.06, 1, 0.7, 0x5f879c);
const balconies = glaze(4.4, 3.5, 0.97, 0.76, 3, 0.04, 0.7, 0.7, 0x2c5876, 0.05);
const sail = glaze(1.6, 3.4, 0.91, 0.87, 1, 0.035, 0.75, 0.8, 0x60889a, 0.045);
const sailHomes = glaze(1.8, 3.4, 0.94, 0.85, 1, 0.06, 0.7, 0.72, 0x426d79, 0.12);
const greenGlass = glaze(1.6, 4.1, 0.95, 0.86, 1, 0.05, 1, 0.9, 0x587f84);
const seaGlass = glaze(1.6, 4.1, 1, 0.82, 1, 0.04, 0.85, 0.6, 0x537a80);
const paleGlass = glaze(1.6, 4.1, 0.95, 0.66, 1, 0.05, 1, 0.88, 0x6b8e98);
const asia = glaze(1.5, 4.2, 0.96, 0.78, 1, 0.04, 1, 0.92, 0x3f6a94, 0.16);
const ocean = glaze(1.5, 4.3, 1, 0.85, 1, 0.018, 0.52, 0.65, 0x577b72);
/** The tall dark glass of a hall between thin pale bars. */
export const HALL = glaze(4, 1.25, 0.985, 0.94, 1, 0.02, 1, 0.85, 0x3c5a68);
export const SMOKE = glaze(1.5, 4, 0.94, 0.74, 1, 0.06, 1, 0.8, 0x3a4248);
export const uob = glaze(2.9, 4.05, 0.61, 0.5, 1, 0.04, 0, 0.46, 0x171b1d);
const facet = glaze(3, 4.2, 1, 0.66, 2, 0.03, 0.8, 0.9, 0x66757e);
const republic = glaze(3.1, 4.2, 0.94, 0.8, 2, 0.05, 0.8, 0.88, 0x5e809f);
export const FINS = glaze(1.6, 4.2, 0.83, 1, 1, 0, 0.58, 0.6, 0x45464b);
/** Continuous pale slabs between ribbons of dark glass. */
export const verdant = glaze(1.5, 4.4, 0.96, 0.96, 1, 0.025, 0.62, 0.5, 0x324949);
/** Dark green glass between slender upright ribs. */
export const upright = glaze(1.5, 4.2, 0.95, 0.985, 1, 0.01, 0.48, 0.4, 0x30484a);
const grille = glaze(2.6, 3.6, 1, 0.66, 1, 0.045, 0, 0.25, 0x20262e);
const georgeGlass = glaze(1.5, 4.2, 1, 0.72, 1, 0.02, 0.8, 0.45, 0x596066);
const ribbon = glaze(6, 4, 1, 0.56, 4, 0.03, 0, 0.85, 0x4a6680);
export const STRIPES = glaze(6, 5.2, 1, 0.52, 4, 0.02, 0.3, 0.7, 0x3f5a70);
const cage = glaze(4.5, 3.95, 1, 0.43, 3, 0.018, 0.52, 0.4, 0x172f42);
/** White panels with a dark joint at every storey. */
const jointed = glaze(9, 3.95, 1, 0.1, 6, 0.01, 0.2, 0.3, 0x59636e);
export const CREAM = glaze(6, 3.6, 1, 0.42, 5, 0.02, 0, 0.7, 0x1d2022);
/** Pale clear glass in large panes. */
export const CLEAR = glaze(3.5, 7.2, 0.98, 0.98, 1, 0.02, 1, 0.4, 0x7d9896);
/** Smooth metal panels without a window, and the same with small deep windows. */
export const PANELS = glaze(3, 4, 0.004, 0.004, 1, 0.01, 0.35, 0.1);
export const METAL_GRID = glaze(5.2, 4, 0.83, 0.55, 2, 0.18, 0.2, 0.6, 0x363e44);
export const GRID = glaze(2.6, 4.1, 0.66, 0.52, 1, 0.06, 0, 0.75, 0x46525c);
export const OFFICE = glaze(3, 5.5, 0.9, 0.7, 2, 0.05, 0.3, 0.8, 0x39464c);
export const QUAY_GRID = glaze(1.4, 1.3, 1, 0.96, 1, 0.04, 0.45, 0.5, 0x233846);
export const QUAY_DARK = glaze(1.4, 3.8, 1, 0.95, 1, 0.075, 0.95, 0.34, 0x303f43);
export const QUAY_BOW = glaze(1.4, 3.8, 1, 0.95, 1, 0.045, 0.95, 0.56, 0x435e68, 0);
/** Bare wall. */
export const BLANK = glaze(6, 4, 0.01, 0.01, 1, 0.01, 0, 0.1);
export const SINGTEL = glaze(1.45, 3.9, 0.94, 0.16, 1, 0, 0.2, 0.1, 0x74736f);
export const BANK = glaze(1.5, 3.9, 1, 0.54, 1, 0.045, 0.36, 0.42, 0x425954);
const pinstripe = glaze(3.2, 4, 0.42, 0.98, 1, 0.04, 0, 0.8, 0x39485a);
const granite = glaze(4.4, 3.95, 0.92, 0.46, 3, 0.05, 0, 0.6, 0x4a5750);
const whiteBand = glaze(6, 4, 1, 0.42, 4, 0.035, 0, 0.85, 0x3d5266);
const land = glaze(6, 4, 1, 0.48, 4, 0.015, 0, 0.65, 0x1d2832);
export const LINES = glaze(3, 4.4, 1, 0.93, 2, 0.01, 0.55, 0.31, 0x332f36);
export const STAMFORD = glaze(5, 3, 0.77, 0.63, 3, 0.045, 0, 0.65, 0x191819);
const gold = glaze(3.4, 3.5, 0.9, 0.66, 2, 0.05, 0, 0.85, 0x9a8a60);
const silver = glaze(1.5, 4.1, 0.9, 0.76, 1, 0.05, 1, 0.9, 0x7d97a4);
export const FAIRMONT = glaze(5.5, 3, 0.77, 0.63, 3, 0.045, 0, 0.56, 0x201e1c);
export const PAIRS = glaze(3.2, 3.8, 0.56, 0.4, 2, 0.2, 0, 0.45, 0x30363b);
export const PIER = glaze(2.4, 4.2, 0.62, 0.54, 1, 0.05, 0, 0.3, 0x23292d);
const slab = glaze(6, 3.9, 1, 0.4, 4, 0.03, 0, 0.8, 0x363f46);
const slots = glaze(3.6, 3.9, 0.6, 0.52, 2, 0.05, 0, 0.6, 0x464b50);
const stoneGrid = glaze(3, 4, 0.72, 0.5, 1, 0.05, 0, 0.85, 0x4f6a80);
const louvres = glaze(1.5, 3.8, 0.8, 0.6, 1, 0.05, 0, 0.7, 0x4c5a60);
const suntec = glaze(3, 4, 0.8, 0.52, 2, 0.05, 0, 0.8, 0x4d6b78);
const hotelFront = glaze(4.2, 3.2, 0.76, 0.6, 2, 0.05, 0, 0.6, 0x4a5458);
const ritz = glaze(4.6, 3.3, 0.52, 0.5, 1, 0.05, 0, 0.7, 0x4f6470);
const jungle = glaze(3, 3.6, 0.96, 0.6, 2, 0.04, 0.4, 0.8, 0x4c6266);

const loggia = glaze(4.3, 3.2, 0.9, 0.62, 1, 0.05, 0, 0.35, 0x35393a);
const mallFront = glaze(5, 5.6, 0.92, 0.3, 3, 0.03, 0, 0.8, 0x4c5a62);
const courts = glaze(6, 4.3, 1, 0.5, 4, 0.03, 0.3, 0.8, 0x59646a);
const terraces = glaze(5, 4.4, 1, 0.52, 3, 0.03, 0, 0.6, 0x3c4648);
const classic = glaze(3.2, 4.4, 0.42, 0.58, 2, 0.08, 0, 0.5, 0x3a444a);
const mullions = glaze(1.6, 4.4, 0.82, 0.94, 1, 0.05, 0.4, 0.8, 0x46545a);
const officeGlass = glaze(1.5, 4, 0.94, 0.7, 1, 0.05, 1, 0.88, 0x5b7484);
// Only the fine horizontal joints use the pane pattern. The silver coating spans each facet.
export const RAFFLES = glaze(8, 4, 1, 0.89, 4, 0.018, 1, 0.51, 0x4d5147);
export const RAFFLES_CROWN = glaze(8, 4, 1, 0.19, 1, 0, 1, 0.4, 0x595b52);
export const LOUNGE = glaze(5, 4, 1, 0.99, 3, 0.09, 0.52, 0.26, 0x464d5b);
export const BLUE_BANDS = glaze(6, 4.62, 1, 0.57, 4, 0.015, 0.55, 0.6, 0x40617c);
const battery = glaze(6, 3.9, 0.84, 0.38, 4, 0.04, 0, 0.62, 0x547462, 0.08);
export const TRIPLES = glaze(4.2, 4.1, 0.68, 0.75, 3, 0.2, 0, 0.45, 0x30363b);
export const sailWest = glaze(1.6, 3.4, 0.96, 0.83, 1, 0.025, 0.7, 0.8, 0x628282, 0.075);
export const oceanSide = glaze(1.5, 4.3, 1, 0.79, 1, 0.018, 0.52, 0.58, 0x55756a);

export const NOTCHES = glaze(2.2, 3.9, 1, 1.6 / 3.9, 1, 0, 0.2, 0.1, 0x2b2d30);
export const BOC_TALL = glaze(3, 4.1, 1.3 / 3, 2.5 / 4.1, 1, 0, 0, 0.2, 0x22272b);
export const BOC_SMALL = glaze(3, 4.1, 0.5, 1.9 / 4.1, 1, 0, 0, 0.2, 0x5d6266);
export const BOC_SCREEN = glaze(2.4, 3, 0.6, 0.5, 3, 0.32, 0, 0.1, 0x535658);
export const PLAZA = glaze(3.1, 4.2, 0.94, 0.8, 2, 0.05, 0.8, 0.8, 0x3c617a);
/** One deep window at each storey of a stone bay. */
export const COPPER = glaze(6.4, 4.2, 0.4, 0.5, 1, 0.04, 0, 0.3, 0x1f2a33);
export const navy = glaze(4.4, 3.5, 1, 0.92, 3, 0.055, 0.9, 0.82, 0x205b83, 0.09);

/** The hotels round Marina Square share one outline on the map; where a part lies tells which it is. */
const marinaSquare = (h: IBuilding): Patch => {
  const [x, z] = [(h.p[0] as number) / 10, (h.p[1] as number) / 10];
  // Mandarin Oriental: a fan of white galleries. Parkroyal: grey loggias between blank wings.
  if (x > 375 && x < 455 && z > -450 && z < -400 && h.t > 20) return { c: 0xe2e4e4, s: loggia };
  if (x > 240 && x < 320 && z < -490 && h.t > 15) return { c: 0xc6c8c8, s: loggia };
  return { c: 0xc9cbca, s: mallFront };
};

/** By the name of the part, else by the building it belongs to. */
export const LOOKS: Readonly<Record<string, Look>> = {
  // Marina Bay Financial Centre and the homes beside it: one family of blue glass.
  "Marina Bay Financial Centre Tower 1": (h) => ({
    c: 0x6a8fab,
    s: h.b > 100 ? lattice : FINANCIAL,
    ...(h.b > 100 ? { cut: [154, 160] as const, r: 1, rd: 170, rh: 26 } : { r: 1, rh: 0.4 }),
  }),
  "Marina Bay Financial Centre Tower 2": (h) => ({
    c: h.t > 170 ? 0x587c9b : 0x0c2a3a,
    s: h.t > 170 ? FINANCIAL : FINANCIAL_DEEP,
    r: 1,
    ...(h.t > 230 ? { rd: 258, rh: 10 } : { rh: 0.4 }),
  }),
  "Marina Bay Financial Centre Tower 3": (h) =>
    h.t === 19
      ? false
      : {
          c: 0x587c9b,
          s: FINANCIAL,
          r: 1,
          ...(h.t > 230 ? { rd: 176, rh: 15 } : { rh: 0.4 }),
        },
  "Marina Bay Residences": (h) =>
    h.t > 210
      ? { c: 0x6a8fab, r: 1, rd: 199, rh: 14, s: FINANCIAL }
      : { b: 30.5, c: 0x324b63, r: 1, rd: 62, rh: 6, s: navy },
  w393092728: { c: 0xb9c3c8, s: balconies },
  // The Sail. The curved west crown starts above the 66th storey in skyline.ts.
  "Marina Bay Tower": (h) => ({
    r: 1,
    ...(h.t > 240
      ? { c: 0xabb4b9, rd: 316, rh: 21, s: sail }
      : { c: 0x9da8ab, t: 224.4, rh: 0, s: sailWest }),
  }),
  "Central Park Tower": { c: 0x849c9c, r: 1, rd: 20, rh: 8, s: sailHomes },
  "One Raffles Quay North Tower": { c: 0x3d4a4e, s: greenGlass },
  "One Raffles Quay South Tower": { c: 0x466e70, s: paleGlass },
  "One Raffles Quay": { c: 0x5c7674, s: paleGlass },
  "Asia Square": (h) => (h.t < 30 ? { c: 0xc9d2d6, s: silver } : { c: 0xe8eef2, s: asia }),
  "Marina One Residences - Garden Tower": { c: 0x596a78, s: jungle },
  "Marina One Residences - Park Tower": { c: 0x596a78, s: jungle },
  "Marina One Offices": { c: 0x93a9b3, s: paleGlass },
  "IOI Central Boulevard Towers": { c: 0x8aa0ae, s: silver },
  "Ocean Financial Centre": (h) =>
    h.t === 195 ? { c: 0xc4cec9, s: oceanSide } : { c: 0xb5c5bd, s: ocean },
  "OUE Bayfront": false,
  "OUE Tower": false,
  "NTUC Centre": (h) => (h.t > 100 ? false : { c: 0x859692, s: upright }),
  // Raffles Place.
  "UOB Plaza Tower 1": (h) =>
    h.b >= 260 ? false : { c: h.t === 190 ? 0xa0a6aa : 0xadb3b7, s: uob },
  "UOB Plaza Tower 2": (h) => (h.b >= 140 ? false : { c: 0xa5a5a2, s: uob, t: Math.min(h.t, 148) }),
  // Skyline.ts builds the low hall between the two towers.
  "UOB Plaza": false,
  w335574380: { c: 0xa0a6aa, s: uob },
  "One Raffles Place Tower 1": false,
  "One Raffles Place Tower 2": false,
  "Republic Plaza": (h) =>
    h.b > 270
      ? false
      : {
          c: 0x435b63,
          rc: 0x435b63,
          s: h.t < 30 ? granite : PLAZA,
          t: Math.min(h.t, 262),
          ...(h.t === 275 ? { r: 1, rh: 0 } : {}),
          ...(h.t === 263 ? { rh: 1.2 } : {}),
        },
  CapitaSpring: (h) => (h.b > 30 ? false : { c: 0xa1acae, s: FINS }),
  CapitaGreen: (h) => (h.t > 200 ? false : { c: 0xb0c0b7, s: verdant }),
  "OCBC Bank": (h) => ({
    c: h.b > 10 || h.t > 100 ? 0xaea69c : 0xbdb6aa,
    s: h.b > 10 ? grille : h.t > 100 ? BLANK : slots,
  }),
  Maybank: (h) => (h.b === 0 ? { c: 0xc3ccd3, s: slots } : false),
  BOC: (h) => ({ c: 0xe1e7e9, s: BLANK, t: h.t === 22.8 ? 39 : Math.min(h.t, 168) }),
  "Monti I-Pavilion": false,
  "Six Battery Road": (h) =>
    h.t < 20 ? { c: 0x4a433f, s: granite, t: 12 } : { c: 0x605b59, s: battery },
  // The striped facade before the 2024 recladding. The logo sits on the solid head.
  "Singapore Land Tower": (h) =>
    h.t > 100 ? { c: 0xaab8c6, s: land, t: 174, r: 1, rh: 0 } : { c: 0x8c98a2, s: officeGlass },
  "Chevron House": { c: 0xacb6bf, s: whiteBand },
  // Two flat-fronted blocks, the lower one to the river's side, with a white round corner and a drum on top.
  "Hitachi Tower": (h) =>
    h.t === 158
      ? { c: 0xabbecb, s: jointed, t: 147 }
      : h.t === 100
        ? { c: 0x578098, s: cage, t: 147 }
        : h.t === 70
          ? { c: 0x578098, s: cage, t: 99.36 }
          : { c: 0x578098, s: cage },
  "CIMB Plaza": { c: 0xe6ebee, s: ribbon },
  // Three blocks of glass with open gardens between them; the gardens are in skyline.ts.
  "MYP Centre": (h) => {
    const look = { c: 0x384c56, s: seaGlass };
    if (h.t === 22) return look;
    if (h.t === 43) return { ...look, r: 1, rh: 0, t: 63.6 };
    if (h.t === 69) return { ...look, b: 72.6, r: 1, rh: 0, t: 104 };
    return h.t === 148 && { ...look, b: 113, r: 1, rc: 0x394f61, rd: 180, rh: 14, t: 158 };
  },
  HSBC: (h) => h.b === 0 && { c: 0xa3b1b0, s: BANK },
  // Its tower, and the one beside it that the map has lost, are in skyline.ts.
  "The Arcade": (h) => h.b === 0 && { c: 0xc4b49a, s: CREAM },
  "Tung Centre": false,
  "6 Raffles Quay": false,
  "Hong Leong Building": (h) => h.b !== 28 && { c: 0xe9e6de, s: granite },
  w463857986: false,
  "18 Robinson": { c: 0x5c7486, s: facet },
  Samsung: { c: 0x5c6c75, s: SMOKE, t: 151 },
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
  "UIC Building , Shenton Way": { c: 0x7f939e, s: officeGlass },
  "V on Shenton": { c: 0xb8c0c4, s: jungle },
  "W Singapore - Marina View": { c: 0xb8c0c4, s: jungle },
  w1431662719: { c: 0xb8c0c4, s: jungle },
  "Robinson 77": { c: 0x5d88ac, s: FINANCIAL },
  "Pickering Operation Complex": false,
  "Crystal Pavilion North": false,
  "The Shoppes at Marina Bay Sands": { c: 0xd9dcda, s: mullions },
  "Supreme Court of Singapore": { c: 0xd8d6cf, s: courts },
  // The drum and the disc of the new court are sculpted; so are the hotel's hanging gardens.
  w172368145: false,
  "PARKROYAL COLLECTION Pickering, Singapore": (h) =>
    h.b > 33 ? { c: 0x5c6e78, s: officeGlass } : h.t === 26 ? { c: 0xa3937c, s: terraces } : false,
  "One George Street": (h) => h.t === 26.6 && { t: 113, r: 1, rh: 0, c: 0x606870, s: georgeGlass },
  // City Hall and Marina Centre.
  "Esplanade Theatres on the Bay": { c: 0xb48f80, s: 2 },
  "Swissôtel The Stamford": false,
  "Raffles City Tower": { b: 17.9, t: 147, r: 1, rh: 0, c: 0xc3cdd5, s: slab },
  "Fairmont Singapore": false,
  "Millenia Tower": { c: 0xb59c90, r: 0, s: GRID, t: 188 },
  "Centennial Tower": { c: 0xb59c90, s: GRID },
  "Conrad Centennial": { c: 0xc7b49a, s: hotelFront },
  "Pan Pacific": (h) => ({ c: 0xe0d8c6, s: h.t < 20 ? mallFront : loggia }),
  "Suntec Tower 4": { c: 0xc9cfcd, s: suntec },
  "Suntec Tower 5": { c: 0xc9cfcd, s: suntec },
  "Marina Square": marinaSquare,
  w9964358: { c: 0xdadddf, s: ritz },
  "Suntec Singapore Convention & Exhibition Centre": {
    c: 0xcdd3d2,
    s: officeGlass,
  },
  "Suntec City": { c: 0xcdd0cc, s: mallFront },
  "Millenia Walk": { c: 0xc3aea0, s: mallFront },
  "NS Square": false,
  "One Raffles Link": { c: 0xa9b6ba, s: paleGlass },
  "Raffles City Shopping Centre": { t: 18, r: 1, rh: 0, c: 0xd3d4d0, s: mallFront },
  "South Beach Residences": { c: 0x7d8f98, s: officeGlass },
  "South Beach Avenue": { c: 0x7d8f98, s: officeGlass },
  "Singapore Recreation Club": { c: 0xc9cbc8, s: mullions },
  "Singapore Cricket Club": false,
  "The Adelphi": { c: 0xb9b6ae, s: ribbon },
  Funan: { c: 0xd4d7d8, s: officeGlass },
  "lyf Funan Singapore": { c: 0xc3c8cb, s: hotelFront },
  w699168479: { c: 0x6a7480, s: silver },
  "High Street Centre": { c: 0xc9bfae, s: slab },
  "High Street Plaza": { c: 0xc4bcb0, s: slab },
  "Peninsula Shopping Centre": { c: 0xd2cabb, s: slab },
  "Peninsula Hotel": { c: 0xd8d5cc, s: hotelFront },
  "Excelsior Hotel": { c: 0xd8d5cc, s: hotelFront },
  "Capitol Singapore": { c: 0x7e929c, s: officeGlass },
  "Capitol Building": { c: 0xe6dfcd, s: classic },
  "Capitol Theatre": { c: 0xe6dfcd, s: classic },
  "The Capitol Kempinski Hotel": { c: 0xe9e4d6, s: classic },
  "Parliament Secretariat's Office": { c: 0xe4e0d6, r: 3, rc: 0xb0564a, rh: 4.5, s: classic },
  "Front Hall": { c: 0xe4e0d6, r: 3, rc: 0xb0564a, rh: 4.5, s: classic },
  Chamber: { c: 0xe4e0d6, r: 3, rc: 0xb0564a, rh: 5, s: classic },
  "Old Civil District Court": { c: 0xe6e2d8, r: 3, rc: 0xb0564a, rh: 4.5, s: classic },
  "Asian Civilisations Museum": {
    c: 0xd8c49a,
    t: 21,
    r: 3,
    rc: 0xb0604e,
    rh: 4,
    s: glaze(3.2, 8.5, 0.48, 0.45, 2, 0.08, 0, 0.25, 0x3a444a),
  },
  "The Arts House": { c: 0xd6cfbd, r: 0, s: classic },
  "Central Fire Station": { c: 0xb4604c, s: classic },
  "The Fullerton Bay Hotel": false,
  "F1 Pit Building": { c: 0xd0d3d4, s: mallFront },
  "Singapore Conference Hall": { c: 0xc8bba4, s: mullions },
  "SGX Centre": { c: 0xb4babc, s: officeGlass },
  "The Riverwalk": { c: 0xd3cbb8, s: slab },
  "City House": { c: 0xa9a49c, s: GRID },
  "GSH Plaza": { c: 0x5a504a, s: officeGlass },
  "Shenton House": { c: 0xc9c4b8, s: slab },
  "Bank of East Asia": { c: 0x55646a, s: SMOKE },
  "Robinson Point": { c: 0x8b8f92, s: GRID },
  "TAHIR Building": { c: 0x7f929c, s: officeGlass },
  "The Octagon": { c: 0xb8b2a6, s: slab },
  "Royal Group Building": { c: 0x7c7a76, s: officeGlass },
  "Bank of Singapore Centre": { c: 0x9aa4a8, s: ribbon },
  "RB Capita Building": { c: 0x8e8d8a, s: GRID },
  "Malacca Centre": { c: 0x6f7f86, s: officeGlass },
  "One Finlayson Green": { c: 0x6d7f88, s: officeGlass },
  "Tokio Marine Centre": { c: 0x7e8f98, s: officeGlass },
  "Oxley Tower": { c: 0x8a98a0, s: officeGlass },
  "Grace Global Raffles": { c: 0x7c8c94, s: officeGlass },
  "Peninsula Plaza": { c: 0xc9c2b4, s: slots },
};

const TERRACE = [
  0xb9c2b6, 0x8c988d, 0xcbbd9a, 0x7d6c5f, 0xd3cfc2, 0x9fb0b4, 0xbd9f8a, 0x9b978d, 0xd9d2bd,
  0x55524f, 0xb5b0c0, 0x64616a,
] as const;
/** The paint of a terrace house: the map knows only pale tints. */
export const housePaint = (h: IBuilding): number =>
  TERRACE[Math.floor(rand(h.p[0] as number, h.p[1] as number) * TERRACE.length)] as number;

/** Parts without a name on the map, by the place of their first corner's building: x, z, reach. */
const PLACES: readonly (readonly [number, number, number, Patch])[] = [
  // Stone pavilion before the financial centre. Keep the automatic glass lobby below grade.
  [69, 721, 6, { b: -4, t: 4, c: 0x9aa0a6, s: BLANK }],
];
const placed = (h: IBuilding): Patch | undefined => {
  if (h.n || h.b !== 0 || h.t > 20) return undefined;
  const n = h.p.length / 2;
  let [x, z] = [0, 0];
  for (let i = 0; i < n; i += 1) {
    x += (h.p[i * 2] as number) / 10 / n;
    z += (h.p[i * 2 + 1] as number) / 10 / n;
  }
  return PLACES.find(([a, b, d]) => Math.hypot(a - x, b - z) < d)?.[3];
};

/** The part as it really looks, or nothing where it is built by hand. */
export function dressed(h: IBuilding): IBuilding | undefined {
  const look = LOOKS[h.n] ?? LOOKS[h.o ?? ""];
  const spot = look === undefined ? placed(h) : undefined;
  if (spot !== undefined) return { ...h, ...spot };
  if (look === undefined)
    return h.old === 1 && h.r === 2 && h.t < 16 ? { ...h, c: housePaint(h) } : h;
  const patch = typeof look === "function" ? look(h) : look;
  return patch === false ? undefined : { ...h, ...patch };
}
