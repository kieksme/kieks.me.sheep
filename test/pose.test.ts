import { describe, expect, it } from "vitest";
import { blendPose, ease, nextTransition, poseFor, transitionK, TRANSITION } from "../src/pose.js";

describe("poseFor", () => {
  it("keeps the standing pose for walking and idling", () => {
    expect(poseFor("walk", 0)).toEqual({ drop: 0, lift: 0, headX: 24, headY: -38 });
    expect(poseFor("idle", 500)).toEqual({ drop: 0, lift: 0, headX: 24, headY: -38 });
  });

  it("drops the head while eating", () => {
    const down = poseFor("eat", 550); // half a bite cycle: head at its lowest
    expect(down.headY).toBeGreaterThan(poseFor("eat", 0).headY);
  });
});

describe("blendPose", () => {
  const from = { drop: 0, lift: 0, headX: 24, headY: -38 };
  const to = { drop: 10, lift: 0, headX: 22, headY: -12 };

  it("gives the start pose at k=0 and the target at k=1", () => {
    expect(blendPose(from, to, 0)).toEqual(from);
    expect(blendPose(from, to, 1)).toEqual(to);
  });

  it("lies between the two poses in the middle", () => {
    const mid = blendPose(from, to, 0.5);
    expect(mid.headY).toBeGreaterThan(-38);
    expect(mid.headY).toBeLessThan(-12);
  });
});

describe("ease", () => {
  it("is 0 at the start, 1 at the end, and monotonic", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    expect(ease(0.25)).toBeLessThan(ease(0.5));
    expect(ease(0.5)).toBeLessThan(ease(0.75));
  });
});

describe("transitions", () => {
  it("does not blend a sheep that has not changed", () => {
    const first = nextTransition(undefined, "walk", 1000);
    expect(transitionK(first, 1000)).toBe(1);
    expect(nextTransition(first, "walk", 2000)).toBe(first);
  });

  it("blends from the previous action over TRANSITION seconds", () => {
    const first = nextTransition(undefined, "walk", 0);
    const changed = nextTransition(first, "eat", 1000);
    expect(changed.from).toBe("walk");
    expect(transitionK(changed, 1000)).toBe(0);
    expect(transitionK(changed, 1000 + TRANSITION * 500)).toBeCloseTo(0.5);
    expect(transitionK(changed, 1000 + TRANSITION * 2000)).toBe(1);
  });
});

describe("climbing", () => {
  it("leans and screws up its eyes while climbing", () => {
    const climbing = poseFor("climb", 0);
    expect(climbing.drop).toBeGreaterThan(poseFor("walk", 0).drop);
    expect(climbing.headY).toBeGreaterThan(poseFor("walk", 0).headY);
  });
});
