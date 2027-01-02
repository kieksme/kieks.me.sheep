mod api;
mod mcp;
mod platform;
mod preferences;
mod screens;
mod sessions;

use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use serde::Serialize;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{
    AppHandle, CursorIcon, Emitter, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Wry,
};

use platform::{Desktop, Rect};
use screens::{Screen, Units};

/// The first overlay has subscribed to `frame`.
#[derive(Default)]
struct Ready(AtomicBool);

/// The tray entry that shows whether the developer API runs.
struct DeveloperItem(CheckMenuItem<Wry>);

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
const WORLD_EVERY: u32 = 60; // windows and screens about once per second
const DOCK_EVERY: u32 = 300;

fn label(index: usize) -> String {
    format!("overlay-{index}")
}

#[tauri::command]
fn ready(state: tauri::State<'_, Ready>) {
    state.0.store(true, Ordering::Relaxed);
}

/// Only overlays are click-through toggled. Other windows, such as the dev toolbar, keep their input.
fn is_overlay(name: &str) -> bool {
    name.starts_with("overlay-")
}

/// Where the saved settings live.
struct Preferences(PathBuf);

/// Sends an effect to the simulation, and keeps it when it is a setting the user picked.
fn send_command(app: &AppHandle, name: &str) {
    if let Some(prefs) = app.try_state::<Preferences>() {
        if preferences::is_saved(name) {
            if let Err(error) = preferences::remember(&prefs.0, name) {
                eprintln!("[schaf] could not save setting: {error}");
            }
        }
    }
    if let Err(error) = app.emit_to(label(0), "command", name) {
        eprintln!("[schaf] menu command failed: {error}");
    }
}

/// The settings window sends its picks here: they are saved, then sent to the simulation.
#[tauri::command]
fn set_setting(app: AppHandle, command: String) -> Result<(), String> {
    if !preferences::is_saved(&command) {
        return Err("not a saved setting".to_string());
    }
    send_command(&app, &command);
    Ok(())
}

/// The overlay asks for the saved settings once at start, so the sheep starts as it was left.
#[tauri::command]
fn saved_settings(app: AppHandle) -> Vec<String> {
    app.try_state::<Preferences>()
        .map(|prefs| preferences::load(&prefs.0))
        .unwrap_or_default()
}

/// Opens the settings window, or brings it to the front when it is already open.
fn open_settings(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("settings") {
        let _ = window.set_focus();
        return;
    }
    let built = WebviewWindowBuilder::new(app, "settings", WebviewUrl::App("settings.html".into()))
        .title("sheep settings")
        .inner_size(300.0, 460.0)
        .build();
    if let Err(error) = built {
        eprintln!("[schaf] settings failed: {error}");
    }
}

/// Right click on the sheep: the overlay only gets clicks above the sheep, so this is the sheep's own menu.
#[tauri::command]
fn open_settings_window(app: AppHandle) {
    open_settings(&app);
}

/// Hand over the sheep, arrow everywhere else.
fn hover_cursor(over_sheep: bool) -> CursorIcon {
    if over_sheep {
        CursorIcon::Grab
    } else {
        CursorIcon::Default
    }
}

/// Only the overlay `index` accepts clicks, all others let them pass through.
#[tauri::command]
fn set_interactive(app: AppHandle, index: Option<usize>) -> Result<(), String> {
    let target = index.map(label);
    for (name, window) in app.webview_windows() {
        if !is_overlay(&name) {
            continue;
        }
        let over_sheep = Some(&name) == target.as_ref();
        window
            .set_ignore_cursor_events(!over_sheep)
            .map_err(|e| e.to_string())?;
        // The webview only refreshes the cursor on a mouse move, but the sheep often moves under a still pointer.
        window
            .set_cursor_icon(hover_cursor(over_sheep))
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
                platform::place_below_dock(pointer);
            }
        })?;
    }
    Ok(window)
}

/// One overlay per monitor. The first one is kept because it runs the simulation.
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

/// Sends the frontend the cursor position (every frame) and the world (every second).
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
                    eprintln!("[schaf] failed to set up overlays: {error}");
                }
                known = units.screens;
            }
            let windows = desktop.windows();
            let message = match &windows {
                Ok(list) => format!("windows detected: {}", list.len()),
                Err(error) => format!("window detection failed: {error}"),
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
                eprintln!("[schaf] failed to send message: {error}");
            }
        }
    }
}

/// Switches the developer API on or off and makes the tray entry show the real state.
fn toggle_api(app: &AppHandle) {
    if api::is_running(app) {
        api::stop(app);
    } else if let Err(error) = api::start(app) {
        eprintln!("[schaf] developer access stays off: {error}");
    }
    let on = api::is_running(app);
    if let Err(error) = app.state::<DeveloperItem>().0.set_checked(on) {
        eprintln!("[schaf] could not update the tray entry: {error}");
    }
}

/// Opens the developer toolbar window, or brings it to the front when it is already open.
fn open_dev_toolbar(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("dev") {
        let _ = window.set_focus();
        return;
    }
    let built = WebviewWindowBuilder::new(app, "dev", WebviewUrl::App("dev.html".into()))
        .title("sheep dev")
        .inner_size(320.0, 480.0)
        .build();
    if let Err(error) = built {
        eprintln!("[schaf] dev toolbar failed: {error}");
    }
}

