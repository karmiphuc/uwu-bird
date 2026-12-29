interface IWindow {
  readonly presented: { readonly p95: number };
  readonly frame: { readonly p95: number };
  readonly gpuMs?: number;
  readonly gpuAgeFrames?: number;
  readonly gpu?: unknown;
}

/** Slower than this (ms between pictures) and `low` is worth its price: it has no shadows and no bounced light. */
export const EMERGENCY_MS = 34;

/**
 * What the automatic quality may judge by: the pictures that really appeared. On an Apple M4 the engine's
 * graphics meter reported 110 to 150 ms per picture while the chip finished 60 a second
 * (`tools/gpu.mjs`), and every game ended on `low`, without shadows, after some 15 seconds.
 */
export function shownFrames<T extends IWindow>(window: T, tier: string): T {
  const { gpuMs: _ms, gpuAgeFrames: _age, gpu: _gpu, ...rest } = window;
  const shown = rest.presented.p95;
  // Medium holds on through a stutter; only a really slow machine may lose the shadows.
  const p95 = tier === "medium" && shown < EMERGENCY_MS ? Math.min(shown, 16.6) : shown;
  return { ...rest, presented: { ...rest.presented, p95 } } as T;
}
