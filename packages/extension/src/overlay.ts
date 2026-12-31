/** Draws the flock on top of the page and runs the same simulation as the desktop app. */
import { command, createBrain, frame, type Brain, type Frame } from "../../../src/brain.js";
import { drawBall, drawDropping, drawFinger, drawFlower, drawSheep } from "../../../src/draw.js";
import type { Point } from "../../../src/game.js";
import { nextTransition, transitionK, type Transition } from "../../../src/pose.js";
import { SIZE } from "../../../src/sheep.js";
import { maybeBleat, setMuted } from "../../../src/sound.js";
import { Mischief } from "./mischief.js";
import { findPerches, toWorld, type View } from "./page.js";
import { restore, type Settings } from "./settings.js";

const SCAN_EVERY = 1000; // ms between searches for new boxes
const MEASURE_EVERY = 100; // ms between reads of their positions
const SWALLOWED = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "touchstart", "touchend"];

export interface Overlay { count(): number; run(name: string): void; stop(): void }

export function startOverlay(settings: Settings): Overlay {
  // Styles are set as properties, because a page's CSP may block style elements
  const host = document.createElement("sheep-exe");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "all: initial !important; position: fixed !important; inset: 0 !important; z-index: 2147483647 !important; pointer-events: none !important;";
  const shadow = host.attachShadow({ mode: "closed" });
  const canvas = document.createElement("canvas");
  Object.assign(canvas.style, { position: "absolute", left: "0", top: "0", pointerEvents: "none" });
  shadow.append(canvas);
  const ctx = canvas.getContext("2d")!;

  let brain: Brain = createBrain();
  let pointer: Point = { x: -1e6, y: -1e6 }; // viewport coordinates
  let perches: Element[] = [];
  let scanned = -Infinity;
  let measured = -Infinity;
  let last = performance.now();
  let request = 0;
  const handles: HTMLElement[] = [];
  const transitions: (Transition | undefined)[] = [];
  const landings: number[] = [];
  const mischief = new Mischief();

  const view = (): View => ({
    scrollX, scrollY, width: document.documentElement.clientWidth, height: innerHeight,
  });

  const run = (name: string): void => {
    if (name === "sound:on" || name === "sound:off") setMuted(name === "sound:off");
    else if (name === "mischief:on" || name === "mischief:off") mischief.enabled = name === "mischief:on";
    else if (name === "paint") brain = mischief.paint(brain, view());
    else if (name === "tidy") mischief.tidy();
    else brain = command(brain, name);
  };

  const cursor = (v: View): Point => ({ x: pointer.x + v.scrollX, y: pointer.y + v.scrollY });

  function letGo(): void {
    if (brain.held !== null) run("release");
    for (const handle of handles) handle.style.cursor = "grab";
  }

  /** Only these small boxes over the sheep take clicks, the rest of the page stays usable. */
  function createHandle(): HTMLElement {
    const handle = document.createElement("div");
    Object.assign(handle.style, {
      position: "absolute", left: "0", top: "0", width: `${SIZE}px`, height: `${SIZE}px`,
      pointerEvents: "auto", cursor: "grab", touchAction: "none",
    });
    for (const type of SWALLOWED) handle.addEventListener(type, (event) => event.stopPropagation());
    handle.addEventListener("mousedown", (event) => event.preventDefault()); // keeps focus and selection on the page
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || !event.isTrusted) return;
      handle.setPointerCapture(event.pointerId);
      pointer = { x: event.clientX, y: event.clientY };
      brain = command({ ...brain, cursor: cursor(view()) }, "grab");
      handle.style.cursor = "grabbing";
    });
    handle.addEventListener("pointermove", (event) => {
      pointer = { x: event.clientX, y: event.clientY };
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) handle.addEventListener(type, letGo);
    shadow.append(handle);
    return handle;
  }

  /** Looks at the page as if the click areas over the sheep were not there. */
  function quietly<T>(look: () => T): T {
    for (const handle of handles) handle.style.pointerEvents = "none";
    try {
      return look();
    } finally {
      for (const handle of handles) handle.style.pointerEvents = "auto";
    }
  }

  function simulate(now: number, v: View): void {
    if (now - scanned >= SCAN_EVERY) {
      perches = findPerches(document, v);
      scanned = now;
    }
    const [screen] = brain.screens;
    const scrolled = !screen || screen.x !== v.scrollX || screen.y !== v.scrollY || screen.width !== v.width || screen.height !== v.height;
    let world: Frame["world"] = null;
    if (scrolled || now - measured >= MEASURE_EVERY) {
      world = toWorld(v, perches.map((el) => el.getBoundingClientRect()));
      measured = now;
      mischief.measure();
    }
    const dt = Math.min((now - last) / 1000, 0.05);
    brain = mischief.step(frame(brain, { cursor: cursor(v), world }, dt), v, dt, quietly);
    last = now;
  }

  function draw(now: number, v: View): void {
    const width = Math.round(v.width * devicePixelRatio);
    const height = Math.round(v.height * devicePixelRatio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${v.width}px`;
      canvas.style.height = `${v.height}px`;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, -v.scrollX * devicePixelRatio, -v.scrollY * devicePixelRatio);
    for (const flower of brain.flowers) drawFlower(ctx, flower);
    if (brain.ball) drawBall(ctx, brain.ball);
    brain.flock.forEach(({ sheep, droppings, finger, look, landing }, i) => {
      if (landing > 0 && !landings[i]) maybeBleat(now);
      landings[i] = landing;
      const tr = nextTransition(transitions[i], sheep.action, now);
      transitions[i] = tr;
      const k = transitionK(tr, now);
      for (const d of droppings) drawDropping(ctx, d);
      drawSheep(ctx, sheep, now, look, landing, k < 1 ? { from: tr.from, k } : undefined);
      if (finger) drawFinger(ctx, finger);
      const handle = (handles[i] ??= createHandle());
      handle.style.transform = `translate(${sheep.x - v.scrollX}px, ${sheep.y - v.scrollY - SIZE}px)`;
    });
    mischief.draw(ctx, brain, v);
    for (const handle of handles.splice(brain.flock.length)) handle.remove();
  }

  function loop(now: number): void {
    const v = view();
    simulate(now, v);
    draw(now, v);
    request = requestAnimationFrame(loop);
  }

  const hide = (): void => host.style.setProperty("display", "none", "important");
  const show = (): void => host.style.setProperty("display", "block", "important");
  addEventListener("beforeprint", hide);
  addEventListener("afterprint", show);

  document.documentElement.append(host);
  setMuted(!settings.sound);
  mischief.enabled = settings.mischief;
  simulate(performance.now(), view()); // the first sheep has to exist before commands work
  for (const name of restore(settings)) run(name);
  request = requestAnimationFrame(loop);

  return {
    count: () => brain.flock.length,
    run,
    stop() {
      cancelAnimationFrame(request);
      removeEventListener("beforeprint", hide);
      removeEventListener("afterprint", show);
      mischief.tidy();
      host.remove();
    },
  };
}
