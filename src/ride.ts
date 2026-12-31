/** Riding: a sheep that jumped onto another sheep's back follows it until the ride is over. */
import type { Game } from "./game.js";
import type { Sheep } from "./sheep.js";

export const RIDE_HEIGHT = 26; // px: feet of the rider above the carrier's feet
const HOP_OFF_VY = -200; // px/s, upwards
const HOP_OFF_VX = 120; // px/s, sideways

/** Sheep that can carry a rider: standing or sitting, not falling, dragged, climbing or riding. */
const carriable = (s: Sheep): boolean => !["fall", "drag", "climb", "ride", "bath", "shock", "scrape", "slip"].includes(s.action);

/** Moves riders with their carriers. A rider hops off when the carrier is gone or the ride is over. */
export function carry(flock: Game[], dt: number): Game[] {
  return flock.map((game) => {
    const s = game.sheep;
    if (s.action !== "ride" || game.ride === undefined) return game;
    const carrier = flock[game.ride]?.sheep;
    const timer = s.timer - dt;
    if (carrier && carriable(carrier) && timer > 0) {
      return { ...game, sheep: { ...s, x: carrier.x, y: carrier.y - RIDE_HEIGHT, dir: carrier.dir, timer } };
    }
    // Hop off like a poke: a small lift that ignores the edge it just left
    return {
      ...game,
      ride: undefined,
      sheep: { ...s, action: "fall", timer: 0, vy: HOP_OFF_VY, vx: s.dir * HOP_OFF_VX, y: s.y - 2, skip: s.y },
    };
  });
}
