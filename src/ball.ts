/** A football the sheep can kick. Rolls on the same floors as the sheep, pure logic so it is testable. */
import type { Game } from "./game.js";
import { groundBelow, SIZE, type Rect, type World } from "./sheep.js";

export const BALL_R = 8; // px radius
const GRAVITY = 900; // px/s²
const BOUNCE = 0.45; // share of the speed kept after a bounce
const ROLL_FRICTION = 120; // px/s² slowdown while rolling on the ground
const KICK_SPEED = 320; // px/s, sideways
const KICK_LIFT = 140; // px/s, upwards so the ball hops off the floor
const KICK_COOLDOWN = 0.4; // s before the same ball can be kicked again
const TOUCH = SIZE * 0.4; // px: how close a sheep centre must be to kick
const FEET_TOLERANCE = 4; // px: the ball and the sheep stand on the same floor

/** `x` is the centre, `y` the contact point with the floor. */
export interface Ball { x: number; y: number; vx: number; vy: number; spin: number; cool: number }

export function spawnBall(x: number, y: number): Ball {
  return { x, y, vx: 0, vy: 0, spin: 0, cool: 0 };
}

/** Is the ball still over a screen, so it can bounce back in before it leaves? */
function onScreen(x: number, y: number, screens: Rect[]): boolean {
  return screens.some((s) => x >= s.x && x <= s.x + s.width && y > s.y && y <= s.y + s.height + 1);
}

export function stepBall(ball: Ball, world: World, dt: number): Ball {
  let { x, y, vx, vy } = ball;
  vy += GRAVITY * dt;
  y += vy * dt;
  x += vx * dt;
  const ground = groundBelow(x - SIZE / 2, y, world);
  if (y >= ground) {
    y = ground;
    vy = vy > 60 ? -vy * BOUNCE : 0;
    const slow = ROLL_FRICTION * dt;
    vx = Math.abs(vx) <= slow ? 0 : vx - Math.sign(vx) * slow;
  }
  if (!onScreen(x, y, world.screens)) {
    x -= vx * dt;
    vx = -vx * BOUNCE;
  }
  return { x, y, vx, vy, spin: ball.spin + (vx * dt) / BALL_R, cool: Math.max(0, ball.cool - dt) };
}

/** A walking sheep that faces the ball and stands close kicks it. Only one kick per cooldown. */
export function kickBall(flock: Game[], ball: Ball): Ball {
  if (ball.cool > 0) return ball;
  for (const { sheep } of flock) {
    if (sheep.action !== "walk") continue;
    const gap = ball.x - (sheep.x + SIZE / 2);
    if (Math.abs(gap) > TOUCH || Math.abs(sheep.y - ball.y) > FEET_TOLERANCE) continue;
    if (gap === 0 || Math.sign(gap) !== sheep.dir) continue; // the sheep must face the ball
    return { ...ball, vx: sheep.dir * KICK_SPEED, vy: -KICK_LIFT, cool: KICK_COOLDOWN };
  }
  return ball;
}
