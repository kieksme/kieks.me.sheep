import "@fontsource/hanken-grotesk/latin-800.css";
import "@fontsource/hanken-grotesk/latin-900.css";
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-700.css";
import "./style.css";
import { drawDropping, drawFinger, drawSheep } from "../../src/draw.js";
import { act, createGame, grab, hitSheep, poke, release, tick, type Point } from "../../src/game.js";
import type { Action } from "../../src/sheep.js";
import { toWorld, type View } from "./world.js";

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const perches = [...document.querySelectorAll("[data-perch]")];
// Sprachwahl: Der Dropdown springt direkt zur gewählten Sprachseite.
document.querySelector<HTMLSelectElement>("#lang")?.addEventListener("change", (event) => {
  location.href = (event.target as HTMLSelectElement).value;
});

const pauseButton = document.querySelector<HTMLButtonElement>('[data-action="pause"]')!;

const view = (): View => ({
  scrollX, scrollY,
  width: document.documentElement.clientWidth,
  height: document.documentElement.clientHeight,
});
const world = () => toWorld(view(), perches.map((el) => el.getBoundingClientRect()));

let game = createGame(world().screens[0]);
let cursor: Point = { x: 0, y: 0 };
// Wer weniger Bewegung möchte, startet mit pausiertem Schaf (WCAG 2.2.2 / 2.3.3).
let paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
let last = performance.now();
let clock = 0;

function setPaused(value: boolean): void {
  paused = value;
  pauseButton.textContent = (paused ? pauseButton.dataset.resume : pauseButton.dataset.pause) ?? "";
  pauseButton.setAttribute("aria-pressed", String(paused));
}

function resize(): void {
  const { width, height } = view();
  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
}

function frame(now: number): void {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  const current = world();
  if (!paused) {
    clock += dt * 1000;
    game = tick(game, current, dt, cursor);
  } else if (game.grab) {
    game = tick(game, current, 0, cursor);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, -scrollX * devicePixelRatio, -scrollY * devicePixelRatio);
  for (const d of game.droppings) drawDropping(ctx, d);
  drawSheep(ctx, game.sheep, clock);
  if (game.finger) drawFinger(ctx, game.finger);
  requestAnimationFrame(frame);
}

const point = (e: { clientX: number; clientY: number }): Point => ({ x: e.clientX + scrollX, y: e.clientY + scrollY });

addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  cursor = point(event);
  if (!hitSheep(game.sheep, cursor)) return;
  event.preventDefault(); // kein Textmarkieren beim Ziehen
  game = grab(game, cursor);
  setPaused(false); // sonst bliebe das Schaf nach dem Loslassen in der Luft hängen
  document.body.style.cursor = "grabbing";
});

addEventListener("pointermove", (event) => {
  cursor = point(event);
  if (!game.grab) document.body.style.cursor = hitSheep(game.sheep, cursor) ? "grab" : "";
});

for (const type of ["pointerup", "pointercancel", "blur"]) {
  addEventListener(type, () => {
    if (!game.grab) return;
    game = release(game, world().screens);
    document.body.style.cursor = "";
  });
}

// Touch: nur dann nicht scrollen, wenn der Finger auf dem Schaf liegt
addEventListener("touchstart", (event) => {
  if (hitSheep(game.sheep, point(event.touches[0]))) event.preventDefault();
}, { passive: false });

document.querySelector(".controls")!.addEventListener("click", (event) => {
  const action = (event.target as Element).closest("button")?.dataset.action;
  if (!action) return;
  if (action === "pause") return setPaused(!paused);
  setPaused(false); // wer klickt, will etwas sehen
  game = action === "poke" ? poke(game) : act(game, action as Action);
});

addEventListener("resize", resize);
resize();
setPaused(paused);
requestAnimationFrame(frame);
