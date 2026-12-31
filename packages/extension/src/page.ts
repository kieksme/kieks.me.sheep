/**
 * Turns a web page into the sheep's world: the viewport is the screen, visible boxes are
 * the windows. Works in document coordinates, so the sheep scrolls along with its perch.
 * Only sizes, positions and box styles are read, never text or form values.
 */
import type { WorldUpdate } from "../../../src/brain.js";
import type { Bounds } from "../../../src/windows.js";

export interface View { scrollX: number; scrollY: number; width: number; height: number }
/** Like `DOMRect`: relative to the viewport. */
export interface Box { left: number; top: number; width: number; height: number }
export interface BoxStyle {
  visibility: string; opacity: string; backgroundColor: string; backgroundImage: string;
  borderTopWidth: string; borderTopStyle: string; boxShadow: string;
}

const MEDIA = "img, video, canvas, iframe, table, pre";
const BOXES = "header, nav, main, section, article, aside, footer, form, fieldset, figure, blockquote, div, li, a";
const MAX_CANDIDATES = 600; // boxes looked at per scan, keeps huge pages cheap
const MAX_PERCHES = 60;
const MIN_WIDTH = 200; // smaller boxes are not walkable, see windows.ts
const MIN_HEIGHT = 100;
const BACKDROP = 0.95; // boxes that fill this share of the viewport are the page itself, not a window

export const onScreen = (box: Box, view: View): boolean =>
  box.width >= MIN_WIDTH && box.height >= MIN_HEIGHT
  && box.left < view.width && box.left + box.width > 0 && box.top < view.height && box.top + box.height > 0
  && !(box.width >= view.width * BACKDROP && box.height >= view.height * BACKDROP);

const transparent = (color: string): boolean => color === "transparent" || /^rgba\(.*, 0\)$/.test(color);

/** Does the box have an edge people can see? Otherwise the sheep would walk on thin air. */
export function visibleEdge(style: BoxStyle, media: boolean): boolean {
  if (style.visibility !== "visible" || Number(style.opacity) === 0) return false;
  return media || !transparent(style.backgroundColor) || style.backgroundImage !== "none" || style.boxShadow !== "none"
    || (style.borderTopStyle !== "none" && parseFloat(style.borderTopWidth) > 0);
}

/** Boxes in document order; later elements are usually painted on top, so they go to the front. */
export function toWorld(view: View, boxes: Box[]): WorldUpdate {
  const windows: Bounds[] = boxes
    .filter((box) => onScreen(box, view))
    .map((b) => ({ x: b.left + view.scrollX, y: b.top + view.scrollY, width: b.width, height: b.height }))
    .reverse();
  return { screens: [{ x: view.scrollX, y: view.scrollY, width: view.width, height: view.height, css: 1 }], windows, dock: null };
}

/** Finds the elements the sheep may walk on right now. */
export function findPerches(doc: Document, view: View): Element[] {
  const perches: Element[] = [];
  let looked = 0;
  for (const el of doc.querySelectorAll(`${MEDIA}, ${BOXES}`)) {
    if (!onScreen(el.getBoundingClientRect(), view)) continue;
    if (visibleEdge(getComputedStyle(el), el.matches(MEDIA))) perches.push(el);
    if (++looked >= MAX_CANDIDATES || perches.length >= MAX_PERCHES) break;
  }
  return perches;
}
