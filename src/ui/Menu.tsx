import { useUiIntent, useUiState } from "@threenative/ui";
import { useEffect, useRef, useState } from "react";
import { rankOf } from "../sim/log.js";
import type { GameState } from "../state.js";
import { DARE, Share, Stickers, useKeptLog } from "./Log.js";
import { Bird, ink, Key } from "./marks.js";

const KEYS: readonly (readonly [string, string])[] = [
  ["Mouse", "steer"],
  ["Click", "sing, again on the beat to get louder"],
  ["W", "fly faster"],
  ["A D", "turn"],
  ["S", "hover on the spot, look down to land"],
  ["Shift", "dive"],
  ["Space", "take off, flap up"],
  ["E", "sit down on the ringed perch"],
  ["F", "steal food"],
  ["Q", "laugh at angry people"],
  ["X", "poop"],
  ["R", "back to your tree"],
  ["T", "the whole to-do list"],
  ["G", "lead me to another job"],
  ["Right mouse", "hold to look round"],
  ["Esc", "pause"],
];
const lock = (): void => void document.querySelector("canvas")?.requestPointerLock?.();
const BEST = "uwu-bird.best";
/** The best rampage on this computer; 0 where the browser keeps nothing. */
const readBest = (): number => {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
};
const writeBest = (score: number): void => {
  try {
    localStorage.setItem(BEST, String(score));
  } catch {
    // A private window: the record lasts until the page is closed.
  }
};
const base =
  "pointer-events-auto whitespace-nowrap rounded-full px-7 py-3 text-lg font-extrabold transition-colors focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white";
const button = `${base} bg-eye text-white hover:bg-white hover:text-night`;
const second = `${base} bg-night/55 text-white hover:bg-white hover:text-night`;

