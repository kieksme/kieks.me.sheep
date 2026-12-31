import { describe, expect, it } from "vitest";
import { createBrain, frame } from "../../../src/brain.js";
import { onScreen, toWorld, visibleEdge, type BoxStyle } from "../src/page.js";

const view = { scrollX: 0, scrollY: 1000, width: 1000, height: 800 };
const card = { left: 100, top: 300, width: 600, height: 200 };
const bare: BoxStyle = {
  visibility: "visible", opacity: "1", backgroundColor: "rgba(0, 0, 0, 0)", backgroundImage: "none",
  borderTopWidth: "0px", borderTopStyle: "none", boxShadow: "none",
};

describe("page", () => {
  it("turns boxes into windows in document coordinates, topmost first", () => {
    const world = toWorld(view, [card, { ...card, top: 550 }]);
    expect(world.screens).toEqual([{ x: 0, y: 1000, width: 1000, height: 800, css: 1 }]);
    expect(world.windows.map((w) => w.y)).toEqual([1550, 1300]);
  });
  it("ignores boxes that are too small, off screen or the page itself", () => {
    expect(onScreen(card, view)).toBe(true);
    expect(onScreen({ ...card, height: 40 }, view)).toBe(false);
    expect(onScreen({ ...card, top: 900 }, view)).toBe(false);
    expect(onScreen({ left: 0, top: 0, width: 1000, height: 5000 }, view)).toBe(false);
  });
  it("only accepts boxes with an edge people can see", () => {
    expect(visibleEdge(bare, false)).toBe(false);
    expect(visibleEdge(bare, true)).toBe(true);
    expect(visibleEdge({ ...bare, backgroundColor: "rgb(255, 255, 255)" }, false)).toBe(true);
    expect(visibleEdge({ ...bare, borderTopStyle: "solid", borderTopWidth: "1px" }, false)).toBe(true);
    expect(visibleEdge({ ...bare, opacity: "0" }, true)).toBe(false);
  });
  it("lets the sheep land on a card", () => {
    let brain = createBrain();
    const world = toWorld(view, [card]);
    for (let i = 0; i < 120; i++) brain = frame(brain, { cursor: { x: 0, y: 0 }, world }, 0.02, () => 0.75);
    expect(brain.flock[0].sheep.y).toBe(1300);
  });
  it("keeps the sheep in view after scrolling in both directions", () => {
    for (const scrollY of [0, 3000]) {
      let brain = createBrain();
      const go = (v: typeof view) => {
        for (let i = 0; i < 400; i++) brain = frame(brain, { cursor: { x: 0, y: 0 }, world: toWorld(v, []) }, 0.02, () => 0.75);
      };
      go(view);
      go({ ...view, scrollY });
      expect(brain.flock[0].sheep.y).toBeGreaterThan(scrollY);
      expect(brain.flock[0].sheep.y).toBeLessThanOrEqual(scrollY + view.height);
    }
  });
});
