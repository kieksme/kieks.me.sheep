import { describe, expect, it } from "vitest";
import { PORTAL_TIME, SIZE, step, type Sheep, type World } from "../src/sheep.js";

const left = { x: 0, y: 0, width: 400, height: 600 };
const right = { x: 500, y: 0, width: 400, height: 600 };
const twoScreens: World = { screens: [left, right], platforms: [] };
const oneScreen: World = { screens: [left], platforms: [] };
const standing: Sheep = { x: 100, y: 600, dir: 1, action: "idle", timer: 0, vy: 0 };

describe("portal", () => {
  it("beams a sheep in place on a rare roll with two screens", () => {
    // pick idle (0.6), timer (0.5), portal check (0, yes)
    const seq = [0.6, 0.5, 0];
    let i = 0;
    const sheep = step(standing, twoScreens, 0.02, () => seq[Math.min(i++, seq.length - 1)]);
    expect(sheep.portal).toBe(0);
    expect(sheep.action).toBe("idle");
    expect(sheep.x).toBe(standing.x);
  });

  it("reappears on the floor of another screen after the beam", () => {
    const beaming: Sheep = { ...standing, timer: 0.5, portal: PORTAL_TIME - 0.01 };
    const sheep = step(beaming, twoScreens, 0.02, () => 0.5);
    expect(sheep.portal).toBeUndefined();
    expect(sheep.x).toBeGreaterThanOrEqual(right.x);
    expect(sheep.x).toBeLessThanOrEqual(right.x + right.width - SIZE);
    expect(sheep.y).toBe(600);
  });

  it("never beams on a single screen", () => {
    const seq = [0.6, 0.5, 0];
    let i = 0;
    const sheep = step(standing, oneScreen, 0.02, () => seq[Math.min(i++, seq.length - 1)]);
    expect(sheep.portal).toBeUndefined();
  });

  it("stays put while the beam is still on", () => {
    const beaming: Sheep = { ...standing, timer: 0.5, portal: 0.1 };
    const sheep = step(beaming, twoScreens, 0.02, () => 0.5);
    expect(sheep.portal).toBeCloseTo(0.12);
    expect(sheep.x).toBe(standing.x);
  });
});
