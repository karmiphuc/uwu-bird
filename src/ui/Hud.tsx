import { useUiState } from "@threenative/ui";
import type { GameState } from "../state.js";

const TONE = { good: "text-lume", joke: "text-warn", bad: "text-[#ffb3a7]" } as const;
const pill = "rounded-md bg-black/55 px-3 py-1.5";
const clock = (s: number): string =>
  `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

/** To-do list, points, feathers, the way to the next job, the nearest victim, the song and what people shout. */
export function Hud() {
  const s = useUiState<GameState>();
  if (s === undefined || !s.loaded || s.phase !== "play" || s.paused) return null;
  return (
    <div className="pointer-events-none absolute inset-0 font-sans text-white">
      {s.bubbles.map((b) => (
        <div
          className="absolute max-w-56 -translate-x-1/2 -translate-y-full rounded-2xl bg-white/95 px-3 py-1.5 text-center font-bold text-[#8c1f14]"
          key={b.id}
          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, fontSize: `${b.size}rem` }}
        >
          {b.text}
        </div>
      ))}
      {s.round === "rampage" ? (
        <div className={`absolute left-5 top-5 ${pill}`}>
          <div
            className={`text-3xl font-bold tabular-nums ${s.timeLeft < 15 ? "text-[#ffb3a7]" : ""}`}
          >
            {clock(s.timeLeft)}
          </div>
          <div className="text-sm">left to annoy everybody</div>
        </div>
      ) : (
        <div className={`absolute left-5 top-5 w-72 text-sm ${pill}`}>
          <div className="mb-1 font-bold">Singapore is {s.awake}% awake</div>
          {s.tasks.map((t) => (
            <div className={`flex gap-2 ${t.done ? "text-white/60 line-through" : ""}`} key={t.id}>
              <span className="grow">{t.text}</span>
              {t.done || t.need === 1 ? null : (
                <span className="tabular-nums">
                  {t.have}/{t.need}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {s.guideDistance < 0 ? null : (
        <div
          className={`absolute left-1/2 top-5 flex -translate-x-1/2 items-center gap-2 text-sm ${pill}`}
        >
          <svg
            aria-hidden="true"
            height="20"
            style={{ transform: `rotate(${s.guideAngle}rad)` }}
            viewBox="0 0 20 20"
            width="20"
          >
            <path d="M10 2 L16 17 L10 13.5 L4 17 Z" fill="currentColor" />
          </svg>
          {s.guideName}, {Math.round(s.guideDistance)} m
          {s.guideSide === "" ? "" : ` ${s.guideSide}`}
        </div>
      )}
      <div className={`absolute right-5 top-5 w-64 text-right ${pill}`}>
        <div className="text-3xl font-bold tabular-nums">{s.score}</div>
        <div aria-label={`${s.feathers} of 5 feathers`} className="text-sm">
          feathers {"●".repeat(s.feathers)}
          {"○".repeat(Math.max(0, 5 - s.feathers))}
        </div>
        {s.news.map((n) => (
          <div className={`mt-1 text-sm font-bold ${TONE[n.tone]}`} key={n.id}>
            {n.text} {n.points > 0 ? `+${n.points}` : n.points < 0 ? n.points : ""}
          </div>
        ))}
      </div>
      {s.chain < 2 ? null : (
        <div className={`absolute right-72 top-5 w-24 text-center ${pill}`}>
          <div className="text-3xl font-bold text-lume">×{s.chain}</div>
          <div className="my-1 h-1.5 overflow-hidden rounded bg-white/25">
            <i className="block h-full bg-lume" style={{ width: `${s.chainLeft * 100}%` }} />
          </div>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-6 flex flex-col items-center gap-2">
        {s.hint === "" ? null : (
          <div className={`text-base font-bold text-warn ${pill}`}>{s.hint}</div>
        )}
        {s.songStep === 0 ? null : (
          <div className={`text-center ${pill}`}>
            <div className="text-2xl font-bold">{"UWU ".repeat(s.songStep)}</div>
            <div className="relative mx-auto mt-1 h-2 w-48 overflow-hidden rounded bg-black/45">
              <i className="absolute inset-y-0 left-[63%] w-[37%] bg-lume/60" />
              <i
                className="absolute inset-y-0 left-0 bg-white"
                style={{ width: `${Math.min(1, s.songPhase / 1.3) * 100}%` }}
              />
            </div>
          </div>
        )}
        {s.meter < 0 ? null : (
          <div className={`text-center text-sm ${pill}`}>
            {s.meterName}: {s.meterHot ? "romance" : "annoyed"}
            <div className="mx-auto mt-1 h-1.5 w-40 overflow-hidden rounded bg-white/25">
              <i
                className={`block h-full ${s.meterHot ? "bg-[#ff8fa8]" : "bg-warn"}`}
                style={{ width: `${s.meter * 100}%` }}
              />
            </div>
          </div>
        )}
        {s.prompt === "" ? null : <div className={`text-base font-bold ${pill}`}>{s.prompt}</div>}
      </div>
      <div className={`absolute bottom-6 left-5 text-sm tabular-nums ${pill}`}>
        {Math.round(s.speed * 3.6)} km/h, {Math.max(0, Math.round(s.height))} m up
      </div>
    </div>
  );
}
