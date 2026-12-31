/** Names, stable IDs, status and speech of each sheep. Pure logic, no Tauri, so it is testable. */

export type Status = "working" | "waiting" | "done" | "failed";
export const STATUSES: readonly Status[] = ["working", "waiting", "done", "failed"];

export const MAX_NAME = 24;
export const MAX_TEXT = 120;
export const SAY_TIME = 6; // s a message stays above the sheep

/** Letters, digits, spaces and hyphens; the first character must be a letter or digit. */
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} -]*$/u;

export interface Say { text: string; left: number } // left: s until the message disappears
/** One entry per sheep, in the same order as the flock. `id` never changes while the sheep lives. */
export interface Entry { id: string; name: string; status: Status | null; say: Say | null }

export const validName = (name: string): boolean => name.length <= MAX_NAME && NAME.test(name);
export const validText = (text: string): boolean => text.trim().length > 0 && text.length <= MAX_TEXT;
export const isStatus = (value: string): value is Status => (STATUSES as readonly string[]).includes(value);

/** A new entry from a serial number. Serials only grow, so an ID is never handed out twice. */
export const newEntry = (serial: number): Entry => ({ id: `s${serial}`, name: `Sheep ${serial}`, status: null, say: null });

/** Counts down the speech bubbles and removes those that ran out. */
export function tickSay(roster: Entry[], dt: number): Entry[] {
  return roster.map((entry) => {
    if (!entry.say) return entry;
    const left = entry.say.left - dt;
    return { ...entry, say: left > 0 ? { ...entry.say, left } : null };
  });
}
