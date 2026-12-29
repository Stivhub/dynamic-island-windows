use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};

pub const ISLAND_WINDOW_LABEL: &str = "island";
pub const WINDOW_LOGICAL_WIDTH: f64 = 560.0;
pub const WINDOW_LOGICAL_HEIGHT: f64 = 340.0;

#[derive(Debug, Clone, Copy, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HitRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub radius: f64,
}

impl Default for HitRect {
    fn default() -> Self {
        Self {
            x: (WINDOW_LOGICAL_WIDTH - 126.0) / 2.0,
            y: 8.0,
            width: 126.0,
            height: 36.0,
            radius: 18.0,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfoDto {
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub x: i32,
    pub y: i32,
    pub scale_factor: f64,
    pub is_primary: bool,
}

pub struct SharedWindowState {
    pub hit_rect: Mutex<HitRect>,
    pub ignore_cursor: AtomicBool,
    pub hovered: AtomicBool,
    pub visible: AtomicBool,
    pub is_fullscreen: AtomicBool,
    pub fullscreen_auto_hide: AtomicBool,
    pub is_expanded: AtomicBool,
}

impl SharedWindowState {
    pub fn new(fullscreen_auto_hide: bool) -> Self {
        Self {
            hit_rect: Mutex::new(HitRect::default()),
            ignore_cursor: AtomicBool::new(true),
            hovered: AtomicBool::new(false),
            visible: AtomicBool::new(true),
            is_fullscreen: AtomicBool::new(false),
            fullscreen_auto_hide: AtomicBool::new(fullscreen_auto_hide),
            is_expanded: AtomicBool::new(false),
        }
    }
}

/// Checks if logical point `(px, py)` lies inside a rounded rectangle with optional padding.
fn point_in_rounded_rect(px: f64, py: f64, rect: &HitRect, pad: f64) -> bool {
    let left = rect.x - pad;
    let top = rect.y - pad;
    let right = rect.x + rect.width + pad;
    let bottom = rect.y + rect.height + pad;

    if px < left || px > right || py < top || py > bottom {
        return false;
    }

    let r = (rect.radius + pad).min((rect.width + pad * 2.0) / 2.0).min((rect.height + pad * 2.0) / 2.0).max(0.0);
    if r <= 0.5 {
        return true;
    }

    let cx = if px < left + r {
        left + r
    } else if px > right - r {
        right - r
    } else {
        return true;
    };

    let cy = if py < top + r {
        top + r
    } else if py > bottom - r {
        bottom - r
    } else {
        return true;
    };

    let dx = px - cx;
    let dy = py - cy;
    (dx * dx + dy * dy) <= r * r
}

pub fn list_monitors(app: &AppHandle) -> Vec<MonitorInfoDto> {
    let primary_name = app
        .primary_monitor()
        .ok()
        .flatten()
        .and_then(|m| m.name().map(|n| n.to_string()));
    let primary_pos = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| *m.position());

    app.available_monitors()
        .unwrap_or_default()
        .into_iter()
        .enumerate()
        .map(|(index, m)| {
            let pos = *m.position();
            let size = *m.size();
            let scale = m.scale_factor();
            let name = m
                .name()
                .map(|n| n.to_string())
                .unwrap_or_else(|| format!("Display {}", index + 1));
            let is_primary = primary_name
                .as_ref()
                .map(|pn| pn == &name)
                .unwrap_or_else(|| primary_pos.map(|pp| pp == pos).unwrap_or(index == 0));

            MonitorInfoDto {
                index,
                name: if is_primary {
                    format!("Display {} (Primary)", index + 1)
                } else {
                    format!("Display {}", index + 1)
                },
                width: size.width,
                height: size.height,
                x: pos.x,
                y: pos.y,
                scale_factor: scale,
                is_primary,
            }
        })
        .collect()
}

pub fn position_island_on_monitor(app: &AppHandle, monitor_index: usize) -> Result<(), String> {
    let window = app
        .get_webview_window(ISLAND_WINDOW_LABEL)
        .ok_or_else(|| "Island window not found".to_string())?;

    let monitors = app
        .available_monitors()
        .map_err(|e| format!("Failed to enumerate monitors: {e}"))?;

    let monitor = monitors
        .get(monitor_index)
        .or_else(|| monitors.first())
        .ok_or_else(|| "No monitors detected".to_string())?;

    let mon_pos = monitor.position();
    let mon_size = monitor.size();
    let scale = monitor.scale_factor();

    let phys_w = (WINDOW_LOGICAL_WIDTH * scale).round() as u32;
    let phys_h = (WINDOW_LOGICAL_HEIGHT * scale).round() as u32;
    let x = mon_pos.x + ((mon_size.width as i32 - phys_w as i32) / 2);
    let y = mon_pos.y;

    let _ = window.set_size(PhysicalSize::new(phys_w, phys_h));
    let _ = window.set_position(PhysicalPosition::new(x, y));
    let _ = window.set_always_on_top(true);
    let _ = window.set_skip_taskbar(true);

    Ok(())
}

pub fn configure_overlay_window(window: &WebviewWindow) {
    let _ = window.set_skip_taskbar(true);
    let _ = window.set_always_on_top(true);
    let _ = window.set_ignore_cursor_events(true);

    #[cfg(windows)]
    unsafe {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, HWND_TOPMOST,
            SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, WS_EX_APPWINDOW,
            WS_EX_TOOLWINDOW,
        };

        if let Ok(raw) = window.hwnd() {
            let hwnd = HWND(raw.0 as *mut std::ffi::c_void);
            let ex_style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
            let next_style =
                (ex_style | WS_EX_TOOLWINDOW.0 as isize) & !(WS_EX_APPWINDOW.0 as isize);
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next_style);
            let _ = SetWindowPos(
                hwnd,
                HWND_TOPMOST,
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED,
            );
        }
    }
}

