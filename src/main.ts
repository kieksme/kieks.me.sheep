import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, Menu, nativeImage, screen, Tray } from "electron";
import { toPlatforms, WINDOW_SCRIPT } from "./windows.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
let tray: Tray; // Referenz halten, sonst räumt der GC das Icon weg

app.whenReady().then(() => {
  app.dock?.hide();
  const { workArea } = screen.getPrimaryDisplay();
  const win = new BrowserWindow({
    ...workArea,
    transparent: true, frame: false, hasShadow: false, resizable: false,
    focusable: false, alwaysOnTop: true, skipTaskbar: true,
    webPreferences: { preload: path.join(dir, "preload.cjs"), contextIsolation: true, sandbox: true },
  });
  win.setIgnoreMouseEvents(true); // Klicks gehen durch zum Fenster darunter

  const send = (channel: string, data: unknown) => {
    if (!win.isDestroyed()) win.webContents.send(channel, data);
  };
  let lastStatus = "";
  const logStatus = (status: string) => {
    if (status !== lastStatus) console.log(`[schaf] ${status}`);
    lastStatus = status;
  };
  // Timeout, damit ein hängendes osascript die Erkennung nicht dauerhaft stoppt
  const poll = () =>
    execFile("osascript", ["-l", "JavaScript", "-e", WINDOW_SCRIPT], { timeout: 5000 }, (error, stdout, stderr) => {
      if (win.isDestroyed()) return;
      if (error) {
        logStatus(`Fenstererkennung fehlgeschlagen: ${stderr.trim() || error.message}`);
      } else {
        const platforms = toPlatforms(stdout, win.getBounds());
        logStatus(`Fensterkanten erkannt: ${platforms.length}`);
        send("platforms", platforms);
      }
      setTimeout(poll, 1000);
    });
  // Erst laden, dann pollen: sonst geht die erste Meldung verloren und das Schaf
  // fällt beim Start an allen Fenstern vorbei
  win.loadFile(path.join(dir, "index.html")).then(poll, (error: unknown) => {
    console.error("[schaf] Overlay konnte nicht geladen werden:", error);
    app.quit();
  });

  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("🐑");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Pupsen", click: () => send("action", "fart") },
      { label: "Kacken", click: () => send("action", "poop") },
      { label: "Fressen", click: () => send("action", "eat") },
      { type: "separator" },
      { label: "Beenden", click: () => app.quit() },
    ]),
  );
});
