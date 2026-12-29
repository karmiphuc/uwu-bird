import { useUiState } from "@threenative/ui";
import type { GameState } from "../state.js";

const TONE = { good: "text-lume", joke: "text-warn", bad: "text-[#ffb3a7]" } as const;

/** To-do list, points, feathers, the nearest victim's meter, the song and what people shout. */
export function Hud() {
  const s = useUiState<GameState>();
  if (s === undefined || !s.loaded) return null;
  return (
    <div className="pointer-events-none absolute inset-0 font-sans text-white [text-shadow:0_1px_3px_rgb(0_0_0/75%)]">
      {s.bubbles.map((b) => (
        <div
          className="absolute max-w-56 -translate-x-1/2 -translate-y-full rounded-2xl bg-white/95 px-3 py-1.5 text-center font-bold text-[#8c1f14] [text-shadow:none]"
          key={b.id}
          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, fontSize: `${b.size}rem` }}
        >
          {b.text}
        </div>
      ))}
      <div className="absolute left-6 top-5 w-72 rounded-lg bg-black/35 px-4 py-3 text-sm">
        <div className="mb-1 font-bold">Wake Singapore · {s.awake}%</div>
        {s.tasks.map((t) => (
          <div className={t.done ? "text-white/50 line-through" : ""} key={t.id}>
            {t.done ? "✓" : "○"} {t.text}
            {t.need > 1 ? ` (${t.have}/${t.need})` : ""}
          </div>
        ))}
      </div>
      <div className="absolute right-6 top-5 text-right">
        <div className="text-4xl font-bold tabular-nums" data-score>
          {s.score}
        </div>
        <div className="text-sm">feathers {"●".repeat(s.feathers)}{"○".repeat(Math.max(0, 5 - s.feathers))}</div>
        {s.news.map((n) => (
          <div className={`mt-1 text-sm font-bold ${TONE[n.tone]}`} key={n.id}>
            {n.text} {n.points > 0 ? `+${n.points}` : n.points < 0 ? n.points : ""}
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-2">
        {s.songStep === 0 ? null : (
          <div className="text-center">
            <div className="text-2xl font-bold">{"UWU ".repeat(s.songStep)}</div>
            <div className="relative mx-auto mt-1 h-2 w-48 overflow-hidden rounded bg-black/45">
              <i className="absolute inset-y-0 left-[63%] w-[37%] bg-lume/60" />
              <i className="absolute inset-y-0 left-0 bg-white" style={{ width: `${Math.min(1, s.songPhase / 1.3) * 100}%` }} />
            </div>
          </div>
        )}
        {s.meter < 0 ? null : (
          <div className="text-center text-sm">
            {s.meterName} · {s.meterHot ? "romance" : "annoyed"}
            <div className="mx-auto mt-1 h-1.5 w-40 overflow-hidden rounded bg-black/45">
              <i className={`block h-full ${s.meterHot ? "bg-[#ff8fa8]" : "bg-warn"}`} style={{ width: `${s.meter * 100}%` }} />
            </div>
          </div>
        )}
        {s.prompt === "" ? null : <div className="text-base font-bold">{s.prompt}</div>}
        <div className="text-xs text-white/85">Mouse steer · W flap · Shift dive · S brake · Space up · E perch · click UWU · Q laugh · F steal · X poop · R home</div>
      </div>
      <div className="absolute bottom-8 left-6 text-sm tabular-nums">
        {Math.round(s.speed * 3.6)} km/h · {Math.max(0, Math.round(s.height))} m
      </div>
    </div>
  );
}
