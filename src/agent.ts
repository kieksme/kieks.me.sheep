/**
 * Commands aimed at one sheep, or at all of them with "all". Each command answers
 * `done` or `skipped` with a reason, so an agent knows what happened.
 */
import { appendSheep, MAX_SHEEP, parseLook, removeAt, type Brain } from "./brain.js";
import { act, newLook, poke, type Game } from "./game.js";
import { isStatus, SAY_TIME, validName, validText } from "./roster.js";
import type { Rect } from "./sheep.js";

export type Skip = "not-found" | "busy" | "invalid" | "flock-full" | "last-sheep";
export type Result = { status: "done"; id?: string } | { status: "skipped"; reason: Skip };
export interface Outcome { brain: Brain; result: Result }
export type MenuAction = "eat" | "sleep" | "bath" | "fart" | "poop";

const skipped = (brain: Brain, reason: Skip): Outcome => ({ brain, result: { status: "skipped", reason } });
const done = (brain: Brain, id?: string): Outcome => ({ brain, result: { status: "done", id } });

/** Indices a command applies to: one sheep, or every sheep for "all". Empty when the ID is unknown. */
function targets(brain: Brain, id: string): number[] {
  if (id === "all") return brain.flock.map((_, i) => i);
  const index = brain.roster.findIndex((entry) => entry.id === id);
  return index < 0 ? [] : [index];
}

/** Applies `change` to each target. Skipped as busy when no sheep accepted the change. */
function each(brain: Brain, id: string, change: (game: Game) => Game): Outcome {
  const indices = targets(brain, id);
  if (!indices.length) return skipped(brain, "not-found");
  let next = brain;
  let accepted = false;
  for (const i of indices) {
    const game = next.flock[i];
    const updated = change(game);
    if (updated === game) continue;
    accepted = true;
    next = { ...next, flock: next.flock.map((g, k) => (k === i ? updated : g)) };
  }
  return accepted ? done(next) : skipped(brain, "busy");
}

export function sheepAct(brain: Brain, id: string, action: MenuAction): Outcome {
  return each(brain, id, (game) => act(game, action));
}

export function sheepPoke(brain: Brain, id: string, random: () => number = Math.random): Outcome {
  return each(brain, id, (game) => poke(game, random));
}

export function sheepLook(brain: Brain, id: string, name: string): Outcome {
  const look = parseLook(name);
  if (!look) return skipped(brain, "invalid");
  return each(brain, id, (game) => ({ ...game, look: { ...game.look, ...look } }));
}

export function sheepSay(brain: Brain, id: string, text: string): Outcome {
  if (!validText(text)) return skipped(brain, "invalid");
  const indices = targets(brain, id);
  if (!indices.length) return skipped(brain, "not-found");
  const roster = brain.roster.map((entry, i) => (indices.includes(i) ? { ...entry, say: { text, left: SAY_TIME } } : entry));
  return done({ ...brain, roster });
}

export function sheepStatus(brain: Brain, id: string, status: string): Outcome {
  if (!isStatus(status)) return skipped(brain, "invalid");
  const indices = targets(brain, id);
  if (!indices.length) return skipped(brain, "not-found");
  const roster = brain.roster.map((entry, i) => (indices.includes(i) ? { ...entry, status } : entry));
  return done({ ...brain, roster });
}

/** Adds a named sheep. The name is checked first, then the flock limit. */
export function sheepAdd(brain: Brain, name: string, screen: Rect, random: () => number = Math.random): Outcome {
  if (!validName(name)) return skipped(brain, "invalid");
  if (brain.flock.length >= MAX_SHEEP) return skipped(brain, "flock-full");
  const added = appendSheep(brain, screen, random, newLook(random, brain.look));
  const last = added.roster.length - 1;
  const roster = added.roster.map((entry, i) => (i === last ? { ...entry, name } : entry));
  return done({ ...added, roster }, added.roster[last].id);
}

export function sheepRemove(brain: Brain, id: string): Outcome {
  const indices = targets(brain, id);
  if (!indices.length) return skipped(brain, "not-found");
  // The flock keeps at least one sheep, as the tray menu does
  if (brain.flock.length <= 1) return skipped(brain, "last-sheep");
  return done(removeAt(brain, indices[0]));
}
