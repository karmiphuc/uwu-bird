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
