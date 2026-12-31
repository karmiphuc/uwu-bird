// Every sound by name, so the rules can say "slap at this place" and nothing else.
import { AudioBus } from "@threenative/core";
import type { Camera, Object3D, Vector3 } from "three";
import type { GameCtx } from "../scenes/stage.js";

const NAMES = [
  "koel-1",
  "koel-2",
  "koel-3",
  "koel-4",
  "koel-5",
  "koel-6",
  "koel-7",
  "koel-full",
  "crack",
  "flap-1",
  "flap-2",
  "flap-3",
  "wind",
  "whoosh",
  "slap",
  "splat",
  "peck",
  "hen",
  "coo",
  "caw",
  "point",
  "done",
  "morning",
] as const;
export type SoundName = (typeof NAMES)[number];
export async function loadSounds(ctx: GameCtx): Promise<Map<SoundName, AudioBuffer>> {
  return new Map(
    await Promise.all(
      NAMES.map(async (n) => [n, await ctx.assets.audio(`audio/${n}.wav`)] as const),
    ),
  );
}
export class Sounds {
  readonly bus: AudioBus;
  readonly #buffers: ReadonlyMap<SoundName, AudioBuffer>;
  #wind: { setVolume(v: number): unknown } | undefined;
  constructor(ctx: GameCtx, buffers: ReadonlyMap<SoundName, AudioBuffer>) {
    this.#buffers = buffers;
    this.bus = ctx.entities.add("audio", new AudioBus({ camera: ctx.camera as Camera }));
    this.bus.music(this.#get("morning"), { volume: 0.5, fade: 2 });
    this.#wind = this.bus.play(this.#get("wind"), { loop: true, volume: 0.0001, cue: "wind" });
  }
  #get(name: SoundName): AudioBuffer {
    const b = this.#buffers.get(name);
    if (b === undefined) throw new Error(`No sound "${name}"`);
    return b;
  }
  play(name: SoundName, volume = 0.6, detune = 0): void {
    this.bus.play(this.#get(name), { volume, detune, cue: name });
  }
  at(name: SoundName, source: Object3D | Vector3, volume = 0.8, refDistance = 4): void {
    this.bus.playAt(this.#get(name), source, { volume, refDistance, rolloffFactor: 1, cue: name });
  }
  /** Rushing air, 0..1. */
  wind(level: number): void {
    this.#wind?.setVolume(Math.max(0.0001, level));
  }
}
