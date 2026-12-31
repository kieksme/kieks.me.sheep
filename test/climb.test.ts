import { describe, expect, it } from "vitest";
import { dockRect, parseDock } from "../src/dock.js";
import { step, type Sheep, type World } from "../src/sheep.js";
import { toWalls } from "../src/windows.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const window = { x: 300, y: 300, width: 300, height: 200 };
const walls = toWalls([window]);
const world: World = { screens: [screen], platforms: [{ x: 300, y: 300, width: 300 }], walls };
const walking: Sheep = { x: 200, y: 600, dir: 1, action: "walk", timer: 100, vy: 0 };
const yes = () => 0;

const run = (s: Sheep, w: World, frames: number, until?: (s: Sheep) => boolean) => {
  for (let i = 0; i < frames && !until?.(s); i++) s = step(s, w, 0.02, yes);
  return s;
};
const climbing = (s: Sheep) => s.action === "climb";

describe("climbing", () => {
  it("climbs up the window side and stands on top of the window", () => {
    const onWall = run(walking, world, 200, climbing);
    expect(onWall).toMatchObject({ action: "climb", x: 236, dir: 1 });
    const top = run(onWall, world, 2000, (s) => !climbing(s));
    expect(top).toMatchObject({ action: "walk", x: 300, y: 300 });
  });
  it("falls when the window disappears while climbing", () => {
    const onWall = run(walking, world, 200, climbing);
    expect(run(onWall, { ...world, walls: [] }, 1).action).toBe("fall");
  });
  it("climbs the screen edge and lets go at the top", () => {
    const onWall = run({ ...walking, x: 735 }, { ...world, walls: [] }, 20, climbing);
    expect(onWall).toMatchObject({ x: 736, wall: { screen: true } });
    expect(run(onWall, world, 2000, (s) => s.action === "fall").y).toBe(64);
  });
  it("ignores hidden window sides", () => {
    const cover = { x: 250, y: 250, width: 100, height: 400 };
    expect(toWalls([cover, window]).filter((w) => w.top === 300)).toEqual([
      { x: 600, dir: -1, top: 300, bottom: 500 },
    ]);
  });
});

describe("Dock", () => {
  const settings = parseDock("1", "", "64");
  it("only counts at the bottom and with auto-hide", () => {
    expect(settings).toEqual({ height: 84 });
    expect(parseDock("0", "bottom", "64")).toBeNull();
    expect(parseDock("1", "left", "64")).toBeNull();
  });
  it("slides out at the edge and stays while hovered", () => {
    expect(dockRect(null, { x: 10, y: 550 }, [screen], settings)).toBeNull();
    const dock = dockRect(null, { x: 10, y: 599 }, [screen], settings);
    expect(dock).toMatchObject({ y: 516, height: 84 });
    expect(dockRect(dock, { x: 10, y: 550 }, [screen], settings)).not.toBeNull();
    expect(dockRect(dock, { x: 10, y: 500 }, [screen], settings)).toBeNull();
  });
  it("pushes the sheep up, it hops and lands on the Dock", () => {
    const up: World = { ...world, platforms: [], walls: [], dock: dockRect(null, { x: 10, y: 600 }, [screen], settings) };
    let s: Sheep = { ...walking, action: "idle" };
    let highest = s.y;
    for (let i = 0; i < 90; i++) {
      s = step(s, up, 0.02, () => 0.75);
      highest = Math.min(highest, s.y);
    }
    expect(highest).toBeLessThan(480);
    expect(s).toMatchObject({ y: 516, action: "idle" });
  });
});

describe("rolling over the top edge", () => {
  it("stays on the edge for a moment, then walks on", () => {
    const screen = { x: 0, y: 0, width: 800, height: 600 };
    const wall = { x: 300, dir: 1 as const, top: 200, bottom: 500 };
    const world = { screens: [screen], platforms: [], walls: [wall] };
    let sheep = { x: 236, y: 201, dir: 1 as const, action: "climb" as const, timer: 0, vy: 0, wall };
    sheep = step(sheep, world, 0.1, () => 0.5);
    expect(sheep.action).toBe("climb");
    expect(sheep.corner).toBe(0);
    for (let i = 0; i < 10; i++) sheep = step(sheep, world, 0.1, () => 0.5);
    expect(sheep.corner).toBeUndefined();
    expect(sheep.action).not.toBe("climb");
  });
});
