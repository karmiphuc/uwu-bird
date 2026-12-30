// Flying for its own sake: skimming the bay, slipping under bridges, shaving walls, pulling out of dives.
// Pure numbers, no Three.js.
import type { ISolids } from "../world/contracts.js";
import { WATER } from "../world/layout.js";
import { inRing, onRing, solidsNear } from "../world/solids.js";
import type { Prank } from "./chain.js";
import type { Flight } from "./flight.js";

export const TRICKS = {
  skim: { height: 1.3, speed: 7, time: 1.8 },
  shave: { gap: 1.3, speed: 15, time: 0.12, rest: 4 },
  dive: { drop: 45 },
  /** Metres of air a bridge must leave over the bird's back. */
  under: 0.3,
} as const;
/** Bridges whose road goes by another name on the map. */
const CALLED: Record<string, string> = {
  "Fullerton Road": "Anderson Bridge",
  "North Bridge Road": "Elgin Bridge",
  "New Bridge Road": "Coleman Bridge",
  "Eu Tong Sen Street": "Coleman Bridge",
  "Esplanade Drive": "Esplanade Bridge",
  "Bayfront Avenue": "Bayfront Bridge",
  "East Coast Parkway": "Benjamin Sheares Bridge",
  "Sheares Avenue": "Benjamin Sheares Bridge",
};
export interface IDeck {
  readonly n: string;
  readonly w: number;
  /** Middle line: x, height, z, x, height, z ... */
  readonly p: readonly number[];
}
export interface ITrick {
  kind: Prank;
  text: string;
  points: number;
}

export class Tricks {
  readonly #world: ISolids;
  readonly #decks: readonly { deck: IDeck; box: readonly [number, number, number, number] }[];
  #skim = 0;
  #skimmed = false;
  #under = false;
  #name = "";
  #close = 0;
  #rest = 0;
  #top = Number.NEGATIVE_INFINITY;
  constructor(world: ISolids, decks: readonly IDeck[]) {
    this.#world = world;
    this.#decks = decks.map((deck) => {
      const xs = deck.p.filter((_, i) => i % 3 === 0);
      const zs = deck.p.filter((_, i) => i % 3 === 2);
      const r = deck.w / 2;
      return {
        deck,
        box: [Math.min(...xs) - r, Math.max(...xs) + r, Math.min(...zs) - r, Math.max(...zs) + r],
      };
    });
  }

  /** Once per step, after the bird has moved. */
  update(dt: number, f: Flight, diving: boolean): ITrick[] {
    const done: ITrick[] = [];
    this.#rest = Math.max(0, this.#rest - dt);
    if (f.mode !== "fly") {
      this.#skim = this.#close = 0;
      this.#skimmed = this.#under = false;
      this.#top = Number.NEGATIVE_INFINITY;
      return done;
    }
    const wet = this.#world.water?.(f.x, f.z) === true;

    const low = wet && f.y - WATER.level < TRICKS.skim.height && f.speed > TRICKS.skim.speed;
    this.#skim = low ? this.#skim + dt : 0;
    if (!low) this.#skimmed = false;
    else if (this.#skim > TRICKS.skim.time && !this.#skimmed) {
      this.#skimmed = true;
      done.push({ kind: "skim", text: "Skimmed the bay", points: 60 });
    }

    const over = wet ? this.#deck(f.x, f.y, f.z) : undefined;
    if (over !== undefined) {
      this.#under = true;
      this.#name ||= over;
    } else if (this.#under) {
      // Paid on the way out: turning round under the arch and out again is the same pass.
      done.push({ kind: "bridge", text: `Under ${this.#name || "the bridge"}`, points: 120 });
      this.#under = false;
      this.#name = "";
    }

    // A wall counts once it is behind him, and not if he scraped along it.
    if (f.bumped > 0) {
      this.#close = 0;
      this.#rest = 1;
    } else if (this.#rest === 0 && f.speed > TRICKS.shave.speed && this.#wall(f.x, f.y, f.z))
      this.#close += dt;
    else {
      if (this.#close > TRICKS.shave.time) {
        this.#rest = TRICKS.shave.rest;
        done.push({ kind: "shave", text: "Close shave", points: 80 });
      }
      this.#close = 0;
    }

    if (diving) this.#top = Math.max(this.#top, f.y);
    else {
      const drop = this.#top - f.y;
      if (drop > TRICKS.dive.drop && f.bumped === 0)
        done.push({ kind: "dive", text: `Dived ${Math.round(drop)} m`, points: Math.round(drop) });
      this.#top = Number.NEGATIVE_INFINITY;
    }
    return done;
  }

  /** The name of the bridge right above, "" if it has none, undefined if there is no bridge. */
  #deck(x: number, y: number, z: number): string | undefined {
    let found: string | undefined;
    for (const { deck, box } of this.#decks) {
      if (x < box[0] || x > box[1] || z < box[2] || z > box[3]) continue;
      const { p } = deck;
      for (let i = 3; i < p.length; i += 3) {
        const [ax, ay, az] = [p[i - 3] as number, p[i - 2] as number, p[i - 1] as number];
        const [dx, dz] = [(p[i] as number) - ax, (p[i + 2] as number) - az];
        const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1);
        if (t < 0 || t > 1 || Math.hypot(ax + dx * t - x, az + dz * t - z) > deck.w / 2) continue;
        if (y > ay + ((p[i + 1] as number) - ay) * t - TRICKS.under) continue;
        found = CALLED[deck.n] ?? deck.n;
        if (found !== "") return found;
        break;
      }
    }
    return found;
  }
  /** Whether something solid stands beside the bird, within a wing or two. */
  #wall(x: number, y: number, z: number): boolean {
    const r = TRICKS.shave.gap;
    const near = solidsNear(this.#world, x, z);
    return (
      near.boxes.some((b) => {
        if (y < b.minY || y > b.maxY) return false;
        if (x < b.minX - r || x > b.maxX + r || z < b.minZ - r || z > b.maxZ + r) return false;
        if (b.ring === undefined || inRing(b.ring, x, z)) return true;
        const [px, pz] = onRing(b.ring, x, z);
        return Math.hypot(px - x, pz - z) < r;
      }) ||
      near.pillars.some(
        (p) => y > p.minY && y < p.maxY && Math.hypot(x - p.x, z - p.z) < p.radius + r,
      )
    );
  }
}
