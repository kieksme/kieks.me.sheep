import { describe, expect, it } from "vitest";
import { command, createBrain, frame, type Brain } from "../src/brain.js";

const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
const calm = () => 0.75;

const landed = (): Brain => {
  let brain = frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm);
  for (let i = 0; i < 120; i++) brain = frame(brain, { cursor: { x: 0, y: 0 }, world: null }, 0.02, calm);
  return brain;
};

describe("animal", () => {
  it("switches every sheep to a duck and back", () => {
    let brain = command(landed(), "add");
    brain = command(brain, "animal:duck");
    for (const game of brain.flock) expect(game.look.animal).toBe("duck");
    brain = command(brain, "animal:sheep");
    for (const game of brain.flock) expect(game.look.animal).toBe("sheep");
  });

  it("ignores unknown animals", () => {
    const brain = command(landed(), "animal:cow");
    for (const game of brain.flock) expect(game.look.animal).toBe("sheep");
  });
});
