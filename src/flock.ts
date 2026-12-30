/** Sheep bump into each other: a walker that meets a sheep standing on the same floor stops and greets it. */
import type { Game } from "./game.js";
import { SIZE, type Sheep } from "./sheep.js";

export const GREET_TIME = 1.5; // s the walker stands still
const SAME_FLOOR = 4; // px: feet this close in height share a floor
const MEET = SIZE * 0.7; // px: closer than this counts as a meeting

const standing = (s: Sheep): boolean => s.action !== "fall" && s.action !== "drag" && s.action !== "climb";

/** Stops walkers that head into a standing sheep and keeps them from overlapping. */
export function greet(flock: Game[]): Game[] {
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
      const sheep: Sheep = { ...walker, dir, action: "idle", timer: GREET_TIME, x: other.x - dir * MEET };
      result[i] = { ...result[i], sheep };
    }
  }
  return result;
}
