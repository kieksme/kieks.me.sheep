/** Pure simulation logic without DOM or Tauri, so it is testable. All coordinates are global. */
export interface Platform { x: number; y: number; width: number }
export interface Rect { x: number; y: number; width: number; height: number }
export type Action = "walk" | "eat" | "poop" | "fart" | "sleep" | "idle" | "fall" | "drag" | "climb" | "ride" | "bath" | "shock" | "scrape" | "slip";
/** Vertical edge. `dir` is the direction the sheep faces towards the wall. */
export interface Wall { x: number; dir: 1 | -1; top: number; bottom: number; screen?: boolean }
export interface Sheep {
  x: number; // left edge
  y: number; // feet
  dir: 1 | -1;
  action: Action;
  timer: number;
  vy: number;
  vx?: number;
  /** After a push: edges down to this height are ignored while falling. */
  skip?: number;
  wall?: Wall; // only while climbing
  /** 0..1 while rolling over the top edge of a window after a climb. Undefined otherwise. */
  corner?: number;
  /** Seconds into the portal beam before the sheep reappears on another screen. Undefined otherwise. */
  portal?: number;
  /** Seconds since a rainbow rocket launch. Undefined otherwise. */
  rocket?: number;
  /** Seconds left of a bull charge: the sheep runs faster while it lasts. */
  charge?: number;
  /** Seconds since the parachute opened. Undefined when there is no parachute. */
  chute?: number;
}
export interface World { screens: Rect[]; platforms: Platform[]; walls?: Wall[]; dock?: Rect | null }
export interface Dropping { x: number; y: number; vy: number; age: number }

export const SIZE = 64;
const SPEED = 40; // px/s
export const CHARGE_SPEED = 120; // px/s while a bull charge lasts
const GRAVITY = 900; // px/s²
const CLIMB_SPEED = 30;
const JUMP_SPEED = 220; // jump up to the bottom edge of a window
const JUMP_REACH = 200;
const CLIMB_CHANCE = 0.5;
const CORNER_TIME = 0.35; // s to roll over the top edge
const SHOCK_TIME = 0.6; // s frozen with wide eyes when the floor vanishes
export const PORTAL_TIME = 0.8; // s in the portal beam before reappearing on another screen
const PORTAL_CHANCE = 0.01; // per action pick, only with more than one screen
const ROCKET_CHANCE = 0.01; // per action pick: rare launch straight up with a rainbow trail
const ROCKET_UP = 900; // px/s launch speed, peaks about 450 px above the floor
const SLIP_TIME = 1.4; // s clinging to a ledge and sliding before letting go
const SLIP_START = 25; // px/s, the first slide is slow
const SLIP_ACCEL = 260; // px/s² so the slide speeds up
const SLIP_MAX = 420; // px/s
const SCRAPE_TIME = 0.5; // s scraping the ground before a jump
const PARACHUTE_CHANCE = 0.15; // share of slides that end with a parachute
const CHUTE_SPEED = 110; // px/s, the speed under a parachute
const JUMP_DOWN_CHANCE = 0.02; // per frame at an edge with no ledge in reach: the sheep decides to jump down
const JUMP_DOWN_UP = 120; // px/s, a small hop off the edge
const LEAP_UP = 300; // px/s launch speed of a jump
const LEAP_AIR = (2 * LEAP_UP) / GRAVITY; // s in the air for a jump that starts and ends at the same height
const LEAP_MAX = 120; // px: widest gap a sheep will jump
const LEAP_RISE = 45; // px: the ledge to jump to may be this much higher...
const LEAP_DROP = 40; // ...or this much lower
export const DOCK_HOP = -320; // px/s

const spans = (s: Rect, x: number): boolean => x >= s.x && x <= s.x + s.width;

