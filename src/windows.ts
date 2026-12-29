import type { Platform, Wall } from "./sheep.js";

/**
 * JXA-Skript: liefert Position und Größe sichtbarer Fenster, das vorderste zuerst.
 * Greift pro Fenster nur auf Ebene und Bounds zu, nie auf Titel oder App-Namen
 * (Datensparsamkeit). Deshalb wird die Liste nicht als Ganzes entpackt.
 */
export const WINDOW_SCRIPT = `
ObjC.import('CoreGraphics');
const list = ObjC.castRefToObject($.CGWindowListCopyWindowInfo(17, 0));
const bounds = [];
for (let i = 0; i < list.count; i++) {
  const w = list.objectAtIndex(i);
  if (ObjC.unwrap(w.objectForKey('kCGWindowLayer')) === 0) {
    bounds.push(ObjC.deepUnwrap(w.objectForKey('kCGWindowBounds')));
  }
}
JSON.stringify(bounds);
`;

interface Bounds { X: number; Y: number; Width: number; Height: number }

type Segment = [left: number, right: number];

const MIN_SEGMENT = 32;

const parse = (json: string): Bounds[] => {
  try {
    const windows: unknown = JSON.parse(json);
    return Array.isArray(windows) ? (windows as Bounds[]) : [];
  } catch {
    return [];
  }
};

const walkable = (b: Bounds): boolean => b.Width >= 200 && b.Height >= 100;

/** Schneidet aus den Kantenstücken alles heraus, was ein davor liegendes Fenster verdeckt. */
function uncovered(segments: Segment[], y: number, front: Bounds[]): Segment[] {
  return front
    .filter((f) => y >= f.Y && y < f.Y + f.Height)
    .reduce(
      (rest, f) =>
        rest.flatMap(([left, right]): Segment[] => {
          const cut: Segment[] = [
            [left, Math.min(right, f.X)],
            [Math.max(left, f.X + f.Width), right],
          ];
          return cut.filter(([a, b]) => b > a);
        }),
      segments,
    );
}

/** Wandelt Fenster-Bounds (vorne → hinten) in die sichtbaren, begehbaren Oberkanten um. */
export function toPlatforms(json: string): Platform[] {
  const windows = parse(json);
  return windows.flatMap((b, i) => {
    if (!walkable(b)) return [];
    return uncovered([[b.X, b.X + b.Width]], b.Y, windows.slice(0, i))
      .filter(([left, right]) => right - left >= MIN_SEGMENT)
      .map(([left, right]) => ({ x: left, y: b.Y, width: right - left }));
  });
}

/** Sichtbare Seitenkanten zum Hochklettern. Verdeckt ist auch hier gleich unbegehbar. */
export function toWalls(json: string): Wall[] {
  const windows = parse(json);
  return windows.flatMap((b, i) => {
    if (!walkable(b)) return [];
    const sides = [{ x: b.X, dir: 1 as const }, { x: b.X + b.Width, dir: -1 as const }];
    return sides.flatMap(({ x, dir }) => {
      const front = windows.slice(0, i).filter((f) => x >= f.X && x <= f.X + f.Width);
      // Nur durchgehend ab Oberkante: dort muss das Schaf oben ankommen
      let bottom = b.Y + b.Height;
      for (const f of front) if (f.Y + f.Height > b.Y) bottom = Math.min(bottom, f.Y);
      return bottom - b.Y >= MIN_SEGMENT ? [{ x, dir, top: b.Y, bottom }] : [];
    });
  });
}
