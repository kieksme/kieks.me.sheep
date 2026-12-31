import { DEV_COMMANDS } from "../../../src/devCommands.js";
import { ALL_SITES } from "./everywhere.js";
import type { Message, Status } from "./messages.js";
import { loadSettings, remember } from "./settings.js";

const COMMANDS = [
  { group: "This page", label: "Eat letters", command: "eat" },
  { group: "This page", label: "Paint an image", command: "paint" },
  { group: "This page", label: "Tidy up", command: "tidy" },
  ...DEV_COMMANDS,
];

const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const toggle = get<HTMLButtonElement>("toggle");
const everywhere = get<HTMLInputElement>("everywhere");
const mischief = get<HTMLInputElement>("mischief");
const controls = get<HTMLFieldSetElement>("controls");
const note = get("note");

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
let status: Status = { running: false, count: 0 };

function show(next: Status): void {
  status = next;
  toggle.textContent = status.running ? "Send the sheep home" : "Let the sheep out";
  controls.disabled = !status.running;
}

const send = (message: Message): Promise<Status> => chrome.tabs.sendMessage<Message, Status>(tab.id!, message);

/** Asks the tab, and brings the content script there first if it is missing. */
async function start(): Promise<void> {
  try {
    await send({ type: "status" }).catch(() =>
      chrome.scripting.executeScript({ target: { tabId: tab.id! }, files: ["content.js"] }));
    show(await send({ type: "start" }));
    note.textContent = "";
  } catch {
    note.textContent = "The browser does not allow sheep on this page. Try a normal website.";
  }
}

async function run(command: string): Promise<void> {
  show(await send({ type: "command", command }));
  await chrome.storage.local.set(remember(await loadSettings(), command, status.count));
}

for (const group of new Set(COMMANDS.map((c) => c.group))) {
  const row = document.createElement("div");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", group);
  const title = document.createElement("span");
  title.textContent = group;
  row.append(title);
  for (const { label, command } of COMMANDS.filter((c) => c.group === group)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => void run(command));
    row.append(button);
  }
  controls.append(row);
}

toggle.addEventListener("click", () => void (status.running ? send({ type: "stop" }).then(show) : start()));

everywhere.addEventListener("change", () => {
  const on = everywhere.checked;
  // Ask first and without waiting: browsers only show the prompt directly after a click.
  // Some close the popup for the prompt, so the setting is saved right away and undone on "no".
  const answer = on ? chrome.permissions.request({ origins: [ALL_SITES] }) : chrome.permissions.remove({ origins: [ALL_SITES] });
  void chrome.storage.local.set({ everywhere: on });
  void answer.catch(() => false).then(async (granted) => {
    if (!on) return;
    if (granted) return start();
    everywhere.checked = false;
    await chrome.storage.local.set({ everywhere: false });
  });
});

mischief.addEventListener("change", () => {
  void chrome.storage.local.set({ mischief: mischief.checked });
  if (status.running) void send({ type: "command", command: mischief.checked ? "mischief:on" : "mischief:off" });
});

const settings = await loadSettings();
mischief.checked = settings.mischief;
// Safari grants access site by site, so it never reports access to all sites
const perSite = location.protocol === "safari-web-extension:";
const allowed = perSite || (await chrome.permissions.contains({ origins: [ALL_SITES] }));
if (settings.everywhere && !allowed) await chrome.storage.local.set({ everywhere: false });
everywhere.checked = settings.everywhere && allowed;
show(await send({ type: "status" }).catch(() => status));
