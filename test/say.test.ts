import { describe, expect, it } from "vitest";
import { fit } from "../src/draw.js";

// Each character is 10 units wide in these tests
const measure = (s: string) => s.length * 10;

describe("fit", () => {
  it("keeps text that already fits", () => {
    expect(fit("Tests are green", measure, 200)).toBe("Tests are green");
  });

  it("shortens long text with an ellipsis that fits", () => {
    const shown = fit("a".repeat(120), measure, 100);
    expect(shown.endsWith("…")).toBe(true);
    expect(measure(shown)).toBeLessThanOrEqual(100);
  });

  it("never returns more than one character when the width is tiny", () => {
    expect(fit("hello", measure, 5)).toBe("…");
  });
});
