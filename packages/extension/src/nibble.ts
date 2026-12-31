/**
 * Eating letters: a letter is swapped for a space of the same text node, so the page keeps its
 * structure and layout. Every bite is noted down and can be put back. Nothing leaves the page.
 */
import type { Point } from "../../../src/game.js";

export interface Meal { letter: string; from: Point; color: string; font: string }
interface Bite { node: Text; offset: number; letter: string }

const GAP = "\u00a0"; // keeps the line from breaking at the hole
const REACH = 150; // px around the mouth
const STEP = 14; // px between the spots that are checked
const OFF_LIMITS = "input, textarea, select, button, script, style, noscript, [contenteditable]";

/** Letters only. Numbers stay, a sheep must not change prices or dates. */
export const edible = (char: string): boolean => /^\p{L}$/u.test(char);

/** Spots around the mouth, nearest first. */
const SPOTS: Point[] = [];
for (let y = -REACH; y <= REACH; y += STEP) {
  for (let x = -REACH; x <= REACH; x += STEP) if (Math.hypot(x, y) <= REACH) SPOTS.push({ x, y });
}
SPOTS.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y));

export class Nibbler {
  private bites: Bite[] = [];

  take(node: Text, offset: number): string | null {
    const letter = node.data.charAt(offset);
    if (!edible(letter)) return null;
    node.data = node.data.slice(0, offset) + GAP + node.data.slice(offset + 1);
    this.bites.push({ node, offset, letter });
    return letter;
  }

  /** Puts all letters back, except where the page has changed the text in the meantime. */
  restore(): void {
    for (const { node, offset, letter } of this.bites.reverse()) {
      if (node.data.charAt(offset) === GAP) node.data = node.data.slice(0, offset) + letter + node.data.slice(offset + 1);
    }
    this.bites = [];
  }

  /** Eats the letter closest to the mouth (viewport coordinates), if there is one in reach. */
  bite(doc: Document, mouth: Point): Meal | null {
    for (const spot of SPOTS) {
      const point = { x: mouth.x + spot.x, y: mouth.y + spot.y };
      const caret = doc.caretRangeFromPoint(point.x, point.y);
      const node = caret?.startContainer;
      if (!(node instanceof Text) || !node.parentElement) continue;
      const parent = node.parentElement;
      if (parent.isContentEditable || parent.closest(OFF_LIMITS)) continue;
      for (const offset of [caret!.startOffset, caret!.startOffset - 1]) {
        if (offset < 0 || !edible(node.data.charAt(offset))) continue;
        const range = doc.createRange();
        range.setStart(node, offset);
        range.setEnd(node, offset + 1);
        const box = range.getBoundingClientRect();
        // The browser reports the closest text, even if the spot is far away from it
        if (point.x < box.left - 2 || point.x > box.right + 2 || point.y < box.top || point.y > box.bottom) continue;
        const { color, font } = getComputedStyle(parent);
        const letter = this.take(node, offset)!;
        return { letter, from: { x: box.left, y: box.bottom }, color, font };
      }
    }
    return null;
  }
}
