import { describe, expect, it } from "vitest";
import { BULL_CHANCE, greet } from "../src/flock.js";
import { createGame, type Game } from "../src/game.js";
import { CHARGE_SPEED, SIZE, step, type Sheep, type World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const world: World = { screens: [screen], platforms: [] };
const ground = 600;

const pair = (walker: Partial<Sheep>, other: Partial<Sheep>): Game[] => {
  const base = createGame(screen, () => 0.5);
  return [
    { ...base, sheep: { ...base.sheep, x: 300, y: ground, dir: 1, action: "walk", timer: 5, vy: 0, ...walker } },
    { ...base, sheep: { ...base.sheep, x: 300 + SIZE * 0.5, y: ground, dir: -1, action: "idle", timer: 5, vy: 0, ...other } },
  ];
};

describe("bullfight", () => {
  it("rarely tosses the other sheep and starts a charge", () => {
    const [walker, other] = greet(pair({}, {}), () => 0);
    expect(walker.sheep.charge).toBeGreaterThan(0);
    expect(walker.sheep.action).toBe("walk");
    expect(other.sheep.action).toBe("fall");
    expect(other.sheep.vx).toBeGreaterThan(0);
    expect(other.sheep.vy).toBeLessThan(0);
  });

  it("does not happen on ordinary meetings", () => {
    const [walker, other] = greet(pair({}, {}), () => BULL_CHANCE + 0.001);
    expect(walker.sheep.charge).toBeUndefined();
    expect(other.sheep.action).not.toBe("fall");
  });

  it("makes the charger run faster while the charge lasts", () => {
    const calm = () => 0.5;
    const charging: Sheep = { x: 300, y: ground, dir: 1, action: "walk", timer: 5, vy: 0, charge: 0.8 };
    const plain: Sheep = { ...charging, charge: undefined };
    const a = step(charging, world, 0.1, calm);
    const b = step(plain, world, 0.1, calm);
    expect(a.x - 300).toBeCloseTo(CHARGE_SPEED * 0.1);
    expect(b.x - 300).toBeLessThan(a.x - 300);
    expect(a.charge).toBeCloseTo(0.7);
  });

  it("ends the charge after its time", () => {
    let sheep: Sheep = { x: 300, y: ground, dir: 1, action: "walk", timer: 5, vy: 0, charge: 0.8 };
    for (let i = 0; i < 10; i++) sheep = step(sheep, world, 0.1, () => 0.5);
    expect(sheep.charge).toBeUndefined();
  });
});