/** Bottom edge of the screen on which something in column x, starting at height y, lands. */
export function floorAt(x: number, y: number, screens: Rect[], dock?: Rect | null): number {
  const bottom = screenFloor(x, y, screens);
  // A visible Dock raises the floor of its screen
  return dock && spans(dock, x) && bottom === dock.y + dock.height ? dock.y : bottom;
}

function screenFloor(x: number, y: number, screens: Rect[]): number {
  const column = screens.filter((s) => spans(s, x));
  const bottoms = (column.length ? column : screens).map((s) => s.y + s.height);
  const below = bottoms.filter((bottom) => bottom >= y - 1);
  return below.length ? Math.min(...below) : Math.max(...bottoms);
}

/** Highest surface below (or exactly at) the feet. */
export function groundBelow(x: number, y: number, world: World, skip = -Infinity): number {
  const center = x + SIZE / 2;
  const hits = world.platforms
    .filter((p) => center >= p.x && center <= p.x + p.width && p.y >= y - 1 && p.y > skip + 1)
    // The sheep still has to fit on the screen above the edge
    .filter((p) => world.screens.some((s) => spans(s, center) && p.y - SIZE >= s.y && p.y <= s.y + s.height))
    .map((p) => p.y);
  return Math.min(floorAt(center, y, world.screens, world.dock), ...hits);
}

/** May the sheep keep moving in this direction? Prevents walking off screen. */
export function canMove(x: number, y: number, dir: number, screens: Rect[]): boolean {
  const lead = dir > 0 ? x + SIZE : x;
  return screens.some((s) => spans(s, lead) && y > s.y && y <= s.y + s.height + 1);
}

/** The side screen edge the sheep is currently facing. */
function screenEdge(s: Sheep, screens: Rect[]): Wall | undefined {
  const center = s.x + SIZE / 2;
  const screen = screens.find((r) => spans(r, center) && s.y > r.y && s.y <= r.y + r.height + 1);
  if (!screen) return undefined;
  const x = s.dir > 0 ? screen.x + screen.width : screen.x;
  return { x, dir: s.dir, top: screen.y, bottom: screen.y + screen.height, screen: true };
}

/** Pick the next everyday action. Walking is the most common, so the sheep mostly walks between the other animations. */
export function pickAction(r: number): Action {
  if (r < 0.66) return "walk";
  if (r < 0.76) return "eat";
  if (r < 0.84) return "idle";
  if (r < 0.9) return "sleep";
  if (r < 0.95) return "fart";
  return "poop";
}

/** How long an action lasts: walks run longer, idle pauses between animations are longer, the rest is short. */
export function durationFor(action: Action, r: number): number {
  if (action === "sleep") return 6 + r * 6;
  if (action === "walk") return 4 + r * 5;
  if (action === "idle") return 3 + r * 4;
  return 2 + r * 3;
}

/** Droppings fall like the sheep when the window below them disappears. */
export function stepDropping(d: Dropping, world: World, dt: number): Dropping {
  const ground = groundBelow(d.x - SIZE / 2, d.y, world);
  const age = d.age + dt;
  if (d.y >= ground - 1) return { ...d, y: ground, vy: 0, age };
  const vy = d.vy + GRAVITY * dt;
  return { ...d, y: Math.min(ground, d.y + vy * dt), vy, age };
}

/** Window edge the sheep reaches on its step from `from` to `to`. */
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
  // Look up the window wall again: windows can move or disappear
  const current = wall.screen
    ? wall
    : (world.walls ?? []).find((w) => w.dir === wall.dir && Math.abs(w.x - wall.x) < 2 && s.y > w.top - 2);
  if (!current) return letFall(s);
  const y = s.y - (s.y > current.bottom ? JUMP_SPEED : CLIMB_SPEED) * dt;
  if (current.screen) {
    // At the screen edge it climbs to the very top, then lets go
    if (y - SIZE <= current.top) return letFall({ ...s, y: current.top + SIZE });
  } else if (y <= current.top) {
    // Reached the top edge: roll over it before walking on
    const x = current.dir > 0 ? current.x : current.x - SIZE;
    return { ...s, x, y: current.top, wall: undefined, action: "climb", corner: 0, timer: 0 };
  }
  return { ...s, y, wall: current };
}

