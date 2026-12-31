// The koel's to-do list. A task counts up through `add`; the last one done wakes Singapore.
import type { ITask } from "../state.js";

export type TaskId =
  | "sleepers"
  | "kiss"
  | "zen"
  | "wedding"
  | "exam"
  | "phone"
  | "full"
  | "dodge"
  | "food"
  | "egg"
  | "mock"
  | "lookouts";
const LIST: readonly [TaskId, string, number][] = [
  ["sleepers", "Wake four guests of the Fullerton Hotel", 4],
  ["kiss", "Ruin a kiss at the very last second", 1],
  ["zen", "Break the meditation circle", 1],
  ["wedding", "Ruin the wedding photo", 1],
  ["exam", "Make the students give up", 1],
  ["phone", "Poop on the very important call", 1],
  ["food", "Steal breakfast from pigeons and eat it, twice", 2],
  ["egg", "Slip your egg into the crows' nest", 1],
  ["mock", "Laugh in three angry faces", 3],
  ["full", "Sing the FULL UWU, seven calls on the beat", 1],
  ["lookouts", "Perch on ten famous lookouts", 10],
  ["dodge", "Dodge five slippers", 5],
];
export class Tasks {
  readonly list: ITask[] = LIST.map(([id, text, need]) => ({
    id,
    text,
    need,
    have: 0,
    done: false,
  }));
  readonly #seen = new Set<string>();
  /** Counts once per `key`, if one is given. True when this finished the task. */
  add(id: TaskId, key?: string): boolean {
    const task = this.list.find((t) => t.id === id);
    if (task === undefined || task.done) return false;
    if (key !== undefined) {
      if (this.#seen.has(`${id}:${key}`)) return false;
      this.#seen.add(`${id}:${key}`);
    }
    task.have += 1;
    task.done = task.have >= task.need;
    return task.done;
  }
  reset(): void {
    for (const t of this.list) Object.assign(t, { done: false, have: 0 });
    this.#seen.clear();
  }
  /** How far each job is, for the next visit. */
  get saved(): Record<string, { have: number; keys: string[] }> {
    return Object.fromEntries(
      this.list
        .filter((t) => t.have > 0)
        .map((t) => [
          t.id,
          {
            have: t.have,
            keys: [...this.#seen]
              .filter((k) => k.startsWith(`${t.id}:`))
              .map((k) => k.slice(t.id.length + 1)),
          },
        ]),
    );
  }
  /** Takes back what `saved` gave; what makes no sense is left out. */
  load(from: unknown): void {
    this.reset();
    const all = (from !== null && typeof from === "object" ? from : {}) as Record<string, unknown>;
    for (const t of this.list) {
      const { have, keys } = (all[t.id] ?? {}) as { have?: unknown; keys?: unknown };
      if (typeof have !== "number" || !(have > 0)) continue;
      t.have = Math.min(t.need, Math.floor(have));
      t.done = t.have >= t.need;
      for (const k of Array.isArray(keys) ? keys : []) this.#seen.add(`${t.id}:${String(k)}`);
    }
  }
  /** Whether `key` has been counted for this task. */
  has(id: TaskId, key: string): boolean {
    return this.#seen.has(`${id}:${key}`);
  }
  get finished(): boolean {
    return this.list.every((t) => t.done);
  }
  get share(): number {
    return this.list.reduce((s, t) => s + Math.min(1, t.have / t.need), 0) / this.list.length;
  }
}
