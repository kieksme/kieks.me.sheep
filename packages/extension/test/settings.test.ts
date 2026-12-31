import { describe, expect, it } from "vitest";
import { DEFAULTS, parseSettings, remember, restore } from "../src/settings.js";

describe("settings", () => {
  it("falls back to safe defaults", () => {
    expect(parseSettings({})).toEqual(DEFAULTS);
    expect(parseSettings({ everywhere: "yes", count: 99, look: { wool: "wool:red", scale: 3 } }))
      .toEqual({ ...DEFAULTS, count: 10 });
  });
  it("remembers look, sound and flock size, but not one-off actions", () => {
    let settings = remember(DEFAULTS, "wool:#f7b6cf", 1);
    settings = remember(settings, "wool:#b5d8f7", 1);
    settings = remember(settings, "sound:on", 1);
    settings = remember(settings, "add", 2);
    expect(settings).toEqual({ everywhere: false, sound: true, mischief: true, count: 2, look: { wool: "wool:#b5d8f7" } });
    expect(remember(settings, "sleep", 2)).toEqual(settings);
    expect(remember(settings, "mischief:off", 2)).toEqual({ ...settings, mischief: false });
    expect(restore(settings)).toEqual(["add", "wool:#b5d8f7"]);
  });
});
