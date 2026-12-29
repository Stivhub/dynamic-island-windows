use crate::config::{apply_launch_on_startup, save_config_to_disk, ConfigState};
use crate::window_ctrl::{list_monitors, position_island_on_monitor, set_island_visibility, SharedWindowState};
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager};

pub fn build_tray(
    app: &AppHandle,
    win_state: Arc<SharedWindowState>,
    open_settings_fn: fn(&AppHandle),
) -> tauri::Result<()> {
    let initial_autostart = app
        .state::<ConfigState>()
        .0
        .lock()
        .map(|c| c.launch_on_startup)
        .unwrap_or(false);

    let show_hide = MenuItem::with_id(app, "show_hide", "Show / Hide Island", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "settings", "Settings...", true, None::<&str>)?;
    let autostart = CheckMenuItem::with_id(
        app,
        "autostart",
        "Launch on Startup",
        true,
        initial_autostart,
        None::<&str>,
    )?;

    let monitors = list_monitors(app);
    let monitor_items: Vec<MenuItem<tauri::Wry>> = monitors
        .iter()
        .map(|m| {
            MenuItem::with_id(
                app,
                format!("monitor_{}", m.index),
                format!("{} — {}×{}", m.name, m.width, m.height),
                true,
                None::<&str>,
            )
        })
        .collect::<tauri::Result<Vec<_>>>()?;

    let monitor_refs: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> = monitor_items
        .iter()
        .map(|i| i as &dyn tauri::menu::IsMenuItem<tauri::Wry>)
        .collect();
    let monitor_submenu = Submenu::with_items(app, "Switch Monitor", true, &monitor_refs)?;

    let sep1 = PredefinedMenuItem::separator(app)?;
    let sep2 = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(app, "quit", "Quit Dynamic Island", true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &show_hide,
            &settings,
            &sep1,
            &autostart,
            &monitor_submenu,
            &sep2,
            &quit,
        ],
    )?;

    let autostart_item = autostart.clone();
    let win_state_menu = Arc::clone(&win_state);
    let win_state_click = Arc::clone(&win_state);

    let mut builder = TrayIconBuilder::with_id("dynamic-island-tray")
        .tooltip("Dynamic Island")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(move |app, event| {
            let id = event.id().as_ref();
            if id == "show_hide" {
                let current = win_state_menu.visible.load(Ordering::Relaxed);
                let _ = set_island_visibility(app, &win_state_menu, !current);
            } else if id == "settings" {
                open_settings_fn(app);
            } else if id == "autostart" {
                let cfg_state = app.state::<ConfigState>();
                let next_val = {
                    if let Ok(mut cfg) = cfg_state.0.lock() {
                        cfg.launch_on_startup = !cfg.launch_on_startup;
                        let val = cfg.launch_on_startup;
                        let _ = apply_launch_on_startup(val);
                        let _ = save_config_to_disk(&cfg);
                        let _ = app.emit("config-updated", cfg.clone());
                        Some(val)
                    } else {
                        None
                    }
                };
                if let Some(val) = next_val {
                    let _ = autostart_item.set_checked(val);
                }
            } else if let Some(idx_str) = id.strip_prefix("monitor_") {
                if let Ok(idx) = idx_str.parse::<usize>() {
                    let _ = position_island_on_monitor(app, idx);
                    let cfg_state = app.state::<ConfigState>();
                    if let Ok(mut cfg) = cfg_state.0.lock() {
                        cfg.monitor_index = idx;
                        let _ = save_config_to_disk(&cfg);
                        let _ = app.emit("config-updated", cfg.clone());
                    };
                }
            } else if id == "quit" {
                app.exit(0);
            }
        })
        .on_tray_icon_event(move |tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                let app = tray.app_handle();
                let current = win_state_click.visible.load(Ordering::Relaxed);
                let _ = set_island_visibility(app, &win_state_click, !current);
            }
        });

    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }

    let _ = builder.build(app)?;
    Ok(())
}
