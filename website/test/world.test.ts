import { describe, expect, it } from "vitest";
import { createGame, grab, release, tick } from "../src/sim/game.js";
import { toWorld } from "../src/world.js";

const view = { scrollX: 0, scrollY: 500, width: 800, height: 600 };
const card = { left: 100, top: 200, width: 400, height: 150 };

/** Lässt das Schaf fallen, bis es steht. */
function settle(game: ReturnType<typeof createGame>, world: ReturnType<typeof toWorld>) {
  let next = game;
  for (let i = 0; i < 300 && next.sheep.action === "fall"; i++) next = tick(next, world, 0.02, { x: 0, y: 0 }, () => 0.75);
  return next;
}

describe("toWorld", () => {
  it("rechnet Karten in Dokumentkoordinaten um", () => {
    const world = toWorld(view, [card]);
    expect(world.screens).toEqual([{ x: 0, y: 500, width: 800, height: 600 }]);
    expect(world.platforms).toEqual([{ x: 100, y: 700, width: 400 }]);
    expect(world.walls).toEqual([
      { x: 100, dir: 1, top: 700, bottom: 850 },
      { x: 500, dir: -1, top: 700, bottom: 850 },
    ]);
  });

  it("lässt das Schaf auf der Karte landen", () => {
    const world = toWorld(view, [card]);
    const game = createGame({ x: 0, y: 500, width: 400, height: 600 }, () => 0.5);
    expect(settle(game, world).sheep.y).toBe(700);
  });

  it("holt das Schaf beim Scrollen wieder in den sichtbaren Bereich", () => {
    const start = settle(createGame(toWorld(view, []).screens[0], () => 0.5), toWorld(view, []));
    expect(start.sheep.y).toBe(1100);
    const scrolledUp = toWorld({ ...view, scrollY: 0 }, []);
    const moved = tick(start, scrolledUp, 0.02, { x: 0, y: 0 });
    expect(settle(moved, scrolledUp).sheep.y).toBe(600);
  });

  it("fällt nach Drag and Drop auf die Karte darunter", () => {
    const world = toWorld(view, [card]);
    let game = settle(createGame(world.screens[0], () => 0.5), world);
    game = grab(game, { x: game.sheep.x + 10, y: game.sheep.y - 10 });
    game = tick(game, world, 0.02, { x: 210, y: 590 });
    game = release(game, world.screens);
    expect(settle(game, world).sheep.y).toBe(700);
  });
});
