//! Alles, was das Betriebssystem braucht. Datensparsamkeit: pro Fenster werden nur Position und
//! Größe (plus Sichtbarkeits-Flags) gelesen, nie Titel, App-Namen oder Inhalte.

use serde::Serialize;

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[cfg(target_os = "linux")]
mod linux;
#[cfg(target_os = "linux")]
pub use linux::Desktop;

#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "macos")]
pub use macos::{raise_above_dock, Desktop};

#[cfg(target_os = "windows")]
mod windows;
#[cfg(target_os = "windows")]
pub use windows::Desktop;
