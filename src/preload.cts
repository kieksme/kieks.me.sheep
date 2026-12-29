import { contextBridge, ipcRenderer } from "electron";

// Schmale Brücke: nur diese drei Kanäle, kein direkter IPC-Zugriff für den Renderer
contextBridge.exposeInMainWorld("schaf", {
  onState: (callback: (state: unknown) => void) => ipcRenderer.on("state", (_event, state) => callback(state)),
  grab: () => ipcRenderer.send("grab"),
  release: () => ipcRenderer.send("release"),
});
