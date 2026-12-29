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
  it("steht auf Fenstern, sonst auf dem Boden", () => {
    expect(groundBelow(200, 300, world)).toBe(300);
    expect(groundBelow(600, 300, world)).toBe(600);
  });
  it("läuft in Blickrichtung", () => {
    expect(step(sheep, world, 0.5).x).toBe(220);
  });
  it("dreht am Bildschirmrand um", () => {
    expect(step({ ...sheep, x: 735, y: 600 }, world, 1, () => 0.75)).toMatchObject({ x: 735, dir: -1 });
  });
  it("fällt, wenn das Fenster verschwindet, und landet", () => {
    expect(step(sheep, empty, 0.1).action).toBe("fall");
    expect(settle(sheep, empty)).toMatchObject({ y: 600, vy: 0, action: "idle" });
  });
  it("fällt auf die nächste Kante darunter", () => {
    const stacked: World = { ...world, platforms: [{ x: 100, y: 450, width: 300 }, { x: 100, y: 500, width: 300 }] };
    expect(settle({ ...sheep, y: 200, action: "fall" }, stacked).y).toBe(450);
  });
  it("lässt auch Häufchen fallen", () => {
    let d = { x: 200, y: 300, vy: 0, age: 0 };
    expect(stepDropping(d, world, 0.1).y).toBe(300);
    for (let i = 0; i < 60; i++) d = stepDropping(d, empty, 0.02);
    expect(d).toMatchObject({ y: 600, vy: 0 });
  });
  it("kann alles Wichtige", () => {
    expect([0, 0.6, 0.75, 0.85, 0.9, 0.99].map(pickAction)).toEqual(["walk", "eat", "idle", "sleep", "fart", "poop"]);
  });
});

describe("mehrere Monitore", () => {
  // Zweiter Monitor rechts, höher hinauf und tiefer hinunter
  const right = { x: 800, y: -200, width: 1000, height: 1200 };
  const screens = [screen, right];
  it("nimmt den Boden des jeweiligen Monitors", () => {
    expect(floorAt(400, 100, screens)).toBe(600);
    expect(floorAt(900, 100, screens)).toBe(1000);
  });
  it("läuft auf den tieferen Monitor hinüber, aber nicht gegen dessen höheren Nachbarn", () => {
    expect(canMove(760, 600, 1, screens)).toBe(true);
    expect(canMove(799, 1000, -1, screens)).toBe(false);
  });
  it("nutzt Kanten oberhalb des Hauptbildschirms", () => {
    const w: World = { screens, platforms: [{ x: 900, y: -50, width: 300 }] };
    expect(groundBelow(950, -100, w)).toBe(-50);
  });
});
