// The bird log: rank, stickers, the moment one is earned, and the card a player can send to a friend.
import { debugValue } from "@threenative/core";
import { useUiIntent } from "@threenative/ui";
import { useEffect, useState } from "react";
import { rankOf, STICKERS, type Stats } from "../sim/log.js";
import type { GameState } from "../state.js";
import { ink, Medal, SIGNS } from "./marks.js";

const KEPT = "uwu-bird.log";
/** Keeps the log on this computer, and gives the game the one from the last visit. */
export function useKeptLog(s: GameState | undefined): void {
  const send = useUiIntent();
  const loaded = s?.loaded === true;
  const save = s?.save ?? "";
  useEffect(() => {
    if (!loaded) return;
    let old = "";
    try {
      old = localStorage.getItem(KEPT) ?? "";
    } catch {
      // A browser that keeps nothing: every visit starts anew.
    }
    if (old !== "") send("restore", old);
  }, [loaded, send]);
  useEffect(() => {
    if (save === "") return;
    try {
      localStorage.setItem(KEPT, save);
    } catch {
      // Nothing to be done, and nothing is lost but the next visit.
    }
  }, [save]);
}
/** A friend's score from the address: ?beat=12340. Only a number gets through. */
export const DARE = Number(/^\d{1,7}$/.exec(debugValue("beat") ?? "")?.[0] ?? 0);

const share = (stats: Stats, s: (typeof STICKERS)[number]): number =>
  Math.min(1, (stats[s.stat] ?? 0) / s.need);
const count = (n: number): string => (n < 100 && n % 1 > 0 ? n.toFixed(1) : `${Math.floor(n)}`);

/** Rank and the way to the next one. */
export function Rank({ points, className = "w-44" }: { points: number; className?: string }) {
  const { name, next, share: part } = rankOf(points);
  return (
    <div className={className}>
      <div className="truncate text-sm font-bold text-dawn">{name}</div>
      <div
        aria-label={next === undefined ? name : `${next[0] - points} points to ${next[1]}`}
        className="mt-1 h-1.5 overflow-hidden rounded bg-black/50"
        role="img"
      >
        <i
          className="block h-full rounded bg-dawn transition-[width] duration-500"
          style={{ width: `${part * 100}%` }}
        />
      </div>
    </div>
  );
}
/** All stickers. Pointing at one tells what it takes. */
export function Stickers({ stats }: { stats: Stats }) {
  const [at, setAt] = useState(
    () => STICKERS.find((s) => share(stats, s) < 1)?.id ?? STICKERS[0]?.id,
  );
  const s = STICKERS.find((other) => other.id === at);
  const have = STICKERS.filter((other) => share(stats, other) >= 1).length;
  return (
    <section className="w-84">
      <h2 className="flex items-baseline justify-between text-lg font-bold">
        Bird log
        <span className="text-sm tabular-nums">
          {have} of {STICKERS.length} stickers
        </span>
      </h2>
      <Rank className="mb-4 mt-1 w-full" points={stats.points ?? 0} />
      <div className="grid grid-cols-6 gap-2">
        {STICKERS.map((other) => (
          <button
            aria-label={`${other.name}: ${other.how}`}
            className="pointer-events-auto rounded-full transition-transform hover:scale-115 focus-visible:outline-3 focus-visible:outline-white"
            data-tn-interactive
            key={other.id}
            onClick={() => setAt(other.id)}
            onFocus={() => setAt(other.id)}
            onMouseEnter={() => setAt(other.id)}
            type="button"
          >
            <Medal className="size-full" id={other.id} share={share(stats, other)} />
          </button>
        ))}
      </div>
      {s === undefined ? null : (
        <p className="mt-3 h-10 text-sm font-semibold leading-snug">
          <b className="text-dawn">{s.name}.</b> {s.how}
          {share(stats, s) >= 1
            ? ", done."
            : s.need > 1
              ? `, ${count(stats[s.stat] ?? 0)} of ${s.need}.`
              : "."}
        </p>
      )}
    </section>
  );
}

const RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
/** The big moment: a medal springs up over rays of light. */
export function Moment({ s }: { s: GameState }) {
  const m = s.moment;
  const id = m?.id;
  useEffect(() => {
    if (id !== undefined) snap();
  }, [id]);
  if (m === null) return null;
  return (
    <div
      className="absolute left-1/2 top-[13%] flex -translate-x-1/2 flex-col items-center text-center"
      key={m.id}
      role="status"
    >
      {m.kind === "job" ? null : (
        <div className="relative animate-land">
          <svg
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 animate-shine"
            viewBox="-50 -50 100 100"
          >
            {RAYS.map((a) => (
              <path d="M-3 -20 L0 -48 L3 -20 Z" fill="#ffc65c" key={a} transform={`rotate(${a})`} />
            ))}
          </svg>
          <Medal
            className="relative size-28 drop-shadow-[0_3px_10px_#0009]"
            id={m.kind === "rank" ? "uwu" : m.sticker}
            share={1}
          />
        </div>
      )}
      <div className="mt-2 animate-land text-4xl font-black leading-tight">{m.title}</div>
      <div className="animate-land text-lg font-bold">
        {m.kind === "sticker" ? `New sticker: ${m.text}` : m.text}
      </div>
    </div>
  );
}

