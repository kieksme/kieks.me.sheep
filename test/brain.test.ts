import { describe, expect, it } from "vitest";
import { command, createBrain, frame, interactiveOverlay, type Brain, type Frame } from "../src/brain.js";

const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
const calm = () => 0.75;
const at = (x: number, y: number): Frame => ({ cursor: { x, y }, world: null });

const settle = (brain: Brain) => {
  for (let i = 0; i < 120; i++) brain = frame(brain, at(0, 0), 0.02, calm);
  return brain;
};

describe("brain", () => {
  it("wartet, bis die Welt bekannt ist", () => {
    expect(frame(createBrain(), at(0, 0), 0.02).game).toBeNull();
  });
  it("lässt das Schaf auf dem gemeldeten Fenster landen", () => {
    const brain = settle(frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm));
    expect(brain.game?.sheep.y).toBe(300);
  });
  it("nimmt Klicks nur über dem Schaf an und lässt es ziehen", () => {
    let brain = settle(frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm));
    expect(interactiveOverlay(brain)).toBeNull();
    const { x, y } = brain.game!.sheep;
    brain = frame(brain, at(x + 10, y - 10), 0.02, calm);
    expect(interactiveOverlay(brain)).toBe(0);
    brain = frame(command(brain, "grab"), at(50, 100), 0.02, calm);
    expect(brain.game?.sheep.action).toBe("drag");
    expect(command(brain, "release").game?.grab).toBeNull();
  });
  it("kennt die Menübefehle und ignoriert Unbekanntes", () => {
    const brain = settle(frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm));
    expect(command(brain, "sleep").game?.sheep.action).toBe("sleep");
    expect(command(brain, "nix")).toBe(brain);
  });
});
