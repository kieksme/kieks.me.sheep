/** Body and head placement per action, and smooth blending between two actions. Pure, so it is testable. */
import type { Action } from "./sheep.js";

/** s to blend from the previous pose into the new one. */
export const TRANSITION = 0.25;

/** Where the body and head sit. `drop` pushes the body down, `lift` moves the back legs' side up. */
export interface Pose { drop: number; lift: number; headX: number; headY: number }

/** The pose a sheep has when it changes into `action`, at time `t` (ms, as the renderer's clock). */
export function poseFor(action: Action, t: number): Pose {
  switch (action) {
    case "sleep": {
      const breathe = Math.sin(t / 600) * 1.5;
      return { drop: 10 + breathe, lift: 0, headX: 22, headY: -12 + breathe };
    }
    case "eat": {
      const cycle = (t / 1100) % 1;
      const dip = (1 - Math.cos(cycle * Math.PI * 2)) / 2; // 0 up, 1 down, eased both ways
      const chew = dip * 4 + Math.sin(t / 70) * 0.6;
      return { drop: 0, lift: 0, headX: 25 + dip * 4, headY: -12 + dip * 6 + chew * 0.3 };
    }
    case "fart": {
      const phase = (t / 900) % 1;
      return { drop: 0, lift: Math.sin(Math.min(phase * 3, 1) * Math.PI) * 6, headX: 24, headY: -38 };
    }
    case "poop": {
      const strain = Math.sin(t / 40) * 0.8;
      return { drop: 6 + strain, lift: 0, headX: 24, headY: -32 + strain };
    }
    case "climb": {
      // Leaning into the wall; each pull sags the body further and strains the head
      const strain = Math.abs(Math.sin(t / 260));
      return { drop: 3 + strain * 2.5, lift: 0, headX: 24, headY: -34 + strain * 2.5 };
    }
    case "bath":
      return { drop: 0, lift: Math.sin(t / 300) * 0.8, headX: 24, headY: -38 };
    case "drag":
    case "fall":
      return { drop: 0, lift: 0, headX: 24, headY: -40 };
    case "shock":
      return { drop: 0, lift: 0, headX: 24, headY: -38 };
    case "scrape":
      // Leaning forward into the ground before the jump
      return { drop: 3, lift: 0, headX: 24, headY: -34 };
    case "slip":
      return { drop: 0, lift: 0, headX: 24, headY: -40 };
    default:
      return { drop: 0, lift: 0, headX: 24, headY: -38 };
  }
}

/** Linear mix of two poses. `k` = 0 gives `from`, `k` = 1 gives `to`. */
export function blendPose(from: Pose, to: Pose, k: number): Pose {
  const mix = (a: number, b: number) => a + (b - a) * k;
  return {
    drop: mix(from.drop, to.drop),
    lift: mix(from.lift, to.lift),
    headX: mix(from.headX, to.headX),
    headY: mix(from.headY, to.headY),
  };
}

/** Smoothstep: starts and ends slowly, so a transition does not look mechanical. */
export function ease(k: number): number {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
}

/** Which action a sheep came from, and when it changed. */
export interface Transition { action: Action; from: Action; since: number }

export function nextTransition(prev: Transition | undefined, action: Action, now: number): Transition {
  if (!prev) return { action, from: action, since: -Infinity };
  if (prev.action === action) return prev;
  return { action, from: prev.action, since: now };
}

/** Progress of the blend, 0 right after the change, 1 once it is done. */
export function transitionK(tr: Transition, now: number): number {
  return Math.min(1, Math.max(0, (now - tr.since) / (TRANSITION * 1000)));
}
