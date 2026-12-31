/** Hand-drawn graphics. The finger is the path from the kieks.me logo. */
import { DEFAULT_LOOK, LANDING_TIME, POKE_CONTACT, POKE_END, type Finger, type Look } from "./game.js";
import type { Flower } from "./flowers.js";
import { BALL_R, type Ball } from "./ball.js";
import { SIZE, type Action, type Dropping, type Sheep, PORTAL_TIME } from "./sheep.js";
import { blendPose, ease, poseFor, type Pose } from "./pose.js";

type Ctx = CanvasRenderingContext2D;

const DARK = "#333";

// Source: brand.kieks.me/logos/kieks.me-single-circle.svg (finger only)
const FINGER_PATH =
  "M183.929 64.4852C185.554 64.2558 187.176 64.0837 188.793 63.9613C190.039 63.6782 191.304 63.444 192.587 63.2629L401.677 33.7462C426.936 30.1807 450.201 47.856 453.733 73.1031C457.266 98.3501 439.752 121.782 414.494 125.348L301.705 141.27C306.204 147.306 309.295 154.528 310.412 162.509C312.291 175.938 308.214 188.853 300.185 198.539C310.561 205.626 318.024 216.913 319.903 230.342C321.782 243.771 317.705 256.687 309.676 266.372C320.052 273.46 327.515 284.746 329.394 298.175C332.926 323.422 315.412 346.854 290.154 350.42L149.894 370.221C108.856 376.014 71.0014 347.295 65.2512 306.198L44.8091 160.096C39.0589 118.999 67.5665 80.912 108.605 75.1186L183.929 64.4852Z";
const TIP = { x: 450, y: 76 };
const FINGER_SCALE = 0.12; // smaller finger for pokes and pushes
const MAX_TILT = 0.35; // rad

function circle(ctx: Ctx, x: number, y: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Landing squash: wider and flatter right after touching down, back to normal within LANDING_TIME. */
export function squash(landing: number): { sx: number; sy: number } {
  const k = Math.max(0, Math.min(1, landing / LANDING_TIME));
  return { sx: 1 + 0.15 * k, sy: 1 - 0.2 * k };
}

/** Nose tilt in the air: up while rising, down while falling. Radians, clamped. */
export function tilt(sheep: Sheep): number {
  return Math.max(-MAX_TILT, Math.min(MAX_TILT, sheep.vy / 1200));
}

function legs(ctx: Ctx, sheep: Sheep, t: number): void {
  ctx.fillStyle = DARK;
  if (sheep.action === "sleep") {
    // Lying down: the four legs are folded in, only their tips show
    for (const lx of [-18, -7, 5, 15]) ctx.fillRect(lx, -5, 5, 5);
    return;
  }
  if (sheep.action === "climb") {
    // Climbing straight up is hard work: slow, heavy reaches, legs shaking at the top of each pull
    for (const [i, lx] of [-18, -7, 5, 15].entries()) {
      const reach = Math.max(0, Math.sin(t / 260 + i * Math.PI / 2)) * 8;
      const tremble = Math.sin(t / 45 + i) * 0.8;
      ctx.fillRect(lx + tremble, -16 - reach, 5, 18 + reach);
    }
    return;
  }
  if (sheep.action === "fall" || sheep.action === "ride") {
    // In the air: legs tucked up while rising, kicking while falling. Riders keep their legs tucked.
    const rising = sheep.vy < 0 || sheep.action === "ride";
    for (const [i, lx] of [-18, -7, 5, 15].entries()) {
      if (rising) ctx.fillRect(lx, -9, 5, 6);
      else {
        const kick = Math.sin(t / 60 + i) * 3;
        ctx.fillRect(lx, -16 + kick, 5, 18 - kick);
      }
    }
    return;
  }
  if (sheep.action === "drag") {
    const wiggle = Math.sin(t / 70) * 3;
    ctx.fillRect(-18 + wiggle, -16, 5, 18);
    ctx.fillRect(-7 - wiggle, -16, 5, 18);
    ctx.fillRect(5 + wiggle, -16, 5, 18);
    ctx.fillRect(15 - wiggle, -16, 5, 18);
    return;
  }
  const swing = sheep.action === "walk" ? Math.sin(t / 100) * 4 : 0;
  const height = sheep.action === "poop" ? 11 : 16; // squat
  // Four legs: the far pair is drawn first and shifted a little, so the sheep reads as standing on four
  ctx.fillStyle = "#222";
  ctx.fillRect(-7 - swing, -height + 1, 5, height - 1);
  ctx.fillRect(4 + swing, -height + 1, 5, height - 1);
  ctx.fillStyle = DARK;
  ctx.fillRect(-16 + swing, -height, 6, height);
  ctx.fillRect(10 - swing, -height, 6, height);
}

/** Cloud-shaped body; `lift` raises the rear (farting), `drop` lowers it. */
function body(ctx: Ctx, drop: number, lift: number, wool: string): void {
  for (const [x, y] of [[-16, -28], [-4, -36], [10, -34], [14, -24], [0, -22], [-12, -20]]) {
    circle(ctx, x, y + drop - (x < -5 ? lift : 0), 13, wool);
  }
}

function head(ctx: Ctx, x: number, y: number, eyes: "open" | "closed" | "happy" | "wide" | "squint"): void {
  circle(ctx, x, y, 11, DARK);
  circle(ctx, x - 7, y - 9, 4, DARK); // ear
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (eyes === "closed") {
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x + 6, y - 3);
    ctx.stroke();
  } else if (eyes === "happy") {
    ctx.arc(x + 3, y - 2, 3, Math.PI, Math.PI * 2);
    ctx.stroke();
  } else if (eyes === "squint") {
    // Screwed-up eyes: two short strokes pressed together
    ctx.moveTo(x + 1, y - 5);
    ctx.lineTo(x + 4, y - 3);
    ctx.lineTo(x + 1, y - 1);
    ctx.moveTo(x + 6, y - 5);
    ctx.lineTo(x + 3, y - 3);
    ctx.lineTo(x + 6, y - 1);
    ctx.stroke();
  } else {
    const r = eyes === "wide" ? 3.5 : 2.5;
    circle(ctx, x + 3, y - 3, r, "#fff");
    if (eyes === "wide") circle(ctx, x + 3, y - 3, 1.5, DARK);
  }
}

