import { describe, expect, it } from "vitest";
import { step, type Sheep, type World } from "../src/sheep.js";

const world: World = { screens: [{ x: 0, y: 0, width: 800, height: 600 }], platforms: [] };
const ground = 600;
const standing: Sheep = { x: 300, y: ground, dir: 1, action: "idle", timer: 0, vy: 0 };

describe("rainbow rocket", () => {
  it("launches straight up on a rare roll", () => {
    const sheep = step(standing, world, 0.02, () => 0);
    expect(sheep.action).toBe("fall");
    expect(sheep.rocket).toBe(0);
    expect(sheep.vy).toBeLessThan(0);
  });

  it("flies high, then comes back down and lands", () => {
    let sheep = step(standing, world, 0.02, () => 0);
    let highest = sheep.y;
    for (let i = 0; i < 2000 && sheep.action !== "idle"; i++) {
      sheep = step(sheep, world, 0.02, () => 0.5);
      highest = Math.min(highest, sheep.y);
    }
    expect(highest).toBeLessThan(ground - 300);
    expect(sheep.action).toBe("idle");
    expect(sheep.rocket).toBeUndefined();
  });

  it("does not launch on ordinary rolls", () => {
    const sheep = step(standing, world, 0.02, () => 0.999);
    expect(sheep.rocket).toBeUndefined();
    expect(sheep.action).not.toBe("fall");
  });

  it("never launches a sleeping sheep", () => {
    const sleeping: Sheep = { ...standing, action: "sleep", timer: 0 };
    // A roll that would pick sleep (0.85) and also a zero roll for the rocket check
    const seq = [0.85, 0.5, 0.5, 0];
    let i = 0;
    const sheep = step(sleeping, world, 0.02, () => seq[Math.min(i++, seq.length - 1)]);
    expect(sheep.action).toBe("sleep");
    expect(sheep.rocket).toBeUndefined();
  });
});
