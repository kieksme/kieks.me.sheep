/** Runs in the page, in the extension's own isolated world. */
import type { Message, Status } from "./messages.js";
import { startOverlay, type Overlay } from "./overlay.js";
import { loadSettings } from "./settings.js";

const shared = globalThis as { sheepExeStop?: () => void };
shared.sheepExeStop?.(); // left over from an earlier version of the extension

let overlay: Overlay | null = null;
let starting: Promise<void> | null = null;

const start = (): Promise<void> => (starting ??= loadSettings().then((settings) => {
  overlay ??= startOverlay(settings);
}).finally(() => { starting = null; }));

function stop(): void {
  overlay?.stop();
  overlay = null;
}

const status = (): Status => ({ running: overlay !== null, count: overlay?.count() ?? 0 });

async function handle(message: Message): Promise<Status> {
  if (message.type === "start") await start();
  if (message.type === "stop") stop();
  if (message.type === "command") overlay?.run(message.command);
  return status();
}

const listener = (message: Message, _sender: chrome.runtime.MessageSender, reply: (status: Status) => void): true => {
  handle(message).then(reply, () => reply(status()));
  return true; // the reply comes later
};

if (document.contentType === "text/html") {
  chrome.runtime.onMessage.addListener(listener);
  shared.sheepExeStop = () => {
    stop();
    try {
      chrome.runtime.onMessage.removeListener(listener);
    } catch {
      // the old extension context is already gone
    }
  };
  // Shows up on its own only when the user asked for it, and not for people who prefer less motion
  void loadSettings().then(({ everywhere }) => {
    if (everywhere && !matchMedia("(prefers-reduced-motion: reduce)").matches) return start();
  });
}
