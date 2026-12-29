/** Reine Simulationslogik ohne DOM/Electron, damit sie testbar ist. Alle Koordinaten sind global. */
export interface Platform { x: number; y: number; width: number }
export interface Rect { x: number; y: number; width: number; height: number }
export type Action = "walk" | "eat" | "poop" | "fart" | "sleep" | "idle" | "fall" | "drag" | "climb";
/** Senkrechte Kante. `dir` ist die Blickrichtung des Schafs zur Wand. */
export interface Wall { x: number; dir: 1 | -1; top: number; bottom: number; screen?: boolean }
export interface Sheep {
  x: number; // linke Kante
  y: number; // Füße
  dir: 1 | -1;
  action: Action;
  timer: number;
  vy: number;
  vx?: number;
  /** Nach einem Schubser: Kanten bis zu dieser Höhe werden beim Fallen ignoriert. */
  skip?: number;
  wall?: Wall; // nur beim Klettern
}
export interface World { screens: Rect[]; platforms: Platform[]; walls?: Wall[]; dock?: Rect | null }
export interface Dropping { x: number; y: number; vy: number; age: number }

export const SIZE = 64;
const SPEED = 40; // px/s
const GRAVITY = 900; // px/s²
const CLIMB_SPEED = 30;
const JUMP_SPEED = 220; // Hochspringen bis zur Unterkante eines Fensters
const JUMP_REACH = 200;
const CLIMB_CHANCE = 0.5;
export const DOCK_HOP = -320; // px/s

const spans = (s: Rect, x: number): boolean => x >= s.x && x <= s.x + s.width;

/** Unterkante des Bildschirms, auf der etwas in Spalte x ab Höhe y landet. */
export function floorAt(x: number, y: number, screens: Rect[], dock?: Rect | null): number {
  const bottom = screenFloor(x, y, screens);
  // Ein ausgefahrenes Dock hebt den Boden seines Bildschirms an
  return dock && spans(dock, x) && bottom === dock.y + dock.height ? dock.y : bottom;
}

function screenFloor(x: number, y: number, screens: Rect[]): number {
  const column = screens.filter((s) => spans(s, x));
  const bottoms = (column.length ? column : screens).map((s) => s.y + s.height);
  const below = bottoms.filter((bottom) => bottom >= y - 1);
  return below.length ? Math.min(...below) : Math.max(...bottoms);
}

/** Höchste Fläche unter (oder genau an) den Füßen. */
export function groundBelow(x: number, y: number, world: World, skip = -Infinity): number {
  const center = x + SIZE / 2;
  const hits = world.platforms
    .filter((p) => center >= p.x && center <= p.x + p.width && p.y >= y - 1 && p.y > skip + 1)
    // Über der Kante muss das Schaf noch auf den Bildschirm passen
    .filter((p) => world.screens.some((s) => spans(s, center) && p.y - SIZE >= s.y && p.y <= s.y + s.height))
    .map((p) => p.y);
  return Math.min(floorAt(center, y, world.screens, world.dock), ...hits);
}

/** Darf sich das Schaf in diese Richtung weiterbewegen? Verhindert das Laufen aus dem Bild. */
export function canMove(x: number, y: number, dir: number, screens: Rect[]): boolean {
  const lead = dir > 0 ? x + SIZE : x;
  return screens.some((s) => spans(s, lead) && y > s.y && y <= s.y + s.height + 1);
}

/** Der seitliche Bildschirmrand, vor dem das Schaf gerade steht. */
function screenEdge(s: Sheep, screens: Rect[]): Wall | undefined {
  const center = s.x + SIZE / 2;
  const screen = screens.find((r) => spans(r, center) && s.y > r.y && s.y <= r.y + r.height + 1);
  if (!screen) return undefined;
  const x = s.dir > 0 ? screen.x + screen.width : screen.x;
  return { x, dir: s.dir, top: screen.y, bottom: screen.y + screen.height, screen: true };
}

export function pickAction(r: number): Action {
  if (r < 0.5) return "walk";
  if (r < 0.7) return "eat";
  if (r < 0.8) return "idle";
  if (r < 0.88) return "sleep";
  if (r < 0.94) return "fart";
  return "poop";
}

