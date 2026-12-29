import { describe, expect, it } from "vitest";
import { dockRect, parseDock } from "../src/dock.js";
import { step, type Sheep, type World } from "../src/sheep.js";
import { toWalls } from "../src/windows.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const window = { X: 300, Y: 300, Width: 300, Height: 200 };
const walls = toWalls(JSON.stringify([window]));
const world: World = { screens: [screen], platforms: [{ x: 300, y: 300, width: 300 }], walls };
const walking: Sheep = { x: 200, y: 600, dir: 1, action: "walk", timer: 100, vy: 0 };
const yes = () => 0;

const run = (s: Sheep, w: World, frames: number, until?: (s: Sheep) => boolean) => {
  for (let i = 0; i < frames && !until?.(s); i++) s = step(s, w, 0.02, yes);
  return s;
};
const climbing = (s: Sheep) => s.action === "climb";

describe("Klettern", () => {
  it("klettert an der Fensterseite hoch und steht oben auf dem Fenster", () => {
    const onWall = run(walking, world, 200, climbing);
    expect(onWall).toMatchObject({ action: "climb", x: 236, dir: 1 });
    const top = run(onWall, world, 2000, (s) => !climbing(s));
    expect(top).toMatchObject({ action: "walk", x: 300, y: 300 });
  });
  it("fällt, wenn das Fenster beim Klettern verschwindet", () => {
    const onWall = run(walking, world, 200, climbing);
    expect(run(onWall, { ...world, walls: [] }, 1).action).toBe("fall");
  });
  it("klettert den Bildschirmrand hoch und lässt oben los", () => {
    const onWall = run({ ...walking, x: 735 }, { ...world, walls: [] }, 20, climbing);
    expect(onWall).toMatchObject({ x: 736, wall: { screen: true } });
    expect(run(onWall, world, 2000, (s) => s.action === "fall").y).toBe(64);
  });
  it("ignoriert verdeckte Fensterseiten", () => {
    const cover = { X: 250, Y: 250, Width: 100, Height: 400 };
    expect(toWalls(JSON.stringify([cover, window])).filter((w) => w.top === 300)).toEqual([
      { x: 600, dir: -1, top: 300, bottom: 500 },
    ]);
  });
});

describe("Dock", () => {
  const settings = parseDock("1", "", "64");
  it("zählt nur unten und nur bei Auto-Ausblenden", () => {
    expect(settings).toEqual({ height: 84 });
    expect(parseDock("0", "bottom", "64")).toBeNull();
    expect(parseDock("1", "left", "64")).toBeNull();
  });
  it("fährt am Rand aus und bleibt, solange die Maus darauf ist", () => {
    expect(dockRect(null, { x: 10, y: 550 }, [screen], settings)).toBeNull();
    const dock = dockRect(null, { x: 10, y: 599 }, [screen], settings);
    expect(dock).toMatchObject({ y: 516, height: 84 });
    expect(dockRect(dock, { x: 10, y: 550 }, [screen], settings)).not.toBeNull();
    expect(dockRect(dock, { x: 10, y: 500 }, [screen], settings)).toBeNull();
  });
  it("schubst das Schaf hoch, es springt und landet auf dem Dock", () => {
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
