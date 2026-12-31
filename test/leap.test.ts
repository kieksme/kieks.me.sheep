import { describe, expect, it } from "vitest";
import { step, type Sheep, type World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const near = { x: 100, y: 400, width: 200 }; // ledge ends at x 300
const far = { x: 330, y: 400, width: 200 }; // 30 px across the gap
const alone: World = { screens: [screen], platforms: [near] };
const bridged: World = { screens: [screen], platforms: [near, far] };
const walker = (x: number): Sheep => ({ x, y: 400, dir: 1, action: "walk", timer: 5, vy: 0 });

describe("gap jumps", () => {
  it("scrapes the ground when a ledge is in reach", () => {
    const sheep = step(walker(232), bridged, 0.02, () => 0.5);
    expect(sheep.action).toBe("scrape");
    expect(sheep.vx).toBeGreaterThan(0);
  });

  it("jumps after scraping, with an upward launch", () => {
    let sheep = step(walker(232), bridged, 0.02, () => 0.5);
    for (let i = 0; i < 40 && sheep.action === "scrape"; i++) sheep = step(sheep, bridged, 0.02, () => 0.5);
    expect(sheep.action).toBe("fall");
    expect(sheep.vy).toBeLessThan(0);
    expect(sheep.vx).toBeGreaterThan(0);
  });

  it("lands on the far ledge", () => {
    let sheep = step(walker(232), bridged, 0.02, () => 0.5);
    // Stop at the first moment it is back on a surface after the jump
    for (let i = 0; i < 300 && (sheep.action === "scrape" || sheep.action === "fall"); i++) {
      sheep = step(sheep, bridged, 0.02, () => 0.5);
    }
    expect(sheep.x + 32).toBeGreaterThan(330); // centre is over the far ledge
    expect(sheep.y).toBe(400);
  });

  it("does not scrape without a ledge to reach", () => {
    expect(step(walker(232), alone, 0.02, () => 0.5).action).not.toBe("scrape");
  });
});

describe("too wide a gap", () => {
  it("freezes, then slips down the ledge and falls", () => {
    let sheep = step(walker(280), alone, 0.02, () => 0.5);
    expect(sheep.action).toBe("shock");
    const seen = new Set<string>([sheep.action]);
    for (let i = 0; i < 300; i++) {
      sheep = step(sheep, alone, 0.02, () => 0.5);
      seen.add(sheep.action);
    }
    expect(seen.has("slip")).toBe(true);
    expect(sheep.y).toBe(600); // ends on the screen floor
  });
});
