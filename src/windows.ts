import type { Platform, Wall } from "./sheep.js";

/** Window rectangles come from the Rust backend, frontmost first. Position and size only. */
export interface Bounds { x: number; y: number; width: number; height: number }

type Segment = [left: number, right: number];

const MIN_SEGMENT = 32;

const walkable = (b: Bounds): boolean => b.width >= 200 && b.height >= 100;

/** Cuts out of the edge segments everything hidden by a window in front. */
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

/** Turns window bounds (front → back) into the visible, walkable top edges. */
export function toPlatforms(windows: Bounds[]): Platform[] {
  return windows.flatMap((b, i) => {
    if (!walkable(b)) return [];
    return uncovered([[b.x, b.x + b.width]], b.y, windows.slice(0, i))
      .filter(([left, right]) => right - left >= MIN_SEGMENT)
      .map(([left, right]) => ({ x: left, y: b.y, width: right - left }));
  });
}

/** Visible side edges for climbing. Hidden parts are not walkable here either. */
export function toWalls(windows: Bounds[]): Wall[] {
  return windows.flatMap((b, i) => {
    if (!walkable(b)) return [];
    const sides = [{ x: b.x, dir: 1 as const }, { x: b.x + b.width, dir: -1 as const }];
    return sides.flatMap(({ x, dir }) => {
      const front = windows.slice(0, i).filter((f) => x >= f.x && x <= f.x + f.width);
      // Only contiguous from the top edge: the sheep has to arrive up there
      let bottom = b.y + b.height;
      for (const f of front) if (f.y + f.height > b.y) bottom = Math.min(bottom, f.y);
      return bottom - b.y >= MIN_SEGMENT ? [{ x, dir, top: b.y, bottom }] : [];
    });
  });
}
