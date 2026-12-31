/**
 * Requests from the local API (see src-tauri/src/api.rs). Rust checks the caller, the
 * webview checks the request and applies it to the simulation. Nothing reaches the brain
 * unless it passes `parseRequest`.
 */
import type { Brain } from "./brain.js";
import { sheepAct, sheepAdd, sheepLook, sheepPoke, sheepRemove, sheepSay, sheepStatus, type MenuAction, type Outcome, type Skip } from "./agent.js";
import type { Entry } from "./roster.js";

export type Action = MenuAction | "poke";
const ACTIONS: readonly Action[] = ["eat", "sleep", "bath", "fart", "poop", "poke"];

export type Request =
  | { op: "list" }
  | { op: "add"; name: string }
  | { op: "remove"; id: string }
  | { op: "action"; id: string; action: Action }
  | { op: "look"; id: string; name: string }
  | { op: "say"; id: string; text: string }
  | { op: "status"; id: string; status: string };

export type Reply =
  | { status: "done"; id?: string }
  | { status: "skipped"; reason: Skip }
  | { status: "roster"; sheep: Entry[] };

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

/** Checks the shape of a request from the API. Returns null for anything unexpected. */
export function parseRequest(value: unknown): Request | null {
  if (typeof value !== "object" || value === null) return null;
  const r = value as Record<string, unknown>;
  const id = text(r.id);
  switch (r.op) {
    case "list":
      return { op: "list" };
    case "add": {
      const name = text(r.name);
      return name === null ? null : { op: "add", name };
    }
    case "remove":
      return id === null ? null : { op: "remove", id };
    case "action": {
      const action = ACTIONS.find((a) => a === r.action);
      return id === null || action === undefined ? null : { op: "action", id, action };
    }
    case "look": {
      const name = text(r.name);
      return id === null || name === null ? null : { op: "look", id, name };
    }
    case "say": {
      const message = text(r.text);
      return id === null || message === null ? null : { op: "say", id, text: message };
    }
    case "status": {
      const status = text(r.status);
      return id === null || status === null ? null : { op: "status", id, status };
    }
    default:
      return null;
  }
}

const fromOutcome = ({ brain, result }: Outcome): { brain: Brain; reply: Reply } => ({ brain, reply: result });

/** Applies one request. `screen` is where a new sheep appears, the first monitor. */
export function applyRequest(brain: Brain, request: Request, random: () => number = Math.random): { brain: Brain; reply: Reply } {
  switch (request.op) {
    case "list":
      return { brain, reply: { status: "roster", sheep: brain.roster } };
    case "add": {
      const screen = brain.screens[0];
      if (!screen) return { brain, reply: { status: "skipped", reason: "invalid" } };
      return fromOutcome(sheepAdd(brain, request.name, screen, random));
    }
    case "remove":
      return fromOutcome(sheepRemove(brain, request.id));
    case "action":
      return fromOutcome(
        request.action === "poke" ? sheepPoke(brain, request.id, random) : sheepAct(brain, request.id, request.action),
      );
    case "look":
      return fromOutcome(sheepLook(brain, request.id, request.name));
    case "say":
      return fromOutcome(sheepSay(brain, request.id, request.text));
    case "status":
      return fromOutcome(sheepStatus(brain, request.id, request.status));
  }
}
