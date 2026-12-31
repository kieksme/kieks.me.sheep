import { describe, expect, it } from "vitest";
import { step, type Sheep, type World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const world: World = { screens: [screen], platforms: [] };
const falling = (chute?: number): Sheep => ({ x: 300, y: 100, dir: 1, action: "fall", timer: 0, vy: 0, vx: 0, chute });

describe("parachute", () => {
  it("slows the fall to a steady speed", () => {
    let sheep = falling(0);
    for (let i = 0; i < 60; i++) sheep = step(sheep, world, 0.02, () => 0.5);
    expect(sheep.action).toBe("fall");
    expect(sheep.vy).toBeLessThanOrEqual(110 + 1e-6);
  });

  it("falls at full speed without a parachute", () => {
    let sheep = falling();
    for (let i = 0; i < 30; i++) sheep = step(sheep, world, 0.02, () => 0.5);
    expect(sheep.vy).toBeGreaterThan(110);
  });

  it("closes again when the sheep lands", () => {
    let sheep = falling(0);
    for (let i = 0; i < 600 && sheep.action !== "idle"; i++) sheep = step(sheep, world, 0.02, () => 0.5);
    expect(sheep.action).toBe("idle");
    expect(sheep.chute).toBeUndefined();
  });
});

describe("letting go of a slide", () => {
  const sliding: Sheep = { x: 300, y: 100, dir: 1, action: "slip", timer: 0.01, vy: 200, vx: 0 };

  it("sometimes opens a parachute when the slide ends", () => {
    const opened = step(sliding, world, 0.02, () => 0);
    expect(opened.action).toBe("fall");
    expect(opened.chute).toBe(0);
  });

  it("mostly lets go without one", () => {
    const plain = step(sliding, world, 0.02, () => 0.99);
    expect(plain.action).toBe("fall");
    expect(plain.chute).toBeUndefined();
  });
});

describe("deciding to jump down", () => {
  const ledge = { x: 100, y: 400, width: 200 }; // ends at x 300
  const alone: World = { screens: [screen], platforms: [ledge] };
  const atEdge: Sheep = { x: 232, y: 400, dir: 1, action: "walk", timer: 5, vy: 0 };

  it("sometimes jumps off an edge with no ledge in reach, parachute open", () => {
    const sheep = step(atEdge, alone, 0.02, () => 0); // random 0: always decides to jump, always opens the chute
    expect(sheep.action).toBe("scrape");
    expect(sheep.chute).toBe(0);
  });

  it("keeps walking when it does not decide to jump", () => {
    expect(step(atEdge, alone, 0.02, () => 0.5).action).toBe("walk");
  });
});
