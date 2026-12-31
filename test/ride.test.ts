import { describe, expect, it } from "vitest";
import { createGame, type Game } from "../src/game.js";
import { carry, RIDE_HEIGHT } from "../src/ride.js";
import { greet, RIDE_TIME } from "../src/flock.js";
import type { Action } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const riding = () => 0.05; // always rides
const sheepAt = (x: number, action: Action = "idle", y = 300): Game => ({
  ...createGame(screen, () => 0.5),
  sheep: { x, y, dir: 1, action, timer: 5, vy: 0 },
});
const rider = (carrier: number, timer = RIDE_TIME): Game => ({
  ...sheepAt(0, "ride"),
  ride: carrier,
  sheep: { x: 0, y: 0, dir: 1, action: "ride", timer, vy: 0 },
});

describe("carry", () => {
  it("keeps the rider on the carrier's back", () => {
    const [carrier, ridden] = carry([sheepAt(200), rider(0)], 0.02);
    expect(ridden.sheep.x).toBe(carrier.sheep.x);
    expect(ridden.sheep.y).toBe(carrier.sheep.y - RIDE_HEIGHT);
  });
  it("hops off when the carrier starts to be dragged", () => {
    const flock = [sheepAt(200, "drag"), rider(0)];
    const ridden = carry(flock, 0.02)[1];
    expect(ridden.sheep.action).toBe("fall");
    expect(ridden.ride).toBeUndefined();
  });
  it("hops off when the ride is over", () => {
    const ridden = carry([sheepAt(200), rider(0, 0.01)], 0.02)[1];
    expect(ridden.sheep.action).toBe("fall");
    expect(ridden.sheep.vy).toBeLessThan(0);
  });
  it("hops off when the carrier is gone", () => {
    const ridden = carry([rider(5)], 0.02)[0];
    expect(ridden.sheep.action).toBe("fall");
  });
});

describe("greet can start a ride", () => {
  it("makes the walker jump onto the other sheep", () => {
    const [walker] = greet([sheepAt(100, "walk"), sheepAt(130, "idle")], riding);
    expect(walker.sheep.action).toBe("ride");
    expect(walker.ride).toBe(1);
  });
});

describe("bathing sheep", () => {
  it("cannot be ridden", () => {
    const [walker] = greet([sheepAt(100, "walk"), sheepAt(130, "bath")], riding);
    expect(walker.sheep.action).not.toBe("ride");
  });
});
