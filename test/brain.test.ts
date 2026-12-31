import { describe, expect, it } from "vitest";
import { command, createBrain, frame, interactiveOverlay, MAX_SHEEP, type Brain, type Frame } from "../src/brain.js";

const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
const calm = () => 0.75;
const at = (x: number, y: number): Frame => ({ cursor: { x, y }, world: null });

const settle = (brain: Brain) => {
  for (let i = 0; i < 120; i++) brain = frame(brain, at(0, 0), 0.02, calm);
  return brain;
};

const landed = () => settle(frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm));

describe("brain", () => {
  it("waits until the world is known", () => {
    expect(frame(createBrain(), at(0, 0), 0.02).flock).toEqual([]);
  });
  it("lands the sheep on the reported window", () => {
    expect(landed().flock[0].sheep.y).toBe(300);
  });
  it("accepts clicks only over the sheep and lets it be dragged", () => {
    let brain = landed();
    expect(interactiveOverlay(brain)).toBeNull();
    const { x, y } = brain.flock[0].sheep;
    brain = frame(brain, at(x + 10, y - 10), 0.02, calm);
    expect(interactiveOverlay(brain)).toBe(0);
    brain = frame(command(brain, "grab"), at(50, 100), 0.02, calm);
    expect(brain.flock[0].sheep.action).toBe("drag");
    expect(command(brain, "release").flock[0].grab).toBeNull();
  });
  it("handles menu commands and ignores unknown ones", () => {
    const brain = landed();
    expect(command(brain, "sleep").flock[0].sheep.action).toBe("sleep");
    expect(command(brain, "nix")).toBe(brain);
  });
  it("adds sheep up to the limit and keeps at least one", () => {
    let brain = landed();
    for (let i = 0; i < MAX_SHEEP + 3; i++) brain = command(brain, "add", calm);
    expect(brain.flock).toHaveLength(MAX_SHEEP);
    for (let i = 0; i < MAX_SHEEP + 3; i++) brain = command(brain, "remove");
    expect(brain.flock).toHaveLength(1);
  });
  it("throws the sheep with the pointer velocity on release", () => {
    let brain = landed();
    const { x, y } = brain.flock[0].sheep;
    brain = frame(brain, at(x + 10, y - 10), 0.02, calm);
    brain = frame(command(brain, "grab"), at(x + 10, y - 10), 0.02, calm);
    brain = frame(brain, at(x + 50, y - 60), 0.02, calm);
    const thrown = command(brain, "release").flock[0].sheep;
    expect(thrown.action).toBe("fall");
    expect(thrown.vx).toBeGreaterThan(0);
    expect(thrown.vy).toBeLessThan(0);
  });
  it("applies effects to every sheep and rejects invalid values", () => {
    let brain = command(landed(), "add", calm);
    brain = command(brain, "wool:#b5d8f7");
    brain = command(brain, "scale:1.5");
    for (const game of brain.flock) expect(game.look).toEqual({ wool: "#b5d8f7", scale: 1.5, animal: "sheep" });
    expect(command(brain, "scale:huge")).toBe(brain);
    expect(command(brain, "wool:red")).toBe(brain);
  });
});