pub fn set_island_visibility(
    app: &AppHandle,
    state: &SharedWindowState,
    visible: bool,
) -> Result<(), String> {
    state.visible.store(visible, Ordering::Relaxed);
    if let Some(window) = app.get_webview_window(ISLAND_WINDOW_LABEL) {
        if visible {
            let _ = window.show();
            configure_overlay_window(&window);
        } else {
            state.ignore_cursor.store(true, Ordering::Relaxed);
            state.hovered.store(false, Ordering::Relaxed);
            let _ = window.set_ignore_cursor_events(true);
            let _ = window.hide();
        }
        let _ = app.emit("island-visibility", visible);
    }
    Ok(())
}

#[cfg(windows)]
fn is_shell_class(hwnd: windows::Win32::Foundation::HWND) -> bool {
    use windows::Win32::UI::WindowsAndMessaging::GetClassNameW;
    let mut buf = [0u16; 64];
    let len = unsafe { GetClassNameW(hwnd, &mut buf) };
    if len <= 0 {
        return false;
    }
    let name = String::from_utf16_lossy(&buf[..len as usize]);
    matches!(
        name.as_str(),
        "Progman" | "WorkerW" | "Shell_TrayWnd" | "Shell_SecondaryTrayWnd" | "NotifyIconOverflowWindow"
    )
}

#[cfg(windows)]
fn detect_fullscreen_on_island_monitor(island_hwnd: isize) -> bool {
    use windows::Win32::Foundation::{HWND, RECT};
    use windows::Win32::Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    };
    use windows::Win32::UI::Shell::{
        SHQueryUserNotificationState, QUNS_PRESENTATION_MODE, QUNS_RUNNING_D3D_FULL_SCREEN,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowRect, IsIconic, IsWindowVisible,
    };

    unsafe {
        let fg = GetForegroundWindow();
        if fg.0.is_null() {
            return false;
        }
        let own = HWND(island_hwnd as *mut std::ffi::c_void);
        if fg == own {
            return false;
        }
        if !IsWindowVisible(fg).as_bool() || IsIconic(fg).as_bool() {
            return false;
        }
        if is_shell_class(fg) {
            return false;
        }

        // Only hide when the foreground app is on the same monitor as the island.
        let island_mon = MonitorFromWindow(own, MONITOR_DEFAULTTONEAREST);
        let fg_mon = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
        if island_mon != fg_mon {
            return false;
        }

        if let Ok(state) = SHQueryUserNotificationState() {
            if state == QUNS_RUNNING_D3D_FULL_SCREEN || state == QUNS_PRESENTATION_MODE {
                return true;
            }
        }

        let mut fg_rect = RECT::default();
        if GetWindowRect(fg, &mut fg_rect).is_err() {
            return false;
        }

        let mut mi = MONITORINFO {
            cbSize: std::mem::size_of::<MONITORINFO>() as u32,
            ..Default::default()
        };
        if !GetMonitorInfoW(fg_mon, &mut mi).as_bool() {
            return false;
        }

        let mon = mi.rcMonitor;
        let tol = 2;
        fg_rect.left <= mon.left + tol
            && fg_rect.top <= mon.top + tol
            && fg_rect.right >= mon.right - tol
            && fg_rect.bottom >= mon.bottom - tol
    }
}