/** Does the floor drop away just in front of the walker, on a screen? */
function dropAhead(x: number, ground: number, dir: 1 | -1, world: World): boolean {
  const probe = (dir > 0 ? x + SIZE : x) + dir * 6;
  // Only a gap on a screen counts: the screen edge is handled by turning around
  if (!world.screens.some((s) => spans(s, probe))) return false;
  return groundBelow(probe - SIZE / 2, ground, world) > ground + 1;
}

/** Distance from the walker's leading edge to a ledge it can jump to, when the floor drops in front. Null otherwise. */
function leapDistance(x: number, ground: number, dir: 1 | -1, world: World): number | null {
  if (!dropAhead(x, ground, dir, world)) return null;
  const lead = dir > 0 ? x + SIZE : x;
  let best: number | null = null;
  for (const p of world.platforms) {
    if (p.y < ground - LEAP_RISE || p.y > ground + LEAP_DROP) continue;
    const dist = dir > 0 ? p.x - lead : lead - (p.x + p.width);
    if (dist < 0 || dist > LEAP_MAX) continue;
    if (best === null || dist < best) best = dist;
  }
  return best;
}

/** Cartoon and gap beats: the floor vanishes (freeze, slip), or the sheep scrapes and jumps. Null when no beat applies. */
function beat(s: Sheep, world: World, ground: number, dt: number, random: () => number): Sheep | null {
  if (s.action === "scrape") {
    const timer = s.timer - dt;
    // The jump: lift the feet so the fall logic takes over with the launch speed
    return timer > 0 ? { ...s, timer } : { ...s, action: "fall", timer: 0, y: s.y - 2 };
  }
  if (s.action === "shock") {
    const timer = s.timer - dt;
    return timer > 0 ? { ...s, timer } : { ...s, action: "slip", timer: SLIP_TIME, vy: SLIP_START, vx: 0 };
  }
  if (s.action === "slip") {
    // Clinging to the ledge: slides down slowly, then faster, then lets go
    const speed = Math.min(SLIP_MAX, s.vy + SLIP_ACCEL * dt);
    const y = s.y + speed * dt;
    const below = groundBelow(s.x, y, world);
    if (y >= below) return { ...s, y: below, action: "idle", timer: 0.5, vy: 0, vx: 0 };
    const timer = s.timer - dt;
    if (timer > 0) return { ...s, y, vy: speed, timer };
    // Sometimes the sheep lets go with a parachute open
    const chute = random() < PARACHUTE_CHANCE ? 0 : undefined;
    return { ...s, y, action: "fall", timer: 0, vy: speed, vx: 0, chute };
  }
  if (s.y < ground - 1 && (s.action === "walk" || s.action === "idle")) {
    return { ...s, action: "shock", timer: SHOCK_TIME, vy: 0, vx: 0 };
  }
  return null;
}

/** Reappear on the floor of another screen, at a random spot, facing a random way. */
function arrive(s: Sheep, world: World, random: () => number): Sheep {
  const center = s.x + SIZE / 2;
  const here = world.screens.find((r) => spans(r, center) && s.y > r.y && s.y <= r.y + r.height + 1);
  const others = world.screens.filter((r) => r !== here);
  if (!others.length) return { ...s, portal: undefined };
  const target = others[Math.floor(random() * others.length)];
  const x = target.x + random() * Math.max(0, target.width - SIZE);
  const y = groundBelow(x, target.y, world);
  return { ...s, x, y, dir: random() < 0.5 ? 1 : -1, action: "idle", timer: 0.5, vy: 0, portal: undefined };
}

