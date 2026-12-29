import type { Platform } from "./sheep.js";

/**
 * JXA-Skript: liefert Position und Größe sichtbarer Fenster.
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

/** Wandelt Fenster-Bounds in begehbare Oberkanten relativ zum Overlay um. */
export function toPlatforms(json: string, origin: { x: number; y: number }): Platform[] {
  try {
    return (JSON.parse(json) as Bounds[])
      .filter((b) => b.Width >= 200 && b.Height >= 100)
      .map((b) => ({ x: b.X - origin.x, y: b.Y - origin.y, width: b.Width }));
  } catch {
    return [];
  }
}
