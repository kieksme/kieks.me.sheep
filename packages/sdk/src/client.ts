import { SheepError } from "./errors.js";
import type { Action, ConnectionOptions, Done, Reason, Sheep, SheepEvent, Status } from "./types.js";

const REASONS: readonly Reason[] = ["not-found", "busy", "invalid", "flock-full", "last-sheep"];

/** Turns a non-2xx answer into a SheepError, using the reason the API gives. */
async function failure(response: Response): Promise<SheepError> {
  const body = (await response.json().catch(() => ({}))) as { error?: string; reason?: string };
  const reason = REASONS.find((r) => r === body.reason);
  if (reason) return new SheepError(response.status, reason, `sheep refused: ${reason}`);
  const kinds: Record<string, "unauthorized" | "forbidden" | "timeout" | "unavailable"> = {
    token: "unauthorized",
    host: "forbidden",
    origin: "forbidden",
    timeout: "timeout",
    unavailable: "unavailable",
  };
  const kind = kinds[body.error ?? ""] ?? "unknown";
  return new SheepError(response.status, kind, `API answered ${response.status}${body.error ? `: ${body.error}` : ""}`);
}

/**
 * Typed client for the local sheep API. Every call needs the token from api.json.
 * Refusals by the sheep (not found, busy, ...) throw a SheepError with `reason` set.
 */
export class SheepClient {
  private readonly base: string;
  private readonly token: string;
  private readonly fetcher: typeof fetch;

  constructor(options: ConnectionOptions) {
    this.base = options.url.replace(/\/+$/, "");
    this.token = options.token;
    this.fetcher = options.fetch ?? fetch;
  }

  private async send(method: string, path: string, body?: unknown, accept = "application/json"): Promise<Response> {
    const headers: Record<string, string> = { Authorization: `Bearer ${this.token}`, Accept: accept };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await this.fetcher(`${this.base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw await failure(response);
    return response;
  }

  /** Everyone in the flock. */
  async list(): Promise<Sheep[]> {
    const response = await this.send("GET", "/sheep");
    return ((await response.json()) as { sheep: Sheep[] }).sheep;
  }

  /** Adds a named sheep and returns its ID. */
  async add(name: string): Promise<string> {
    const response = await this.send("POST", "/sheep", { name });
    const done = (await response.json()) as Done;
    if (!done.id) throw new SheepError(response.status, "unknown", "the API did not name the new sheep");
    return done.id;
  }

  async remove(id: string): Promise<void> {
    await this.send("DELETE", `/sheep/${encodeURIComponent(id)}`);
  }

  async act(id: string, action: Action): Promise<void> {
    await this.send("POST", `/sheep/${encodeURIComponent(id)}/action`, { action });
  }

  /** Shows a short message above the sheep for six seconds. */
  async say(id: string, text: string): Promise<void> {
    await this.send("PUT", `/sheep/${encodeURIComponent(id)}/say`, { text });
  }

  async setStatus(id: string, status: Status): Promise<void> {
    await this.send("PUT", `/sheep/${encodeURIComponent(id)}/status`, { status });
  }

  /**
   * Changes in the simulation as they happen. Ends when `signal` aborts or the API stops.
   * Events that arrive while the caller is busy are kept; slow readers may miss some.
   */
  async *events(signal?: AbortSignal): AsyncGenerator<SheepEvent> {
    const response = await this.send("GET", "/events", undefined, "text/event-stream");
    if (!response.body) return;
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = "";
    try {
      while (!signal?.aborted) {
        const { value, done } = await reader.read();
        if (done) return;
        const parsed = parseEvents(buffer + value);
        buffer = parsed.rest;
        yield* parsed.events;
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
  }
}

/**
 * Splits a chunk of server-sent events into complete events. `rest` is the unfinished
 * part that the next chunk must continue. Comments (keep-alives) are skipped.
 */
export function parseEvents(chunk: string): { events: SheepEvent[]; rest: string } {
  const blocks = chunk.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: SheepEvent[] = [];
  for (const block of blocks) {
    const data = block
      .split("\n")
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).replace(/^ /, ""))
      .join("\n");
    if (data) events.push(JSON.parse(data) as SheepEvent);
  }
  return { events, rest };
}
