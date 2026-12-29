/**
 * Automatisch ausgeblendetes Dock (nur macOS). macOS meldet ohne Bedienungshilfen-Rechte nicht,
 * wo es gerade ist, deshalb wird es aus Mausposition und Kachelgröße geschätzt. Ein dauerhaft
 * sichtbares Dock steckt schon in der Arbeitsfläche und braucht das nicht.
 */
import type { Point } from "./game.js";
import type { Rect } from "./sheep.js";

export interface DockSettings { height: number }

const PADDING = 20; // Rand um die Kacheln

/** Nur ein automatisch ausgeblendetes Dock am unteren Rand zählt. */
export function parseDock(autohide: string, orientation: string, tilesize: string): DockSettings | null {
  if (autohide !== "1" || (orientation !== "" && orientation !== "bottom")) return null;
  return { height: (Number(tilesize) || 48) + PADDING };
}

/** Das Dock fährt am unteren Rand aus und bleibt, solange die Maus darüber ist. */
export function dockRect(previous: Rect | null, cursor: Point, screens: Rect[], settings: DockSettings | null): Rect | null {
  if (!settings) return null;
  const screen = screens.find(
    (s) => cursor.x >= s.x && cursor.x < s.x + s.width && cursor.y >= s.y && cursor.y <= s.y + s.height,
  );
  if (!screen) return null;
  const bottom = screen.y + screen.height;
  const reach = previous && previous.y + previous.height === bottom ? settings.height : 2;
  if (cursor.y < bottom - reach) return null;
  return { x: screen.x, y: bottom - settings.height, width: screen.width, height: settings.height };
}
