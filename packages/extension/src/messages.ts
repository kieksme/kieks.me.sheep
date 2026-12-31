/** Messages from the popup to the content script of the current tab. */
export type Message = { type: "status" } | { type: "start" } | { type: "stop" } | { type: "command"; command: string };
export interface Status { running: boolean; count: number }