/// Copies the command that adds the sheep to Claude Code. Starts the API first when it is off,
/// so the entry always has a working command to copy.
fn copy_agent_setup(app: &AppHandle) {
    if !api::is_running(app) {
        toggle_api(app);
    }
    let Some(command) = api::setup_command(app) else {
        return eprintln!("[schaf] developer access could not start, nothing copied");
    };
    match arboard::Clipboard::new().and_then(|mut clipboard| clipboard.set_text(command)) {
        Ok(()) => println!("[schaf] agent setup copied"),
        Err(error) => eprintln!("[schaf] could not copy the agent setup: {error}"),
    }
}

fn tray(app: &AppHandle) -> tauri::Result<()> {
    let item = |id: &str, text: &str| MenuItem::with_id(app, id, text, true, None::<&str>);
    let wool = Submenu::with_items(
        app,
        "Wool",
        true,
        &[
            &item("wool:#f4f1ea", "White")?,
            &item("wool:#f7b6cf", "Pink")?,
            &item("wool:#b5d8f7", "Blue")?,
            &item("wool:#d3c2f2", "Lilac")?,
        ],
    )?;
    let size = Submenu::with_items(
        app,
        "Size",
        true,
        &[
            &item("scale:0.6", "Small")?,
            &item("scale:1", "Normal")?,
            &item("scale:1.5", "Large")?,
        ],
    )?;
    let animal = Submenu::with_items(
        app,
        "Animal",
        true,
        &[
            &item("animal:sheep", "Sheep")?,
            &item("animal:duck", "Duck")?,
        ],
    )?;
    let sound = Submenu::with_items(
        app,
        "Sound",
        true,
        &[&item("sound:on", "On")?, &item("sound:off", "Mute")?],
    )?;
    let effects = Submenu::with_items(app, "Effects", true, &[&wool, &size, &animal, &sound])?;
    // Off by default: nothing listens on a port until the user switches it on
    let developer = CheckMenuItem::with_id(
        app,
        "api:toggle",
        "Developer access",
        true,
        false,
        None::<&str>,
    )?;
    let menu = Menu::with_items(
        app,
        &[
            &item("fart", "Fart")?,
            &item("poop", "Poop")?,
            &item("eat", "Eat")?,
            &item("sleep", "Sleep")?,
            &item("bath", "Bath")?,
            &item("poke", "Poke")?,
            &item("ball", "Ball")?,
            &PredefinedMenuItem::separator(app)?,
            &item("add", "Add sheep")?,
            &item("remove", "Remove sheep")?,
            &effects,
            &item("settings", "Settings...")?,
            &PredefinedMenuItem::separator(app)?,
            &developer,
            &item("agent:copy", "Copy agent setup")?,
            &PredefinedMenuItem::separator(app)?,
            &item("quit", "Quit")?,
        ],
    )?;
    app.manage(DeveloperItem(developer.clone()));
    // The developer toolbar exists only in debug builds, release menus stay as they are
    #[cfg(debug_assertions)]
    menu.append(&item("dev-toolbar", "Dev toolbar")?)?;
    let builder = TrayIconBuilder::new()
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "quit" => {
                api::stop(app);
                app.exit(0);
            }
            "api:toggle" => toggle_api(app),
            "agent:copy" => copy_agent_setup(app),
            "dev-toolbar" => open_dev_toolbar(app),
            "settings" => open_settings(app),
            name => send_command(app, name),
        });
    // macOS shows text in the menu bar, Windows and Linux need an icon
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
    // Wayland has no global coordinates, so the app runs through XWayland there
    #[cfg(target_os = "linux")]
    std::env::set_var("GDK_BACKEND", "x11");

    tauri::Builder::default()
        .manage(Ready::default())
        .invoke_handler(tauri::generate_handler![
            ready,
            set_interactive,
            open_settings_window,
            set_setting,
            saved_settings,
            api::agent_reply,
            api::agent_events
        ])
        .setup(|app| {
            #[cfg(target_os = "macos")]
            app.set_activation_policy(tauri::ActivationPolicy::Accessory);
            let handle = app.handle().clone();
            app.manage(api::bridge(&handle));
            app.manage(api::Server::default());
            app.manage(Preferences(
                app.path().app_config_dir()?.join("settings.json"),
            ));
            create_overlay(&handle, 0)?;
            tray(&handle)?;
            // Developer access can also be switched on at start, for scripts and headless runs
            if std::env::args().any(|arg| arg == "--developer-access") {
                toggle_api(&handle);
            }
            let desktop = Desktop::new()?;
            thread::spawn(move || watch(handle, desktop));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("sheep failed to start");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_overlays_toggle_click_through() {
        assert!(is_overlay("overlay-0"));
        assert!(is_overlay("overlay-12"));
        assert!(!is_overlay("dev"));
        assert!(!is_overlay("settings"));
    }

    #[test]
    fn hovering_the_sheep_shows_a_hand() {
        assert_eq!(hover_cursor(true), CursorIcon::Grab);
        assert_eq!(hover_cursor(false), CursorIcon::Default);
    }
}
