/**
 * Übersetzt die Seite in die Welt der Schaf-Simulation: Der sichtbare Ausschnitt ist der
 * „Bildschirm“, die Karten sind die „Fenster“. Alles in Dokumentkoordinaten.
 */
import type { Platform, Rect, Wall, World } from "../../src/sheep.js";

export interface View { scrollX: number; scrollY: number; width: number; height: number }
/** Wie `DOMRect`: relativ zum sichtbaren Ausschnitt. */
export interface Box { left: number; top: number; width: number; height: number }

export function toWorld(view: View, boxes: Box[]): World & { screens: Rect[] } {
  const cards = boxes.map((b) => ({ x: b.left + view.scrollX, y: b.top + view.scrollY, width: b.width, height: b.height }));
  const platforms: Platform[] = cards.map(({ x, y, width }) => ({ x, y, width }));
  const walls: Wall[] = cards.flatMap(({ x, y, width, height }) => [
    { x, dir: 1, top: y, bottom: y + height },
    { x: x + width, dir: -1, top: y, bottom: y + height },
  ]);
  const screens = [{ x: view.scrollX, y: view.scrollY, width: view.width, height: view.height }];
  return { screens, platforms, walls };
}
