/** What the user picked in the popup. Stored locally in the browser, never synced or sent anywhere. */
import { MAX_SHEEP, parseLook } from "../../../src/brain.js";

export interface Settings { everywhere: boolean; sound: boolean; mischief: boolean; count: number; look: Record<string, string> }
export const DEFAULTS: Settings = { everywhere: false, sound: false, mischief: true, count: 1, look: {} };

/** Fills in defaults and drops anything invalid. */
export function parseSettings(raw: Record<string, unknown>): Settings {
  const count = typeof raw.count === "number" && Number.isInteger(raw.count) ? raw.count : 1;
  const look = typeof raw.look === "object" && raw.look !== null ? raw.look : {};
  return {
    everywhere: raw.everywhere === true,
    sound: raw.sound === true,
    mischief: raw.mischief !== false,
    count: Math.max(1, Math.min(MAX_SHEEP, count)),
    look: Object.fromEntries(Object.entries(look).filter(([, v]) => typeof v === "string" && parseLook(v) !== null)),
  };
}

/** Settings after a command from the popup. `count` is the size of the flock after the command. */
export function remember(settings: Settings, command: string, count: number): Settings {
  if (command === "sound:on" || command === "sound:off") return { ...settings, sound: command === "sound:on" };
  if (command === "mischief:on" || command === "mischief:off") return { ...settings, mischief: command === "mischief:on" };
  if (parseLook(command)) return { ...settings, look: { ...settings.look, [command.split(":")[0]]: command } };
  return { ...settings, count };
}

/** Commands that bring a new flock of one into the remembered state. */
export const restore = (settings: Settings): string[] => [
  ...Array.from({ length: settings.count - 1 }, () => "add"),
  ...Object.values(settings.look),
];

export const loadSettings = async (): Promise<Settings> => parseSettings(await chrome.storage.local.get(null));
