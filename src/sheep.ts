/** Reine Simulationslogik ohne DOM/Electron, damit sie testbar ist. */
export interface Platform { x: number; y: number; width: number }
export type Action = "walk" | "eat" | "poop" | "fart" | "idle" | "fall";
export interface Sheep { x: number; y: number; dir: 1 | -1; action: Action; timer: number; vy: number }
export interface World { width: number; floor: number; platforms: Platform[] }

export const SIZE = 64;
const SPEED = 40; // px/s
const GRAVITY = 900; // px/s²

/** Höchste Fläche unter (oder genau an) den Füßen des Schafs. */
export function groundBelow(x: number, y: number, world: World): number {
  const center = x + SIZE / 2;
  const hits = world.platforms
    .filter((p) => center >= p.x && center <= p.x + p.width && p.y >= y - 1 && p.y >= SIZE)
    .map((p) => p.y);
  return Math.min(world.floor, ...hits);
}

export interface Dropping { x: number; y: number; vy: number; age: number }

/** Häufchen fallen wie das Schaf, wenn das Fenster unter ihnen verschwindet. */
export function stepDropping(d: Dropping, world: World, dt: number): Dropping {
  const ground = groundBelow(d.x - SIZE / 2, d.y, world);
  const age = d.age + dt;
  if (d.y >= ground - 1) return { ...d, y: ground, vy: 0, age };
  const vy = d.vy + GRAVITY * dt;
  return { ...d, y: Math.min(ground, d.y + vy * dt), vy, age };
}

export function pickAction(r: number): Action {
  if (r < 0.55) return "walk";
  if (r < 0.75) return "eat";
  if (r < 0.85) return "idle";
  if (r < 0.93) return "fart";
  return "poop";
}

export function step(s: Sheep, world: World, dt: number, random: () => number = Math.random): Sheep {
  const ground = groundBelow(s.x, s.y, world);
  // Fenster weg oder Kante überschritten: fallen
  if (s.y < ground - 1) {
    const vy = s.vy + GRAVITY * dt;
    const y = Math.min(ground, s.y + vy * dt);
    return y === ground
      ? { ...s, y, vy: 0, action: "idle", timer: 0.5 }
      : { ...s, y, vy, action: "fall" };
  }
  let { x, dir, action, timer } = s;
  timer -= dt;
  if (timer <= 0 || action === "fall") {
    action = pickAction(random());
    timer = 2 + random() * 4;
    if (action === "walk" && random() < 0.3) dir = dir === 1 ? -1 : 1;
  }
  if (action === "walk") {
    x += dir * SPEED * dt;
    const max = world.width - SIZE;
    if (x <= 0 || x >= max) {
      x = Math.max(0, Math.min(max, x));
      dir = dir === 1 ? -1 : 1;
    }
  }
  return { x, y: ground, dir, action, timer, vy: 0 };
}
