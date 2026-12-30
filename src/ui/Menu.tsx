import { useUiIntent, useUiState } from "@threenative/ui";
import { useEffect, useRef, useState } from "react";
import type { GameState } from "../state.js";

const KEYS: readonly (readonly [string, string])[] = [
  ["Mouse", "steer"],
  ["Click", "sing, again on the beat to get louder"],
  ["W", "fly faster"],
  ["S", "brake and land"],
  ["Shift", "dive"],
  ["Space", "take off, flap up"],
  ["E", "perch"],
  ["F", "steal food"],
  ["Q", "laugh at angry people"],
  ["X", "poop"],
  ["R", "back to your tree"],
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
const second =
  "pointer-events-auto whitespace-nowrap rounded-md px-4 py-3 text-lg font-bold hover:bg-white/15 focus-visible:outline-3 focus-visible:outline-white";
const button =
  "pointer-events-auto whitespace-nowrap rounded-md bg-lume px-5 py-3 text-lg font-bold text-ink hover:bg-white focus-visible:outline-3 focus-visible:outline-white";

function Keys() {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-base">
      {KEYS.map(([key, what]) => (
        <div className="contents" key={key}>
          <dt className="font-bold">{key}</dt>
          <dd>{what}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Title, pause and ending. Letting go of the mouse (Esc) pauses. */
export function Menu() {
  const send = useUiIntent();
  const s = useUiState<GameState>();
  const flying = useRef(false);
  flying.current = s?.phase === "play" && !s.paused;
  useEffect(() => {
    const changed = (): void => {
      if (document.pointerLockElement === null && flying.current) send("pause");
    };
    document.addEventListener("pointerlockchange", changed);
    return () => document.removeEventListener("pointerlockchange", changed);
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
  const side =
    "absolute inset-y-0 left-0 flex w-[30rem] max-w-full flex-col justify-center gap-6 bg-ink/85 px-10 font-sans text-white";
  if (s.paused)
    return (
      <div className={side}>
        <h1 className="text-4xl font-bold">Paused</h1>
        <Keys />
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
        </div>
      </div>
    );
  const rampage = (label: string, look: string) => (
    <button className={look} data-tn-interactive onClick={() => go("rampage")} type="button">
      {label}
    </button>
  );
  if (s.phase === "ending" && s.round === "rampage")
    return (
      <div className={side}>
        <div>
          <h1 className="text-6xl font-bold tabular-nums">{s.score} points</h1>
          <p className="mt-3 text-lg">
            {s.score > before && before > 0
              ? `A new record. The old one was ${before}.`
              : `Your best: ${best}.`}{" "}
            Longest chain: ×{s.chainBest}.
          </p>
        </div>
        <div className="flex gap-3">
          {rampage("Three more minutes", button)}
          <button className={second} data-tn-interactive onClick={() => go("start")} type="button">
            Back to the list
          </button>
        </div>
      </div>
    );
  if (s.phase === "ending")
    return (
      <div className={side}>
        <h1 className="text-5xl font-bold">Singapore is awake</h1>
        <p className="text-lg">
          Every job on your list is done. {s.score} points, {Math.floor(s.minutes)} min{" "}
          {Math.round((s.minutes % 1) * 60)} s, and nobody will ever sleep in again.
        </p>
        <div className="flex gap-3">
          <button className={button} data-tn-interactive onClick={() => go("start")} type="button">
            Keep annoying people
          </button>
          {rampage("Three-minute rampage", second)}
        </div>
      </div>
    );
  return (
    <div className={side}>
      <div>
        <h1 className="text-6xl font-bold">Uwu Bird</h1>
        <p className="mt-3 text-lg">
          It is 6.50 am in Singapore. You are a koel, and far too many people are still asleep, in
          love, or enjoying the quiet.
        </p>
      </div>
      <Keys />
      <div>
        <div className="flex gap-3">
          <button className={button} data-tn-interactive onClick={() => go("start")} type="button">
            Wake them up
          </button>
          {rampage("Three-minute rampage", second)}
        </div>
        {best > 0 ? <p className="mt-3 text-base">Best rampage: {best} points</p> : null}
      </div>
      <p className="text-sm">Map data © OpenStreetMap contributors, openstreetmap.org/copyright</p>
    </div>
  );
}
