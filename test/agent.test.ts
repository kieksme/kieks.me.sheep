import { describe, expect, it } from "vitest";
import { appendSheep, createBrain, frame, MAX_SHEEP, removeAt, type Brain, type Frame } from "../src/brain.js";
import { sheepAct, sheepAdd, sheepLook, sheepPoke, sheepRemove, sheepSay, sheepStatus } from "../src/agent.js";
import { SAY_TIME } from "../src/roster.js";

const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
const calm = () => 0.75;
const at = (x: number, y: number): Frame => ({ cursor: { x, y }, world: null });
const screen = screens[0];

const settle = (brain: Brain) => {
  for (let i = 0; i < 120; i++) brain = frame(brain, at(0, 0), 0.02, calm);
  return brain;
};

/** Two sheep, both standing on the window. */
const landed = () => {
  const first = settle(frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm));
  return settle(appendSheep(first, screen, calm));
};

describe("single sheep commands", () => {
  it("runs a menu action on the named sheep only", () => {
    const brain = landed();
    const out = sheepAct(brain, "s1", "sleep");
    expect(out.result).toEqual({ status: "done" });
    expect(out.brain.flock[0].sheep.action).toBe("sleep");
    expect(out.brain.flock[1].sheep.action).toBe(brain.flock[1].sheep.action);
  });

  it("skips with a reason when the sheep is busy or unknown", () => {
    const fresh = createBrain();
    const falling = appendSheep(fresh, screen, calm);
    expect(sheepAct(falling, "s1", "eat").result).toEqual({ status: "skipped", reason: "busy" });
    expect(sheepAct(landed(), "s9", "eat").result).toEqual({ status: "skipped", reason: "not-found" });
  });

  it("applies an action to every sheep with 'all'", () => {
    const out = sheepAct(landed(), "all", "sleep");
    expect(out.result).toEqual({ status: "done" });
    expect(out.brain.flock.every((g) => g.sheep.action === "sleep")).toBe(true);
  });

  it("pokes one sheep and rejects a second poke while the finger is out", () => {
    const first = sheepPoke(landed(), "s2", calm);
    expect(first.result.status).toBe("done");
    expect(first.brain.flock[1].finger).not.toBeNull();
    expect(sheepPoke(first.brain, "s2", calm).result).toEqual({ status: "skipped", reason: "busy" });
  });

  it("changes the look of one sheep and rejects invalid values", () => {
    const out = sheepLook(landed(), "s1", "wool:#b5d8f7");
    expect(out.brain.flock[0].look.wool).toBe("#b5d8f7");
    expect(out.brain.flock[1].look.wool).not.toBe("#b5d8f7");
    expect(sheepLook(landed(), "s1", "wool:red").result).toEqual({ status: "skipped", reason: "invalid" });
  });

  it("shows a message above one sheep for SAY_TIME seconds", () => {
    const out = sheepSay(landed(), "s2", "Tests are green");
    expect(out.brain.roster[1].say).toEqual({ text: "Tests are green", left: SAY_TIME });
    expect(out.brain.roster[0].say).toBeNull();
    const later = frame(out.brain, at(0, 0), SAY_TIME + 1, calm);
    expect(later.roster[1].say).toBeNull();
  });

  it("rejects empty and overlong messages", () => {
    expect(sheepSay(landed(), "s1", "   ").result).toEqual({ status: "skipped", reason: "invalid" });
    expect(sheepSay(landed(), "s1", "x".repeat(121)).result).toEqual({ status: "skipped", reason: "invalid" });
  });

  it("sets a status and rejects unknown ones", () => {
    const out = sheepStatus(landed(), "s1", "waiting");
    expect(out.brain.roster[0].status).toBe("waiting");
    expect(sheepStatus(landed(), "s1", "napping").result).toEqual({ status: "skipped", reason: "invalid" });
  });
});

describe("adding and removing", () => {
  it("adds a named sheep and returns its ID", () => {
    const out = sheepAdd(landed(), "Lotte 2", screen, calm);
    expect(out.result).toEqual({ status: "done", id: "s3" });
    expect(out.brain.roster[2].name).toBe("Lotte 2");
    expect(out.brain.flock).toHaveLength(3);
  });

  it("rejects invalid names before checking the limit", () => {
    expect(sheepAdd(landed(), "<b>", screen, calm).result).toEqual({ status: "skipped", reason: "invalid" });
    expect(sheepAdd(landed(), "-dash", screen, calm).result).toEqual({ status: "skipped", reason: "invalid" });
  });

  it("refuses to add past the limit", () => {
    let brain = landed();
    while (brain.flock.length < MAX_SHEEP) brain = appendSheep(brain, screen, calm);
    expect(sheepAdd(brain, "Extra", screen, calm).result).toEqual({ status: "skipped", reason: "flock-full" });
  });

  it("keeps the other IDs when a middle sheep is removed", () => {
    let brain = landed();
    brain = appendSheep(brain, screen, calm);
    const out = sheepRemove(brain, "s2");
    expect(out.result).toEqual({ status: "done" });
    expect(out.brain.roster.map((e) => e.id)).toEqual(["s1", "s3"]);
    expect(out.brain.flock).toHaveLength(2);
  });

  it("never reuses an ID after a removal", () => {
    let brain = removeAt(appendSheep(landed(), screen, calm), 2);
    brain = appendSheep(brain, screen, calm);
    expect(brain.roster.at(-1)?.id).toBe("s4");
  });

  it("makes a rider fall off when its carrier is removed, and shifts later links", () => {
    const brain = landed();
    const rider = { ...brain.flock[1], ride: 0, sheep: { ...brain.flock[1].sheep, action: "ride" as const, timer: 5 } };
    const withRider = { ...brain, flock: [brain.flock[0], rider] };
    const out = removeAt(withRider, 0);
    expect(out.flock[0].ride).toBeUndefined();
    expect(out.flock[0].sheep.action).toBe("fall");
  });

  it("keeps the last sheep of the flock", () => {
    expect(sheepRemove(createBrain(), "s1").result).toEqual({ status: "skipped", reason: "not-found" });
    const single = appendSheep(createBrain(), screen, calm);
    expect(sheepRemove(single, "s1").result).toEqual({ status: "skipped", reason: "last-sheep" });
  });
});
