import { describe, expect, it } from "vitest";
import { command, createBrain } from "../src/brain.js";
import { SETTINGS } from "../src/settingsCommands.js";

const options = SETTINGS.flatMap((section) => section.options);

describe("settings window", () => {
  it("has titled sections with labelled options", () => {
    expect(SETTINGS.length).toBeGreaterThan(0);
    for (const section of SETTINGS) {
      expect(section.title).not.toBe("");
      expect(section.options.length).toBeGreaterThan(0);
      for (const { label } of section.options) expect(label).not.toBe("");
    }
  });

  it("lists every command once", () => {
    const commands = options.map((option) => option.command);
    expect(new Set(commands).size).toBe(commands.length);
  });

  it("only sends commands the simulation accepts without throwing", () => {
    const brain = createBrain();
    for (const { command: name } of options) expect(() => command(brain, name)).not.toThrow();
  });
});
