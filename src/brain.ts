/** Connects messages from the Rust backend to the flock. Runs only in the first overlay. */
import { dockRect, parseDock, type DockSettings } from "./dock.js";
import { act, createGame, DEFAULT_LOOK, grab, hitSheep, land, newLook, poke, release, tick, type Game, type Look, type Point } from "./game.js";
import { SIZE, type Action, type Rect, type World } from "./sheep.js";
import { greet } from "./flock.js";
import { carry } from "./ride.js";
import { kickBall, spawnBall, stepBall, type Ball } from "./ball.js";
import { grow, munch, type Flower } from "./flowers.js";
import { toPlatforms, toWalls, type Bounds } from "./windows.js";
import { newEntry, tickSay, type Entry } from "./roster.js";

/** Upper limit for the number of sheep in the flock. */
export const MAX_SHEEP = 10;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const MIN_SCALE = 0.5;
const MAX_SCALE = 2;

/** Work area of a monitor; `css` = CSS pixels per desktop unit in its overlay. */
export interface Screen extends Rect { css: number }
export interface WorldUpdate { screens: Screen[]; windows: Bounds[]; dock: [string, string, string] | null }
export interface Frame { cursor: Point; world: WorldUpdate | null }
export interface Brain {
  flock: Game[];
  roster: Entry[]; // same length and order as the flock: stable ID, name, status, speech
  serial: number; // last sheep number handed out, so IDs are never reused
  held: number | null; // index of the sheep being dragged
  screens: Screen[];
  world: World;
  dock: DockSettings | null;
  cursor: Point;
  velocity: Point; // smoothed pointer velocity in px/s, used for throws
  flowers: Flower[];
  ball: Ball | null; // the football, when it is switched on
  look: Look; // look for sheep that join later, set by the settings
}

export const createBrain = (): Brain => ({
  flock: [], roster: [], serial: 0, held: null, screens: [], world: { screens: [], platforms: [] }, dock: null, cursor: { x: 0, y: 0 },
  velocity: { x: 0, y: 0 },
  flowers: [],
  ball: null,
  look: DEFAULT_LOOK,
});

/** Adds a sheep at the end of the flock and gives it the next stable ID. */
export function appendSheep(brain: Brain, screen: Rect, random: () => number = Math.random, look: Look = DEFAULT_LOOK): Brain {
  const serial = brain.serial + 1;
  return {
    ...brain,
    flock: [...brain.flock, createGame(screen, random, look)],
    roster: [...brain.roster, newEntry(serial)],
    serial,
  };
}

/**
 * Removes the sheep at `index`. A rider on it falls off, and riders on sheep after it
 * point one index lower. The held index moves the same way.
 */
export function removeAt(brain: Brain, index: number): Brain {
  const { held } = brain;
  const flock = brain.flock
    .map((game) => {
      if (game.ride === undefined) return game;
      if (game.ride === index) {
        return { ...game, ride: undefined, sheep: { ...game.sheep, action: "fall" as const, timer: 0, vx: 0, vy: 0, skip: undefined } };
      }
      return game.ride > index ? { ...game, ride: game.ride - 1 } : game;
    })
    .filter((_, i) => i !== index);
  let nextHeld = held;
  if (held === index) nextHeld = null;
  else if (held !== null && held > index) nextHeld = held - 1;
  return { ...brain, flock, roster: brain.roster.filter((_, i) => i !== index), held: nextHeld };
}

const SMOOTHING = 0.5; // weight of the newest sample

