import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("schaf", {
  on: (channel: "platforms" | "action", callback: (data: unknown) => void) =>
    ipcRenderer.on(channel, (_event, data) => callback(data)),
});
