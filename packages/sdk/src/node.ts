import { readFile } from "node:fs/promises";
import { homedir, platform } from "node:os";
import { join } from "node:path";
import type { ConnectionOptions } from "./types.js";

/** The file sheep.exe writes while the API is on. */
export function connectionFile(): string {
  if (platform() === "win32") return join(process.env.APPDATA ?? join(homedir(), "AppData", "Roaming"), "me.kieks.sheep", "api.json");
  if (platform() === "darwin") return join(homedir(), "Library", "Application Support", "me.kieks.sheep", "api.json");
  return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "me.kieks.sheep", "api.json");
}

/**
 * Reads url and token from api.json. Throws when the API is off (the file is removed then).
 * Use only on the same machine as sheep.exe.
 */
export async function readConnection(file: string = connectionFile()): Promise<ConnectionOptions> {
  const parsed = JSON.parse(await readFile(file, "utf8")) as { url?: unknown; token?: unknown };
  if (typeof parsed.url !== "string" || typeof parsed.token !== "string") {
    throw new Error(`${file} does not contain a url and a token`);
  }
  return { url: parsed.url, token: parsed.token };
}