export function frame(brain: Brain, data: Frame, dt: number, random: () => number = Math.random): Brain {
  let { flock, screens, world, dock, roster, serial } = brain;
  if (data.world) {
    screens = data.world.screens;
    world = { ...world, screens, platforms: toPlatforms(data.world.windows), walls: toWalls(data.world.windows) };
    dock = data.world.dock ? parseDock(...data.world.dock) : null;
  }
  // Know the world before simulating, otherwise the sheep falls past windows at startup
  if (!screens.length) return { ...brain, cursor: data.cursor };
  world = { ...world, dock: dockRect(world.dock ?? null, data.cursor, screens, dock) };
  if (!flock.length) {
    ({ flock, roster, serial } = appendSheep({ ...brain, flock, roster, serial }, screens[0], random, brain.look));
  }
  // Riders follow their carriers instead of walking on their own
  const previous = flock;
  const riding = carry(previous, dt);
  flock = greet(
    riding.map((game, i) => (game.sheep.action === "ride" ? game : land(previous[i], tick(game, world, dt, data.cursor, random), dt))),
    random,
  );
  const raw = dt > 0
    ? { x: (data.cursor.x - brain.cursor.x) / dt, y: (data.cursor.y - brain.cursor.y) / dt }
    : brain.velocity;
  const velocity = {
    x: brain.velocity.x * (1 - SMOOTHING) + raw.x * SMOOTHING,
    y: brain.velocity.y * (1 - SMOOTHING) + raw.y * SMOOTHING,
  };
  // Flowers grow on the Dock and get eaten by sheep that stand next to them
  const grown = grow(brain.flowers, world.dock, dt, random);
  const munched = munch(flock, grown);
  flock = munched.flock;
  // The ball rolls on the same floors as the sheep and gets kicked by walkers
  const ball = brain.ball ? kickBall(flock, stepBall(brain.ball, world, dt)) : null;
  roster = tickSay(roster, dt);
  return { ...brain, flock, roster, serial, screens, world, dock, cursor: data.cursor, velocity, flowers: munched.flowers, ball };
}

/** Index of the overlay that should accept clicks right now; otherwise all pass through. */
export function interactiveOverlay({ flock, cursor, screens }: Brain): number | null {
  if (!flock.some((game) => hitSheep(game.sheep, cursor))) return null;
  const index = screens.findIndex(
    (s) => cursor.x >= s.x && cursor.x < s.x + s.width && cursor.y >= s.y && cursor.y <= s.y + s.height,
  );
  return index < 0 ? null : index;
}

/** Parses effect commands such as `wool:#f7b6cf` or `scale:1.5`. Invalid values give null. */
export function parseLook(name: string): Partial<Look> | null {
  if (name.startsWith("wool:")) {
    const wool = name.slice("wool:".length);
    return HEX_COLOR.test(wool) ? { wool } : null;
  }
  if (name.startsWith("animal:")) {
    const animal = name.slice("animal:".length);
    return animal === "sheep" || animal === "duck" ? { animal } : null;
  }
  if (name.startsWith("scale:")) {
    const scale = Number(name.slice("scale:".length));
    return Number.isFinite(scale) && scale >= MIN_SCALE && scale <= MAX_SCALE ? { scale } : null;
  }
  return null;
}

export function command(brain: Brain, name: string, random: () => number = Math.random): Brain {
  const { flock, held, world, cursor } = brain;
  // Looks also count for sheep that join later, so they are kept even while the flock is empty
  const look = parseLook(name);
  if (look) {
    return { ...brain, look: { ...brain.look, ...look }, flock: flock.map((game) => ({ ...game, look: { ...game.look, ...look } })) };
  }
  if (!flock.length) return brain;
  const everyone = (change: (game: Game) => Game): Brain => ({ ...brain, flock: flock.map(change) });

  if (name === "grab") {
    const index = flock.findIndex((game) => hitSheep(game.sheep, cursor));
    if (index < 0) return brain;
    // Start the throw sample fresh, so old motion does not leak into the flick
    return { ...brain, held: index, velocity: { x: 0, y: 0 }, flock: flock.map((game, i) => (i === index ? grab(game, cursor) : game)) };
  }
  if (name === "release") {
    if (held === null) return brain;
    const { velocity } = brain;
    return { ...brain, held: null, flock: flock.map((game, i) => (i === held ? release(game, world.screens, velocity) : game)) };
  }
  if (name === "poke") return everyone((game) => poke(game, random));
  if (name === "ball") {
    // Switch the ball on next to the first sheep, or off again
    if (brain.ball) return { ...brain, ball: null };
    const { sheep } = flock[0];
    return { ...brain, ball: spawnBall(sheep.x + SIZE / 2 + sheep.dir * SIZE, sheep.y) };
  }
  if (name === "add") {
    if (flock.length >= MAX_SHEEP) return brain;
    return appendSheep(brain, world.screens[0], random, newLook(random, brain.look));
  }
  if (name === "remove") {
    if (flock.length <= 1) return brain;
    return removeAt(brain, flock.length - 1);
  }
  if (["fart", "poop", "eat", "sleep", "bath"].includes(name)) return everyone((game) => act(game, name as Action));
  return brain;
}
