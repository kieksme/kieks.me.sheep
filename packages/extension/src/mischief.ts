/** What the sheep do to the page itself: eat letters and paint over images. All of it can be undone. */
import type { Brain } from "../../../src/brain.js";
import type { Point } from "../../../src/game.js";
import { SIZE, type Action, type Sheep } from "../../../src/sheep.js";
import { Nibbler, type Meal } from "./nibble.js";
import type { View } from "./page.js";
import { drawBrush, nearestImage, PAINT_TIME, Painting } from "./paint.js";

const BITE_EVERY = 0.4; // s
const FLIGHT = 0.3; // s a letter takes to the mouth
const PAINT_REACH = 250; // px between the sheep and an image it notices on its own
const PAINT_CHANCE = 0.35; // share of idle breaks near an image that end in art

/** Actions from which a sheep can start to paint. */
const READY: readonly Action[] = ["idle", "walk", "eat"];

const mouthOf = (s: Sheep, v: View): Point => ({ x: s.x + SIZE / 2 + s.dir * 32 - v.scrollX, y: s.y - 24 - v.scrollY });

export class Mischief {
  enabled = true;
  private nibbler = new Nibbler();
  private paintings: Painting[] = [];
  private jobs = new Map<string, Painting>(); // sheep ID → the picture it is working on
  private flying: { meal: Meal; id: string; t: number }[] = [];
  private previous = new Map<string, Action>();
  private hungry = 0;

  /** The sheep closest to an image puts everything aside and paints it. */
  paint(brain: Brain, v: View, reach = Infinity, only?: number): Brain {
    const images = [...document.images].filter((img) =>
      img.offsetParent && !img.isContentEditable && getComputedStyle(img).visibility === "visible"
      && !this.paintings.some((p) => p.image === img));
    const boxes = images.map((img) => img.getBoundingClientRect());
    for (const [i, { sheep, finger }] of brain.flock.entries()) {
      const id = brain.roster[i].id;
      if ((only !== undefined && only !== i) || finger || this.jobs.has(id) || !READY.includes(sheep.action)) continue;
      const mouth = mouthOf(sheep, v);
      const found = nearestImage(mouth, boxes, v, reach);
      if (found < 0) continue;
      const painting = new Painting(images[found]);
      this.paintings.push(painting);
      this.jobs.set(id, painting);
      const dir = boxes[found].left + boxes[found].width / 2 < sheep.x + SIZE / 2 - v.scrollX ? -1 : 1;
      const painter: Sheep = { ...sheep, dir, action: "idle", timer: PAINT_TIME + 0.5, charge: undefined };
      return { ...brain, flock: brain.flock.map((game, j) => (j === i ? { ...game, sheep: painter } : game)) };
    }
    return brain;
  }

  /** Runs once per frame. `quietly` runs a lookup without the sheep's own click areas in the way. */
  step(brain: Brain, v: View, dt: number, quietly: <T>(look: () => T) => T): Brain {
    let next = brain;
    this.flying = this.flying.map((f) => ({ ...f, t: f.t + dt })).filter((f) => f.t < FLIGHT);
    this.hungry += dt;
    const lunch = this.hungry >= BITE_EVERY;
    if (lunch) this.hungry = 0;
    brain.flock.forEach(({ sheep }, i) => {
      const { id } = brain.roster[i];
      const started = this.previous.get(id) !== sheep.action;
      this.previous.set(id, sheep.action);
      const job = this.jobs.get(id);
      if (job) {
        // Someone who gets pushed or picked up leaves the picture unfinished
        if (sheep.action === "idle" && job.progress < 1) job.paint(dt);
        else this.jobs.delete(id);
      } else if (this.enabled && started && sheep.action === "idle" && Math.random() < PAINT_CHANCE) {
        next = this.paint(next, v, PAINT_REACH, i);
      }
      if (this.enabled && lunch && sheep.action === "eat") {
        const meal = quietly(() => this.nibbler.bite(document, mouthOf(sheep, v)));
        if (meal) this.flying.push({ meal, id, t: 0 });
      }
    });
    for (const id of this.jobs.keys()) if (!brain.roster.some((entry) => entry.id === id)) this.jobs.delete(id);
    return next;
  }

  /** Follows images that move, and drops pictures whose image has changed. */
  measure(): void {
    this.paintings = this.paintings.filter((painting) => {
      if (painting.place()) return true;
      this.forget(painting);
      return false;
    });
  }

  /** Letters in the air and brushes, on top of the sheep. The context is in document coordinates. */
  draw(ctx: CanvasRenderingContext2D, brain: Brain, v: View): void {
    ctx.save();
    ctx.translate(v.scrollX, v.scrollY); // everything here is relative to the viewport
    brain.flock.forEach(({ sheep }, i) => {
      const { id } = brain.roster[i];
      const mouth = mouthOf(sheep, v);
      const job = this.jobs.get(id);
      if (job) drawBrush(ctx, mouth, job.tip());
      for (const { meal, id: eater, t } of this.flying) {
        if (eater !== id) continue;
        const k = t / FLIGHT;
        ctx.font = meal.font;
        ctx.fillStyle = meal.color;
        ctx.fillText(meal.letter, meal.from.x + (mouth.x - meal.from.x) * k, meal.from.y + (mouth.y - meal.from.y) * k - Math.sin(k * Math.PI) * 12);
      }
    });
    ctx.restore();
  }

  /** Puts all letters back and takes all pictures down. */
  tidy(): void {
    this.nibbler.restore();
    for (const painting of this.paintings) this.forget(painting);
    this.paintings = [];
    this.flying = [];
  }

  private forget(painting: Painting): void {
    painting.remove();
    for (const [id, job] of this.jobs) if (job === painting) this.jobs.delete(id);
  }
}
