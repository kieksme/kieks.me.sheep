mod platform;
mod screens;

use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

use platform::{Desktop, Rect};
use screens::{Screen, Units};

/// Das erste Overlay hat sein `frame`-Abo angemeldet.
#[derive(Default)]
struct Ready(AtomicBool);

#[derive(Serialize, Clone)]
struct World {
    screens: Vec<Screen>,
    windows: Vec<Rect>,
    dock: Option<[String; 3]>,
}

#[derive(Serialize, Clone)]
struct Point {
    x: f64,
    y: f64,
}

#[derive(Serialize, Clone)]
struct Frame {
    cursor: Point,
    world: Option<World>,
}

const FRAME: Duration = Duration::from_millis(16);
const WORLD_EVERY: u32 = 60; // Fenster und Bildschirme etwa einmal pro Sekunde
const DOCK_EVERY: u32 = 300;

fn label(index: usize) -> String {
    format!("overlay-{index}")
}

#[tauri::command]
fn ready(state: tauri::State<'_, Ready>) {
    state.0.store(true, Ordering::Relaxed);
}

/// Nur das Overlay `index` nimmt Klicks an, alle anderen lassen sie durch.
#[tauri::command]
fn set_interactive(app: AppHandle, index: Option<usize>) -> Result<(), String> {
    for (name, window) in app.webview_windows() {
        window
            .set_ignore_cursor_events(Some(name) != index.map(label))
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn create_overlay(app: &AppHandle, index: usize) -> tauri::Result<WebviewWindow> {
    let builder = WebviewWindowBuilder::new(app, label(index), WebviewUrl::default())
        .title("sheep")
        .transparent(true)
        .decorations(false)
        .shadow(false)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible_on_all_workspaces(true)
        .focused(false)
        .focusable(false)
        .accept_first_mouse(true);
    let window = builder.build()?;
    window.set_ignore_cursor_events(true)?;
    #[cfg(target_os = "macos")]
    {
        let target = window.clone();
        window.run_on_main_thread(move || {
            if let Ok(pointer) = target.ns_window() {
                platform::raise_above_dock(pointer);
            }
        })?;
    }
    Ok(window)
}

/// Ein Overlay pro Monitor. Das erste bleibt bestehen, denn darin läuft die Simulation.
fn sync_overlays(app: &AppHandle, units: &Units) -> tauri::Result<()> {
    for (index, screen) in units.screens.iter().enumerate() {
        let window = match app.get_webview_window(&label(index)) {
            Some(window) => window,
            None => create_overlay(app, index)?,
        };
        screens::place(&window, screen, units.factor)?;
    }
    for (name, window) in app.webview_windows() {
        let gone = !(0..units.screens.len()).any(|i| label(i) == name);
        if gone {
            window.destroy()?;
        }
    }
    Ok(())
}

/// Liefert dem Frontend Mausposition (jeden Frame) und Welt (jede Sekunde).
fn watch(app: AppHandle, desktop: Desktop) {
    let mut tick = 0u32;
    let mut known: Vec<Screen> = Vec::new();
    let mut factor = 1.0;
    let mut dock = None;
    let mut status = String::new();
    loop {
        thread::sleep(FRAME);
        if !app.state::<Ready>().0.load(Ordering::Relaxed) {
            continue;
        }
        let world = if tick.is_multiple_of(WORLD_EVERY) {
            if tick.is_multiple_of(DOCK_EVERY) {
                dock = desktop.dock();
            }
            let units = screens::read(&app);
            factor = units.factor;
            if units.screens != known {
                if let Err(error) = sync_overlays(&app, &units) {
                    eprintln!("[schaf] Overlay-Aufbau fehlgeschlagen: {error}");
                }
                known = units.screens;
            }
            let windows = desktop.windows();
            let message = match &windows {
                Ok(list) => format!("Fenster erkannt: {}", list.len()),
                Err(error) => format!("Fenstererkennung fehlgeschlagen: {error}"),
            };
            if message != status {
                println!("[schaf] {message}");
                status = message;
            }
            Some(World {
                screens: known.clone(),
                windows: screens::scale_down(windows.unwrap_or_default(), factor),
                dock: dock.clone(),
            })
        } else {
            None
        };
        tick = tick.wrapping_add(1);
        if let Some((x, y)) = desktop.cursor() {
            let cursor = Point {
                x: x / factor,
                y: y / factor,
            };
            if let Err(error) = app.emit_to(label(0), "frame", Frame { cursor, world }) {
                eprintln!("[schaf] Meldung fehlgeschlagen: {error}");
            }
        }
    }
}

fn tray(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, text: &str| MenuItem::with_id(app, id, text, true, None::<&str>);
    let menu = Menu::with_items(
        app,
        &[
            &item("fart", "Pupsen")?,
            &item("poop", "Kacken")?,
            &item("eat", "Fressen")?,
            &item("sleep", "Schlafen")?,
            &item("poke", "Anpieksen")?,
            &PredefinedMenuItem::separator(app)?,
            &item("quit", "Beenden")?,
        ],
    )?;
    let builder = TrayIconBuilder::new()
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quit" => app.exit(0),
            name => {
                if let Err(error) = app.emit_to(label(0), "command", name) {
                    eprintln!("[schaf] Menübefehl fehlgeschlagen: {error}");
                }
            }
        });
    // macOS zeigt in der Menüleiste Text, Windows und Linux brauchen ein Icon
    #[cfg(target_os = "macos")]
    let builder = builder.title("🐑");
    #[cfg(not(target_os = "macos"))]
    let builder = match app.default_window_icon() {
        Some(icon) => builder.icon(icon.clone()),
        None => builder,
    };
    builder.build(app)?;
    Ok(())
}

pub fn run() {
    // Wayland kennt keine globalen Koordinaten, deshalb läuft die App dort über XWayland
    #[cfg(target_os = "linux")]
    std::env::set_var("GDK_BACKEND", "x11");

    tauri::Builder::default()
        .manage(Ready::default())
        .invoke_handler(tauri::generate_handler![ready, set_interactive])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let handle = app.handle().clone();
            create_overlay(&handle, 0)?;
            tray(&handle)?;
            let desktop = Desktop::new()?;
            thread::spawn(move || watch(handle, desktop));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("sheep konnte nicht starten");
}
