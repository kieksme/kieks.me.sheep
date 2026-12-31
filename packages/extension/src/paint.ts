/**
 * Painting over images: a canvas on top of the image, revealed stroke by stroke.
 * The image itself is never touched, so tidying up only means removing the canvas.
 */
import { drawSheep } from "../../../src/draw.js";
import { DEFAULT_LOOK, type Point } from "../../../src/game.js";
import { SIZE } from "../../../src/sheep.js";
import type { Box, View } from "./page.js";

export const PAINT_TIME = 6; // s for one picture
const ROWS = 6; // brush strokes from top to bottom
const MIN_SIDE = 80; // px, smaller images are icons
const MAX_PIXELS = 1600; // longest side of the canvas
const WOOL = ["#f4f1ea", "#f7b6cf", "#b5d8f7", "#d3c2f2", "#2b2b30"];

/** Where the brush is after the share `p` (0..1) of the picture: a zigzag from the top to the bottom. */
export function brushAt(p: number, width: number, height: number): Point {
  const t = Math.max(0, Math.min(1, p)) * ROWS;
  const row = Math.min(ROWS - 1, Math.floor(t));
  const along = t - row;
  return { x: width * (row % 2 ? 1 - along : along), y: (height * (row + 0.5)) / ROWS };
}

const distance = (p: Point, b: Box): number =>
  Math.hypot(Math.max(b.left - p.x, 0, p.x - b.left - b.width), Math.max(b.top - p.y, 0, p.y - b.top - b.height));

/** Index of the nearest image that is big enough, mostly in view and within `reach`; -1 if there is none. */
export function nearestImage(from: Point, boxes: Box[], view: View, reach: number): number {
  let best = -1;
  let shortest = reach;
  boxes.forEach((b, i) => {
    if (b.width < MIN_SIDE || b.height < MIN_SIDE) return;
    const x = b.left + b.width / 2;
    const y = b.top + b.height / 2;
    if (x < 0 || x > view.width || y < 0 || y > view.height) return;
    const d = distance(from, b);
    if (d <= shortest) {
      best = i;
      shortest = d;
    }
  });
  return best;
}

/** A sheep on a meadow. Every picture comes out a little different. */
function drawScene(ctx: CanvasRenderingContext2D, width: number, height: number, random: () => number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#7cc4f0");
  sky.addColorStop(1, "#e6f5fc");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const unit = Math.min(width, height);
  const blob = (x: number, y: number, rx: number, ry: number, color: string): void => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(width * (0.15 + random() * 0.7), height * 0.2, unit * 0.09, unit * 0.09, "#ffd84d");
  blob(width * 0.2, height * 1.05, width * 0.6, height * 0.4, "#8fcf6f");
  blob(width * 0.8, height * 1.1, width * 0.7, height * 0.42, "#6fb857");
  // Sheep are drawn in a box of SIZE pixels, about 1.4 times as wide with the head
  const count = Math.max(1, Math.min(3, Math.round(width / height)));
  const scale = (unit * 0.55) / SIZE;
  for (let i = 0; i < count; i++) {
    ctx.save();
    ctx.translate((width * (i + 0.5)) / count, height * (0.88 + random() * 0.06));
    ctx.scale(scale, scale);
    const look = { ...DEFAULT_LOOK, wool: WOOL[Math.floor(random() * WOOL.length)] };
    drawSheep(ctx, { x: -SIZE / 2, y: 0, dir: random() < 0.5 ? 1 : -1, action: "idle", timer: 0, vy: 0 }, 1000, look);
    ctx.restore();
  }
}

export class Painting {
  readonly canvas = document.createElement("canvas");
  progress = 0;
  private readonly ctx = this.canvas.getContext("2d")!;
  private readonly source: string;
  private readonly fill: CanvasPattern;

  constructor(readonly image: HTMLImageElement, random: () => number = Math.random) {
    const width = image.offsetWidth;
    const height = image.offsetHeight;
    const scale = Math.min(devicePixelRatio, MAX_PIXELS / Math.max(width, height));
    this.canvas.width = Math.round(width * scale);
    this.canvas.height = Math.round(height * scale);
    this.canvas.setAttribute("aria-hidden", "true");
    this.source = image.currentSrc;
    const scene = document.createElement("canvas");
    scene.width = this.canvas.width;
    scene.height = this.canvas.height;
    drawScene(scene.getContext("2d")!, scene.width, scene.height, random);
    this.fill = this.ctx.createPattern(scene, "no-repeat")!;
    this.place();
    image.after(this.canvas);
  }

  /** Keeps the canvas exactly on the image. False once the image is gone or shows something else. */
  place(): boolean {
    const { image, canvas } = this;
    if (!image.isConnected || image.currentSrc !== this.source || (this.progress > 0 && !canvas.isConnected)) return false;
    const style = getComputedStyle(image);
    const css = "all: initial !important; position: absolute !important; pointer-events: none !important; "
      + `left: ${image.offsetLeft}px !important; top: ${image.offsetTop}px !important; `
      + `width: ${image.offsetWidth}px !important; height: ${image.offsetHeight}px !important; `
      + `border-radius: ${style.borderRadius} !important; opacity: ${style.opacity} !important; `
      + `visibility: ${style.visibility} !important;`;
    if (canvas.dataset.css !== css) {
      canvas.dataset.css = css;
      canvas.style.cssText = css;
    }
    return true;
  }

  /** Continues the strokes for `dt` seconds. */
  paint(dt: number): void {
    const { ctx, canvas: { width, height } } = this;
    const from = this.progress;
    this.progress = Math.min(1, from + dt / PAINT_TIME);
    ctx.strokeStyle = this.fill;
    ctx.lineWidth = (height / ROWS) * 1.3;
    ctx.lineCap = "round";
    ctx.beginPath();
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const { x, y } = brushAt(from + ((this.progress - from) * i) / steps, width, height);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    if (this.progress < 1) return;
    ctx.fillStyle = this.fill; // fills the last gaps at the edges
    ctx.fillRect(0, 0, width, height);
  }

  /** Tip of the brush in viewport coordinates. */
  tip(): Point {
    const box = this.image.getBoundingClientRect();
    const { x, y } = brushAt(this.progress, box.width, box.height);
    return { x: box.left + x, y: box.top + y };
  }

  remove(): void {
    this.canvas.remove();
  }
}

/** A brush on a long pole, from the sheep's mouth to the canvas. */
export function drawBrush(ctx: CanvasRenderingContext2D, mouth: Point, tip: Point): void {
  const angle = Math.atan2(tip.y - mouth.y, tip.x - mouth.x);
  ctx.save();
  ctx.translate(tip.x, tip.y);
  ctx.rotate(angle);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#b5793c";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-Math.hypot(tip.x - mouth.x, tip.y - mouth.y), 0);
  ctx.lineTo(-22, 0);
  ctx.stroke();
  ctx.fillStyle = "#9aa3ad";
  ctx.fillRect(-24, -6, 9, 12);
  ctx.fillStyle = "#ff008f";
  ctx.beginPath();
  ctx.moveTo(-15, -7);
  ctx.quadraticCurveTo(-2, -8, 4, 0);
  ctx.quadraticCurveTo(-2, 8, -15, 7);
  ctx.fill();
  ctx.restore();
}
