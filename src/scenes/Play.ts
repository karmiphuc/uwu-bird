import { Scene } from "@threenative/core";
import type { IPhysicsContext } from "@threenative/physics";
import { type GameState, INITIAL_STATE } from "../state.js";
export class Play extends Scene<GameState, IPhysicsContext> { static override readonly initialState: GameState = INITIAL_STATE; }
