import { describe, expect, it } from "vitest";
import { command, createBrain } from "../src/brain.js";
import { DEV_COMMANDS } from "../src/devCommands.js";

describe("developer toolbar", () => {
  it("lists every effect once, with a label", () => {
    const commands = DEV_COMMANDS.map((c) => c.command);
    expect(new Set(commands).size).toBe(commands.length);
    for (const entry of DEV_COMMANDS) {
      expect(entry.label).not.toBe("");
      expect(entry.group).not.toBe("");
    }
  });

  it("only sends commands the simulation accepts without throwing", () => {
    const brain = createBrain();
    for (const { command: name } of DEV_COMMANDS) expect(() => command(brain, name)).not.toThrow();
  });
});
