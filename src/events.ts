/**
 * Events from the simulation: compares two frames and reports what changed.
 * Sheep are matched by their stable ID, so a sheep that moves in the flock is not "new".
 */
import type { Brain } from "./brain.js";
import { GREET_TIME } from "./flock.js";
import type { Action } from "./sheep.js";

export type SimEvent =
  | { type: "sheep.added" | "sheep.removed" | "sheep.grabbed" | "sheep.thrown" | "sheep.landed" | "sheep.poked" | "sheep.greeted"; sheep: string }
  | { type: "sheep.action_changed"; sheep: string; from: Action; to: Action }
  | { type: "flower.eaten"; x: number; y: number }
  | { type: "ball.kicked" };

const flowerKey = (x: number, y: number): string => `${x}:${y}`;

export function diffEvents(prev: Brain, next: Brain): SimEvent[] {
  const events: SimEvent[] = [];
  const before = new Map(prev.roster.map((entry, i) => [entry.id, prev.flock[i]]));
  const after = new Map(next.roster.map((entry, i) => [entry.id, next.flock[i]]));

  for (const [id, game] of after) {
    const old = before.get(id);
    if (!old) {
      events.push({ type: "sheep.added", sheep: id });
      continue;
    }
    if (old.sheep.action !== game.sheep.action) {
      events.push({ type: "sheep.action_changed", sheep: id, from: old.sheep.action, to: game.sheep.action });
      // Greeting is a walk that stops with the greeting timer set
      if (old.sheep.action === "walk" && game.sheep.action === "idle" && game.sheep.timer === GREET_TIME) {
        events.push({ type: "sheep.greeted", sheep: id });
      }
    }
    if (!old.grab && game.grab) events.push({ type: "sheep.grabbed", sheep: id });
    if (old.grab && !game.grab) events.push({ type: "sheep.thrown", sheep: id });
    // A landing starts the squash timer from zero
    if (old.landing === 0 && game.landing > 0) events.push({ type: "sheep.landed", sheep: id });
    if (!old.finger && game.finger) events.push({ type: "sheep.poked", sheep: id });
  }
  for (const id of before.keys()) {
    if (!after.has(id)) events.push({ type: "sheep.removed", sheep: id });
  }

  const grown = new Set(next.flowers.map((f) => flowerKey(f.x, f.y)));
  for (const flower of prev.flowers) {
    if (!grown.has(flowerKey(flower.x, flower.y))) events.push({ type: "flower.eaten", x: flower.x, y: flower.y });
  }

  // A kick restarts the cooldown, so its counter rises; switching the ball on does not count
  if (prev.ball && next.ball && next.ball.cool > prev.ball.cool) events.push({ type: "ball.kicked" });
  return events;
}
