import { describe, expect, it } from "vitest";
import {
  bleatShape,
  canBleat,
  fartShape,
  isMuted,
  jumpShape,
  maybeBleat,
  maybeFart,
  maybeJump,
  setMuted,
  startedFart,
  tookOff,
} from "../src/sound.js";

describe("bleatShape", () => {
  it("stays within the voice range at both ends of the random roll", () => {
    const low = bleatShape(() => 0);
    const high = bleatShape(() => 0.999);
    expect(low.pitch).toBeCloseTo(260);
    expect(high.pitch).toBeLessThan(340);
    expect(low.length).toBeCloseTo(0.45);
    expect(high.length).toBeLessThan(0.75);
    expect(high.vibrato).toBeLessThan(7);
  });
});

describe("canBleat", () => {
  it("waits 1.5 seconds between bleats", () => {
    expect(canBleat(1000, 0)).toBe(false); // times are in ms
    expect(canBleat(1500, 0)).toBe(true);
    expect(canBleat(1000, 500)).toBe(false);
    expect(canBleat(2000, 500)).toBe(true);
  });
});

describe("fartShape", () => {
  it("stays within its ranges at both ends of the random roll", () => {
    const low = fartShape(() => 0);
    const high = fartShape(() => 0.999);
    expect(low.pitch).toBeCloseTo(70);
    expect(high.pitch).toBeLessThan(110);
    expect(low.length).toBeCloseTo(0.35);
    expect(high.length).toBeLessThan(0.65);
    expect(high.grit).toBeLessThanOrEqual(1);
  });
});

describe("jumpShape", () => {
  it("sweeps upwards and stays short", () => {
    const shape = jumpShape(() => 0.5);
    expect(shape.to).toBeGreaterThan(shape.from);
    expect(shape.length).toBeLessThan(0.35);
  });
});

describe("what triggers the new sounds", () => {
  it("counts a fart only when the sheep has just started it", () => {
    expect(startedFart("fart", "walk")).toBe(true);
    expect(startedFart("fart", undefined)).toBe(true);
    expect(startedFart("fart", "fart")).toBe(false);
    expect(startedFart("walk", "fart")).toBe(false);
  });

  it("counts a take-off when the sheep starts moving up fast", () => {
    expect(tookOff(-220, 0)).toBe(true);
    expect(tookOff(-220, -220)).toBe(false); // already rising
    expect(tookOff(-50, 0)).toBe(false); // too slow to be a jump
    expect(tookOff(120, 0)).toBe(false); // falling
  });
});

describe("mute", () => {
  it("starts muted, so no sound plays until the settings switch it on", () => {
    expect(isMuted()).toBe(true);
    setMuted(false);
    expect(isMuted()).toBe(false);
    setMuted(true);
    expect(isMuted()).toBe(true);
  });

  it("muted sounds never touch the audio device", () => {
    setMuted(true);
    // Muted sounds return before any Web Audio call, so this is safe without it
    expect(() => maybeBleat(10_000)).not.toThrow();
    expect(() => maybeFart(10_000)).not.toThrow();
    expect(() => maybeJump(10_000)).not.toThrow();
  });

  it("unmuted sounds stay silent without Web Audio and do not throw", () => {
    setMuted(false);
    // No AudioContext in this environment: the sound just does nothing
    expect(() => maybeFart(10_000)).not.toThrow();
    expect(() => maybeJump(10_000)).not.toThrow();
    setMuted(true);
  });
});
