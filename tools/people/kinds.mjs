// Who lives here. Sliders are 0..1. `cloth` recolours the parts of an outfit, `tints` are the
// shirt colours `create(kind, seed)` picks from at run time (multiplied on a near-white shirt).
const S = (n) => `skins/${n}`;
const YAM = S("young_asian_male"), YAF = S("young_asian_female");
const MAM = S("middleage_asian_male"), MAF = S("middleage_asian_female");
const OAM = S("old_asian_male"), OAF = S("old_asian_female");
const YBM = S("young_african_male"), YBF = S("young_african_female");
const MBM = S("middleage_african_male"), MBF = S("middleage_african_female");
const YCM = S("young_caucasian_male"), YCF = S("young_caucasian_female");
const INK = [0.017, 0.0145, 0.0135];

export const KINDS = {
  // Chinese uncle, white singlet-shirt sort of man
  uncle: { gender: "male", age: 0.42, race: { asian: 1 }, muscle: 0.42, weight: 0.68, height: 1.69,
    skin: [[MAM, 1]], gain: [0.93, 0.87, 0.8], outfit: "clothes/male_casualsuit04", shoes: "clothes/shoes01",
    legs: { rgb: [0.3, 0.27, 0.22] }, hair: "hair/short04", hairRgb: [0.07, 0.067, 0.064], brow: "eyebrow008",
    tints: [0xf3efe6, 0x9fb8c9, 0xcdb88a, 0x8fa98e, 0xb56b5a] },
  // Malay auntie
  auntie: { gender: "female", age: 0.42, race: { asian: 0.85, caucasian: 0.15 }, muscle: 0.4, weight: 0.7, height: 1.57,
    skin: [[MAF, 0.85], [MBF, 0.15]], gain: [0.95, 0.88, 0.8], outfit: "clothes/female_casualsuit01", shoes: "clothes/shoes05",
    legs: { rgb: [0.1, 0.1, 0.12] }, hair: "hair/bob01", fringe: true, hairRgb: [0.03, 0.021, 0.017], brow: "eyebrow005",
    tints: [0xc9577a, 0x3f9a93, 0xd98a3d, 0x7d64a8, 0xe3d3b1] },
  grandpa: { gender: "male", age: 0.86, race: { asian: 1 }, muscle: 0.35, weight: 0.45, height: 1.64,
    skin: [[OAM, 1]], sat: 0.62, gain: [1, 0.96, 0.9], outfit: "clothes/male_casualsuit03", shoes: "clothes/shoes02",
    legs: { rgb: [0.33, 0.31, 0.28] }, hair: "hair/short04", hairRgb: [0.36, 0.36, 0.355], brow: "eyebrow012", browRgb: [0.4, 0.4, 0.39],
    tints: [0xe9e4d8, 0xa9b9c4, 0xc7c2a0, 0xb8a58f] },
  grandma: { gender: "female", age: 0.88, race: { asian: 1 }, muscle: 0.38, weight: 0.55, height: 1.52,
    skin: [[OAF, 1]], sat: 0.64, gain: [1.02, 0.98, 0.93], outfit: "clothes/female_casualsuit01", shoes: "clothes/shoes02",
    legs: { rgb: [0.17, 0.17, 0.22] }, hair: "hair/bob02", fringe: true, hairRgb: [0.38, 0.38, 0.375], brow: "eyebrow005", browRgb: [0.4, 0.4, 0.39],
    tints: [0xb98fb2, 0x86a7b8, 0xd8b7a4, 0x93a878] },
  // Malay young man
  guy: { gender: "male", age: 0.05, race: { asian: 0.8, african: 0.2 }, muscle: 0.6, weight: 0.45, height: 1.74,
    skin: [[YAM, 0.72], [YBM, 0.28]], gain: [1, 0.95, 0.9], outfit: "clothes/male_casualsuit04", shoes: "clothes/shoes05",
    legs: {}, hair: "hair/short02", hairRgb: INK, brow: "eyebrow012",
    tints: [0x2f4a6d, 0xd8d5cc, 0x7c2f33, 0x3d6b52, 0xd9a441] },
  girl: { gender: "female", age: 0.03, race: { asian: 1 }, muscle: 0.45, weight: 0.42, height: 1.63,
    skin: [[YAF, 1]], gain: [1, 0.96, 0.92], outfit: "clothes/female_casualsuit02", shoes: "clothes/shoes05",
    legs: {}, hair: "hair/long01", hairRgb: [0.022, 0.016, 0.0135], brow: "eyebrow001",
    tints: [0xf0c9cf, 0xf5f1e8, 0x9fc7d8, 0xe8d27a, 0x6f8f7a] },
  // university student
  student: { gender: "male", age: 0.0, race: { asian: 1 }, muscle: 0.4, weight: 0.38, height: 1.72,
    skin: [[YAM, 1]], gain: [1, 0.96, 0.92], outfit: "clothes/male_casualsuit06", shoes: "clothes/shoes06",
    legs: { rgb: [0.12, 0.14, 0.2] }, hair: "hair/short03", fringe: true, hairRgb: INK, brow: "eyebrow012",
    tints: [0xf4f4f0, 0x8db2c9, 0x6e7f5e, 0x2b2f38] },
  // Indian university student
  studentgirl: { gender: "female", age: 0.02, race: { caucasian: 0.6, african: 0.15, asian: 0.25 }, muscle: 0.42, weight: 0.42, height: 1.62,
    skin: [[YCF, 0.42], [YBF, 0.58]], gain: [1.12, 1.04, 0.98], outfit: "clothes/female_casualsuit01", shoes: "clothes/shoes06",
    legs: {}, hair: "hair/braid01", fringe: true, hairRgb: INK, brow: "eyebrow004",
    tints: [0xf2ede2, 0xe0a13c, 0x4f8f8b, 0xb5495b] },
  // Indian office man
  officeman: { gender: "male", age: 0.25, race: { caucasian: 0.7, african: 0.1, asian: 0.2 }, muscle: 0.5, weight: 0.55, height: 1.75,
    skin: [[YCM, 0.4], [MBM, 0.6]], gain: [1.12, 1.04, 0.98], outfit: "clothes/male_casualsuit03", shoes: "clothes/shoes04",
    legs: { rgb: [0.075, 0.08, 0.1] }, hair: "hair/short02", hairRgb: INK, brow: "eyebrow009",
    tints: [0xf1f3f6, 0xb7cbe2, 0xd7c4d8, 0xc9d6c4] },
  officelady: { gender: "female", age: 0.15, race: { asian: 1 }, muscle: 0.42, weight: 0.43, height: 1.64,
    skin: [[YAF, 0.6], [MAF, 0.4]], gain: [0.99, 0.95, 0.91], outfit: "clothes/female_elegantsuit01", shoes: "clothes/shoes03", shoesPlain: true,
    legs: { rgb: [0.09, 0.095, 0.125] }, hair: "hair/bob01", fringe: true, hairRgb: [0.022, 0.016, 0.0135], brow: "eyebrow010",
    tints: [0xf3efe9, 0xc3d3e3, 0xe0bfc0, 0x9db3a3] },
  bride: { gender: "female", age: 0.05, race: { asian: 1 }, muscle: 0.42, weight: 0.4, height: 1.65,
    skin: [[YAF, 1]], gain: [1.02, 0.98, 0.95], shoes: "clothes/shoes03", shoesRgb: [0.86, 0.84, 0.8], gown: true, hair: "hair/ponytail01", hairRgb: [0.022, 0.016, 0.0135], brow: "eyebrow001",
    tints: [0xfffdf8] },
  groom: { gender: "male", age: 0.08, race: { asian: 1 }, muscle: 0.52, weight: 0.45, height: 1.76,
    skin: [[YAM, 1]], gain: [0.99, 0.95, 0.91], outfit: "clothes/male_elegantsuit01", shoes: "clothes/shoes04", keepCloth: true,
    hair: "hair/short02", hairRgb: INK, brow: "eyebrow004", tints: [0xffffff] },
  // Caucasian tourist, a bit too much sun
  tourist: { gender: "male", age: 0.3, race: { caucasian: 1 }, muscle: 0.45, weight: 0.68, height: 1.8,
    skin: [[YCM, 1]], gain: [1.03, 0.9, 0.86], outfit: "clothes/male_casualsuit04", shoes: "clothes/shoes06",
    legs: { rgb: [0.55, 0.48, 0.36] }, hair: "hair/short02", hairRgb: [0.36, 0.24, 0.14], brow: "eyebrow012", browRgb: [0.3, 0.2, 0.12],
    hat: "clothes/fedora01", iris: [0.42, 0.55, 0.62], hatRgb: [0.75, 0.66, 0.5], tints: [0xd9483b, 0x2f8fae, 0xe8b23a, 0x5aa36b] },
  sporty: { gender: "female", age: 0.08, race: { asian: 0.75, caucasian: 0.25 }, muscle: 0.62, weight: 0.4, height: 1.66,
    skin: [[YAF, 0.8], [YBF, 0.2]], gain: [1, 0.95, 0.9], outfit: "clothes/female_casualsuit02", shoes: "clothes/shoes06",
    legs: { rgb: [0.06, 0.065, 0.08] }, hair: "hair/ponytail01", hairRgb: INK, brow: "eyebrow001",
    tints: [0xe85d75, 0x35b0a7, 0xf2c14e, 0x8a7be0] },
};
