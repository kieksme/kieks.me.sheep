import { describe, expect, it } from "vitest";
import { squash, tilt } from "../src/draw.js";
import { LANDING_TIME } from "../src/game.js";
import type { Sheep } from "../src/sheep.js";

const falling = (vy: number): Sheep => ({ x: 0, y: 0, dir: 1, action: "fall", timer: 0, vy });

describe("tilt", () => {
  it("points the nose up while rising and down while falling", () => {
    expect(tilt(falling(-300))).toBeLessThan(0);
    expect(tilt(falling(300))).toBeGreaterThan(0);
  });
  it("stays level when the sheep is not moving vertically", () => {
    expect(tilt(falling(0))).toBe(0);
  });
  it("clamps the tilt", () => {
    expect(Math.abs(tilt(falling(-10000)))).toBeCloseTo(0.35);
    expect(Math.abs(tilt(falling(10000)))).toBeCloseTo(0.35);
  });
});

describe("squash", () => {
  it("is widest and flattest right after landing", () => {
    expect(squash(LANDING_TIME)).toEqual({ sx: 1.15, sy: 0.8 });
  });
  it("returns to normal size when there is no landing", () => {
    expect(squash(0)).toEqual({ sx: 1, sy: 1 });
  });
});
