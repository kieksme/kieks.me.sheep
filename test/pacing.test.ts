import { describe, expect, it } from "vitest";
import { durationFor, pickAction } from "../src/sheep.js";

describe("pacing", () => {
  it("walks most often of all everyday actions", () => {
    const rolls = Array.from({ length: 1000 }, (_, i) => i / 1000);
    const counts = new Map<string, number>();
    for (const r of rolls) counts.set(pickAction(r), (counts.get(pickAction(r)) ?? 0) + 1);
    const walk = counts.get("walk") ?? 0;
    for (const [action, count] of counts) if (action !== "walk") expect(walk).toBeGreaterThan(count);
    expect(walk / rolls.length).toBeGreaterThan(0.6);
  });

  it("gives walks and idle pauses longer durations than the quick animations", () => {
    expect(durationFor("walk", 0.5)).toBeGreaterThan(durationFor("eat", 0.5));
    expect(durationFor("idle", 0.5)).toBeGreaterThan(durationFor("fart", 0.5));
    expect(durationFor("sleep", 0)).toBeGreaterThanOrEqual(6);
  });
});
