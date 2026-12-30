import { describe, expect, it } from "vitest";
import { act, createGame, grab, hitSheep, LANDING_TIME, land, poke, release, tick, type Game } from "../src/game.js";
import type { World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const world: World = { screens: [screen], platforms: [{ x: 0, y: 300, width: 800 }, { x: 0, y: 450, width: 800 }] };
const away = { x: -1, y: -1 };
const calm = () => 0.75; // always "idle"

const standing = (): Game => ({
  ...createGame(screen, calm),
  sheep: { x: 400, y: 300, dir: 1, action: "idle", timer: 100, vy: 0 },
});

const run = (game: Game, seconds: number, cursor = away) => {
  for (let i = 0; i < seconds / 0.02; i++) game = tick(game, world, 0.02, cursor, calm);
  return game;
};

describe("drag and drop", () => {
  it("grabs only when the cursor is on the sheep", () => {
    expect(grab(standing(), { x: 10, y: 10 }).grab).toBeNull();
    expect(hitSheep(standing().sheep, { x: 420, y: 280 })).toBe(true);
  });
  it("follows the cursor and drops onto the next edge below on release", () => {
    let game = grab(standing(), { x: 420, y: 280 });
    game = tick(game, world, 0.02, { x: 220, y: 360 }, calm);
    expect(game.sheep).toMatchObject({ x: 200, y: 380, action: "drag" });
    expect(run(release(game, world.screens), 2).sheep.y).toBe(450);
  });
  it("brings the sheep back when released off screen", () => {
    let game = grab(standing(), { x: 420, y: 280 });
    game = tick(game, world, 0.02, { x: 2000, y: 2000 }, calm);
    expect(release(game, world.screens).sheep).toMatchObject({ x: 736, y: 600 });
  });
});

describe("finger", () => {
  it("pushes the sheep off the window down to the next level", () => {
    const poked = poke(standing(), () => 0.1);
    expect(poked.finger).not.toBeNull();
    const after = run(poked, 3);
    expect(after.sheep.y).toBe(450);
    expect(after.sheep.x).toBeGreaterThan(400);
    expect(after.finger).toBeNull();
  });
  it("shows up on its own when the time is up", () => {
    expect(run({ ...standing(), nextPoke: 0.05 }, 0.1).finger).not.toBeNull();
  });
  it("leaves the sheep alone on the floor", () => {
    const floor = { ...standing(), nextPoke: 0 };
    floor.sheep = { ...floor.sheep, y: 600 };
    expect(run(floor, 0.1).finger).toBeNull();
  });
});

describe("droppings", () => {
  it("is created exactly once per menu action", () => {
    const game = run(act(standing(), "poop"), 1);
    expect(game.droppings).toHaveLength(1);
  });
});

describe("throw", () => {
  it("keeps the pointer velocity and caps it", () => {
    const held = grab(standing(), { x: 410, y: 290 });
    const thrown = release(held, [screen], { x: 300, y: -5000 }).sheep;
    expect(thrown.vx).toBe(300);
    expect(thrown.vy).toBe(-1600);
  });
});

describe("landing", () => {
  it("starts the squash when a falling sheep touches down and counts it down", () => {
    const falling = { ...standing(), sheep: { ...standing().sheep, action: "fall" as const } };
    const landed = land(falling, standing(), 0.02);
    expect(landed.landing).toBe(LANDING_TIME);
    expect(land(landed, { ...landed, landing: landed.landing }, 0.1).landing).toBeCloseTo(LANDING_TIME - 0.1);
  });
  it("does nothing while the sheep keeps standing", () => {
    const game = standing();
    expect(land(game, game, 0.02)).toBe(game);
  });
});
