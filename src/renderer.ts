import { invoke } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { command, createBrain, frame, interactiveOverlay, type Brain, type Frame, type Screen } from "./brain.js";
import { applyRequest, parseRequest } from "./bridge.js";
import { diffEvents } from "./events.js";
import { drawBall, drawDropping, drawFinger, drawFlower, drawSay, drawSheep } from "./draw.js";
import type { Ball } from "./ball.js";
import { nextTransition, transitionK, type Transition } from "./pose.js";
import { maybeBleat, maybeFart, maybeJump, setMuted, startedFart, tookOff } from "./sound.js";
import type { Flower } from "./flowers.js";
import type { Finger, Look } from "./game.js";
import type { Dropping, Sheep } from "./sheep.js";
import type { Entry } from "./roster.js";

interface Member { sheep: Sheep; droppings: Dropping[]; finger: Finger | null; look: Look; landing: number }
interface State { flock: Member[]; roster: Entry[]; screens: Screen[]; flowers: Flower[]; ball: Ball | null }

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

const previousLanding: number[] = [];
const previousAction: (string | undefined)[] = [];
const previousVy: number[] = [];
const transitions: (Transition | undefined)[] = [];

/**
 * Bleat on touchdown, fart when a sheep starts to fart, jump when one takes off.
 * Only the first overlay plays them: every overlay sees the whole flock, so each would play its own copy.
 */
function playSounds(flock: State["flock"]): void {
  const now = performance.now();
  flock.forEach(({ sheep, landing }, i) => {
    if (landing > 0 && (previousLanding[i] ?? 0) === 0) maybeBleat(now);
    if (startedFart(sheep.action, previousAction[i])) maybeFart(now);
    if (tookOff(sheep.vy, previousVy[i] ?? 0)) maybeJump(now);
    previousLanding[i] = landing;
    previousAction[i] = sheep.action;
    previousVy[i] = sheep.vy;
  });
}

function draw({ flock, roster, screens, flowers, ball }: State): void {
  if (index === 0) playSounds(flock);
  const screen = screens[index];
  if (!screen) return;
  const scale = screen.css * devicePixelRatio;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, -screen.x * scale, -screen.y * scale);
  for (const flower of flowers) drawFlower(ctx, flower);
  if (ball) drawBall(ctx, ball);
  const now = performance.now();
  flock.forEach(({ sheep, droppings, finger, look, landing }, i) => {
    // Blend the pose from the previous action for a moment after a change
    const tr = nextTransition(transitions[i], sheep.action, now);
    transitions[i] = tr;
    const k = transitionK(tr, now);
    for (const d of droppings) drawDropping(ctx, d);
    drawSheep(ctx, sheep, now, look, landing, k < 1 ? { from: tr.from, k } : undefined);
    if (finger) drawFinger(ctx, finger);
    const say = roster[i]?.say;
    if (say) drawSay(ctx, say.text, sheep.x, sheep.y);
  });
}

/** Only the first overlay simulates and broadcasts the state to all of them. */
async function runBrain(): Promise<void> {
  let brain = createBrain();
  let interactive: number | null = null;
  let last = performance.now();

  // Every change goes through here, so the API hears about each event exactly once
  const advance = (next: Brain): void => {
    const events = diffEvents(brain, next);
    brain = next;
    if (events.length) invoke("agent_events", { events }).catch(fail);
  };

  const apply = (name: string): void => {
    if (name === "sound:on" || name === "sound:off") setMuted(name === "sound:off");
    else advance(command(brain, name));
  };
  await listen<string>("command", ({ payload }) => apply(payload));
  await listen<{ id: number; request: unknown }>("agent", ({ payload }) => {
    const parsed = parseRequest(payload.request);
    const outcome = parsed ? applyRequest(brain, parsed) :{ brain, reply: { status: "skipped" as const, reason: "invalid" as const } };
    advance(outcome.brain);
    invoke("agent_reply", { id: payload.id, reply: outcome.reply }).catch(fail);
  });
  await listen<Frame>("frame", ({ payload }) => {
    const now = performance.now();
    advance(frame(brain, payload, Math.min((now - last) / 1000, 0.05)));
    last = now;
    if (!brain.flock.length) return;
    const wanted = interactiveOverlay(brain);
    // Do not switch while dragging, otherwise the release gets lost
    if (brain.held === null && wanted !== interactive) {
      interactive = wanted;
      invoke("set_interactive", { index: wanted }).catch(fail);
    }
    emit("state", { flock: brain.flock, roster: brain.roster, screens: brain.screens, flowers: brain.flowers, ball: brain.ball } satisfies State).catch(fail);
  });
  // Settings the user picked last time, in place before the first sheep joins
  for (const name of await invoke<string[]>("saved_settings")) apply(name);
  // From now on Rust may send screens and windows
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

// Rust only lets clicks reach this point directly above the sheep
addEventListener("mousedown", (event) => {
  if (event.button !== 0) return;
  holding = true;
  canvas.style.cursor = "grabbing";
  send("grab");
});
addEventListener("mouseup", letGo);
// Right click only reaches here above the sheep, so it opens the sheep's settings
addEventListener("contextmenu", (event) => {
  event.preventDefault();
  invoke("open_settings_window").catch(fail);
});
addEventListener("mousemove", (event) => {
  if (event.buttons === 0) letGo(); // safety net in case mouseup gets lost
});
addEventListener("resize", resize);
canvas.style.cursor = "grab";
resize();
listen<State>("state", ({ payload }) => draw(payload)).catch(fail);
if (index === 0) runBrain().catch(fail);
