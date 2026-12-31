import { describe, expect, it } from "vitest";
import { appendSheep, command, createBrain, frame, removeAt, type Brain, type Frame } from "../src/brain.js";
import { diffEvents } from "../src/events.js";
import { sheepPoke } from "../src/agent.js";
import { GREET_TIME } from "../src/flock.js";

const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
const calm = () => 0.75;
const at = (x: number, y: number): Frame => ({ cursor: { x, y }, world: null });

const settle = (brain: Brain) => {
  for (let i = 0; i < 120; i++) brain = frame(brain, at(0, 0), 0.02, calm);
  return brain;
};
const landed = () => settle(frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm));

describe("diffEvents", () => {
  it("reports nothing when a frame changes nothing", () => {
    const brain = landed();
    expect(diffEvents(brain, frame(brain, at(0, 0), 0.02, calm))).toEqual([]);
  });

  it("reports an added and a removed sheep by ID", () => {
    const brain = landed();
    const added = appendSheep(brain, screens[0], calm);
    expect(diffEvents(brain, added)).toEqual([{ type: "sheep.added", sheep: "s2" }]);
    expect(diffEvents(added, removeAt(added, 0))).toEqual([{ type: "sheep.removed", sheep: "s1" }]);
  });

  it("reports an action change with both actions", () => {
    const brain = landed();
    const from = brain.flock[0].sheep.action;
    const sleeping = command(brain, "sleep");
    const events = diffEvents(brain, sleeping);
    expect(events).toContainEqual({ type: "sheep.action_changed", sheep: "s1", from, to: "sleep" });
  });

  it("reports a poke when the finger appears", () => {
    const brain = landed();
    const poked = sheepPoke(brain, "s1", calm).brain;
    expect(diffEvents(brain, poked)).toContainEqual({ type: "sheep.poked", sheep: "s1" });
  });

  it("reports a grab and a release as grabbed and thrown", () => {
    const brain = landed();
    const { x, y } = brain.flock[0].sheep;
    const hovered = frame(brain, at(x + 10, y - 10), 0.02, calm);
    const grabbed = command(hovered, "grab");
    expect(diffEvents(hovered, grabbed)).toContainEqual({ type: "sheep.grabbed", sheep: "s1" });
    const thrown = command(grabbed, "release");
    expect(diffEvents(grabbed, thrown)).toContainEqual({ type: "sheep.thrown", sheep: "s1" });
  });

  it("reports a greeting when a walker stops for a standing sheep", () => {
    const prev = landed();
    const walker = { ...prev.flock[0], sheep: { ...prev.flock[0].sheep, action: "walk" as const, dir: 1 as const } };
    const greeted = { ...walker, sheep: { ...walker.sheep, action: "idle" as const, timer: GREET_TIME } };
    const before = { ...prev, flock: [walker, prev.flock[1]] };
    const after = { ...prev, flock: [greeted, prev.flock[1]] };
    expect(diffEvents(before, after)).toContainEqual({ type: "sheep.greeted", sheep: "s1" });
  });

  it("reports a flower that disappeared as eaten", () => {
    const brain = { ...landed(), flowers: [{ x: 300, y: 500 }] };
    expect(diffEvents(brain, { ...brain, flowers: [] })).toEqual([{ type: "flower.eaten", x: 300, y: 500 }]);
  });

  it("reports a kick, but not switching the ball on", () => {
    const brain = landed();
    const on = command(brain, "ball");
    expect(diffEvents(brain, on).some((e) => e.type === "ball.kicked")).toBe(false);
    const kicked = { ...on, ball: { ...on.ball!, cool: 0.4 } };
    expect(diffEvents(on, kicked)).toContainEqual({ type: "ball.kicked" });
  });
});
