/** Flowers grow on the Dock's top edge. Sheep standing next to one eat it. */
import type { Game } from "./game.js";
import type { Rect, Sheep } from "./sheep.js";

export interface Flower { x: number; y: number }

export const MAX_FLOWERS = 6;
export const GROW_PER_SECOND = 1 / 8; // on average one new flower every 8 s
export const EAT_RANGE = 24; // px from the flower's stem
export const EAT_TIME = 2; // s of chewing

/** Maybe grows one flower on the top edge of the Dock. Stateless: the chance is per frame. */
export function grow(flowers: Flower[], dock: Rect | null | undefined, dt: number, random: () => number): Flower[] {
  if (!dock || flowers.length >= MAX_FLOWERS || random() >= GROW_PER_SECOND * dt) return flowers;
  const x = dock.x + random() * dock.width;
  return [...flowers, { x, y: dock.y }];
}

const standing = (s: Sheep): boolean => s.action === "walk" || s.action === "idle";

/** A standing sheep close to a flower eats it. Each flower is eaten by one sheep at most. */
export function munch(flock: Game[], flowers: Flower[]): { flock: Game[]; flowers: Flower[] } {
  const eaten = new Set<number>();
  const next = flock.map((game) => {
    if (!standing(game.sheep)) return game;
    const index = flowers.findIndex(
      (f, i) => !eaten.has(i) && Math.abs(f.x - (game.sheep.x + 32)) < EAT_RANGE && Math.abs(f.y - game.sheep.y) < 4,
    );
    if (index < 0) return game;
    eaten.add(index);
    return { ...game, sheep: { ...game.sheep, action: "eat" as const, timer: EAT_TIME } };
  });
  return { flock: next, flowers: flowers.filter((_, i) => !eaten.has(i)) };
}
