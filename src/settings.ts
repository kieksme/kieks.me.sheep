/** Settings window: one button per option. Each click saves the pick and sends it to the overlay that runs the simulation. */
import { invoke } from "@tauri-apps/api/core";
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
        invoke("set_setting", { command }).catch((error: unknown) => console.error("[schaf] setting failed", error));
      });
      root.append(button);
    }
  }
}
