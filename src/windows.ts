import type { Platform, Wall } from "./sheep.js";

/** Fensterrechtecke kommen vom Rust-Backend, das vorderste zuerst. Nur Position und Größe. */
export interface Bounds { x: number; y: number; width: number; height: number }

type Segment = [left: number, right: number];

const MIN_SEGMENT = 32;

const walkable = (b: Bounds): boolean => b.width >= 200 && b.height >= 100;

/** Schneidet aus den Kantenstücken alles heraus, was ein davor liegendes Fenster verdeckt. */
function uncovered(segments: Segment[], y: number, front: Bounds[]): Segment[] {
  return front
    .filter((f) => y >= f.y && y < f.y + f.height)
    .reduce(
      (rest, f) =>
        rest.flatMap(([left, right]): Segment[] => {
          const cut: Segment[] = [
            [left, Math.min(right, f.x)],
            [Math.max(left, f.x + f.width), right],
          ];
          return cut.filter(([a, b]) => b > a);
        }),
      segments,
    );
}

/** Wandelt Fenster-Bounds (vorne → hinten) in die sichtbaren, begehbaren Oberkanten um. */
export function toPlatforms(windows: Bounds[]): Platform[] {
  return windows.flatMap((b, i) => {
    if (!walkable(b)) return [];
    return uncovered([[b.x, b.x + b.width]], b.y, windows.slice(0, i))
      .filter(([left, right]) => right - left >= MIN_SEGMENT)
      .map(([left, right]) => ({ x: left, y: b.y, width: right - left }));
  });
}

/** Sichtbare Seitenkanten zum Hochklettern. Verdeckt ist auch hier gleich unbegehbar. */
export function toWalls(windows: Bounds[]): Wall[] {
  return windows.flatMap((b, i) => {
    if (!walkable(b)) return [];
    const sides = [{ x: b.x, dir: 1 as const }, { x: b.x + b.width, dir: -1 as const }];
    return sides.flatMap(({ x, dir }) => {
      const front = windows.slice(0, i).filter((f) => x >= f.x && x <= f.x + f.width);
      // Nur durchgehend ab Oberkante: dort muss das Schaf oben ankommen
      let bottom = b.y + b.height;
      for (const f of front) if (f.y + f.height > b.y) bottom = Math.min(bottom, f.y);
      return bottom - b.y >= MIN_SEGMENT ? [{ x, dir, top: b.y, bottom }] : [];
    });
  });
}
