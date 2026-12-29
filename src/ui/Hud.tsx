import { useUiState } from "@threenative/ui";
import type { GameState } from "../state.js";

/** First, plain HUD: speed, height, what E does, and the beat of the song. */
export function Hud() {
  const s = useUiState<GameState>();
  if (s === undefined || !s.loaded) return null;
  const beat = Math.min(1, s.songPhase);
  return (
    <div className="pointer-events-none absolute inset-0 text-white [text-shadow:0_1px_4px_rgb(0_0_0/60%)]">
      <div className="absolute left-6 top-5 text-sm">
        Mouse steer · W flap · Shift dive · S brake · Space up · E perch · click UWU · R home
      </div>
      <div className="absolute bottom-6 left-6 text-sm tabular-nums">
        {Math.round(s.speed * 3.6)} km/h · {Math.max(0, Math.round(s.height))} m
      </div>
      {s.prompt === "" ? null : <div className="absolute inset-x-0 bottom-24 text-center text-lg">{s.prompt}</div>}
      {s.songStep === 0 ? null : (
        <div className="absolute inset-x-0 bottom-36 text-center">
          <div className="text-2xl font-bold">{"UWU ".repeat(s.songStep)}</div>
          <div className="mx-auto mt-1 h-1 w-40 bg-white/25">
            <i className="block h-1 bg-white" style={{ width: `${beat * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