pub fn start_background_watchers(app: AppHandle, state: Arc<SharedWindowState>) {
    // 1) Dynamic click-through + hover detection thread.
    let app_cursor = app.clone();
    let state_cursor = Arc::clone(&state);
    thread::Builder::new()
        .name("island-hit-test".into())
        .spawn(move || {
            #[cfg(windows)]
            use windows::Win32::Foundation::POINT;
            #[cfg(windows)]
            use windows::Win32::UI::WindowsAndMessaging::GetCursorPos;

            loop {
                let visible = state_cursor.visible.load(Ordering::Relaxed);
                let hidden_by_fs = state_cursor.is_fullscreen.load(Ordering::Relaxed)
                    && state_cursor.fullscreen_auto_hide.load(Ordering::Relaxed);

                if !visible || hidden_by_fs {
                    if !state_cursor.ignore_cursor.swap(true, Ordering::Relaxed) {
                        if let Some(win) = app_cursor.get_webview_window(ISLAND_WINDOW_LABEL) {
                            let _ = win.set_ignore_cursor_events(true);
                        }
                    }
                    if state_cursor.hovered.swap(false, Ordering::Relaxed) {
                        let _ = app_cursor.emit("island-hover", false);
                    }
                    thread::sleep(Duration::from_millis(150));
                    continue;
                }

                #[cfg(windows)]
                {
                    if let Some(win) = app_cursor.get_webview_window(ISLAND_WINDOW_LABEL) {
                        let mut pt = POINT::default();
                        let got_cursor = unsafe { GetCursorPos(&mut pt).is_ok() };
                        if got_cursor {
                            if let (Ok(win_pos), Ok(scale)) =
                                (win.outer_position(), win.scale_factor())
                            {
                                let lx = (pt.x - win_pos.x) as f64 / scale.max(0.5);
                                let ly = (pt.y - win_pos.y) as f64 / scale.max(0.5);
                                let rect = state_cursor
                                    .hit_rect
                                    .lock()
                                    .map(|r| *r)
                                    .unwrap_or_default();

                                let expanded = state_cursor.is_expanded.load(Ordering::Relaxed);
                                let pad = if expanded { 8.0 } else { 5.0 };
                                let inside = point_in_rounded_rect(lx, ly, &rect, pad);

                                let want_ignore = !inside;
                                let prev_ignore =
                                    state_cursor.ignore_cursor.swap(want_ignore, Ordering::Relaxed);
                                if prev_ignore != want_ignore {
                                    let _ = win.set_ignore_cursor_events(want_ignore);
                                }

                                let prev_hover =
                                    state_cursor.hovered.swap(inside, Ordering::Relaxed);
                                if prev_hover != inside {
                                    let _ = app_cursor.emit("island-hover", inside);
                                }
                            }
                        }
                    }
                }

                thread::sleep(Duration::from_millis(25));
            }
        })
        .ok();

    // 2) Fullscreen detection + always-on-top guard thread.
    let app_fs = app;
    let state_fs = state;
    thread::Builder::new()
        .name("island-fullscreen".into())
        .spawn(move || {
            let mut last_fs = false;
            let mut tick: u32 = 0;

            loop {
                thread::sleep(Duration::from_millis(750));
                tick = tick.wrapping_add(1);

                #[cfg(windows)]
                {
                    if let Some(win) = app_fs.get_webview_window(ISLAND_WINDOW_LABEL) {
                        if let Ok(raw) = win.hwnd() {
                            let is_fs = detect_fullscreen_on_island_monitor(raw.0 as isize);
                            if is_fs != last_fs {
                                last_fs = is_fs;
                                state_fs.is_fullscreen.store(is_fs, Ordering::Relaxed);
                                let _ = app_fs.emit("fullscreen-changed", is_fs);
                            }

                            // Periodically re-assert topmost z-order when visible & not fullscreen.
                            if tick % 8 == 0
                                && state_fs.visible.load(Ordering::Relaxed)
                                && !(is_fs && state_fs.fullscreen_auto_hide.load(Ordering::Relaxed))
                            {
                                unsafe {
                                    use windows::Win32::Foundation::HWND;
                                    use windows::Win32::UI::WindowsAndMessaging::{
                                        SetWindowPos, HWND_TOPMOST, SWP_NOACTIVATE, SWP_NOMOVE,
                                        SWP_NOSIZE,
                                    };
                                    let _ = SetWindowPos(
                                        HWND(raw.0 as *mut std::ffi::c_void),
                                        HWND_TOPMOST,
                                        0,
                                        0,
                                        0,
                                        0,
                                        SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE,
                                    );
                                }
                            }
                        }
                    }
                }
            }
        })
        .ok();
}

#[cfg(windows)]
pub fn open_path_with_shell(path: &str, reveal: bool) -> Result<(), String> {
    use windows::core::PCWSTR;
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    let op = wide("open");
    let (file, params) = if reveal {
        (wide("explorer.exe"), Some(wide(&format!("/select,\"{path}\""))))
    } else {
        (wide(path), None)
    };

    unsafe {
        let res = ShellExecuteW(
            None,
            PCWSTR(op.as_ptr()),
            PCWSTR(file.as_ptr()),
            params
                .as_ref()
                .map(|p| PCWSTR(p.as_ptr()))
                .unwrap_or(PCWSTR::null()),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        );
        if (res.0 as isize) <= 32 {
            Err(format!("ShellExecuteW failed with code {}", res.0 as isize))
        } else {
            Ok(())
        }
    }
}

#[cfg(not(windows))]
pub fn open_path_with_shell(_path: &str, _reveal: bool) -> Result<(), String> {
    Ok(())
}
