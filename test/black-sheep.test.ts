import { describe, expect, it } from "vitest";
import { command, createBrain, frame, type Brain } from "../src/brain.js";
import { BLACK_SHEEP_CHANCE, BLACK_WOOL, DEFAULT_LOOK, newLook } from "../src/game.js";

const world = {
  screens: [{ x: 0, y: 0, width: 800, height: 600, css: 1 }],
  windows: [{ x: 100, y: 300, width: 600, height: 200 }],
  dock: null,
};
const calm = () => 0.75;

const settle = (brain: Brain): Brain => {
  let next = frame(brain, { cursor: { x: 0, y: 0 }, world }, 0.02, calm);
  for (let i = 0; i < 120; i++) next = frame(next, { cursor: { x: 0, y: 0 }, world: null }, 0.02, calm);
  return next;
};
const landed = () => settle(createBrain());

describe("black sheep", () => {
  it("is rolled rarely: only a roll below the chance makes a black sheep", () => {
    expect(newLook(() => BLACK_SHEEP_CHANCE / 2)).toEqual({ ...DEFAULT_LOOK, wool: BLACK_WOOL });
    expect(newLook(() => 0.999)).toEqual(DEFAULT_LOOK);
    expect(BLACK_SHEEP_CHANCE).toBeLessThanOrEqual(0.05);
  });

  it("can join the flock as a black sheep, keeping the other looks", () => {
    const brain = landed();
    const added = command(brain, "add", () => 0);
    expect(added.flock.at(-1)?.look.wool).toBe(BLACK_WOOL);
    expect(added.flock.at(-1)?.look.scale).toBe(1);
    expect(added.flock[0].look).toEqual(DEFAULT_LOOK);
  });

  it("stays white for the usual additions", () => {
    const added = command(landed(), "add", calm);
    expect(added.flock.at(-1)?.look).toEqual(DEFAULT_LOOK);
  });
});
