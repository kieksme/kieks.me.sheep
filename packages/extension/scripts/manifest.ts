/** The same manifest works in Chrome, Edge and Safari. The version comes from the root package.json (Release Please). */
export function manifest(version: string): chrome.runtime.ManifestV3 {
  const icons = { 16: "icons/16.png", 32: "icons/32.png", 48: "icons/48.png", 128: "icons/128.png" };
  return {
    manifest_version: 3,
    name: "sheep.exe",
    description: "A tiny sheep that walks, climbs, naps and misbehaves on the web pages you visit.",
    version,
    icons,
    action: { default_title: "sheep.exe", default_popup: "popup.html", default_icon: icons },
    background: { service_worker: "background.js" },
    // activeTab: only the tab on which the user opens the popup. No access to any page at install time.
    permissions: ["activeTab", "scripting", "storage"],
    // Requested only when the user turns on "Show on every website"
    optional_host_permissions: ["*://*/*"],
    minimum_chrome_version: "102",
  };
}
