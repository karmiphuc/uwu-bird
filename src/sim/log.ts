// The bird log: what a player has done in all their mornings, the stickers that earns, and their rank.
// Pure numbers. The interface keeps it on the player's own computer and hands it back at the next visit.
// Ranks as bands on one growing number are seen elsewhere (AzerothCore, ReputationMgr.cpp:28).
import type { Prank } from "./chain.js";

export type Stat =
  | Prank
  /** Most people filming at once, longest chain, most lookouts, best rampage. */
  | "fans"
  | "chain"
  | "views"
  | "rampage"
  /** Full songs, kilometres flown, finished lists, points of all time. */
  | "full"
  | "km"
  | "awake"
  | "points";
export interface ISticker {
  readonly id: string;
  readonly name: string;
  readonly how: string;
  readonly stat: Stat;
  readonly need: number;
}
const sticker = (id: string, stat: Stat, need: number, name: string, how: string): ISticker => ({
  how,
  id,
  name,
  need,
  stat,
});
export const STICKERS: readonly ISticker[] = [
  sticker("first", "wake", 1, "Rise and shine", "Wake somebody up"),
  sticker("uwu", "full", 1, "Full UWU", "Sing seven calls on the beat"),
  sticker("bomb", "poop", 10, "Bombs away", "Score ten direct hits"),
  sticker("skim", "skim", 3, "Wet belly", "Skim the bay three times"),
  sticker("bridge", "bridge", 3, "Mind your head", "Fly under three bridges"),
  sticker("dive", "dive", 3, "Free fall", "Pull out of three great dives"),
  sticker("heart", "love", 3, "Heartbreaker", "Ruin three romances"),
  sticker("zen", "peace", 3, "Inner peace, outer bird", "Break the quiet three times"),
  sticker("thief", "eat", 5, "Breakfast club", "Eat five stolen breakfasts"),
  sticker("slipper", "dodge", 10, "Slipper-proof", "Dodge ten slippers or crows"),
  sticker("egg", "egg", 1, "Absent parent", "Let the crows raise your chick"),
  sticker("fame", "fans", 25, "Gone viral", "Get filmed by 25 people at once"),
  sticker("chain", "chain", 8, "Unstoppable", "Reach a chain of ×8"),
  sticker("views", "views", 10, "Been there, sat on that", "Perch on ten lookouts"),
  sticker("choir", "full", 10, "One-bird choir", "Sing ten FULL UWUs"),
  sticker("tour", "km", 25, "Round the bay", "Fly 25 km"),
  sticker("rampage", "rampage", 10000, "Public enemy", "10,000 points in one rampage"),
  sticker("awake", "awake", 1, "Good morning, Singapore", "Finish the whole to-do list"),
];
/** What Singapore calls a bird with so many points in all. */
export const RANKS: readonly (readonly [number, string])[] = [
  [0, "Polite mynah"],
  [1000, "Light sleeper's enemy"],
  [4000, "Neighbourhood nuisance"],
  [10000, "Subject of a town council letter"],
  [25000, "National alarm clock"],
  [60000, "The Uwu Bird"],
];
/** The rank for so many points, the share of the way to the next, and the next. */
export const rankOf = (points: number) => {
  const at = RANKS.filter(([from]) => points >= from).length - 1;
  const [from, name] = RANKS[at] ?? RANKS[0] ?? [0, ""];
  const next = RANKS[at + 1];
  return { at, name, next, share: next === undefined ? 1 : (points - from) / (next[0] - from) };
};

export type Stats = Partial<Record<Stat, number>>;
export class BirdLog {
  stats: Stats = {};
  readonly #told = new Set<string>();
  #rank = 0;

  add(stat: Stat, n = 1): void {
    this.stats = { ...this.stats, [stat]: (this.stats[stat] ?? 0) + n };
  }
  /** For records: only counts when it is more than ever before. */
  most(stat: Stat, n: number): void {
    if (n > (this.stats[stat] ?? 0)) this.stats = { ...this.stats, [stat]: n };
  }
  /** What has been earned since the last call. */
  earned(): { sticker?: ISticker; rank?: string }[] {
    const out: { sticker?: ISticker; rank?: string }[] = [];
    for (const s of STICKERS)
      if (!this.#told.has(s.id) && (this.stats[s.stat] ?? 0) >= s.need) {
        this.#told.add(s.id);
        out.push({ sticker: s });
      }
    const { at, name } = rankOf(this.stats.points ?? 0);
    if (at > this.#rank) out.push({ rank: name });
    this.#rank = at;
    return out;
  }
  /** Takes a log from an earlier visit, whatever may have become of it. What it had earned is no news. */
  load(from: unknown): void {
    const known = new Set<string>([...STICKERS.map((s) => s.stat), "points"]);
    this.stats = Object.fromEntries(
      Object.entries(from !== null && typeof from === "object" ? from : {}).filter(
        ([k, v]) => known.has(k) && typeof v === "number" && Number.isFinite(v) && v > 0,
      ),
    );
    this.#told.clear();
    this.#rank = 0;
    this.earned();
  }
}
