import { describe, expect, it } from "vitest";
import { parallaxOffset } from "../src/client/parallax.js";

describe("parallaxOffset", () => {
  it("keeps a layer still at speed 0", () => {
    expect(parallaxOffset(500, 0)).toBe(0);
  });
  it("moves a layer up slower than the page", () => {
    expect(parallaxOffset(400, 0.25)).toBe(-100);
  });
  it("starts at zero when the page is not scrolled", () => {
    expect(parallaxOffset(0, 0.5)).toBe(0);
  });
});
