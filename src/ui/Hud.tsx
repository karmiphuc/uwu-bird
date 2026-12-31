import { useUiState } from "@threenative/ui";
import type { GameState, ITask } from "../state.js";
import { Moment, Rank } from "./Log.js";
import { Feather, ink, Keyed } from "./marks.js";

const TONE = { good: "text-dawn", joke: "text-white", bad: "text-hurt" } as const;
const clock = (s: number): string =>
  `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;
/** The part of the romance in which a song hurts most. */
const RIPE = 0.82;
const ROUND = 2 * Math.PI * 20;

function Job({ task, led }: { task: ITask; led: boolean }) {
  return (
    <li className={`flex gap-2 ${task.done ? "text-white/70 line-through" : ""}`}>
      <span className={`w-3 shrink-0 ${led ? "text-dawn" : "text-white/70"}`}>
        {task.done ? "✓" : led ? "▸" : "·"}
      </span>
      <span>
        {task.text}
        {task.done || task.need === 1 ? null : (
          <b className="ml-2 tabular-nums">
            {task.have}/{task.need}
          </b>
        )}
      </span>
    </li>
  );
}
/** Three jobs, the one the arrow leads to first. T shows them all. */
function Jobs({ s }: { s: GameState }) {
  const open = s.tasks.filter((t) => !t.done);
  const near = [...open].sort((a, b) => Number(b.id === s.guideJob) - Number(a.id === s.guideJob));
  const shown = s.listed ? s.tasks : near.slice(0, 3);
  const more = open.length - shown.length;
  return (
    <div
      className={`absolute left-7 top-6 w-80 ${s.listed ? "-m-4 box-content rounded-xl bg-night/80 p-4" : ""}`}
    >
      <div className="flex items-baseline gap-2 text-lg font-bold">
        Singapore is {s.awake}% awake
      </div>
      <div className="mb-3 mt-1.5 h-1 w-52 overflow-hidden rounded bg-black/45">
        <i
          className="block h-full rounded bg-dawn transition-[width] duration-700"
          style={{ width: `${Math.max(2, s.awake)}%` }}
        />
      </div>
      <ul className="flex flex-col gap-1 text-sm font-semibold leading-snug">
        {shown.map((t) => (
          <Job key={t.id} led={t.id === s.guideJob} task={t} />
        ))}
      </ul>
      <div className="mt-2 text-sm font-semibold">
        <Keyed text={s.listed ? "T to close the list" : more > 0 ? `T for ${more} more` : ""} />
        {open.length > 1 ? (
          <div className="mt-1">
            <Keyed text="G to be led to another" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
/** The way to the next victim: over their head, or at the edge of the picture. */
function Guide({ s }: { s: GameState }) {
  if (s.guideDistance < 0 || (s.guideDistance < 9 && !s.guideEdge)) return null;
  const right = s.guideX > 0.5;
  const words = `${s.guideName}, ${Math.round(s.guideDistance)}\u00a0m${s.guideSide === "" ? "" : ` ${s.guideSide}`}`;
  const arrow = (turn: number) => (
    <svg
      aria-hidden="true"
      className="size-6 shrink-0 text-dawn drop-shadow-[0_1px_2px_#000]"
      style={{ transform: `rotate(${turn}deg)` }}
      viewBox="0 0 24 24"
    >
      <path d="M12 21 L3.5 7 L12 10.5 L20.5 7 Z" fill="currentColor" />
    </svg>
  );
  return (
    <div
      className={`absolute flex items-center gap-1 text-sm font-bold ${
        s.guideEdge
          ? `-translate-y-1/2 ${right ? "flex-row-reverse" : ""}`
          : "-translate-x-1/2 -translate-y-full flex-col"
      }`}
      style={{
        top: `${s.guideY * 100}%`,
        ...(s.guideEdge
          ? right
            ? { right: "1.5rem" }
            : { left: "1.5rem" }
          : { left: `${s.guideX * 100}%` }),
      }}
    >
      {s.guideEdge ? arrow(right ? -90 : 90) : null}
      <span className="max-w-44 text-center leading-tight">{words}</span>
      {s.guideEdge ? null : arrow(0)}
    </div>
  );
}
/** How close somebody is to a kiss, or to losing their temper: a ring over their head. */
function Mood({ s }: { s: GameState }) {
  if (s.meter < 0 || s.meterX < 0) return null;
  const ripe = s.meterHot && s.meter > RIPE;
  return (
    <div
      className="absolute flex -translate-x-1/2 -translate-y-full flex-col items-center gap-1 text-center text-sm font-bold"
      style={{ left: `${s.meterX * 100}%`, top: `${s.meterY * 100}%` }}
    >
      <span>
        {s.meterName}: {s.meterHot ? "romance" : "annoyed"}
      </span>
      <svg
        aria-hidden="true"
        className={`size-13 ${ripe ? "animate-throb" : ""}`}
        viewBox="0 0 48 48"
      >
        <circle cx="24" cy="24" fill="rgb(7 9 12 / .6)" r="23" />
        <g fill="none" strokeWidth="5" transform="rotate(-90 24 24)">
          <circle cx="24" cy="24" r="20" stroke="rgb(255 255 255 / .28)" />
          {s.meterHot ? (
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="#7be08a"
              strokeDasharray={`${ROUND * (1 - RIPE)} ${ROUND}`}
              strokeDashoffset={-ROUND * RIPE}
            />
          ) : null}
          <circle
            cx="24"
            cy="24"
            r="20"
            stroke={s.meterHot ? "#ff5c7f" : "#ffb52e"}
            strokeDasharray={`${ROUND * s.meter} ${ROUND}`}
          />
        </g>
        {s.meterHot ? (
          <path
            d="M24 34 C12 26 14 16 20 16 C22 16 23 17 24 19 C25 17 26 16 28 16 C34 16 36 26 24 34 Z"
            fill="#ff5c7f"
          />
        ) : (
          <path d="M22 13 H26 L25.2 27 H22.8 Z M22 30 H26 V34 H22 Z" fill="#ffb52e" />
        )}
      </svg>
    </div>
  );
}
/** From which side a crow comes: a red beak on a ring round the bird, bigger when he strikes. */
function Threat({ s }: { s: GameState }) {
  if (s.threat < -4) return null;
  return (
    <div
      className="absolute left-1/2 top-1/2 size-[60vh]"
      style={{ transform: `translate(-50%, -50%) rotate(${s.threat}rad)` }}
    >
      <svg
        aria-label="Crow"
        className={`absolute left-1/2 top-0 -translate-x-1/2 text-hurt drop-shadow-[0_1px_3px_#000] transition-[width,height] duration-150 ${s.threatHot ? "size-16" : "size-9"}`}
        role="img"
        viewBox="0 0 24 24"
      >
        <path d="M12 2 L21 20 Q12 14 3 20 Z" fill="currentColor" />
      </svg>
    </div>
  );
}
/** Seven calls. The bar is one beat, its green end the moment for the next call. */
function Song({ s }: { s: GameState }) {
  if (s.songStep === 0) return null;
  const full = s.songStep >= 7;
  return (
    <div className="flex flex-col items-center">
      <div
        className={`animate-pop font-black leading-none ${full ? "text-dawn" : ""}`}
        key={s.songStep}
        style={{ fontSize: `${1.5 + s.songStep * 0.32}rem` }}
      >
        {"UWU".padEnd(3 + s.songStep, "U")}
      </div>
      <div className="mt-2 flex gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <i
            className={`size-2 rounded-full ${n <= s.songStep ? "bg-dawn" : "bg-black/50"}`}
            key={n}
          />
        ))}
      </div>
      <div className="relative mt-2 h-3 w-72 rounded-full bg-night/70">
        <i className="absolute inset-y-0 left-[63%] right-0 rounded-r-full bg-[#7be08a]" />
        <i
          className="absolute top-1/2 h-6 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_4px_#000]"
          style={{ left: `${Math.min(1, s.songPhase / 1.3) * 100}%` }}
        />
      </div>
    </div>
  );
}

