import { describe, expect, it, vi } from "vitest";
import { manifest } from "../scripts/manifest.js";
import { syncRegistration } from "../src/everywhere.js";

describe("manifest", () => {
  it("asks for no website access at install time", () => {
    const m = manifest("1.2.3");
    expect(m.version).toBe("1.2.3");
    expect(m.permissions).toEqual(["activeTab", "scripting", "storage"]);
    expect(m).not.toHaveProperty("host_permissions");
    expect(m).not.toHaveProperty("content_scripts");
  });
});

describe("syncRegistration", () => {
  const scripting = (registered: boolean) => ({
    getRegisteredContentScripts: vi.fn(async () => (registered ? [{ id: "sheep" }] : [])),
    registerContentScripts: vi.fn(async () => undefined),
    unregisterContentScripts: vi.fn(async () => undefined),
  });
  it.each([
    [true, false, 1, 0],
    [true, true, 0, 0],
    [false, true, 0, 1],
    [false, false, 0, 0],
  ])("everywhere=%s, registered=%s", async (everywhere, registered, added, removed) => {
    const api = scripting(registered);
    await syncRegistration(api as unknown as typeof chrome.scripting, everywhere);
    expect(api.registerContentScripts).toHaveBeenCalledTimes(added);
    expect(api.unregisterContentScripts).toHaveBeenCalledTimes(removed);
  });
});
