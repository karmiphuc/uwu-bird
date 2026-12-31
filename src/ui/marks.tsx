import type { ReactNode } from "react";

/** Letters that lie straight on the picture: a dark edge and a soft shade keep them readable on a white sky. */
export const ink = "[text-shadow:0_1px_2px_rgb(0_0_0/.9),0_0_14px_rgb(0_0_0/.65)]";

/** The koel himself, looking right. */
export function Bird({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 120 76">
      <circle cx="74" cy="42" fill="#ffc65c" r="33" />
      <path
        d="M2 71 C22 58 34 45 48 33 C58 22 68 10 82 7 C93 5 102 11 104 20 C103 34 96 47 82 55 C70 62 58 61 48 58 C34 61 20 68 2 71 Z"
        fill="#07090c"
      />
      <path d="M50 38 C60 33 74 36 80 45 C68 55 50 57 34 58 C40 52 44 45 50 38 Z" fill="#1c2733" />
      <path d="M101 14 C109 14 115 18 118 24 C112 24 106 24 102 25 Z" fill="#b9c98f" />
      <circle cx="93" cy="16.5" fill="#e8203c" r="4.2" />
      <circle cx="93.6" cy="16.2" fill="#150305" r="2" />
      <path d="M66 58 L64 74 M74 57 L74 74" stroke="#6c7480" strokeWidth="3" />
    </svg>
  );
}

export function Feather({ lost }: { lost: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="h-8 w-4 rotate-12 drop-shadow-[0_1px_2px_#000]"
      viewBox="0 0 14 28"
    >
      <path
        d="M9 1 C14 7 14 13 11 18 L12.5 17.5 C11 21 8.5 23 7 23.5 C5 22 3 20 2 16 L3.5 17 C1 11 4 4 9 1 Z"
        fill={lost ? "none" : "currentColor"}
        stroke="currentColor"
        strokeDasharray={lost ? "2 2" : undefined}
        strokeWidth="1"
      />
      <path
        d="M8.5 6 C7 12 6.8 18 6 27"
        stroke={lost ? "currentColor" : "#0b0d10"}
        strokeWidth="1"
      />
    </svg>
  );
}

/** What stands on each sticker, drawn in a box of 24. */
export const SIGNS: Readonly<Record<string, string>> = {
  awake:
    "M3 17h18v2H3zM12 6a7 7 0 0 1 7 9H5a7 7 0 0 1 7-9zM11 1h2v3h-2zM3 6l1.5-1.4 2 2L5 8zM21 6l-1.5-1.4-2 2L19 8z",
  bomb: "M12 2c1 3 4 4 3 6 3 0 4 3 2.5 5 2.5.5 3 5-.5 6H7c-3.5-1-3-5.5-.5-6C5 11 6 8 9 8c-1-3 2-3 3-6z",
  bridge: "M2 16h20v3H2zM2 15C5 7 19 7 22 15h-3C16 10 8 10 5 15z",
  chain: "M13 1 4 14h6l-2 9 11-14h-7z",
  choir: "M9 4l12-2v14a3 3 0 1 1-2-2.800V7l-8 1.400V18a3 3 0 1 1-2-2.800z",
  dive: "M11 2h2v11h5l-6 9-6-9h5z",
  egg: "M12 2c4 0 7 7 7 12a7 7 0 0 1-14 0C5 9 8 2 12 2z",
  fame: "M9 5l1.5-2h3L15 5h6v14H3V5zM12 8a4.2 4.2 0 1 0 0 8.400A4.2 4.2 0 0 0 12 8zm0 2a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.400z",
  first: "M12 3a6 6 0 0 1 6 6v5l2 3H4l2-3V9a6 6 0 0 1 6-6zM9.5 18.500h5a2.5 2.5 0 0 1-5 0z",
  heart:
    "M12 21C3 15 2 10 4 6.5 6 3.5 10 4 12 8l-2 3 3 2-2 3zM13 20l1-4-3-3 2.5-2L12.5 8C14 4 18 3.5 20 6.500c2 3.5 1 8.5-7 13.500z",
  rampage: "M12 1l3 7 7-2-3 6 4 5-7 0-1 6-4-5-6 4 1-7-6-2 6-4-3-6 6 3z",
  skim: "M2 18c3-3 5-3 7 0 2-3 5-3 7 0 2-3 4-3 6 0v3H2zM4 8c4 0 6 1 8 4 2-3 4-4 8-4-3 1-5 3-7 7h-2C9 11 7 9 4 8z",
  slipper:
    "M12 2c4 0 5 4 4.5 8l-.5 8a4 4 0 0 1-8 0l-.5-8C7 6 8 2 12 2zM12 6l-3 5h1.500L12 8.5 13.5 11H15z",
  thief: "M3 12a9 7 0 0 1 18 0zM2 13.500h20v2H2zM4 17h16l-1 4H5z",
  tour: "M12 2a10 10 0 1 1-10 10h3a7 7 0 1 0 7-7v3L7 4.5 12 1z",
  uwu: "M4 6h3v7a2 2 0 0 0 4 0V6h2v7a2 2 0 0 0 4 0V6h3v7a5 5 0 0 1-8 4 5 5 0 0 1-8-4z",
  views:
    "M12 5c5 0 8.5 4 10 7-1.5 3-5 7-10 7S3.5 15 2 12c1.5-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm0 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
  zen: "M12 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM10 9h4l4 6-2 1-2-2v2l7 3v2H3v-2l7-3v-2l-2 2-2-1z",
};
/** A sticker: gold once earned, before that a dark shape with a ring that fills up. */
export function Medal({
  id,
  share,
  className = "",
}: {
  id: string;
  share: number;
  className?: string;
}) {
  const got = share >= 1;
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 48 48">
      <circle cx="24" cy="24" fill={got ? "#ffc65c" : "rgb(7 9 12 / .6)"} r="22" />
      <circle
        cx="24"
        cy="24"
        fill="none"
        r="20"
        stroke={got ? "#8a4b00" : "rgb(255 255 255 / .25)"}
        strokeWidth={got ? 1.5 : 3}
      />
      {got ? null : (
        <circle
          cx="24"
          cy="24"
          fill="none"
          r="20"
          stroke="#ffc65c"
          strokeDasharray={`${125.7 * share} 125.7`}
          strokeWidth="3"
          transform="rotate(-90 24 24)"
        />
      )}
      <path
        d={SIGNS[id] ?? ""}
        fill={got ? "#2b1600" : "rgb(255 255 255 / .55)"}
        transform="translate(12 12)"
      />
    </svg>
  );
}

export function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-block min-w-[1.7em] rounded-[.35em] border-b-2 border-black/40 bg-white px-[.45em] text-center font-sans text-[.9em] font-bold text-night [text-shadow:none]">
      {children}
    </kbd>
  );
}
const KEYS = /\b(Space|Shift|Click|[ADEFGQRSTWX])\b/;
/** A sentence with its keys drawn as keys. */
export function Keyed({ text }: { text: string }) {
  return text
    .split(KEYS)
    .map((part, i) =>
      i % 2 === 1 ? <Key key={`${i}${part}`}>{part}</Key> : <span key={`${i}${part}`}>{part}</span>,
    );
}
