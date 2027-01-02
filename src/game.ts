/** Game state: dragging, finger pokes, droppings. Free of Tauri, so it is testable. */
import { floorAt, SIZE, step, stepDropping, type Action, type Dropping, type Rect, type Sheep, type World } from "./sheep.js";

export interface Point { x: number; y: number }
export interface Finger { t: number; dir: 1 | -1; x: number; y: number }
export type Animal = "sheep" | "duck";
export interface Look { wool: string; scale: number; animal: Animal }
export const DEFAULT_LOOK: Look = { wool: "#f4f1ea", scale: 1, animal: "sheep" };
export const BLACK_SHEEP_CHANCE = 0.05; // share of added sheep that come out black
export const BLACK_WOOL = "#2b2b30";

/** Look for a sheep that joins the flock: rarely black, otherwise the base look the user chose. */
export function newLook(random: () => number = Math.random, base: Look = DEFAULT_LOOK): Look {
  return random() < BLACK_SHEEP_CHANCE ? { ...base, wool: BLACK_WOOL } : base;
}

export interface Game {
  sheep: Sheep;
  droppings: Dropping[];
  finger: Finger | null;
  nextPoke: number;
  grab: Point | null; // offset cursor → sheep when grabbed
  look: Look;
  landing: number; // s left of the landing squash, 0 = none
  ride?: number; // index of the sheep this one rides on while in "ride"
}

export const POKE_CONTACT = 0.6; // s until contact
export const POKE_END = 1.2;
const DROPPING_LIFE = 20;

const pokeDelay = (random: () => number): number => 40 + random() * 80;

export function createGame(screen: Rect, random: () => number = Math.random, look: Look = DEFAULT_LOOK): Game {
  return {
    sheep: { x: screen.x + screen.width / 2, y: screen.y + 100, dir: 1, action: "fall", timer: 0, vy: 0 },
    droppings: [],
    finger: null,
    nextPoke: pokeDelay(random),
    grab: null,
    look,
    landing: 0,
  };
}

export const LANDING_TIME = 0.25; // s of squash after touching down

/** Starts the landing squash when a falling sheep touches down, and counts it down. */
export function land(prev: Game | undefined, next: Game, dt: number): Game {
  const touchedDown = prev?.sheep.action === "fall" && next.sheep.action !== "fall" && next.sheep.action !== "drag";
  const landing = touchedDown ? LANDING_TIME : Math.max(0, next.landing - dt);
  return landing === next.landing ? next : { ...next, landing };
}

export function hitSheep(s: Sheep, p: Point): boolean {
  return p.x >= s.x && p.x <= s.x + SIZE && p.y >= s.y - SIZE && p.y <= s.y;
}

/** Bathing sheep sit still in the tub: no poking, no menu actions until the bath is over. */
export const BATH_TIME = 8; // s in the tub
const standing = (s: Sheep): boolean => !["fall", "drag", "climb", "bath", "shock", "scrape", "slip"].includes(s.action);

function withDropping(game: Game, sheep: Sheep): Dropping[] {
  if (sheep.action !== "poop" || game.sheep.action === "poop") return game.droppings;
  return [...game.droppings, { x: sheep.x + SIZE / 2 - sheep.dir * 26, y: sheep.y, vy: 0, age: 0 }];
}

export function grab(game: Game, cursor: Point): Game {
  if (!hitSheep(game.sheep, cursor)) return game;
  const { x, y } = game.sheep;
  return {
    ...game,
    finger: null,
    grab: { x: cursor.x - x, y: cursor.y - y },
    sheep: { ...game.sheep, action: "drag", vx: 0, vy: 0, skip: undefined, wall: undefined },
  };
}

export const MAX_THROW = 1600; // px/s, faster flicks are capped
const clampThrow = (v: number): number => Math.max(-MAX_THROW, Math.min(MAX_THROW, v));

/** Release: the sheep is thrown with the pointer velocity, then falls onto the next edge below. */
export function release(game: Game, screens: Rect[], velocity: Point = { x: 0, y: 0 }): Game {
  if (!game.grab) return game;
  const { x, y } = game.sheep;
  const distance = (s: Rect) =>
    Math.hypot(Math.max(s.x - x, 0, x - (s.x + s.width)), Math.max(s.y - y, 0, y - (s.y + s.height)));
  // Released outside all screens: bring it back to the nearest one
  const s = screens.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  const sheep: Sheep = {
    ...game.sheep,
    x: Math.max(s.x, Math.min(s.x + s.width - SIZE, x)),
    y: Math.max(s.y + SIZE, Math.min(s.y + s.height, y)),
    action: "fall",
    timer: 0,
    vx: clampThrow(velocity.x),
    vy: clampThrow(velocity.y),
  };
  return { ...game, sheep, grab: null };
}

/** Menu action, e.g. sleep. */
export function act(game: Game, action: Action): Game {
  if (!standing(game.sheep)) return game;
  const sheep: Sheep = { ...game.sheep, action, timer: action === "sleep" ? 8 : action === "bath" ? BATH_TIME : 3 };
  return { ...game, sheep, droppings: withDropping(game, sheep) };
}

export function poke(game: Game, random: () => number = Math.random): Game {
  if (!standing(game.sheep) || game.finger) return game;
  const { x, y } = game.sheep;
  return { ...game, finger: { t: 0, dir: random() < 0.5 ? 1 : -1, x, y }, nextPoke: pokeDelay(random) };
}

export function tick(game: Game, world: World, dt: number, cursor: Point, random: () => number = Math.random): Game {
  const droppings = game.droppings
    .map((d) => stepDropping(d, world, dt))
    .filter((d) => d.age <= DROPPING_LIFE);
  if (game.grab) {
    const sheep = { ...game.sheep, x: cursor.x - game.grab.x, y: cursor.y - game.grab.y };
    return { ...game, sheep, droppings };
  }
  const moved = step(game.sheep, world, dt, random);
  let next: Game = { ...game, sheep: moved, droppings: withDropping({ ...game, droppings }, moved) };

  if (next.finger) {
    const before = next.finger.t;
    const t = before + dt;
    let { sheep } = next;
    const follow = t < POKE_CONTACT ? { x: sheep.x, y: sheep.y } : {};
    if (before < POKE_CONTACT && t >= POKE_CONTACT && standing(sheep)) {
      sheep = { ...sheep, action: "fall", y: sheep.y - 2, vy: -180, vx: next.finger.dir * 140, skip: sheep.y };
    }
    next = { ...next, sheep, finger: t >= POKE_END ? null : { ...next.finger, ...follow, t } };
  } else {
    next = { ...next, nextPoke: next.nextPoke - dt };
    const { x, y } = next.sheep;
    // Only poke on its own while the sheep stands on a window
    if (next.nextPoke <= 0 && y < floorAt(x + SIZE / 2, y, world.screens, world.dock) - 1
      && standing(next.sheep)) next = poke(next, random);
  }
  return next;
}
