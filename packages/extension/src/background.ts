import { ALL_SITES, syncRegistration } from "./everywhere.js";
import { loadSettings } from "./settings.js";

let queue: Promise<void> = Promise.resolve();

/** One after the other, so two events cannot register the script twice. */
function sync(): void {
  queue = queue
    .then(async () => syncRegistration(chrome.scripting, (await loadSettings()).everywhere))
    .catch((error: unknown) => console.error("[sheep]", error));
}

// Browsers drop registered scripts when the extension updates
chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);
chrome.storage.onChanged.addListener((changes) => {
  if (changes.everywhere) sync();
});
// Access can also be taken away in the browser's own settings
chrome.permissions.onRemoved.addListener(({ origins }) => {
  if (origins?.includes(ALL_SITES)) void chrome.storage.local.set({ everywhere: false });
});
