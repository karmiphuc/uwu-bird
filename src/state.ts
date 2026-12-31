import type { IInputBindingDescription } from "@threenative/core";
import type { Stats } from "./sim/log.js";

export type Phase = "title" | "play" | "ending";
/** The to-do list in one's own time, or three minutes for as many points as possible. */
export type Round = "list" | "rampage";
export interface ITask {
  id: string;
  text: string;
  /** How far along, and what it takes. */
  have: number;
  need: number;
  done: boolean;
}
/** One line of news in the corner: points, or what somebody shouted. */
export interface INews {
  id: number;
  text: string;
  points: number;
  tone: "good" | "joke" | "bad";
}
/** Something to be proud of: a sticker, a new rank or a finished job, one at a time in the middle. */
export interface IMoment {
  id: number;
  kind: "sticker" | "rank" | "job";
  /** The sticker's name in the log. */
  sticker: string;
  title: string;
  text: string;
}
/** Words over somebody's head, in screen fractions. */
export interface IBubble {
  id: string;
  text: string;
  x: number;
  y: number;
  size: number;
  angry: boolean;
}
/** Everything the interface shows. The game writes it, React and the tests read it. */
export type GameState = {
  phase: Phase;
  round: Round;
  /** Seconds left of a rampage. */
  timeLeft: number;
  paused: boolean;
  loaded: boolean;
  score: number;
  /** Different pranks in the running chain, and how much of its time is left, 0..1. */
  chain: number;
  chainLeft: number;
  chainBest: number;
  feathers: number;
  /** 0..100: how much of Singapore is up. */
  awake: number;
  tasks: ITask[];
  news: INews[];
  bubbles: IBubble[];
  moment: IMoment | null;
  /** All that was ever done, for ranks and stickers. */
  stats: Stats;
  /** Log and list as text for the interface to keep, and what it kept from the last visit. */
  save: string;
  restored: string;
  /** A lesson that fits the moment, gone once learnt. */
  hint: string;
  /** What E, F would do right now. */
  prompt: string;
  /** Where the nearest hunting crow is, radians from the view, right positive; -9 without one. */
  threat: number;
  /** He is on his way in right now. */
  threatHot: boolean;
  /** Where in the picture the perch is that E would take, 0..1; -1 without one. */
  perchX: number;
  perchY: number;
  /** Song: step sung, 0..1 place in the beat, and the last mark. */
  songStep: number;
  songPhase: number;
  songMark: "" | "good" | "perfect" | "crack" | "full";
  /** Nearest target's meter (sleep, romance, patience), -1 when none. */
  meterName: string;
  meter: number;
  meterHot: boolean;
  /** Over the target's head, 0..1; -1 out of sight. */
  meterX: number;
  meterY: number;
  carrying: string;
  place: string;
  lookouts: number;
  /** Minutes flown since the start. */
  minutes: number;
  mode: "fly" | "perch" | "walk" | "tumble";
  speed: number;
  height: number;
  x: number;
  y: number;
  z: number;
  distance: number;
  /** Where the next open task is: signed angle from the view, metres. */
  guideAngle: number;
  guideDistance: number;
  /** Set when the way there is mostly up or down. */
  guideSide: "" | "above" | "below";
  guideName: string;
  /** Its place in the picture, 0..1; at the edge when it is out of sight. */
  guideX: number;
  guideY: number;
  guideEdge: boolean;
  /** The job it belongs to. */
  guideJob: string;
  /** The whole to-do list is open. */
  listed: boolean;
  captured: boolean;
  clock: string;
  muted: boolean;
  /** The player's system asks for less motion: no swoops of the lens, no slow motion. */
  calm: boolean;
  controls: IInputBindingDescription[];
};
export const INITIAL_STATE: GameState = {
  phase: "title",
  round: "list",
  timeLeft: 0,
  paused: false,
  loaded: false,
  score: 0,
  chain: 0,
  chainLeft: 0,
  chainBest: 0,
  feathers: 5,
  awake: 0,
  tasks: [],
  news: [],
  bubbles: [],
  moment: null,
  stats: {},
  save: "",
  restored: "",
  hint: "",
  prompt: "",
  threat: -9,
  threatHot: false,
  perchX: -1,
  perchY: -1,
  songStep: 0,
  songPhase: 0,
  songMark: "",
  meterName: "",
  meter: -1,
  meterHot: false,
  meterX: -1,
  meterY: -1,
  carrying: "",
  place: "",
  lookouts: 0,
  minutes: 0,
  mode: "perch",
  speed: 0,
  height: 0,
  x: 0,
  y: 0,
  z: 0,
  distance: 0,
  guideAngle: 0,
  guideDistance: -1,
  guideSide: "",
  guideName: "",
  guideX: 0,
  guideY: 0,
  guideEdge: false,
  guideJob: "",
  listed: false,
  captured: false,
  clock: "5:58",
  muted: false,
  calm: false,
  controls: [],
};
