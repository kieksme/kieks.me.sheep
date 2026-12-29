//! X11 (unter Wayland via XWayland: dann sind nur XWayland-Fenster sichtbar).

use x11rb::connection::Connection;
use x11rb::protocol::xproto::{AtomEnum, ConnectionExt, Window};
use x11rb::rust_connection::RustConnection;

use super::Rect;

x11rb::atom_manager! {
    Atoms: AtomsCookie {
        _NET_CLIENT_LIST_STACKING,
        _NET_CURRENT_DESKTOP,
        _NET_WM_DESKTOP,
        _NET_WM_PID,
        _NET_WM_STATE,
        _NET_WM_STATE_HIDDEN,
        _NET_WM_WINDOW_TYPE,
        _NET_WM_WINDOW_TYPE_DESKTOP,
        _NET_FRAME_EXTENTS,
    }
}

pub struct Desktop {
    connection: RustConnection,
    root: Window,
    atoms: Atoms,
}

impl Desktop {
    pub fn new() -> Result<Self, String> {
        let (connection, screen) = x11rb::connect(None).map_err(|e| e.to_string())?;
        let root = connection.setup().roots[screen].root;
        let atoms = Atoms::new(&connection)
            .map_err(|e| e.to_string())?
            .reply()
            .map_err(|e| e.to_string())?;
        Ok(Self {
            connection,
            root,
            atoms,
        })
    }

    pub fn cursor(&self) -> Option<(f64, f64)> {
        let pointer = self
            .connection
            .query_pointer(self.root)
            .ok()?
            .reply()
            .ok()?;
        Some((pointer.root_x.into(), pointer.root_y.into()))
    }

    fn values(&self, window: Window, property: u32) -> Vec<u32> {
        self.connection
            .get_property(false, window, property, AtomEnum::ANY, 0, 4096)
            .ok()
            .and_then(|cookie| cookie.reply().ok())
            .and_then(|reply| reply.value32().map(Iterator::collect))
            .unwrap_or_default()
    }

    /// Fenster der aktuellen Arbeitsfläche, das vorderste zuerst.
    pub fn windows(&self) -> Result<Vec<Rect>, String> {
        let a = &self.atoms;
        let current = self.values(self.root, a._NET_CURRENT_DESKTOP);
        let stacking = self.values(self.root, a._NET_CLIENT_LIST_STACKING);
        Ok(stacking
            .into_iter()
            .rev()
            .filter(|&w| {
                let desktop = self.values(w, a._NET_WM_DESKTOP);
                let elsewhere = desktop
                    .first()
                    .is_some_and(|&d| d != u32::MAX && Some(&d) != current.first());
                !elsewhere
                    && self.values(w, a._NET_WM_PID).first() != Some(&std::process::id())
                    && !self
                        .values(w, a._NET_WM_STATE)
                        .contains(&a._NET_WM_STATE_HIDDEN)
                    && !self
                        .values(w, a._NET_WM_WINDOW_TYPE)
                        .contains(&a._NET_WM_WINDOW_TYPE_DESKTOP)
            })
            .filter_map(|w| self.frame(w))
            .collect())
    }

    /// Außenmaße inklusive Titelleiste. Fenster, die inzwischen weg sind, fallen raus.
    fn frame(&self, window: Window) -> Option<Rect> {
        let size = self.connection.get_geometry(window).ok()?.reply().ok()?;
        let origin = self
            .connection
            .translate_coordinates(window, self.root, 0, 0)
            .ok()?
            .reply()
            .ok()?;
        let extents = self.values(window, self.atoms._NET_FRAME_EXTENTS);
        let [left, right, top, bottom] = <[u32; 4]>::try_from(extents).unwrap_or_default();
        Some(Rect {
            x: f64::from(origin.dst_x) - f64::from(left),
            y: f64::from(origin.dst_y) - f64::from(top),
            width: f64::from(size.width) + f64::from(left + right),
            height: f64::from(size.height) + f64::from(top + bottom),
        })
    }

    pub fn dock(&self) -> Option<[String; 3]> {
        None
    }
}