const W = 1200;
const H = 630;
/** The picture for the card: the last proud moment, else what was seen when a menu opened. */
let photo: HTMLCanvasElement | undefined;
/** Copies the game's picture within the frame that drew it. Some browsers give out an empty one: not kept. */
function snap(): void {
  requestAnimationFrame(() => {
    const canvas = document.querySelector("canvas");
    const copy = document.createElement("canvas");
    Object.assign(copy, { height: H, width: W });
    const g = copy.getContext("2d", { willReadFrequently: true });
    if (canvas === null || g === null || canvas.width === 0) return;
    const k = Math.max(W / canvas.width, H / canvas.height);
    const [w, h] = [canvas.width * k, canvas.height * k];
    g.drawImage(canvas, (W - w) / 2, (H - h) / 2, w, h);
    if ((g.getImageData(W / 2, H / 2, 1, 1).data[3] ?? 0) > 0) photo = copy;
  });
}
/** Draws the card: his picture, his rank, his points and his stickers. */
function draw(stats: Stats, score: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { height: H, width: W });
  const g = canvas.getContext("2d");
  if (g === null) return canvas;
  const dawn = g.createLinearGradient(0, 0, 0, H);
  dawn.addColorStop(0, "#22384f");
  dawn.addColorStop(0.7, "#d98f56");
  dawn.addColorStop(1, "#ffc65c");
  g.fillStyle = dawn;
  g.fillRect(0, 0, W, H);
  if (photo !== undefined) g.drawImage(photo, 0, 0);
  const dark = g.createLinearGradient(0, 0, W * 0.8, 0);
  dark.addColorStop(0, "rgb(7 9 12 / .9)");
  dark.addColorStop(1, "rgb(7 9 12 / 0)");
  g.fillStyle = dark;
  g.fillRect(0, 0, W, H);
  const say = (text: string, size: number, y: number, colour = "#fff", weight = 900): void => {
    g.font = `${weight} ${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    g.fillStyle = colour;
    g.fillText(text, 60, y, 780);
  };
  say("Uwu Bird", 54, 104);
  say(score.toLocaleString("en"), 150, 292);
  say("points of nuisance over Marina Bay", 32, 340, "#fff", 700);
  say(rankOf(stats.points ?? 0).name, 46, 420, "#ffc65c");
  const got = STICKERS.filter((s) => share(stats, s) >= 1);
  got.slice(0, 11).forEach((s, i) => {
    g.save();
    g.translate(60 + i * 72, 462);
    g.scale(1.3, 1.3);
    g.beginPath();
    g.arc(24, 24, 22, 0, Math.PI * 2);
    g.fillStyle = "#ffc65c";
    g.fill();
    g.translate(12, 12);
    g.fillStyle = "#2b1600";
    g.fill(new Path2D(SIGNS[s.id] ?? ""));
    g.restore();
  });
  say(
    `${got.length} of ${STICKERS.length} stickers. Can you wake more people?`,
    28,
    580,
    "#fff",
    700,
  );
  return canvas;
}

/** Sends the card by whatever the system offers; else saves the picture and copies the words. */
export function Share({ s, score, look }: { s: GameState; score: number; look: string }) {
  const [done, setDone] = useState("");
  useEffect(() => {
    if (photo === undefined) snap();
  }, []);
  const send = async (): Promise<void> => {
    const link = new URL(".", location.href);
    if (score > 0) link.searchParams.set("beat", String(score));
    const text = `I am "${rankOf(s.stats.points ?? 0).name}" in Uwu Bird: ${score} points for annoying Marina Bay. Beat me!`;
    const card = draw(s.stats, score);
    const blob = await new Promise<Blob | null>((yes) => card.toBlob(yes, "image/png"));
    const files = blob === null ? [] : [new File([blob], "uwu-bird.png", { type: "image/png" })];
    try {
      if (files.length > 0 && navigator.canShare?.({ files }) === true) {
        await navigator.share({ files, text: `${text} ${link.href}` });
        return;
      }
    } catch (error) {
      // Closed without sending: nothing more to do.
      if (error instanceof DOMException && error.name === "AbortError") return;
    }
    const [file] = files;
    if (file !== undefined) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
    try {
      await navigator.clipboard.writeText(`${text} ${link.href}`);
      setDone("Picture saved, link copied. Paste it to a friend.");
    } catch {
      setDone(`Picture saved. Your link: ${link.href}`);
    }
  };
  return (
    <>
      <button className={look} data-tn-interactive onClick={() => void send()} type="button">
        Dare a friend
      </button>
      {done === "" ? null : (
        <p className={`max-w-96 text-base font-semibold ${ink}`} role="status">
          {done}
        </p>
      )}
    </>
  );
}
