import { SIZE, step, stepDropping, type Action, type Dropping, type Platform, type Sheep, type World } from "./sheep.js";

declare global {
  interface Window {
    schaf?: { on(channel: "platforms" | "action", cb: (data: unknown) => void): void };
  }
}

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const world: World = { width: innerWidth, floor: innerHeight, platforms: [] };
let sheep: Sheep = { x: innerWidth / 2, y: 100, dir: 1, action: "fall", timer: 0, vy: 0 };
let droppings: Dropping[] = [];
let previous: Action = sheep.action;
let last = performance.now();

window.schaf?.on("platforms", (p) => (world.platforms = p as Platform[]));
window.schaf?.on("action", (a) => (sheep = { ...sheep, action: a as Action, timer: 3 }));

function circle(x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawSheep(t: number): void {
  const { x, y, dir, action } = sheep;
  ctx.save();
  ctx.translate(x + SIZE / 2, y);
  ctx.scale(dir, 1);
  const swing = action === "walk" ? Math.sin(t / 100) * 4 : 0;
  ctx.fillStyle = "#333";
  ctx.fillRect(-16 + swing, -16, 6, 16);
  ctx.fillRect(10 - swing, -16, 6, 16);
  for (const [cx, cy] of [[-16, -28], [-4, -36], [10, -34], [14, -24], [0, -22], [-12, -20]]) {
    circle(cx, cy, 13, "#f4f1ea");
  }
  const headY = action === "eat" ? -10 + Math.sin(t / 120) * 2 : -38;
  circle(24, headY, 11, "#333");
  circle(27, headY - 3, 2.5, "#fff");
  if (action === "eat") {
    ctx.fillStyle = "#4a9d3f";
    for (const gx of [28, 33, 38]) ctx.fillRect(gx, -7, 2, 7);
  }
  if (action === "fart") {
    const puff = (t / 40) % 24;
    ctx.globalAlpha = 1 - puff / 24;
    circle(-34 - puff, -22, 7 + puff / 3, "#a8c66c");
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  sheep = step(sheep, world, dt);
  if (sheep.action === "poop" && previous !== "poop") {
    droppings.push({ x: sheep.x + SIZE / 2 - sheep.dir * 26, y: sheep.y, vy: 0, age: 0 });
  }
  previous = sheep.action;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  droppings = droppings.map((d) => stepDropping(d, world, dt)).filter((d) => d.age <= 20);
  for (const d of droppings) {
    for (const [dx, dy] of [[-4, -3], [4, -3], [0, -8]]) circle(d.x + dx, d.y + dy, 4, "#5a3a22");
  }
  drawSheep(now);
  requestAnimationFrame(frame);
}

canvas.width = innerWidth;
canvas.height = innerHeight;
requestAnimationFrame(frame);
