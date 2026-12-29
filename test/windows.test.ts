import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { toPlatforms, WINDOW_SCRIPT } from "../src/windows.js";

const b = (X: number, Y: number, Width: number, Height: number) => ({ X, Y, Width, Height });

describe("toPlatforms", () => {
  it("filtert Mini-Fenster", () => {
    expect(toPlatforms(JSON.stringify([b(10, 125, 500, 400), b(0, 0, 20, 20)]))).toEqual([{ x: 10, y: 125, width: 500 }]);
  });
  it("schneidet verdeckte Stücke heraus (vorderstes Fenster zuerst)", () => {
    const front = b(200, 50, 200, 200);
    const back = b(0, 100, 600, 400);
    expect(toPlatforms(JSON.stringify([front, back]))).toEqual([
      { x: 200, y: 50, width: 200 },
      { x: 0, y: 100, width: 200 },
      { x: 400, y: 100, width: 200 },
    ]);
  });
  it("lässt komplett verdeckte Kanten weg", () => {
    expect(toPlatforms(JSON.stringify([b(0, 0, 800, 600), b(100, 100, 300, 300)]))).toHaveLength(1);
  });
  it("übersteht kaputte Ausgabe", () => {
    expect(toPlatforms("nope")).toEqual([]);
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
