/** Shapes of the local sheep API (see docs/api/openapi.yaml in the repository). */

export type Status = "working" | "waiting" | "done" | "failed";
export type Action = "eat" | "sleep" | "bath" | "fart" | "poop" | "poke";

export interface Say {
  text: string;
  /** Seconds until the message disappears. */
  left: number;
}

export interface Sheep {
  id: string;
  name: string;
  status: Status | null;
  say: Say | null;
}

/** Why the sheep did not do what was asked. */
export type Reason = "not-found" | "busy" | "invalid" | "flock-full" | "last-sheep";

export interface Done {
  status: "done";
  id?: string;
}

/** One simulation change, as sent on the event stream. */
export type SheepEvent =
  | { type: "sheep.added" | "sheep.removed" | "sheep.grabbed" | "sheep.thrown" | "sheep.landed" | "sheep.poked" | "sheep.greeted"; sheep: string }
  | { type: "sheep.action_changed"; sheep: string; from: string; to: string }
  | { type: "flower.eaten"; x: number; y: number }
  | { type: "ball.kicked" };

export interface ConnectionOptions {
  /** Base URL of the API, such as http://127.0.0.1:39739/v1 (from api.json). */
  url: string;
  /** Bearer token from api.json. */
  token: string;
  /** Replaces the global fetch, for tests or custom agents. */
  fetch?: typeof fetch;
}