/** What the player needs right now, straight on the picture: no boxes, and only what is near. */
export function Hud() {
  const s = useUiState<GameState>();
  const last = s?.news[0];
  if (s === undefined || !s.loaded || s.phase !== "play" || s.paused) return null;
  return (
    <div
      className={`pointer-events-none absolute inset-0 animate-fade font-sans text-white ${ink}`}
    >
      <div className="absolute inset-x-0 top-0 h-44 bg-linear-to-b from-black/45 to-transparent" />
      <Guide s={s} />
      <Mood s={s} />
      <Threat s={s} />
      <Moment s={s} />
      {last === undefined || last.points <= 0 ? null : (
        <div
          className="absolute left-1/2 top-[44%] -translate-x-1/2 animate-rise font-black leading-none text-dawn"
          key={last.id}
          style={{ fontSize: `${Math.min(5, 1.6 + last.points / 160)}rem` }}
        >
          +{last.points}
        </div>
      )}
      {s.perchX < 0 ? null : (
        <i
          className="absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-dawn shadow-[0_0_5px_#000]"
          style={{ left: `${s.perchX * 100}%`, top: `${s.perchY * 100}%` }}
        />
      )}
      {s.bubbles.map((b) => (
        <div
          className="absolute max-w-60 -translate-x-1/2 -translate-y-full animate-pop rounded-2xl rounded-bl-sm bg-white px-3 py-1.5 text-center font-extrabold leading-tight text-[#8c1f14] [text-shadow:none]"
          key={b.id}
          style={{ left: `${b.x * 100}%`, top: `${b.y * 100}%`, fontSize: `${b.size}rem` }}
        >
          {b.text}
        </div>
      ))}
      {s.round === "rampage" ? (
        <div className="absolute left-7 top-5">
          <div
            className={`text-6xl font-black leading-none tabular-nums ${s.timeLeft < 15 ? "text-hurt" : ""}`}
          >
            {clock(s.timeLeft)}
          </div>
          <div className="mt-1 text-sm font-semibold">left to annoy everybody</div>
        </div>
      ) : (
        <Jobs s={s} />
      )}
      <div className="absolute right-7 top-5 flex w-80 flex-col items-end text-right">
        <div className="flex items-center gap-4">
          <div aria-label={`${s.feathers} of 5 feathers`} className="flex gap-1" role="img">
            {[1, 2, 3, 4, 5].map((n) => (
              <Feather key={n} lost={n > s.feathers} />
            ))}
          </div>
          <div className="text-5xl font-black leading-none tabular-nums">{s.score}</div>
        </div>
        <Rank className="mt-2 w-60" points={s.stats.points ?? 0} />
        {s.chain < 2 ? null : (
          <div className="mt-2 flex items-center gap-3">
            <div className="h-1.5 w-28 overflow-hidden rounded bg-black/45">
              <i
                className="ml-auto block h-full rounded bg-dawn"
                style={{ width: `${s.chainLeft * 100}%` }}
              />
            </div>
            <div className="animate-pop text-4xl font-black leading-none text-dawn" key={s.chain}>
              ×{s.chain}
            </div>
          </div>
        )}
        <div className="mt-3 flex flex-col items-end gap-1">
          {s.news.map((n) => (
            <div
              className={`animate-pop text-base font-bold leading-tight ${TONE[n.tone]}`}
              key={n.id}
            >
              {n.text}{" "}
              <b className="tabular-nums">
                {n.points > 0 ? `+${n.points}` : n.points < 0 ? n.points : ""}
              </b>
            </div>
          ))}
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-8 flex flex-col items-center gap-3">
        <Song s={s} />
        {s.hint === "" ? null : (
          <div className="animate-fade text-lg font-bold" key={s.hint}>
            <Keyed text={s.hint} />
          </div>
        )}
        {s.prompt === "" ? null : (
          <div className="text-xl font-extrabold">
            <Keyed text={s.prompt} />
          </div>
        )}
      </div>
      <div className="absolute bottom-6 left-7 text-sm font-semibold tabular-nums">
        {Math.round(s.speed * 3.6)} km/h, {Math.max(0, Math.round(s.height))} m up
      </div>
    </div>
  );
}
