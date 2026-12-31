/** Sheep bump into each other: a walker that meets a sheep standing on the same floor stops and greets it. */
import type { Game } from "./game.js";
import { SIZE, type Sheep } from "./sheep.js";
import { RIDE_HEIGHT } from "./ride.js";

export const GREET_TIME = 1.5; // s the walker stands still
const SAME_FLOOR = 4; // px: feet this close in height share a floor
const MEET = SIZE * 0.7; // px: closer than this counts as a meeting
export const RIDE_CHANCE = 0.15; // share of meetings where the walker jumps onto the other sheep's back
export const HOP_CHANCE = 0.5; // share of meetings where the walker leaps over instead
export const RIDE_TIME = 7; // s spent on the back before hopping off
const HOP_VY = -220; // px/s, upwards
const HOP_VX = 170; // px/s, long enough to land past the other sheep

const standing = (s: Sheep): boolean => s.action !== "fall" && s.action !== "drag" && s.action !== "climb" && s.action !== "ride";

/** Walkers that head into a standing sheep either greet it or leap over it. Never overlaps. */
export function greet(flock: Game[], random: () => number = Math.random): Game[] {
  const result = [...flock];
  for (let i = 0; i < result.length; i++) {
    for (let j = 0; j < result.length; j++) {
      if (i === j) continue;
      const walker = result[i].sheep;
      const other = result[j].sheep;
      if (walker.action !== "walk" || !standing(other) || Math.abs(walker.y - other.y) > SAME_FLOOR) continue;
      const gap = other.x - walker.x;
      if (Math.abs(gap) >= MEET) continue;
      const dir = gap > 0 ? 1 : -1;
      if (walker.dir !== dir) continue; // walking away, nothing to greet
      const roll = random();
      if (roll < RIDE_CHANCE && other.action !== "bath") {
        // Jump onto the other sheep's back and ride along
        const sheep: Sheep = { ...walker, dir, action: "ride", timer: RIDE_TIME, x: other.x, y: other.y - RIDE_HEIGHT };
        result[i] = { ...result[i], sheep, ride: j };
        continue;
      }
      const sheep: Sheep = roll < HOP_CHANCE
        // Leap over the other sheep, same lift as a finger poke, then land on the far side
        ? { ...walker, dir, action: "fall", timer: 0, y: walker.y - 2, vy: HOP_VY, vx: dir * HOP_VX, skip: walker.y }
        : { ...walker, dir, action: "idle", timer: GREET_TIME, x: other.x - dir * MEET };
      result[i] = { ...result[i], sheep };
    }
  }
  return result;
}
