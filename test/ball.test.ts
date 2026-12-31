import { describe, expect, it } from "vitest";
import { createGame, type Game } from "../src/game.js";
import { kickBall, spawnBall, stepBall, BALL_R } from "../src/ball.js";
import { command, createBrain, frame, type Brain } from "../src/brain.js";
import { groundBelow, SIZE, type World } from "../src/sheep.js";

const screen = { x: 0, y: 0, width: 800, height: 600 };
const world: World = { screens: [screen], platforms: [] };

/** A game with a sheep at a fixed spot, standing still or walking. */
const sheepAt = (x: number, dir: 1 | -1, action: "walk" | "idle" = "walk", y = 500): Game => {
  const game = createGame(screen, () => 0.5);
  return { ...game, sheep: { ...game.sheep, x, y, dir, action, timer: 5 } };
};

describe("stepBall", () => {
  it("falls and comes to rest on the floor", () => {
    let ball = spawnBall(300, 200);
    for (let i = 0; i < 300; i++) ball = stepBall(ball, world, 0.02);
    // It sits on the floor the sheep would stand on at that spot
    expect(ball.y).toBeCloseTo(groundBelow(ball.x - SIZE / 2, ball.y, world), 0);
    expect(Math.abs(ball.vy)).toBeLessThan(1);
    expect(ball.y).toBeGreaterThan(200);
  });

  it("rolls and slows down", () => {
    let ball = { ...spawnBall(300, 500), vx: 200 };
    const start = ball.x;
    for (let i = 0; i < 200; i++) ball = stepBall(ball, world, 0.02);
    expect(ball.x).toBeGreaterThan(start);
    expect(ball.vx).toBeLessThan(200);
  });

  it("spins while it rolls", () => {
    const ball = stepBall({ ...spawnBall(300, 500), vx: 200 }, world, 0.1);
    expect(ball.spin).toBeCloseTo((200 * 0.1) / BALL_R);
  });
});

describe("kickBall", () => {
  it("is kicked by a walking sheep that faces it", () => {
    const flock = [sheepAt(100, 1)];
    const ball = spawnBall(100 + SIZE / 2 + 10, 500);
    const kicked = kickBall(flock, ball);
    expect(kicked.vx).toBeGreaterThan(0);
    expect(kicked.cool).toBeGreaterThan(0);
  });

  it("is not kicked by a sheep facing away", () => {
    const flock = [sheepAt(100, -1)];
    const ball = spawnBall(100 + SIZE / 2 + 10, 500);
    expect(kickBall(flock, ball).vx).toBe(0);
  });

  it("is not kicked by a standing sheep", () => {
    const flock = [sheepAt(100, 1, "idle")];
    const ball = spawnBall(100 + SIZE / 2 + 10, 500);
    expect(kickBall(flock, ball).vx).toBe(0);
  });

  it("is not kicked again during the cooldown", () => {
    const flock = [sheepAt(100, 1)];
    const ball = { ...spawnBall(100 + SIZE / 2 + 10, 500), cool: 0.2 };
    expect(kickBall(flock, ball).vx).toBe(0);
  });
});

describe("ball command", () => {
  const screens = [{ x: 0, y: 0, width: 800, height: 600, css: 1 }];
  const world = { screens, windows: [{ x: 100, y: 300, width: 600, height: 200 }], dock: null };
  const calm = () => 0.75;
  const landed = (): Brain => {
    let brain = frame(createBrain(), { cursor: { x: 0, y: 0 }, world }, 0.02, calm);
    for (let i = 0; i < 120; i++) brain = frame(brain, { cursor: { x: 0, y: 0 }, world: null }, 0.02, calm);
    return brain;
  };

  it("switches the ball on next to the first sheep and off again", () => {
    const on = command(landed(), "ball");
    expect(on.ball).not.toBeNull();
    expect(command(on, "ball").ball).toBeNull();
  });
});
