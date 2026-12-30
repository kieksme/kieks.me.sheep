



import { drawDropping, drawFinger, drawSheep } from "../../../src/draw.js";
import { act, createGame, grab, hitSheep, poke, release, tick, type Point } from "../../../src/game.js";
import type { Action } from "../../../src/sheep.js";
import { toWorld, type View } from "../world.js";
import { parallaxOffset } from "./parallax.js";
import { skyFor } from "./sky.js";

// Himmel-Verlauf nach der Ortszeit des Besuchers.
const sky = skyFor(new Date().getHours());
document.documentElement.style.setProperty("--sky-top", sky.top);
document.documentElement.style.setProperty("--sky-bottom", sky.bottom);

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const perches = [...document.querySelectorAll<HTMLElement>("[data-perch]")];
// Feature "windows": the × closes a card, the restore button brings them all back.
const restoreButton = document.querySelector<HTMLButtonElement>(".win-restore");
document.querySelector(".grid")?.addEventListener("click", (event) => {
  const close = (event.target as HTMLElement).closest<HTMLButtonElement>(".win-close");
  const card = close?.closest<HTMLElement>("[data-perch]");
  if (!card) return;
  card.classList.add("win-closed");
  card.inert = true;
  if (restoreButton) restoreButton.hidden = false;
});
restoreButton?.addEventListener("click", () => {
  for (const el of perches) {
    el.classList.remove("win-closed");
    el.inert = false;
  }
  restoreButton.hidden = true;
});
// Language picker: the dropdown jumps directly to the selected language page.
document.querySelector<HTMLSelectElement>("#lang")?.addEventListener("change", (event) => {
  location.href = (event.target as HTMLSelectElement).value;
});

const pauseButton = document.querySelector<HTMLButtonElement>('[data-action="pause"]')!;

const view = (): View => ({
  scrollX, scrollY,
  width: document.documentElement.clientWidth,
  height: document.documentElement.clientHeight,
});
const world = () => toWorld(view(), perches.filter((el) => !el.classList.contains("win-closed")).map((el) => el.getBoundingClientRect()));

let game = createGame(world().screens[0]);
let cursor: Point = { x: 0, y: 0 };
// Users who prefer less motion start with the sheep paused (WCAG 2.2.2 / 2.3.3).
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
  event.preventDefault(); // no text selection while dragging
  game = grab(game, cursor);
  setPaused(false); // otherwise the sheep would hang in the air after release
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

// Touch: only prevent scrolling while the finger is on the sheep
addEventListener("touchstart", (event) => {
  if (hitSheep(game.sheep, point(event.touches[0]))) event.preventDefault();
}, { passive: false });

document.querySelector(".controls")!.addEventListener("click", (event) => {
  const action = (event.target as Element).closest("button")?.dataset.action;
  if (!action) return;
  if (action === "pause") return setPaused(!paused);
  setPaused(false); // whoever clicks wants to see something
  game = action === "poke" ? poke(game) : act(game, action as Action);
});

addEventListener("resize", resize);
resize();
setPaused(paused);
requestAnimationFrame(frame);

// Hintergrund-Hügel wandern beim Scrollen langsamer als die Seite (aus, wenn weniger Bewegung gewünscht ist).
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const layers = [...document.querySelectorAll<HTMLElement>("[data-parallax]")];
  window.addEventListener("scroll", () => {
    for (const layer of layers) layer.style.transform = `translateY(${parallaxOffset(window.scrollY, Number(layer.dataset.parallax))}px)`;
  }, { passive: true });
}
