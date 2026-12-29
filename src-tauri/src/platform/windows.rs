use windows::core::BOOL;
use windows::Win32::Foundation::{HWND, LPARAM, POINT, RECT};
use windows::Win32::Graphics::Dwm::{
    DwmGetWindowAttribute, DWMWA_CLOAKED, DWMWA_EXTENDED_FRAME_BOUNDS,
};
use windows::Win32::UI::WindowsAndMessaging::{
    EnumWindows, GetCursorPos, GetWindowLongW, GetWindowThreadProcessId, IsIconic, IsWindowVisible,
    GWL_EXSTYLE, WS_EX_TRANSPARENT,
};

use super::Rect;

pub struct Desktop;

impl Desktop {
    pub fn new() -> Result<Self, String> {
        Ok(Self)
    }

    pub fn cursor(&self) -> Option<(f64, f64)> {
        let mut point = POINT::default();
        // SAFETY: point is valid for writes
        unsafe { GetCursorPos(&mut point) }.ok()?;
        Some((point.x.into(), point.y.into()))
    }

    /// Visible windows in z-order, frontmost first.
    pub fn windows(&self) -> Result<Vec<Rect>, String> {
        let mut rects: Vec<Rect> = Vec::new();
        // SAFETY: the pointer to rects lives for the duration of the synchronous call
        unsafe { EnumWindows(Some(collect), LPARAM(&mut rects as *mut _ as isize)) }
            .map_err(|e| e.to_string())?;
        Ok(rects)
    }

    pub fn dock(&self) -> Option<[String; 3]> {
        None
    }
}

unsafe fn attribute<T: Default>(
    hwnd: HWND,
    kind: windows::Win32::Graphics::Dwm::DWMWINDOWATTRIBUTE,
) -> Option<T> {
    let mut value = T::default();
    DwmGetWindowAttribute(
        hwnd,
        kind,
        (&mut value as *mut T).cast(),
        std::mem::size_of::<T>() as u32,
    )
    .ok()?;
    Some(value)
}

unsafe extern "system" fn collect(hwnd: HWND, data: LPARAM) -> BOOL {
    let rects = &mut *(data.0 as *mut Vec<Rect>);
    let mut process = 0;
    GetWindowThreadProcessId(hwnd, Some(&mut process));
    // Our own overlays, invisible and click-through windows do not count
    let hidden = process == std::process::id()
        || !IsWindowVisible(hwnd).as_bool()
        || IsIconic(hwnd).as_bool()
        || GetWindowLongW(hwnd, GWL_EXSTYLE) as u32 & WS_EX_TRANSPARENT.0 != 0
        || attribute::<u32>(hwnd, DWMWA_CLOAKED).unwrap_or(0) != 0;
    if !hidden {
        if let Some(r) = attribute::<RECT>(hwnd, DWMWA_EXTENDED_FRAME_BOUNDS) {
            rects.push(Rect {
                x: r.left.into(),
                y: r.top.into(),
                width: (r.right - r.left).into(),
                height: (r.bottom - r.top).into(),
            });
        }
    }
    true.into()
}
