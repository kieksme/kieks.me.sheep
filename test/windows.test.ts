import { describe, expect, it } from "vitest";
import { toPlatforms } from "../src/windows.js";

const b = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

describe("toPlatforms", () => {
  it("filters tiny windows", () => {
    expect(toPlatforms([b(10, 125, 500, 400), b(0, 0, 20, 20)])).toEqual([{ x: 10, y: 125, width: 500 }]);
  });
  it("cuts out hidden parts (frontmost window first)", () => {
    expect(toPlatforms([b(200, 50, 200, 200), b(0, 100, 600, 400)])).toEqual([
      { x: 200, y: 50, width: 200 },
      { x: 0, y: 100, width: 200 },
      { x: 400, y: 100, width: 200 },
    ]);
  });
  it("drops completely hidden edges", () => {
    expect(toPlatforms([b(0, 0, 800, 600), b(100, 100, 300, 300)])).toHaveLength(1);
  });
});