/** Light beam from the feet while the sheep is beamed away: a column rising and a ring on the floor. */
function drawPortal(ctx: Ctx, progress: number): void {
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.fillStyle = "rgba(126, 232, 255, 0.5)";
  ctx.fillRect(-11, -90 * progress, 22, 90 * progress);
  ctx.strokeStyle = "#7ee8ff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 28 * (0.5 + progress / 2), 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

const RAINBOW = ["#ff4d4d", "#ffa040", "#ffe04d", "#5fd35f", "#4da6ff", "#b565ff"];

/** Rainbow trail out of the rear while the rocket climbs; it grows over the first 0.25 s. */
function drawRocketTrail(ctx: Ctx, age: number): void {
  const grow = Math.min(1, age / 0.25);
  const length = 70 * grow;
  ctx.save();
  ctx.globalAlpha = 0.85 * grow;
  RAINBOW.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(-30 + i * 4, -10, 4, length); // stripes hang below the rear, the rocket flies up
  });
  ctx.restore();
}

/** Bull charge: stamping paws like the scrape, head lowered and thrust forward. */
function chargePose(t: number): Pose {
  const p = poseFor("scrape", t);
  return { ...p, headX: p.headX + 6, headY: p.headY + 10 };
}

/** `blend` mixes the pose from the previous action while `k` is below 1. */
export function drawSheep(
  ctx: Ctx,
  sheep: Sheep,
  t: number,
  look: Look = DEFAULT_LOOK,
  landing = 0,
  blend?: { from: Action; k: number },
): void {
  const { x, y, dir, action } = sheep;
  const { wool } = look;
  const target = sheep.charge !== undefined && action === "walk" ? chargePose(t) : poseFor(action, t);
  const p = blend && blend.k < 1 ? blendPose(poseFor(blend.from, t), target, ease(blend.k)) : target;
  ctx.save();
  if (action === "climb") {
    // Rotated by 90°: legs on the wall, head up. Rolling over the top edge turns it flat.
    const c = sheep.corner === undefined ? 0 : ease(sheep.corner);
    const pivotX = dir > 0 ? x + SIZE : x;
    const pivotY = y - SIZE / 2;
    ctx.translate(pivotX + (x + SIZE / 2 - pivotX) * c, pivotY + (y - pivotY) * c);
    ctx.scale(dir * look.scale, look.scale);
    ctx.rotate((-Math.PI / 2) * (1 - c));
  } else {
    ctx.translate(x + SIZE / 2, y);
    ctx.scale(dir * look.scale, look.scale);
    if (action === "fall") ctx.rotate(tilt(sheep));
    const { sx, sy } = squash(landing);
    ctx.scale(sx, sy);
  }
  if (sheep.chute !== undefined) drawParachute(ctx, sheep.chute);
  if (landing > 0 && action !== "climb") {
    // Dust cloud where the sheep touched down, fading with the squash
    const k = landing / LANDING_TIME;
    for (const dx of [-18, 0, 18]) circle(ctx, dx * (1 + (1 - k)), -2, 3 + (1 - k) * 4, `rgba(200, 190, 170, ${(0.6 * k).toFixed(2)})`);
  }
  if (sheep.portal !== undefined) drawPortal(ctx, sheep.portal / PORTAL_TIME);
  if (sheep.rocket !== undefined && sheep.vy < 0) drawRocketTrail(ctx, sheep.rocket);
  if (action === "bath") bathBack(ctx);
  if (look.animal === "duck") {
    drawDuck(ctx, sheep, t);
    // Duck in the tub: same water and shower as the sheep
    if (action === "bath") {
      bathFront(ctx, t);
      shower(ctx, t);
    }
    ctx.restore();
    return;
  }
  legs(ctx, sheep, t);

  if (action === "sleep") {
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "closed");
    ctx.scale(dir, 1); // never mirror the Zs
    ctx.fillStyle = "#4a6fb5";
    for (let i = 0; i < 3; i++) {
      const phase = (t / 1800 + i / 3) % 1;
      ctx.globalAlpha = 1 - phase;
      ctx.font = `bold ${8 + phase * 10}px sans-serif`;
      ctx.fillText("z", dir * (26 + phase * 14), -26 - phase * 30);
    }
  } else if (action === "eat") {
    body(ctx, p.drop, p.lift, wool);
    // One smooth bite cycle: the head dips down to the grass, comes up, and chews in between
    const cycle = (t / 1100) % 1;
    const dip = (1 - Math.cos(cycle * Math.PI * 2)) / 2; // 0 up, 1 down, eased both ways
    head(ctx, p.headX, p.headY, "happy");
    ctx.fillStyle = "#4a9d3f";
    const length = 12 - ((t / 250) % 8); // grass gets shorter and grows back
    for (const gx of [30, 34, 38, 42]) ctx.fillRect(gx, -length, 2, length);
    ctx.fillRect(31 + dip * 4, -9 + dip * 6, 9, 2); // blade in the mouth, follows the head
  } else if (action === "fart") {
    const phase = (t / 900) % 1;
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, phase < 0.35 ? "wide" : "happy");
    ctx.globalAlpha = 0.85 * (1 - phase);
    for (const [dx, dy, r] of [[0, 0, 7], [-9, -7, 5], [-11, 6, 4]]) {
      circle(ctx, -34 - phase * 26 + dx, -24 + dy * (1 + phase), r + phase * 6, "#a8c66c");
    }
  } else if (action === "poop") {
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "closed");
    circle(ctx, -26, -12 + ((t / 25) % 12), 3, "#5a3a22");
  } else if (action === "drag" || action === "fall" || action === "slip") {
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "wide");
  } else if (action === "climb") {
    // Eyes screwed shut with effort, a puff of breath after each pull
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "squint");
    const phase = (t / 700) % 1;
    ctx.globalAlpha = 1 - phase;
    circle(ctx, p.headX + 12 + phase * 6, p.headY - 6 - phase * 10, 2 + phase * 2, "#ffffff");
    ctx.globalAlpha = 1;
  } else if (action === "scrape") {
    // Hooves dig into the ground before the jump: eyes narrowed, a little dust
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "squint");
    const scrape = Math.sin(t / 60) * 2;
    ctx.strokeStyle = "#b8a68a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const dx of [-4, 10, 24]) {
      ctx.moveTo(dx + scrape, 0);
      ctx.lineTo(dx + 6 + scrape, -4);
    }
    ctx.stroke();
  } else if (action === "shock") {
    // Frozen mid-step: eyes wide, a flash of "!" above the head
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "wide");
    ctx.scale(dir, 1); // keep the mark readable
    ctx.fillStyle = "#d9342b";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText("!", dir * 30, -58);
  } else if (action === "bath") {
    // Sitting in the tub: body bobs, head up and happy, foam on the wool
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, "happy");
    for (const [fx, fy] of [[4, -26], [16, -31], [28, -25]]) circle(ctx, fx, fy, 2.5, "#ffffff");
    bathFront(ctx, t);
    shower(ctx, t);
  } else {
    body(ctx, p.drop, p.lift, wool);
    head(ctx, p.headX, p.headY, action === "idle" && t % 3000 < 150 ? "closed" : "open");
  }
  ctx.restore();
}

