import { describe, expect, it } from "vitest";
import { command, createBrain } from "../src/brain.js";
import { DEFAULT_LOOK, newLook } from "../src/game.js";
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

  it("keeps a chosen look for sheep that join later, even while the flock is empty", () => {
    const brain = command(createBrain(), "wool:#f7b6cf");
    expect(brain.look.wool).toBe("#f7b6cf");
    expect(brain.flock).toHaveLength(0);
    expect(newLook(() => 0.99, brain.look)).toEqual({ ...DEFAULT_LOOK, wool: "#f7b6cf" });
  });

  it("still lets the rare black sheep through on top of the chosen look", () => {
    const base = { ...DEFAULT_LOOK, scale: 0.6 };
    expect(newLook(() => 0, base)).toEqual({ ...base, wool: "#2b2b30" });
  });
});
