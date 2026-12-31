import { describe, expect, it } from "vitest";
import { step, type Sheep, type World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const ledge = { x: 100, y: 400, width: 300 };
const withLedge: World = { screens: [screen], platforms: [ledge] };
const noLedge: World = { screens: [screen], platforms: [] };

/** A walker standing on the ledge, centred so the ground check uses the platform. */
const walker = (): Sheep => ({ x: 200, y: 400, dir: 1, action: "walk", timer: 5, vy: 0 });

describe("floor vanishes", () => {
  it("freezes in shock for a moment instead of falling at once", () => {
    const shocked = step(walker(), noLedge, 0.02, () => 0.5);
    expect(shocked.action).toBe("shock");
    expect(shocked.vy).toBe(0);
  });

  it("slips down the ledge after the shock is over", () => {
    let sheep = step(walker(), noLedge, 0.02, () => 0.5);
    const seen = new Set<string>([sheep.action]);
    for (let i = 0; i < 150; i++) {
      sheep = step(sheep, noLedge, 0.02, () => 0.5);
      seen.add(sheep.action);
    }
    expect(seen.has("slip")).toBe(true);
  });

  it("does not shock a sheep that still has its floor", () => {
    const sheep = step(walker(), withLedge, 0.02, () => 0.5);
    expect(sheep.action).not.toBe("shock");
  });
});
