use std::process::Command;

use core_foundation::base::{CFType, TCFType};
use core_foundation::dictionary::{CFDictionary, CFDictionaryRef};
use core_foundation::number::CFNumber;
use core_foundation::string::CFString;
use core_graphics::event::CGEvent;
use core_graphics::event_source::{CGEventSource, CGEventSourceStateID};
use core_graphics::geometry::CGRect;
use core_graphics::window::{
    copy_window_info, kCGNullWindowID, kCGWindowBounds, kCGWindowLayer,
    kCGWindowListExcludeDesktopElements, kCGWindowListOptionOnScreenOnly,
};

use super::Rect;

pub struct Desktop;

impl Desktop {
    pub fn new() -> Result<Self, String> {
        Ok(Self)
    }

    /// Mausposition in Punkten; braucht keine Bedienungshilfen-Rechte.
    pub fn cursor(&self) -> Option<(f64, f64)> {
        let source = CGEventSource::new(CGEventSourceStateID::CombinedSessionState).ok()?;
        let point = CGEvent::new(source).ok()?.location();
        Some((point.x, point.y))
    }

    /// Normale Fenster (Ebene 0), das vorderste zuerst.
    pub fn windows(&self) -> Result<Vec<Rect>, String> {
        let options = kCGWindowListOptionOnScreenOnly | kCGWindowListExcludeDesktopElements;
        let list = copy_window_info(options, kCGNullWindowID).ok_or("keine Fensterliste")?;
        let mut rects = Vec::new();
        for item in list.iter() {
            // SAFETY: CGWindowListCopyWindowInfo liefert ein Array von CFDictionary
            let info: CFDictionary<CFString, CFType> =
                unsafe { TCFType::wrap_under_get_rule(*item as CFDictionaryRef) };
            // Nur diese beiden Schlüssel werden gelesen
            let layer = info
                .find(unsafe { kCGWindowLayer })
                .and_then(|v| v.downcast::<CFNumber>())
                .and_then(|n| n.to_i64());
            if layer != Some(0) {
                continue;
            }
            let bounds = info
                .find(unsafe { kCGWindowBounds })
                .and_then(|v| v.downcast::<CFDictionary>())
                .and_then(|d| CGRect::from_dict_representation(&d));
            if let Some(b) = bounds {
                rects.push(Rect {
                    x: b.origin.x,
                    y: b.origin.y,
                    width: b.size.width,
                    height: b.size.height,
                });
            }
        }
        Ok(rects)
    }

    /// Dock-Einstellungen: autohide, orientation, tilesize (leer = macOS-Standard).
    pub fn dock(&self) -> Option<[String; 3]> {
        Some(["autohide", "orientation", "tilesize"].map(|key| {
            Command::new("/usr/bin/defaults")
                .args(["read", "com.apple.dock", key])
                .output()
                .ok()
                .filter(|out| out.status.success())
                .map(|out| String::from_utf8_lossy(&out.stdout).trim().to_owned())
                .unwrap_or_default()
        }))
    }
}

/// Hebt das Overlay über das Dock (NSPopUpMenuWindowLevel), sonst verschwindet das Schaf dahinter.
pub fn raise_above_dock(ns_window: *mut std::ffi::c_void) {
    let window = ns_window.cast::<objc2::runtime::AnyObject>();
    // SAFETY: Zeiger kommt von Tauri, Aufruf erfolgt auf dem Main-Thread
    unsafe {
        let _: () = objc2::msg_send![window, setLevel: 101isize];
    }
}
