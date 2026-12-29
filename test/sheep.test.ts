import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { groundBelow, pickAction, step, stepDropping, type Sheep, type World } from "../src/sheep.js";
import { toPlatforms, WINDOW_SCRIPT } from "../src/windows.js";

const world: World = { width: 800, floor: 600, platforms: [{ x: 100, y: 300, width: 300 }] };
const sheep: Sheep = { x: 200, y: 300, dir: 1, action: "walk", timer: 5, vy: 0 };

describe("sheep", () => {
  it("steht auf Fenstern, sonst auf dem Boden", () => {
    expect(groundBelow(200, 300, world)).toBe(300);
    expect(groundBelow(600, 300, world)).toBe(600);
  });
  it("läuft in Blickrichtung", () => {
    expect(step(sheep, world, 0.5).x).toBe(220);
  });
  it("dreht am Bildschirmrand um", () => {
    const s = step({ ...sheep, x: 735, y: 600 }, world, 1);
    expect(s).toMatchObject({ x: 736, dir: -1 });
  });
  it("fällt, wenn das Fenster verschwindet", () => {
    expect(step(sheep, { ...world, platforms: [] }, 0.1).action).toBe("fall");
  });
  it("landet nach dem Fall auf dem Boden", () => {
    let s = sheep;
    for (let i = 0; i < 60; i++) s = step(s, { ...world, platforms: [] }, 0.02, () => 0.8);
    expect(s).toMatchObject({ y: 600, vy: 0 });
    expect(s.action).not.toBe("fall");
  });
  it("lässt auch Häufchen fallen, wenn das Fenster verschwindet", () => {
    const d = { x: 200, y: 300, vy: 0, age: 0 };
    expect(stepDropping(d, world, 0.1).y).toBe(300);
    let falling = d;
    for (let i = 0; i < 60; i++) falling = stepDropping(falling, { ...world, platforms: [] }, 0.02);
    expect(falling).toMatchObject({ y: 600, vy: 0 });
  });
  it("kann alles Wichtige", () => {
    expect([0, 0.6, 0.8, 0.9, 0.99].map(pickAction)).toEqual(["walk", "eat", "idle", "fart", "poop"]);
  });
});

describe("toPlatforms", () => {
  it("filtert Mini-Fenster und rechnet den Ursprung ab", () => {
    const json = JSON.stringify([
      { X: 10, Y: 125, Width: 500, Height: 400 },
      { X: 0, Y: 0, Width: 20, Height: 20 },
    ]);
    expect(toPlatforms(json, { x: 0, y: 25 })).toEqual([{ x: 10, y: 100, width: 500 }]);
  });
  it("übersteht kaputte Ausgabe", () => {
    expect(toPlatforms("nope", { x: 0, y: 0 })).toEqual([]);
  });
});

describe("WINDOW_SCRIPT", () => {
  // Nachbau der JXA-Brücke: prüft Logik und Schlüsselzugriffe, ersetzt keinen Test auf macOS.
  it("liefert nur Bounds normaler Fenster und liest keine anderen Schlüssel", () => {
    const bounds = { X: 1, Y: 2, Width: 300, Height: 400 };
    const windows = [
      { kCGWindowLayer: 0, kCGWindowBounds: bounds, kCGWindowName: "geheim", kCGWindowOwnerName: "App" },
      { kCGWindowLayer: 25, kCGWindowBounds: bounds, kCGWindowName: "Menüleiste", kCGWindowOwnerName: "App" },
    ];
    const read = new Set<string>();
    const list = {
      count: windows.length,
      objectAtIndex: (i: number) => ({
        objectForKey: (key: keyof (typeof windows)[number]) => {
          read.add(key);
          return windows[i][key];
        },
      }),
    };
    const same = (value: unknown) => value;
    const output = runInNewContext(WINDOW_SCRIPT, {
      ObjC: { import: () => undefined, castRefToObject: same, unwrap: same, deepUnwrap: same },
      $: { CGWindowListCopyWindowInfo: () => list },
    });
    expect(JSON.parse(output)).toEqual([bounds]);
    expect([...read].sort()).toEqual(["kCGWindowBounds", "kCGWindowLayer"]);
  });
});
