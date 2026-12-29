import { drawDropping, drawFinger, drawSheep } from "./draw.js";
import type { Finger, Point } from "./game.js";
import type { Dropping, Sheep } from "./sheep.js";

interface State { sheep: Sheep; droppings: Dropping[]; finger: Finger | null; origin: Point }

declare global {
  interface Window {
    schaf?: { onState(cb: (state: unknown) => void): void; grab(): void; release(): void };
  }
}

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
let holding = false;

function resize(): void {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
}

function letGo(): void {
  if (!holding) return;
  holding = false;
  canvas.style.cursor = "grab";
  window.schaf?.release();
}

window.schaf?.onState((data) => {
  const { sheep, droppings, finger, origin } = data as State;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, -origin.x * devicePixelRatio, -origin.y * devicePixelRatio);
  for (const d of droppings) drawDropping(ctx, d);
  drawSheep(ctx, sheep, performance.now());
  if (finger) drawFinger(ctx, finger);
});

// Der Main-Prozess lässt Klicks nur direkt über dem Schaf durch bis hierher
addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  holding = true;
  canvas.style.cursor = "grabbing";
  window.schaf?.grab();
});
addEventListener("mouseup", letGo);
addEventListener("mousemove", (event) => {
  if (event.buttons === 0) letGo(); // Sicherheitsnetz, falls mouseup verloren geht
});
addEventListener("resize", resize);
canvas.style.cursor = "grab";
resize();
