import { describe, expect, it } from "vitest";
import { act, BATH_TIME, createGame, poke } from "../src/game.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
/** A game with a sheep that is standing still, so actions can be applied. */
const standing = () => {
  const game = createGame(screen, () => 0.5);
  return { ...game, sheep: { ...game.sheep, action: "idle" as const, timer: 5 } };
};

describe("bath", () => {
  it("starts a bath that lasts BATH_TIME seconds", () => {
    const bathing = act(standing(), "bath");
    expect(bathing.sheep.action).toBe("bath");
    expect(bathing.sheep.timer).toBe(BATH_TIME);
  });

  it("is not poked while bathing", () => {
    const bathing = act(standing(), "bath");
    expect(poke(bathing, () => 0.1).finger).toBeFalsy();
  });
});
