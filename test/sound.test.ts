import { describe, expect, it } from "vitest";
import { bleatShape, canBleat, isMuted, maybeBleat, setMuted } from "../src/sound.js";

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

describe("mute", () => {
  it("starts unmuted and follows setMuted", () => {
    expect(isMuted()).toBe(false);
    setMuted(true);
    expect(isMuted()).toBe(true);
    // Muted bleats never touch the audio device, so this is safe without Web Audio
    expect(() => maybeBleat(10_000)).not.toThrow();
    setMuted(false);
  });
});
