import { debugValue, defineGame, replay } from "@threenative/core";
import { playtest } from "@threenative/core/playtest";
import type { IPhysicsContext } from "@threenative/physics";
import { rapier } from "@threenative/physics";
import config from "../threenative.config.js";
import { observeQualityWindow } from "./render/postprocessing.js";
import { Aviary } from "./scenes/Aviary.js";
import { Play } from "./scenes/Play.js";
import { PeopleStage } from "./stage/people.js";
import { type GameState, INITIAL_STATE } from "./state.js";

// game.state is the single store: the fixed-step loop writes it, and React/playtests read it.
const game = defineGame<GameState, IPhysicsContext>({
  // The city comes merged by area already. The engine's own merging found nothing to add, but kept every
  // mesh on a list that is checked again in every pass: 2 to 3 ms of each picture.
  autoBatch: false,
  frameBudget: { onWindow: (window) => observeQualityWindow(window) },
  input: {
    // The four directions of `input.vector("move")`. Declared rather than inherited from the
    // default binding, so the axis every scene reads is visible where the game is defined.
    move: {
      down: ["ArrowDown", "KeyS"],
      left: ["ArrowLeft", "KeyA"],
      right: ["ArrowRight", "KeyD"],
      up: ["ArrowUp", "KeyW"],
    },
    look: { pointerRelative: true },
    flap: { buttons: [0], keys: ["Space"] },
    dive: { buttons: [7], keys: ["ShiftLeft", "ShiftRight"] },
    perch: { buttons: [2], keys: ["KeyE"] },
    call: { buttons: [1], keys: ["KeyC"], mouseButtons: [0] },
    poop: { buttons: [3], keys: ["KeyX"] },
    grab: { buttons: [5], keys: ["KeyF"] },
    mock: { buttons: [4], keys: ["KeyQ"] },
    home: { buttons: [8], keys: ["KeyR"] },
    list: { buttons: [9], keys: ["KeyT"] },
    job: { buttons: [10], keys: ["KeyG"] },
    peek: { buttons: [6], mouseButtons: [2] },
  },
  plugins: [rapier(), replay(), playtest()],
  display: config.display,
  renderer: config.renderer,
  scenes: { aviary: Aviary, people: PeopleStage, play: Play },
  seed: 90210,
  // main.html?scene=aviary or people opens a viewing room instead of the game.
  start: (["aviary", "people"] as const).find((name) => name === debugValue("scene")) ?? "play",
});

export default game;

/**
 * What the UI can ask the game to do.
 *
 * Intents are one-way and named by the game: the UI sends `restart`, `pause` or `resume` and the
 * game decides what each means. Nothing comes back this way — the UI reads the game's published
 * state instead, which keeps one source of truth on the side that owns the simulation.
 */
game.ui.onIntent((intent, payload) => {
  if (intent === "restore" && typeof payload === "string" && payload.length < 50000)
    game.state.set({ restored: payload });
  if (intent === "restart") {
    // A new morning in the same city: the scene sees the title and starts its rules afresh. Loading it again
    // took 15 seconds, and the third time the engine was out of memory.
    const { calm, controls, muted, stats } = game.state.getState();
    game.resume();
    game.state.set({ ...INITIAL_STATE, calm, controls, loaded: true, muted, stats });
  }
  if (intent === "calm") game.state.set({ calm: true });
  if (intent === "pause") game.pause();
  if (intent === "resume") game.resume();
  if (intent === "start") game.state.set({ phase: "play", round: "list" });
  if (intent === "rampage") game.state.set({ phase: "play", round: "rampage" });
  game.state.set({
    // `game.ui.connected` is true only once the UI announced itself, which is what tells an
    // overlay that never came up apart from a game whose HUD is simply empty.

    ...(intent === "pause" || intent === "resume" ? { paused: intent === "pause" } : {}),
  });
  game.state.flush();
});
