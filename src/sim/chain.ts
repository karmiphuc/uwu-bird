// The chain: pranks close after one another count for more, and variety is what makes it grow.
// Mechanic seen in trick scoring (snowboardkids2-decomp, src/race/race_main.c:1966, a bonus for a kind not
// yet in the chain); numbers and rules here are this game's own.
export type Prank =
  | "wake"
  | "love"
  | "peace"
  | "domino"
  | "poop"
  | "steal"
  | "eat"
  | "laugh"
  | "dodge"
  | "egg"
  | "song"
  | "fame"
  | "skim"
  | "bridge"
  | "shave"
  | "dive"
  | "lookout";
export const CHAIN = {
  /** Seconds to the next prank. Long enough to fly to another victim, with a trick on the way. */
  window: 14,
  /** What the same kind of prank again gives back of that time. */
  again: 5,
  most: 8,
} as const;

export class Chain {
  left = 0;
  /** The most a prank has been multiplied by so far. */
  best = 0;
  readonly #kinds = new Map<Prank, number>();

  /** What the next prank is multiplied by at least; 0 when no chain runs. */
  get times(): number {
    return Math.min(CHAIN.most, this.#kinds.size);
  }
  /** Points for a prank: times the number of different kinds, but shared by repeats of its own kind. */
  add(kind: Prank, points: number): number {
    const before = this.#kinds.get(kind) ?? 0;
    this.#kinds.set(kind, before + 1);
    this.left = before === 0 ? CHAIN.window : Math.min(CHAIN.window, this.left + CHAIN.again);
    this.best = Math.max(this.best, this.times);
    return Math.max(10, Math.round((points * this.times) / (before + 1) / 10) * 10);
  }
  update(dt: number): void {
    if (this.left > 0 && (this.left -= dt) <= 0) this.stop();
  }
  /** Ends it and says how far it had come. */
  stop(): number {
    const { times } = this;
    this.#kinds.clear();
    this.left = 0;
    return times;
  }
}
