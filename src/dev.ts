/** Developer toolbar: one button per effect. Each click sends the command to the overlay that runs the simulation. */
import { emit } from "@tauri-apps/api/event";
import { DEV_COMMANDS } from "./devCommands.js";

const root = document.getElementById("buttons");
if (root) {
  let group = "";
  for (const { group: name, label, command } of DEV_COMMANDS) {
    if (name !== group) {
      group = name;
      const heading = document.createElement("h2");
      heading.textContent = name;
      root.append(heading);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => {
      emit("command", command).catch((error: unknown) => console.error("[schaf] dev command failed", error));
    });
    root.append(button);
  }
}
