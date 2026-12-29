/** Verbindet Meldungen des Rust-Backends mit dem Spiel. Läuft nur im ersten Overlay. */
import { dockRect, parseDock, type DockSettings } from "./dock.js";
import { act, createGame, grab, hitSheep, poke, release, tick, type Game, type Point } from "./game.js";
import type { Action, Rect, World } from "./sheep.js";
import { toPlatforms, toWalls, type Bounds } from "./windows.js";

/** Arbeitsfläche eines Monitors; `css` = CSS-Pixel je Desktop-Einheit in dessen Overlay. */
export interface Screen extends Rect { css: number }
export interface WorldUpdate { screens: Screen[]; windows: Bounds[]; dock: [string, string, string] | null }
export interface Frame { cursor: Point; world: WorldUpdate | null }
export interface Brain {
  game: Game | null;
  screens: Screen[];
  world: World;
  dock: DockSettings | null;
  cursor: Point;
}

export const createBrain = (): Brain => ({
  game: null, screens: [], world: { screens: [], platforms: [] }, dock: null, cursor: { x: 0, y: 0 },
});

export function frame(brain: Brain, data: Frame, dt: number, random: () => number = Math.random): Brain {
  let { game, screens, world, dock } = brain;
  if (data.world) {
    screens = data.world.screens;
    world = { ...world, screens, platforms: toPlatforms(data.world.windows), walls: toWalls(data.world.windows) };
    dock = data.world.dock ? parseDock(...data.world.dock) : null;
  }
  // Erst die Welt kennen, dann simulieren, sonst fällt das Schaf beim Start vorbei
  if (!screens.length) return { ...brain, cursor: data.cursor };
  world = { ...world, dock: dockRect(world.dock ?? null, data.cursor, screens, dock) };
  game = tick(game ?? createGame(screens[0], random), world, dt, data.cursor, random);
  return { game, screens, world, dock, cursor: data.cursor };
}

/** Index des Overlays, das gerade Klicks annehmen soll; sonst gehen alle durch. */
export function interactiveOverlay({ game, cursor, screens }: Brain): number | null {
  if (!game || !hitSheep(game.sheep, cursor)) return null;
  const index = screens.findIndex(
    (s) => cursor.x >= s.x && cursor.x < s.x + s.width && cursor.y >= s.y && cursor.y <= s.y + s.height,
  );
  return index < 0 ? null : index;
}

export function command(brain: Brain, name: string): Brain {
  const { game, world } = brain;
  if (!game) return brain;
  if (name === "grab") return { ...brain, game: grab(game, brain.cursor) };
  if (name === "release") return { ...brain, game: release(game, world.screens) };
  if (name === "poke") return { ...brain, game: poke(game) };
  if (["fart", "poop", "eat", "sleep"].includes(name)) return { ...brain, game: act(game, name as Action) };
  return brain;
}