export function step(s: Sheep, world: World, dt: number, random: () => number = Math.random): Sheep {
  if (s.action === "climb" && s.wall) return climb(s, s.wall, world, dt);
  if (s.action === "climb" && s.corner !== undefined) {
    const corner = s.corner + dt / CORNER_TIME;
    return corner < 1 ? { ...s, corner } : { ...s, corner: undefined, action: "walk", timer: 2 };
  }
  const ground = groundBelow(s.x, s.y, world, s.skip);
  const current = beat(s, world, ground, dt, random);
  if (current) return current;
  // The floor rose beneath the feet (Dock): get pushed up
  if (s.y > ground + 1) return { ...s, y: ground - 2, vy: DOCK_HOP, action: "fall", timer: 0 };
  // Window gone, edge passed or pushed: fly and fall
  if (s.y < ground - 1) {
    const accelerated = s.vy + GRAVITY * dt;
    // Under a parachute the fall is slowed down to a steady speed
    const vy = s.chute === undefined ? accelerated : Math.min(accelerated, CHUTE_SPEED);
    const y = Math.min(ground, s.y + vy * dt);
    let vx = s.vx ?? 0;
    let x = s.x + vx * dt;
    if (vx !== 0 && !canMove(x, s.y, vx, world.screens)) {
      x = s.x;
      vx = -vx;
    }
    return y === ground && vy > 0
      ? { ...s, x, y, vx: 0, vy: 0, skip: undefined, action: "idle", timer: 0.5, chute: undefined, rocket: undefined }
      : { ...s, x, y, vx, vy, action: "fall", chute: s.chute === undefined ? undefined : s.chute + dt, rocket: s.rocket === undefined ? undefined : s.rocket + dt };
  }
  if (s.portal !== undefined) {
    // In the beam: stand still until it is time to reappear on another screen
    const portal = s.portal + dt;
    return portal < PORTAL_TIME ? { ...s, portal, vy: 0 } : arrive(s, world, random);
  }
  let { x, dir, action, timer } = s;
  timer -= dt;
  if (timer <= 0 || action === "fall" || action === "drag") {
    action = pickAction(random());
    timer = durationFor(action, random());
    if (action === "walk" && random() < 0.3) dir = dir === 1 ? -1 : 1;
    if (action !== "sleep" && world.screens.length > 1 && random() < PORTAL_CHANCE) {
      // Portal: beam the sheep in place, it reappears on the floor of another screen
      return { x, y: ground, dir, action: "idle", timer: PORTAL_TIME, vy: 0, portal: 0 };
    }
    if (action !== "sleep" && random() < ROCKET_CHANCE) {
      // Rainbow rocket: launch straight up, the fall logic brings the sheep back down
      return { x, y: ground - 2, dir, action: "fall", timer: 0, vy: -ROCKET_UP, vx: 0, rocket: 0 };
    }
  }
  if (action === "walk") {
    // A gap with a ledge in reach: scrape the ground like a bull, then jump over it
    const reach = leapDistance(x, ground, dir, world);
    if (reach !== null) {
      const vx = (dir * (reach + SIZE)) / LEAP_AIR; // land a full sheep beyond the near edge
      return { x, y: ground, dir, action: "scrape", timer: SCRAPE_TIME, vx, vy: -LEAP_UP };
    }
    // No ledge in reach but a drop ahead: sometimes the sheep decides to jump down, parachute open or not
    if (dropAhead(x, ground, dir, world) && random() < JUMP_DOWN_CHANCE) {
      const chute = random() < PARACHUTE_CHANCE ? 0 : undefined;
      return { x, y: ground, dir, action: "scrape", timer: SCRAPE_TIME, vx: dir * 40, vy: -JUMP_DOWN_UP, chute };
    }
    const next = x + dir * (s.charge === undefined ? SPEED : CHARGE_SPEED) * dt;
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
  const charge = s.charge === undefined || s.charge - dt <= 0 ? undefined : s.charge - dt;
  return { x, y: ground, dir, action, timer, vy: 0, charge };
}
