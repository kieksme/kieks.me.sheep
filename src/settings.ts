/** Settings window: one button per option. Each click sends the command to the overlay that runs the simulation. */
import { emit } from "@tauri-apps/api/event";
import { SETTINGS } from "./settingsCommands.js";

const root = document.getElementById("options");
if (root) {
  for (const section of SETTINGS) {
    const heading = document.createElement("h2");
    heading.textContent = section.title;
    root.append(heading);
    for (const { label, command } of section.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", () => {
        emit("command", command).catch((error: unknown) => console.error("[schaf] setting failed", error));
      });
      root.append(button);
    }
  }
}
