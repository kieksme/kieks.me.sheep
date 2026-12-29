import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain, Menu, nativeImage, screen, Tray } from "electron";
import { act, createGame, grab, hitSheep, poke, release, tick, type Game } from "./game.js";
import type { Action, Platform, World } from "./sheep.js";
import { dockRect, parseDock, readDock, type DockSettings } from "./dock.js";
import { toPlatforms, toWalls, WINDOW_SCRIPT } from "./windows.js";

const dir = path.dirname(fileURLToPath(import.meta.url));
let tray: Tray; // Referenz halten, sonst räumt der GC das Icon weg

app.whenReady().then(async () => {
  app.dock?.hide();

  // Ein Overlay pro Monitor: macOS zeigt ein Fenster nicht zuverlässig über mehrere Displays
  let overlays: BrowserWindow[] = [];
  const interactive = new Set<BrowserWindow>();
  const world: World = { screens: [], platforms: [] as Platform[] };

  const createOverlay = async (area: Electron.Rectangle): Promise<BrowserWindow> => {
    const win = new BrowserWindow({
      ...area,
      transparent: true, frame: false, hasShadow: false, resizable: false,
      focusable: false, alwaysOnTop: true, skipTaskbar: true, acceptFirstMouse: true,
      webPreferences: { preload: path.join(dir, "preload.cjs"), contextIsolation: true, sandbox: true },
    });
    win.setAlwaysOnTop(true, "pop-up-menu"); // über dem Dock, sonst verschwindet das Schaf dahinter
    win.setIgnoreMouseEvents(true); // Klicks gehen durch zum Fenster darunter
    await win.loadFile(path.join(dir, "index.html"));
    return win;
  };

  const rebuild = async () => {
    const areas = screen.getAllDisplays().map((d) => d.workArea);
    const previous = overlays;
    const next = await Promise.all(areas.map(createOverlay));
    overlays = next;
    world.screens = areas;
    interactive.clear();
    for (const win of previous) win.destroy(); // erst danach, sonst beendet sich die App
  };
  await rebuild();

  let game: Game = createGame(screen.getPrimaryDisplay().workArea);

  // Nur unser eigenes Overlay darf Nachrichten schicken
  const fromOverlay = (sender: Electron.WebContents) => overlays.some((w) => w.webContents === sender);
  ipcMain.on("grab", (event) => {
    if (fromOverlay(event.sender)) game = grab(game, screen.getCursorScreenPoint());
  });
  ipcMain.on("release", (event) => {
    if (fromOverlay(event.sender)) game = release(game, world.screens);
  });

  let dockSettings: DockSettings | null = null;
  const pollDock = () => {
    readDock().then((values) => (dockSettings = parseDock(...values)), () => (dockSettings = null))
      .finally(() => setTimeout(pollDock, 5000));
  };
  pollDock();

  let last = performance.now();
  const loop = () => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const cursor = screen.getCursorScreenPoint();
    world.dock = dockRect(world.dock ?? null, cursor, world.screens, dockSettings);
    game = tick(game, world, dt, cursor);
    const over = hitSheep(game.sheep, cursor);
    for (const win of overlays) {
      if (win.isDestroyed()) continue;
      const bounds = win.getBounds();
      // Klicks nur direkt über dem Schaf annehmen. Während des Ziehens nichts umschalten.
      const inside = cursor.x >= bounds.x && cursor.x < bounds.x + bounds.width
        && cursor.y >= bounds.y && cursor.y < bounds.y + bounds.height;
      const wanted = over && inside;
      if (!game.grab && wanted !== interactive.has(win)) {
        win.setIgnoreMouseEvents(!wanted);
        if (wanted) interactive.add(win);
        else interactive.delete(win);
      }
      win.webContents.send("state", {
        sheep: game.sheep, droppings: game.droppings, finger: game.finger,
        origin: { x: bounds.x, y: bounds.y },
      });
    }
  };

  let lastStatus = "";
  const logStatus = (status: string) => {
    if (status !== lastStatus) console.log(`[schaf] ${status}`);
    lastStatus = status;
  };
  // Timeout, damit ein hängendes osascript die Erkennung nicht dauerhaft stoppt
  const poll = (done?: () => void) =>
    execFile("osascript", ["-l", "JavaScript", "-e", WINDOW_SCRIPT], { timeout: 5000 }, (error, stdout, stderr) => {
      if (error) {
        logStatus(`Fenstererkennung fehlgeschlagen: ${stderr.trim() || error.message}`);
      } else {
        world.platforms = toPlatforms(stdout);
        world.walls = toWalls(stdout);
        logStatus(`Fensterkanten erkannt: ${world.platforms.length}`);
      }
      done?.();
      setTimeout(poll, 1000);
    });
  // Erst die Fenster kennen, dann simulieren, sonst fällt das Schaf beim Start vorbei
  poll(() => {
    last = performance.now();
    const timer = setInterval(loop, 16);
    // Beim Beenden werden die Fenster zerstört, die Schleife darf sie dann nicht mehr anfassen
    app.once("before-quit", () => clearInterval(timer));
  });

  for (const event of ["display-added", "display-removed", "display-metrics-changed"] as const) {
    screen.on(event as "display-added", () => {
      rebuild().catch((error: unknown) => console.error("[schaf] Overlay-Neuaufbau fehlgeschlagen:", error));
    });
  }

  const item = (label: string, action: Action) => ({ label, click: () => { game = act(game, action); } });
  tray = new Tray(nativeImage.createEmpty());
  tray.setTitle("🐑");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      item("Pupsen", "fart"),
      item("Kacken", "poop"),
      item("Fressen", "eat"),
      item("Schlafen", "sleep"),
      { label: "Anpieksen", click: () => { game = poke(game); } },
      { type: "separator" },
      { label: "Beenden", click: () => app.quit() },
    ]),
  );
}).catch((error: unknown) => {
  console.error("[schaf] Start fehlgeschlagen:", error);
  app.quit();
});
