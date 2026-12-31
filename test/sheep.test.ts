import { describe, expect, it } from "vitest";
import { canMove, floorAt, groundBelow, pickAction, step, stepDropping, type Sheep, type World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const world: World = { screens: [screen], platforms: [{ x: 100, y: 300, width: 300 }] };
const empty: World = { ...world, platforms: [] };
const sheep: Sheep = { x: 200, y: 300, dir: 1, action: "walk", timer: 5, vy: 0 };

const settle = (s: Sheep, w: World) => {
  for (let i = 0; i < 90; i++) s = step(s, w, 0.02, () => 0.75);
  return s;
};

describe("sheep", () => {
  it("stands on windows, otherwise on the floor", () => {
    expect(groundBelow(200, 300, world)).toBe(300);
    expect(groundBelow(600, 300, world)).toBe(600);
  });
  it("walks in the direction it faces", () => {
    expect(step(sheep, world, 0.5).x).toBe(220);
  });
  it("turns around at the screen edge", () => {
    expect(step({ ...sheep, x: 735, y: 600 }, world, 1, () => 0.75)).toMatchObject({ x: 735, dir: -1 });
  });
  it("freezes in shock when the window disappears, then slips and lands", () => {
    expect(step(sheep, empty, 0.1).action).toBe("shock");
    let landed = sheep;
    for (let i = 0; i < 400 && landed.action !== "idle"; i++) landed = step(landed, empty, 0.02, () => 0.75);
    expect(landed).toMatchObject({ y: 600, vy: 0, action: "idle" });
  });
  it("falls onto the next edge below", () => {
    const stacked: World = { ...world, platforms: [{ x: 100, y: 450, width: 300 }, { x: 100, y: 500, width: 300 }] };
    expect(settle({ ...sheep, y: 200, action: "fall" }, stacked).y).toBe(450);
  });
  it("drops droppings too", () => {
    let d = { x: 200, y: 300, vy: 0, age: 0 };
    expect(stepDropping(d, world, 0.1).y).toBe(300);
    for (let i = 0; i < 60; i++) d = stepDropping(d, empty, 0.02);
    expect(d).toMatchObject({ y: 600, vy: 0 });
  });
  it("can do all the important things", () => {
    expect([0, 0.7, 0.8, 0.87, 0.92, 0.99].map(pickAction)).toEqual(["walk", "eat", "idle", "sleep", "fart", "poop"]);
    expect(pickAction(0.65)).toBe("walk");
  });
});

describe("multiple monitors", () => {
  // Second monitor on the right, reaching higher up and further down
  const right = { x: 800, y: -200, width: 1000, height: 1200 };
  const screens = [screen, right];
  it("uses the floor of each monitor", () => {
    expect(floorAt(400, 100, screens)).toBe(600);
    expect(floorAt(900, 100, screens)).toBe(1000);
  });
  it("walks over to the lower monitor, but not into its higher neighbour", () => {
    expect(canMove(760, 600, 1, screens)).toBe(true);
    expect(canMove(799, 1000, -1, screens)).toBe(false);
  });
  it("uses edges above the primary screen", () => {
    const w: World = { screens, platforms: [{ x: 900, y: -50, width: 300 }] };
    expect(groundBelow(950, -100, w)).toBe(-50);
  });
});