export function drawDropping(ctx: Ctx, d: Dropping): void {
  if (d.age < 0.8) return; // only visible once the pellet has landed
  for (const [dx, dy] of [[-4, -3], [4, -3], [0, -8]]) circle(ctx, d.x + dx, d.y + dy, 4, "#5a3a22");
}

/** Duck: yellow body, orange beak and feet. It walks, sleeps with its head tucked and eats by dipping the head. */
function drawDuck(ctx: Ctx, sheep: Sheep, t: number): void {
  const { action } = sheep;
  const walking = action === "walk";
  const bob = walking ? Math.abs(Math.sin(t / 110)) * 2 : 0;
  const swing = walking ? Math.sin(t / 110) * 3 : 0;
  ctx.fillStyle = "#f08c1e";
  ctx.fillRect(18 + swing, -6, 4, 6);
  ctx.fillRect(28 - swing, -6, 4, 6);
  ctx.fillStyle = "#f5d547";
  ctx.beginPath();
  ctx.moveTo(8, -20 - bob);
  ctx.lineTo(0, -26 - bob);
  ctx.lineTo(8, -14 - bob);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(24, -16 - bob, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e0b82c";
  ctx.beginPath();
  ctx.ellipse(20, -16 - bob, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head: up normally, tucked when asleep, dipping to the grass when eating
  const dip = action === "eat" ? (1 - Math.cos(((t / 1100) % 1) * Math.PI * 2)) / 2 : 0;
  const hx = 38;
  const hy = action === "sleep" ? -14 : -30 + dip * 16 - bob;
  circle(ctx, hx, hy, 8, "#f5d547");
  ctx.fillStyle = "#f08c1e";
  ctx.beginPath();
  ctx.moveTo(hx + 6, hy - 2);
  ctx.lineTo(hx + 14, hy + 1);
  ctx.lineTo(hx + 6, hy + 3);
  ctx.closePath();
  ctx.fill();
  if (action === "sleep") {
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hx + 1, hy - 2);
    ctx.lineTo(hx + 4, hy - 2);
    ctx.stroke();
  } else {
    circle(ctx, hx + 3, hy - 2, 1.6, DARK);
  }
}

/** Tub wall behind the sheep, drawn before the legs. */
function bathBack(ctx: Ctx): void {
  ctx.fillStyle = "#dfe9ef";
  ctx.fillRect(-10, -40, 72, 26);
}

/** Water covering the legs with a moving surface, a rim in front and rising bubbles. */
function bathFront(ctx: Ctx, t: number): void {
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = "#5aa0dc";
  ctx.beginPath();
  ctx.moveTo(-10, -16);
  for (let x = -10; x <= 62; x += 6) ctx.lineTo(x, -16 + Math.sin(t / 180 + x / 9) * 1.5);
  ctx.lineTo(62, 0);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#c9d6df";
  ctx.fillRect(-12, -18, 76, 3);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    const phase = (t / 1400 + i / 3) % 1;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.arc(12 + i * 18, -14 - phase * 30, 2 + i * 0.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Shower head above the tub with drops falling onto the sheep. */
function shower(ctx: Ctx, t: number): void {
  ctx.fillStyle = "#8a95a0";
  ctx.fillRect(-26, -84, 3, 40);
  ctx.fillRect(-34, -88, 18, 5);
  for (let i = 0; i < 5; i++) {
    const phase = (t / 500 + i / 5) % 1;
    ctx.globalAlpha = 1 - phase * 0.5;
    ctx.fillStyle = "#7ec8f0";
    ctx.fillRect(-30 + i * 5, -82 + phase * 64, 1.5, 4);
  }
  ctx.globalAlpha = 1;
}

/** Football: white ball with dark patches, a shadow on the floor, and spin while it rolls. */
export function drawBall(ctx: Ctx, ball: Ball): void {
  ctx.fillStyle = "rgba(0, 0, 0, 0.18)";
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, BALL_R, 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(ball.x, ball.y - BALL_R);
  ctx.rotate(ball.spin);
  circle(ctx, 0, 0, BALL_R, "#f7f7f2");
  circle(ctx, 0, 0, 3, DARK);
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    circle(ctx, Math.cos(angle) * 5, Math.sin(angle) * 5, 1.8, DARK);
  }
  ctx.restore();
}

/** Parachute above the sheep: opens over 0.4 s, red dome with a white stripe, strings down to the back. */
function drawParachute(ctx: Ctx, age: number): void {
  const open = ease(Math.min(1, age / 0.4));
  const cx = 24;
  const cy = -74;
  ctx.strokeStyle = "#555";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const dx of [-24, -8, 8, 24]) {
    ctx.moveTo(cx + dx * open, cy + 2 * open);
    ctx.lineTo(cx + dx * 0.25, -46);
  }
  ctx.stroke();
  ctx.fillStyle = "#e35d6a";
  ctx.beginPath();
  ctx.arc(cx, cy, 28 * open, Math.PI, 0); // top half of the dome
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fbfbf6";
  ctx.fillRect(cx - 4 * open, cy - 28 * open, 8 * open, 28 * open);
}

/** A small flower standing on an edge: green stem, pink petals, yellow centre. */
export function drawFlower(ctx: Ctx, flower: Flower): void {
  ctx.fillStyle = "#4a9d3f";
  ctx.fillRect(flower.x - 1, flower.y - 10, 2, 10);
  for (const [dx, dy] of [[-3, -12], [3, -12], [0, -15], [0, -9]]) circle(ctx, flower.x + dx, flower.y + dy, 2.5, "#f7a1c4");
  circle(ctx, flower.x, flower.y - 12, 1.5, "#ffd54a");
}

/** The finger moves in, pokes at `POKE_CONTACT` and retreats. */
export function drawFinger(ctx: Ctx, finger: Finger): void {
  const away = finger.t < POKE_CONTACT
    ? 1 - (finger.t / POKE_CONTACT) ** 3
    : (finger.t - POKE_CONTACT) / (POKE_END - POKE_CONTACT);
  const tipX = finger.x + SIZE / 2 - finger.dir * (30 + away * 70);
  ctx.save();
  ctx.globalAlpha = Math.min(1, (POKE_END - finger.t) * 4);
  ctx.translate(tipX, finger.y - 28);
  ctx.scale(finger.dir * FINGER_SCALE, FINGER_SCALE);
  ctx.translate(-TIP.x, -TIP.y);
  const path = new Path2D(FINGER_PATH);
  ctx.fillStyle = "#FF008F";
  ctx.strokeStyle = "#00FFDC";
  ctx.lineWidth = 16; // same outline thickness after the smaller scale
  ctx.fill(path);
  ctx.stroke(path);
  ctx.restore();
}

export const BUBBLE_MAX_WIDTH = 200; // world units, a bit wider than a sheep
const BUBBLE_FONT = "12px sans-serif";

/** Shortens `text` with an ellipsis until `measure` says it fits in `max`. */
export function fit(text: string, measure: (s: string) => number, max: number): string {
  if (measure(text) <= max) return text;
  let cut = text.length;
  while (cut > 0 && measure(`${text.slice(0, cut)}…`) > max) cut -= 1;
  return `${text.slice(0, cut)}…`;
}

/** A speech bubble above a sheep. `x` and `y` are the sheep's left edge and feet. */
export function drawSay(ctx: Ctx, text: string, x: number, y: number): void {
  ctx.save();
  ctx.font = BUBBLE_FONT;
  const shown = fit(text, (s) => ctx.measureText(s).width, BUBBLE_MAX_WIDTH - 12);
  const width = Math.min(BUBBLE_MAX_WIDTH, ctx.measureText(shown).width + 12);
  const height = 18;
  const left = x + SIZE / 2 - width / 2;
  const top = y - 84 - height;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = DARK;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(left, top, width, height);
  ctx.moveTo(x + SIZE / 2 - 4, top + height);
  ctx.lineTo(x + SIZE / 2, top + height + 6);
  ctx.lineTo(x + SIZE / 2 + 4, top + height);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = DARK;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText(shown, x + SIZE / 2, top + height / 2);
  ctx.restore();
}
