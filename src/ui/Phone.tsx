import { useState } from "react";
import { DARE } from "./Log.js";

const button =
  "rounded-full px-6 py-3 text-base font-extrabold focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-white";

/** What somebody sees who opens a friend's link on a phone: he is steered with a mouse and keys. */
export function Phone({ onPlay }: { onPlay: () => void }) {
  const [said, setSaid] = useState("");
  const send = async (): Promise<void> => {
    const url = location.href;
    try {
      if (navigator.share !== undefined) await navigator.share({ title: "Uwu Bird", url });
      else {
        await navigator.clipboard.writeText(url);
        setSaid("Link copied.");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setSaid(url);
    }
  };
  return (
    <main className="flex h-full flex-col items-start gap-5 overflow-y-auto bg-night p-6 font-sans text-white">
      <h1 className="text-6xl font-black leading-none tracking-tight">Uwu Bird</h1>
      {/* biome-ignore lint/a11y/useMediaCaption: nobody speaks; the titles are in the picture. */}
      <video
        aria-label="Trailer: a koel wakes up Marina Bay"
        className="aspect-video w-full max-w-3xl shrink-0 rounded-xl bg-black"
        controls
        playsInline
        poster="./trailer.jpg"
        preload="none"
        src="./trailer.mp4"
      />
      <p className="max-w-xl text-lg font-semibold leading-snug">
        {DARE > 0 ? `Your friend has ${DARE} points and dares you to beat them. ` : ""}
        You need a computer with a mouse and a keyboard to fly him. Send yourself the link and open
        it there in Chrome or Edge.
      </p>
      <div className="flex flex-wrap gap-3">
        <button className={`${button} bg-eye`} onClick={() => void send()} type="button">
          Send the link
        </button>
        <button className={`${button} bg-white/15`} onClick={onPlay} type="button">
          I have a mouse and keys
        </button>
      </div>
      <p className="text-base font-semibold" role="status">
        {said}
      </p>
    </main>
  );
}
