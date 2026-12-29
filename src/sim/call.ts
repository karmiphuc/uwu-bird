// The song. A koel starts low and shy and climbs, call by call, until the whole estate is awake.
// Each call must follow the last one on the beat; off the beat the voice cracks and it starts over.
export const CALL = {
  /** Calls in a full crescendo. */
  steps: 7,
  /** Seconds from one call to the next: the middle of the window and half its width. */
  beat: 0.78,
  window: 0.24,
  /** The beat tightens a little as the song climbs. */
  hurry: 0.03,
} as const;
export type CallResult =
  | { kind: "note"; step: number; perfect: boolean; full: boolean; reach: number; power: number }
  | { kind: "crack" }
  | { kind: "breath" };

export class Song {
  /** 0 when silent, else the step of the last call. */
  step = 0;
  #since = Number.POSITIVE_INFINITY;
  #rest = 0;
  streakPerfect = 0;

  get beat(): number {
    return CALL.beat - CALL.hurry * Math.max(0, this.step - 1);
  }
  /** 0..1+ along the way to the next beat, for the shrinking ring. 1 is right on the beat. */
  get phase(): number {
    return this.step === 0 ? 0 : this.#since / this.beat;
  }
  get singing(): boolean {
    return this.step > 0;
  }
  get resting(): boolean {
    return this.#rest > 0;
  }

  update(dt: number): boolean {
    this.#rest = Math.max(0, this.#rest - dt);
    if (this.step === 0) return false;
    this.#since += dt;
    if (this.#since <= this.beat + CALL.window) return false;
    this.stop();
    return true;
  }

  press(): CallResult {
    if (this.#rest > 0) return { kind: "breath" };
    if (this.step > 0) {
      const off = Math.abs(this.#since - this.beat);
      // Mashing the key just after a call is not a mistake, only noise.
      if (this.#since < 0.22) return { kind: "breath" };
      if (off > CALL.window) {
        this.stop();
        this.#rest = 0.5;
        return { kind: "crack" };
      }
      const perfect = off < 0.085;
      this.streakPerfect = perfect ? this.streakPerfect + 1 : 0;
      return this.#note(perfect);
    }
    this.streakPerfect = 0;
    return this.#note(false);
  }

  #note(perfect: boolean): CallResult {
    this.step += 1;
    this.#since = 0;
    const step = this.step;
    const full = step >= CALL.steps;
    if (full) {
      this.stop();
      this.#rest = 1.6;
    }
    return {
      kind: "note",
      step,
      perfect,
      full,
      reach: 9 + step * 3.2 + (full ? 12 : 0),
      power: (0.1 + step * 0.045 + (full ? 0.35 : 0)) * (perfect ? 1.3 : 1),
    };
  }

  stop(): void {
    this.step = 0;
    this.#since = Number.POSITIVE_INFINITY;
  }
}
