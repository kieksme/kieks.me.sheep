//! Gemeinsames Koordinatensystem für Fenster, Maus und Monitore.
//! macOS rechnet in Punkten; Windows und X11 in physischen Pixeln, die durch die Skalierung des
//! Hauptmonitors geteilt werden. Bei gemischten Skalierungen bleiben die Positionen so stimmig.

use serde::Serialize;
use tauri::{AppHandle, WebviewWindow};

use crate::platform::Rect;

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Screen {
    #[serde(flatten)]
    pub area: Rect,
    /// CSS-Pixel je Einheit im Overlay dieses Monitors.
    pub css: f64,
}

pub struct Units {
    pub screens: Vec<Screen>,
    /// Teiler für Rohkoordinaten von Maus und Fenstern.
    pub factor: f64,
}

/// `raw` ist die Arbeitsfläche in physischen Pixeln, wie Tauri sie meldet.
fn convert(raw: Rect, scale: f64, factor: f64, points: bool) -> Screen {
    // macOS: Tauri multipliziert Punkte mit der Skalierung des jeweiligen Monitors
    let divisor = if points { scale } else { factor };
    Screen {
        area: Rect {
            x: raw.x / divisor,
            y: raw.y / divisor,
            width: raw.width / divisor,
            height: raw.height / divisor,
        },
        css: if points { 1.0 } else { factor / scale },
    }
}

pub fn scale_down(rects: Vec<Rect>, factor: f64) -> Vec<Rect> {
    rects
        .into_iter()
        .map(|r| Rect {
            x: r.x / factor,
            y: r.y / factor,
            width: r.width / factor,
            height: r.height / factor,
        })
        .collect()
}

/// Arbeitsflächen aller Monitore, der Hauptmonitor zuerst.
pub fn read(app: &AppHandle) -> Units {
    let points = cfg!(target_os = "macos");
    let primary = app.primary_monitor().ok().flatten();
    let factor = match &primary {
        Some(monitor) if !points => monitor.scale_factor(),
        _ => 1.0,
    };
    let mut monitors = app.available_monitors().unwrap_or_default();
    monitors.sort_by_key(|m| primary.as_ref().map(|p| p.position()) != Some(m.position()));
    let screens = monitors
        .iter()
        .map(|m| {
            let area = m.work_area();
            let raw = Rect {
                x: area.position.x.into(),
                y: area.position.y.into(),
                width: area.size.width.into(),
                height: area.size.height.into(),
            };
            convert(raw, m.scale_factor(), factor, points)
        })
        .collect();
    Units { screens, factor }
}

pub fn place(window: &WebviewWindow, screen: &Screen, factor: f64) -> tauri::Result<()> {
    let a = screen.area;
    if cfg!(target_os = "macos") {
        window.set_position(tauri::LogicalPosition::new(a.x, a.y))?;
        window.set_size(tauri::LogicalSize::new(a.width, a.height))
    } else {
        window.set_position(tauri::PhysicalPosition::new(a.x * factor, a.y * factor))?;
        window.set_size(tauri::PhysicalSize::new(
            a.width * factor,
            a.height * factor,
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const RAW: Rect = Rect {
        x: 300.0,
        y: 0.0,
        width: 1500.0,
        height: 900.0,
    };

    #[test]
    fn macos_rechnet_in_punkten_des_monitors() {
        let screen = convert(RAW, 2.0, 1.0, true);
        assert_eq!(
            (screen.area.x, screen.area.width, screen.css),
            (150.0, 750.0, 1.0)
        );
    }

    #[test]
    fn andere_teilen_durch_die_hauptskalierung() {
        let screen = convert(RAW, 1.0, 1.5, false);
        assert_eq!(
            (screen.area.x, screen.area.width, screen.css),
            (200.0, 1000.0, 1.5)
        );
    }

    #[test]
    fn fenster_werden_mitskaliert() {
        assert_eq!(scale_down(vec![RAW], 1.5)[0].height, 600.0);
    }
}
