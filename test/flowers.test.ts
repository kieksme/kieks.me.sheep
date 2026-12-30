import { describe, expect, it } from "vitest";
import { createGame, type Game } from "../src/game.js";
import { EAT_RANGE, grow, munch, MAX_FLOWERS } from "../src/flowers.js";

const dock = { x: 200, y: 700, width: 400, height: 60 };
const sure = () => 0; // always below the growth chance
const never = () => 0.99;

const sheepAt = (x: number, action: Game["sheep"]["action"] = "idle"): Game => ({
  ...createGame({ x: 0, y: 0, width: 800, height: 700 }, () => 0.5),
  sheep: { x, y: 700, dir: 1, action, timer: 5, vy: 0 },
});

describe("grow", () => {
  it("grows a flower on the top edge of the Dock", () => {
    const [flower] = grow([], dock, 1, sure);
    expect(flower.y).toBe(dock.y);
    expect(flower.x).toBeGreaterThanOrEqual(dock.x);
    expect(flower.x).toBeLessThanOrEqual(dock.x + dock.width);
  });
  it("does nothing without a Dock or at the limit", () => {
    expect(grow([], null, 1, sure)).toEqual([]);
    const full = Array.from({ length: MAX_FLOWERS }, () => ({ x: 1, y: 1 }));
    expect(grow(full, dock, 1, sure)).toHaveLength(MAX_FLOWERS);
  });
  it("rarely grows when the roll is high", () => {
    expect(grow([], dock, 0.01, never)).toEqual([]);
  });
});

describe("munch", () => {
  it("makes a standing sheep eat a flower next to it", () => {
    const flower = { x: 100 + 32 + EAT_RANGE / 2, y: 700 };
    const result = munch([sheepAt(100)], [flower]);
    expect(result.flowers).toEqual([]);
    expect(result.flock[0].sheep.action).toBe("eat");
  });
  it("leaves flowers out of reach alone", () => {
    const flower = { x: 500, y: 700 };
    const result = munch([sheepAt(100)], [flower]);
    expect(result.flowers).toEqual([flower]);
    expect(result.flock[0].sheep.action).toBe("idle");
  });
  it("does not let a falling sheep eat", () => {
    const flower = { x: 132, y: 700 };
    expect(munch([sheepAt(100, "fall")], [flower]).flowers).toEqual([flower]);
  });
});