function Keys({ wide = false }: { wide?: boolean }) {
  return (
    <dl
      className={`grid gap-x-3 gap-y-1.5 text-sm font-semibold ${wide ? "grid-cols-[auto_1fr_auto_1fr]" : "grid-cols-[auto_1fr]"}`}
    >
      {KEYS.map(([key, what]) => (
        <div className="contents" key={key}>
          <dt className="text-right">
            <Key>{key}</Key>
          </dt>
          <dd className={wide ? "pr-6" : ""}>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Title, pause and ending. Letting go of the mouse (Esc) pauses. */
export function Menu() {
  const send = useUiIntent();
  const s = useUiState<GameState>();
  useKeptLog(s);
  const flying = useRef(false);
  flying.current = s?.phase === "play" && !s.paused;
  useEffect(() => {
    const changed = (): void => {
      if (document.pointerLockElement === null && flying.current) send("pause");
    };
    document.addEventListener("pointerlockchange", changed);
    return () => document.removeEventListener("pointerlockchange", changed);
  }, [send]);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) send("calm");
  }, [send]);
  const ending = s?.phase === "ending";
  const [best, setBest] = useState(readBest);
  // The record this rampage had to beat: `best` itself moves as soon as it falls.
  const [before, setBefore] = useState(best);
  const result = ending && s.round === "rampage" ? s.score : -1;
  useEffect(() => {
    if (result < 0) return;
    const old = readBest();
    setBefore(old);
    if (result > old) writeBest(result);
    setBest(Math.max(old, result));
  }, [result]);
  // The button of the ending needs a free mouse.
  useEffect(() => {
    if (ending && document.pointerLockElement !== null) document.exitPointerLock();
  }, [ending]);
  if (s === undefined || !s.loaded || (s.phase === "play" && !s.paused)) return null;
  const go = (intent: string): void => {
    lock();
    send(intent);
  };
  const side = `absolute inset-0 flex animate-fade flex-col items-start justify-end gap-6 bg-linear-to-r from-night/85 via-night/35 via-45% to-transparent p-14 font-sans text-white ${ink}`;
  if (s.paused)
    return (
      <div className={`${side} from-night/90 via-night/70 to-night/40`}>
        <h1 className="text-7xl font-black leading-none">Paused</h1>
        <div className="flex gap-14">
          {s.round === "rampage" ? null : (
            <ul className="flex w-88 flex-col gap-1.5 text-sm font-semibold leading-snug">
              {s.tasks.map((t) => (
                <li
                  className={`flex gap-3 ${t.done ? "text-white/70 line-through" : ""}`}
                  key={t.id}
                >
                  <span className="w-3 shrink-0 text-dawn">{t.done ? "✓" : "·"}</span>
                  <span className="grow">{t.text}</span>
                  {t.need === 1 ? null : (
                    <b className="tabular-nums">
                      {t.have}/{t.need}
                    </b>
                  )}
                </li>
              ))}
            </ul>
          )}
          <Keys />
          <Stickers stats={s.stats} />
        </div>
        <div className="flex gap-3">
          <button className={button} data-tn-interactive onClick={() => go("resume")} type="button">
            Keep flying
          </button>
          <button
            className={second}
            data-tn-interactive
            onClick={() => send("restart")}
            type="button"
          >
            Start again
          </button>
          <Share look={second} s={s} score={s.score} />
        </div>
      </div>
    );
  const rampage = (label: string, look: string) => (
    <button className={look} data-tn-interactive onClick={() => go("rampage")} type="button">
      {label}
    </button>
  );
  const { name, next } = rankOf(s.stats.points ?? 0);
  if (s.phase === "ending" && s.round === "rampage")
    return (
      <div className={side}>
        <div>
          <h1 className="text-8xl font-black leading-none tabular-nums">{s.score} points</h1>
          <p className="mt-4 text-4xl font-extrabold text-dawn">{name}</p>
          <p className="mt-4 text-xl font-semibold">
            {s.score > before && before > 0
              ? `A new record. The old one was ${before}.`
              : `Your best: ${best}.`}{" "}
            Longest chain: ×{s.chainBest}.
            {next === undefined
              ? null
              : ` ${next[0] - (s.stats.points ?? 0)} more points and they call you “${next[1]}”.`}
          </p>
          {DARE === 0 ? null : (
            <p className="mt-4 text-2xl font-extrabold text-dawn">
              {s.score > DARE
                ? `You beat your friend's ${DARE}. Send it back!`
                : `Your friend still leads with ${DARE}.`}
            </p>
          )}
        </div>
        <Stickers stats={s.stats} />
        <div className="flex gap-3">
          {rampage("Three more minutes", button)}
          <Share look={second} s={s} score={s.score} />
          <button className={second} data-tn-interactive onClick={() => go("start")} type="button">
            Back to the list
          </button>
        </div>
      </div>
    );
  if (s.phase === "ending")
    return (
      <div className={side}>
        <h1 className="text-8xl font-black leading-none">Singapore is awake</h1>
        <p className="max-w-2xl text-xl font-semibold">
          Every job on your list is done. {s.score} points, {Math.floor(s.minutes)} min{" "}
          {Math.round((s.minutes % 1) * 60)} s, and nobody will ever sleep in again.
        </p>
        <div className="flex gap-3">
          <button className={button} data-tn-interactive onClick={() => go("start")} type="button">
            Keep annoying people
          </button>
          {rampage("Three-minute rampage", second)}
          <Share look={second} s={s} score={s.score} />
        </div>
      </div>
    );
  return (
    <div className={side}>
      <div>
        <Bird className="-mb-[1.05rem] ml-[1.1rem] w-40 drop-shadow-[0_2px_6px_#0008]" />
        <h1 className="text-[8.5rem] font-black leading-[0.95] tracking-tight">Uwu Bird</h1>
        <p className="mt-4 max-w-xl text-xl font-semibold leading-snug">
          It is 6.50 am in Singapore. You are a koel, and far too many people are still asleep, in
          love, or enjoying the quiet.
        </p>
      </div>
      <div>
        <div className="flex items-center gap-3">
          <button className={button} data-tn-interactive onClick={() => go("start")} type="button">
            {s.awake > 0 ? `Keep going, ${s.awake}% awake` : "Wake them up"}
          </button>
          {rampage(DARE > 0 ? `Beat your friend's ${DARE}` : "Three-minute rampage", second)}
          {best > 0 ? (
            <p className="ml-2 text-base font-semibold">Best rampage: {best} points</p>
          ) : null}
        </div>
      </div>
      {/* Too low a window for all of it: the start button stays, the keys are in the pause as well. */}
      <div className="[@media(max-height:480px)]:hidden">
        <Keys wide />
      </div>
      <div className="absolute bottom-14 right-14 rounded-2xl bg-night/60 p-5 [@media(max-height:480px)]:hidden">
        <Stickers stats={s.stats} />
      </div>
      <p className="text-xs font-semibold">
        Map data © OpenStreetMap contributors, openstreetmap.org/copyright
      </p>
    </div>
  );
}
