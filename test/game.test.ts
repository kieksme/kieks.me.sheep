import { describe, expect, it } from "vitest";
import { act, createGame, grab, hitSheep, poke, release, tick, type Game } from "../src/game.js";
import type { World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const world: World = { screens: [screen], platforms: [{ x: 0, y: 300, width: 800 }, { x: 0, y: 450, width: 800 }] };
const away = { x: -1, y: -1 };
const calm = () => 0.75; // immer „idle“

const standing = (): Game => ({
  ...createGame(screen, calm),
  sheep: { x: 400, y: 300, dir: 1, action: "idle", timer: 100, vy: 0 },
});

const run = (game: Game, seconds: number, cursor = away) => {
  for (let i = 0; i < seconds / 0.02; i++) game = tick(game, world, 0.02, cursor, calm);
  return game;
};

describe("Drag and Drop", () => {
  it("greift nur, wenn der Zeiger auf dem Schaf ist", () => {
    expect(grab(standing(), { x: 10, y: 10 }).grab).toBeNull();
    expect(hitSheep(standing().sheep, { x: 420, y: 280 })).toBe(true);
  });
  it("folgt der Maus und fällt nach dem Loslassen auf die nächste Kante darunter", () => {
    let game = grab(standing(), { x: 420, y: 280 });
    game = tick(game, world, 0.02, { x: 220, y: 360 }, calm);
    expect(game.sheep).toMatchObject({ x: 200, y: 380, action: "drag" });
    expect(run(release(game, world.screens), 2).sheep.y).toBe(450);
  });
  it("holt das Schaf zurück, wenn es außerhalb losgelassen wird", () => {
    let game = grab(standing(), { x: 420, y: 280 });
    game = tick(game, world, 0.02, { x: 2000, y: 2000 }, calm);
    expect(release(game, world.screens).sheep).toMatchObject({ x: 736, y: 600 });
  });
});

describe("Finger", () => {
  it("schubst das Schaf vom Fenster auf die nächste Ebene", () => {
    const poked = poke(standing(), () => 0.1);
    expect(poked.finger).not.toBeNull();
    const after = run(poked, 3);
    expect(after.sheep.y).toBe(450);
    expect(after.sheep.x).toBeGreaterThan(400);
    expect(after.finger).toBeNull();
  });
  it("kommt von selbst, wenn die Zeit um ist", () => {
    expect(run({ ...standing(), nextPoke: 0.05 }, 0.1).finger).not.toBeNull();
  });
  it("lässt das Schaf auf dem Boden von selbst in Ruhe", () => {
    const floor = { ...standing(), nextPoke: 0 };
    floor.sheep = { ...floor.sheep, y: 600 };
    expect(run(floor, 0.1).finger).toBeNull();
  });
});

describe("Häufchen", () => {
  it("entsteht genau einmal pro Menüaktion", () => {
    const game = run(act(standing(), "poop"), 1);
    expect(game.droppings).toHaveLength(1);
  });
});
