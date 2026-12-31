import { describe, expect, it } from "vitest";
import { edible, Nibbler } from "../src/nibble.js";
import { brushAt, nearestImage } from "../src/paint.js";

const text = (data: string) => ({ data }) as Text;

describe("eating letters", () => {
  it("eats letters of any script, but no numbers, spaces or signs", () => {
    expect(["a", "Ä", "ж", "羊"].every(edible)).toBe(true);
    expect(["1", " ", "€", ".", "", "\u00a0"].some(edible)).toBe(false);
  });
  it("leaves a gap of the same length and puts everything back", () => {
    const node = text("Sheep 42");
    const nibbler = new Nibbler();
    expect(nibbler.take(node, 0)).toBe("S");
    expect(nibbler.take(node, 0)).toBeNull();
    expect(nibbler.take(node, 6)).toBeNull();
    nibbler.take(node, 4);
    expect(node.data).toBe("\u00a0hee\u00a0 42");
    nibbler.restore();
    expect(node.data).toBe("Sheep 42");
  });
  it("does not touch text the page has replaced since", () => {
    const node = text("Sheep");
    const nibbler = new Nibbler();
    nibbler.take(node, 2);
    node.data = "Other";
    nibbler.restore();
    expect(node.data).toBe("Other");
  });
});

describe("painting", () => {
  it("moves the brush in a zigzag over the whole picture", () => {
    expect(brushAt(0, 600, 300)).toEqual({ x: 0, y: 25 });
    expect(brushAt(1, 600, 300)).toEqual({ x: 0, y: 275 });
    expect(brushAt(1.5 / 6, 600, 300).x).toBeCloseTo(300);
  });
  it("picks the nearest image that is big enough, in view and in reach", () => {
    const view = { scrollX: 0, scrollY: 0, width: 1000, height: 800 };
    const box = (left: number, top: number, side = 200) => ({ left, top, width: side, height: side });
    const boxes = [box(600, 100), box(300, 100), box(110, 100, 20), box(100, 2000)];
    expect(nearestImage({ x: 100, y: 150 }, boxes, view, 1e9)).toBe(1);
    expect(nearestImage({ x: 100, y: 150 }, boxes, view, 100)).toBe(-1);
  });
});
