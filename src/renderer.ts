import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { command, createBrain, frame, interactiveOverlay, type Frame, type Screen } from "./brain.js";
import { drawDropping, drawFinger, drawSheep } from "./draw.js";
import type { Finger } from "./game.js";
import type { Dropping, Sheep } from "./sheep.js";

interface State { sheep: Sheep; droppings: Dropping[]; finger: Finger | null; screens: Screen[] }

const index = Number(getCurrentWebviewWindow().label.replace("overlay-", ""));
const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
let holding = false;

const fail = (error: unknown) => console.error("[schaf]", error);

function resize(): void {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  canvas.style.width = `${innerWidth}px`;
  canvas.style.height = `${innerHeight}px`;
}

function draw({ sheep, droppings, finger, screens }: State): void {
  const screen = screens[index];
  if (!screen) return;
  const scale = screen.css * devicePixelRatio;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, -screen.x * scale, -screen.y * scale);
  for (const d of droppings) drawDropping(ctx, d);
  drawSheep(ctx, sheep, performance.now());
  if (finger) drawFinger(ctx, finger);
}

/** Nur das erste Overlay simuliert und verteilt den Zustand an alle. */
async function runBrain(): Promise<void> {
  let brain = createBrain();
  let interactive: number | null = null;
  let last = performance.now();

  await listen<string>("command", ({ payload }) => (brain = command(brain, payload)));
  await listen<Frame>("frame", ({ payload }) => {
    const now = performance.now();
    brain = frame(brain, payload, Math.min((now - last) / 1000, 0.05));
    last = now;
    if (!brain.game) return;
    const wanted = interactiveOverlay(brain);
    // Während des Ziehens nichts umschalten, sonst geht das Loslassen verloren
    if (!brain.game.grab && wanted !== interactive) {
      interactive = wanted;
      invoke("set_interactive", { index: wanted }).catch(fail);
    }
    const { sheep, droppings, finger } = brain.game;
    emit("state", { sheep, droppings, finger, screens: brain.screens } satisfies State).catch(fail);
  });
  // Ab jetzt darf Rust Bildschirme und Fenster schicken
  await invoke("ready");
}

function send(name: "grab" | "release"): void {
  emit("command", name).catch(fail);
}

function letGo(): void {
  if (!holding) return;
  holding = false;
  canvas.style.cursor = "grab";
  send("release");
}

// Rust lässt Klicks nur direkt über dem Schaf bis hierher durch
addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  holding = true;
  canvas.style.cursor = "grabbing";
  send("grab");
});
addEventListener("mouseup", letGo);
addEventListener("mousemove", (event) => {
  if (event.buttons === 0) letGo(); // Sicherheitsnetz, falls mouseup verloren geht
});
addEventListener("resize", resize);
canvas.style.cursor = "grab";
resize();
listen<State>("state", ({ payload }) => draw(payload)).catch(fail);
if (index === 0) runBrain().catch(fail);