/** Häufchen fallen wie das Schaf, wenn das Fenster unter ihnen verschwindet. */
export function stepDropping(d: Dropping, world: World, dt: number): Dropping {
  const ground = groundBelow(d.x - SIZE / 2, d.y, world);
  const age = d.age + dt;
  if (d.y >= ground - 1) return { ...d, y: ground, vy: 0, age };
  const vy = d.vy + GRAVITY * dt;
  return { ...d, y: Math.min(ground, d.y + vy * dt), vy, age };
}

/** Fensterkante, die das Schaf beim Schritt von `from` nach `to` erreicht. */
function wallAhead(from: number, to: number, y: number, dir: 1 | -1, walls: Wall[]): Wall | undefined {
  const lead = dir > 0 ? SIZE : 0;
  return walls.find(
    (w) => w.dir === dir
      && (w.x - (from + lead)) * dir >= 0 && (w.x - (to + lead)) * dir < 0
      && w.top < y - SIZE / 2 && w.bottom >= y - JUMP_REACH,
  );
}

function grabWall(s: Sheep, wall: Wall): Sheep {
  const x = wall.dir > 0 ? wall.x - SIZE : wall.x;
  return { ...s, x, dir: wall.dir, action: "climb", wall, vy: 0, vx: 0, timer: 0 };
}

const letFall = (s: Sheep): Sheep => ({ ...s, action: "fall", wall: undefined, timer: 0, vy: 0, vx: 0 });

function climb(s: Sheep, wall: Wall, world: World, dt: number): Sheep {
  // Fensterwand neu suchen: Fenster können wandern oder verschwinden
  const current = wall.screen
    ? wall
    : (world.walls ?? []).find((w) => w.dir === wall.dir && Math.abs(w.x - wall.x) < 2 && s.y > w.top - 2);
  if (!current) return letFall(s);
  const y = s.y - (s.y > current.bottom ? JUMP_SPEED : CLIMB_SPEED) * dt;
  if (current.screen) {
    // Am Bildschirmrand geht es bis ganz oben, dann lässt es los
    if (y - SIZE <= current.top) return letFall({ ...s, y: current.top + SIZE });
  } else if (y <= current.top) {
    const x = current.dir > 0 ? current.x : current.x - SIZE;
    return { ...s, x, y: current.top, wall: undefined, action: "walk", timer: 2 };
  }
  return { ...s, y, wall: current };
}

export function step(s: Sheep, world: World, dt: number, random: () => number = Math.random): Sheep {
  if (s.action === "climb" && s.wall) return climb(s, s.wall, world, dt);
  const ground = groundBelow(s.x, s.y, world, s.skip);
  // Der Boden ist unter den Füßen nach oben gekommen (Dock): hochgeschubst werden
  if (s.y > ground + 1) return { ...s, y: ground - 2, vy: DOCK_HOP, action: "fall", timer: 0 };
  // Fenster weg, Kante überschritten oder geschubst: fliegen und fallen
  if (s.y < ground - 1) {
    const vy = s.vy + GRAVITY * dt;
    const y = Math.min(ground, s.y + vy * dt);
    let vx = s.vx ?? 0;
    let x = s.x + vx * dt;
    if (vx !== 0 && !canMove(x, s.y, vx, world.screens)) {
      x = s.x;
      vx = -vx;
    }
    return y === ground && vy > 0
      ? { ...s, x, y, vx: 0, vy: 0, skip: undefined, action: "idle", timer: 0.5 }
      : { ...s, x, y, vx, vy, action: "fall" };
  }
  let { x, dir, action, timer } = s;
  timer -= dt;
  if (timer <= 0 || action === "fall" || action === "drag") {
    action = pickAction(random());
    timer = action === "sleep" ? 6 + random() * 6 : 2 + random() * 4;
    if (action === "walk" && random() < 0.3) dir = dir === 1 ? -1 : 1;
  }
  if (action === "walk") {
    const next = x + dir * SPEED * dt;
    const here: Sheep = { x, y: ground, dir, action, timer, vy: 0 };
    const wall = wallAhead(x, next, ground, dir, world.walls ?? []);
    if (wall && random() < CLIMB_CHANCE) return grabWall(here, wall);
    if (canMove(next, ground, dir, world.screens)) x = next;
    else {
      const edge = screenEdge(here, world.screens);
      if (edge && random() < CLIMB_CHANCE) return grabWall(here, edge);
      dir = dir === 1 ? -1 : 1;
    }
  }
  return { x, y: ground, dir, action, timer, vy: 0 };
}
