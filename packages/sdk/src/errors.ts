import type { Reason } from "./types.js";

/** The API answered with an error. `reason` is set when the sheep refused the request. */
export class SheepError extends Error {
  constructor(
    readonly status: number,
    readonly reason: Reason | "unauthorized" | "forbidden" | "timeout" | "unavailable" | "unknown",
    message: string,
  ) {
    super(message);
    this.name = "SheepError";
  }
}
