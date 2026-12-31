/** Keeps the content script registration in line with the "Show on every website" setting. */
export const ALL_SITES = "*://*/*";
const SCRIPT: chrome.scripting.RegisteredContentScript = {
  id: "sheep", js: ["content.js"], matches: [ALL_SITES], runAt: "document_idle", persistAcrossSessions: true,
};

/** Registers or unregisters the content script. Safe to call again at any time. */
export async function syncRegistration(scripting: typeof chrome.scripting, everywhere: boolean): Promise<void> {
  const registered = (await scripting.getRegisteredContentScripts({ ids: [SCRIPT.id] })).length > 0;
  if (everywhere && !registered) await scripting.registerContentScripts([SCRIPT]);
  if (!everywhere && registered) await scripting.unregisterContentScripts({ ids: [SCRIPT.id] });
}
