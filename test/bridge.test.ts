import { describe, expect, it } from "vitest";
import { createBrain, frame, type Brain } from "../src/brain.js";
import { applyRequest, parseRequest } from "../src/bridge.js";
import { diffEvents } from "../src/events.js";

const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
const calm = () => 0.75;

/** A brain with one sheep on the window, as the first frame creates it. */
const started = (): Brain => {
  let brain = frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm);
  for (let i = 0; i < 120; i++) brain = frame(brain, { cursor: { x: 0, y: 0 }, world: null }, 0.02, calm);
  return brain;
};

describe("parseRequest", () => {
  it("accepts each operation with its fields", () => {
    expect(parseRequest({ op: "list" })).toEqual({ op: "list" });
    expect(parseRequest({ op: "add", name: "Mara" })).toEqual({ op: "add", name: "Mara" });
    expect(parseRequest({ op: "action", id: "s1", action: "poke" })).toEqual({ op: "action", id: "s1", action: "poke" });
    expect(parseRequest({ op: "say", id: "s1", text: "Tests are green" })).toEqual({ op: "say", id: "s1", text: "Tests are green" });
    expect(parseRequest({ op: "status", id: "s1", status: "done" })).toEqual({ op: "status", id: "s1", status: "done" });
  });

  it("rejects unknown operations, actions and missing fields", () => {
    expect(parseRequest(null)).toBeNull();
    expect(parseRequest("list")).toBeNull();
    expect(parseRequest({ op: "destroy" })).toBeNull();
    expect(parseRequest({ op: "action", id: "s1", action: "explode" })).toBeNull();
    expect(parseRequest({ op: "action", action: "eat" })).toBeNull();
    expect(parseRequest({ op: "add", name: 42 })).toBeNull();
    expect(parseRequest({ op: "say", id: "s1" })).toBeNull();
  });
});

describe("applyRequest", () => {
  it("lists the roster without changing the brain", () => {
    const brain = started();
    const { brain: next, reply } = applyRequest(brain, { op: "list" });
    expect(next).toBe(brain);
    expect(reply).toEqual({ status: "roster", sheep: brain.roster });
  });

  it("adds a named sheep and reports its ID", () => {
    const brain = started();
    const { brain: next, reply } = applyRequest(brain, { op: "add", name: "Mara" }, calm);
    expect(next.flock).toHaveLength(2);
    expect(reply).toEqual({ status: "done", id: next.roster[1].id });
    expect(next.roster[1].name).toBe("Mara");
  });

  it("skips an invalid name without touching the flock", () => {
    const brain = started();
    const { brain: next, reply } = applyRequest(brain, { op: "add", name: "<script>" }, calm);
    expect(next).toBe(brain);
    expect(reply).toEqual({ status: "skipped", reason: "invalid" });
  });

  it("reports a missing sheep as not found", () => {
    const { reply } = applyRequest(started(), { op: "say", id: "ghost", text: "hi" });
    expect(reply).toEqual({ status: "skipped", reason: "not-found" });
  });

  it("sets a status and changes no simulation event", () => {
    const brain = started();
    const id = brain.roster[0].id;
    const { brain: next, reply } = applyRequest(brain, { op: "status", id, status: "waiting" });
    expect(reply).toEqual({ status: "done" });
    expect(next.roster[0].status).toBe("waiting");
    expect(diffEvents(brain, next)).toEqual([]);
  });

  it("applies a poke as an action on the named sheep", () => {
    const brain = started();
    const id = brain.roster[0].id;
    const { reply } = applyRequest(brain, { op: "action", id, action: "poke" }, calm);
    expect(reply.status).toBe("done");
  });
});
