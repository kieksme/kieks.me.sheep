import { describe, expect, it } from "vitest";
import { isStatus, newEntry, tickSay, validName, validText } from "../src/roster.js";

describe("roster", () => {
  it("accepts letters, digits, spaces and hyphens in names", () => {
    expect(validName("Lotte 2")).toBe(true);
    expect(validName("Schäfchen-Ü")).toBe(true);
  });

  it("rejects empty, markup-like, leading-dash and overlong names", () => {
    expect(validName("")).toBe(false);
    expect(validName("<b>x</b>")).toBe(false);
    expect(validName("-x")).toBe(false);
    expect(validName("x".repeat(25))).toBe(false);
  });

  it("accepts only non-blank messages up to 120 characters", () => {
    expect(validText("Tests are green")).toBe(true);
    expect(validText("  ")).toBe(false);
    expect(validText("x".repeat(120))).toBe(true);
    expect(validText("x".repeat(121))).toBe(false);
  });

  it("knows the four statuses", () => {
    expect(isStatus("working")).toBe(true);
    expect(isStatus("napping")).toBe(false);
  });

  it("makes IDs from serial numbers", () => {
    expect(newEntry(3)).toEqual({ id: "s3", name: "Sheep 3", status: null, say: null });
  });

  it("counts down speech and clears it when time is up", () => {
    const roster = [{ ...newEntry(1), say: { text: "hi", left: 1 } }];
    expect(tickSay(roster, 0.5)[0].say).toEqual({ text: "hi", left: 0.5 });
    expect(tickSay(roster, 2)[0].say).toBeNull();
  });
});
