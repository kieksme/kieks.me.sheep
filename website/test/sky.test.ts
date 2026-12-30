import { describe, expect, it } from "vitest";
import { skyFor } from "../src/client/sky.js";

describe("skyFor", () => {
  it("gives each part of the day its own sky", () => {
    const tops = [7, 12, 18, 23].map((h) => skyFor(h).top);
    expect(new Set(tops).size).toBe(4);
  });
  it("treats night hours after midnight as night", () => {
    expect(skyFor(3)).toEqual(skyFor(23));
  });
});
