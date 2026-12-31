import { describe, expect, it } from "vitest";
import { createGame, type Game } from "../src/game.js";
import { greet, GREET_TIME } from "../src/flock.js";
import { SIZE, type Sheep } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const greeting = () => 0.9; // never hops
const hopping = () => 0.3; // always hops

const sheepAt = (x: number, dir: 1 | -1, action: Sheep["action"] = "walk", y = 300): Game => ({
  ...createGame(screen, () => 0.5),
  sheep: { x, y, dir, action, timer: 5, vy: 0 },
});

describe("greet", () => {
  it("stops a walker that heads into a standing sheep and turns to it", () => {
    const [walker] = greet([sheepAt(100, 1), sheepAt(130, 1, "idle")], greeting);
    expect(walker.sheep.action).toBe("idle");
    expect(walker.sheep.timer).toBe(GREET_TIME);
    expect(walker.sheep.dir).toBe(1);
    expect(walker.sheep.x).toBeLessThan(130);
  });
  it("turns a walker around when the other sheep is behind it", () => {
    const [walker] = greet([sheepAt(200, -1), sheepAt(170, 1, "idle")], greeting);
    expect(walker.sheep.action).toBe("idle");
    expect(walker.sheep.dir).toBe(-1);
    expect(walker.sheep.x).toBeGreaterThan(170);
  });
  it("ignores a sheep walking away from the other one", () => {
    const flock = [sheepAt(100, -1), sheepAt(130, 1, "idle")];
    expect(greet(flock)[0].sheep.action).toBe("walk");
  });
  it("ignores sheep on another floor", () => {
    const flock = [sheepAt(100, 1), sheepAt(130, 1, "idle", 300 + SIZE)];
    expect(greet(flock)[0].sheep.action).toBe("walk");
  });
  it("leaps over the other sheep when the roll says so", () => {
    const [walker] = greet([sheepAt(100, 1), sheepAt(130, 1, "idle")], hopping);
    expect(walker.sheep.action).toBe("fall");
    expect(walker.sheep.vy).toBeLessThan(0);
    expect(walker.sheep.vx).toBeGreaterThan(0);
  });
  it("greets instead of hopping when the roll says so", () => {
    const [walker] = greet([sheepAt(100, 1), sheepAt(130, 1, "idle")], greeting);
    expect(walker.sheep.action).toBe("idle");
  });
  it("does nothing when no one is near", () => {
    const flock = [sheepAt(100, 1), sheepAt(500, 1, "idle")];
    expect(greet(flock)).toEqual(flock);
  });
});
