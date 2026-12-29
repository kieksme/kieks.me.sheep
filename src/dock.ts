/**
 * Auto-hidden Dock (macOS only). Without accessibility permission macOS does not report
 * where it is, so it is estimated from the cursor position and tile size. A permanently
 * visible Dock is already part of the work area and does not need this.
 */
import type { Point } from "./game.js";
import type { Rect } from "./sheep.js";

export interface DockSettings { height: number }

const PADDING = 20; // margin around the tiles

/** Only an auto-hidden Dock at the bottom edge counts. */
export function parseDock(autohide: string, orientation: string, tilesize: string): DockSettings | null {
  if (autohide !== "1" || (orientation !== "" && orientation !== "bottom")) return null;
  return { height: (Number(tilesize) || 48) + PADDING };
}

/** The Dock slides out at the bottom edge and stays while the cursor is over it. */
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
