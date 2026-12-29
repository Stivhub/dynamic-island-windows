mod config;
mod media;
mod notifications;
mod system_hud;
mod tray;
mod window_ctrl;

use config::{apply_launch_on_startup, load_config, save_config_to_disk, AppConfig, ConfigState};
use media::{start_media_watcher, MediaCommand};
use notifications::{
    request_access, start_notification_watcher, NotificationAccessState, NotificationManagerState,
};
use std::sync::atomic::Ordering;
use std::sync::{mpsc, Arc};
use system_hud::{
    query_system_status, set_system_volume, start_system_hud_watcher, toggle_input_mic_mute,
    toggle_output_mute, SystemStatus,
};
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};
use window_ctrl::{
    configure_overlay_window, list_monitors, open_path_with_shell, position_island_on_monitor,
    set_island_visibility, start_background_watchers, HitRect, MonitorInfoDto, SharedWindowState,
    ISLAND_WINDOW_LABEL,
};

struct MediaChannel(mpsc::Sender<MediaCommand>);

pub fn open_settings_window_inner(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("settings") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        return;
    }

    // Spawn window creation on a worker thread so tray menu callbacks and
    // synchronous IPC commands never deadlock WebView2 on Windows.
    let handle = app.clone();
    std::thread::spawn(move || {
        let _ = WebviewWindowBuilder::new(
            &handle,
            "settings",
            WebviewUrl::App("index.html".into()),
        )
        .title("Dynamic Island — Settings")
        .inner_size(460.0, 660.0)
        .min_inner_size(420.0, 520.0)
        .resizable(true)
        .center()
        .decorations(true)
        .transparent(false)
        .always_on_top(false)
        .theme(Some(tauri::Theme::Dark))
        .background_color(tauri::window::Color(12, 12, 15, 255))
        .build();
    });
}

#[tauri::command]
fn get_config(config_state: State<'_, ConfigState>) -> AppConfig {
    config_state.0.lock().map(|c| c.clone()).unwrap_or_default()
}

#[tauri::command]
fn save_config(
    app: AppHandle,
    config_state: State<'_, ConfigState>,
    win_state: State<'_, Arc<SharedWindowState>>,
    notif_state: State<'_, Arc<NotificationManagerState>>,
    mut next: AppConfig,
) -> Result<AppConfig, String> {
    next.top_offset = next.top_offset.clamp(0, 64);
    next.hover_delay_ms = next.hover_delay_ms.clamp(0, 800);

    let (prev_monitor, prev_startup) = config_state
        .0
        .lock()
        .map(|c| (c.monitor_index, c.launch_on_startup))
        .unwrap_or((0, false));

    if next.launch_on_startup != prev_startup {
        if let Err(err) = apply_launch_on_startup(next.launch_on_startup) {
            log::warn!("Launch on startup update failed: {err}");
        }
    }

    save_config_to_disk(&next)?;

    if let Ok(mut guard) = config_state.0.lock() {
        *guard = next.clone();
    }

    win_state
        .fullscreen_auto_hide
        .store(next.fullscreen_auto_hide, Ordering::Relaxed);
    notif_state
        .enabled
        .store(next.notifications_enabled && next.modules.notifications, Ordering::Relaxed);

    if next.monitor_index != prev_monitor {
        let _ = position_island_on_monitor(&app, next.monitor_index);
    }

    let _ = app.emit("config-updated", &next);
    Ok(next)
}

#[tauri::command]
fn get_monitors(app: AppHandle) -> Vec<MonitorInfoDto> {
    list_monitors(&app)
}

#[tauri::command]
fn select_monitor(
    app: AppHandle,
    config_state: State<'_, ConfigState>,
    monitor_index: usize,
) -> Result<(), String> {
    position_island_on_monitor(&app, monitor_index)?;
    if let Ok(mut guard) = config_state.0.lock() {
        guard.monitor_index = monitor_index;
        let _ = save_config_to_disk(&guard);
        let _ = app.emit("config-updated", guard.clone());
    }
    Ok(())
}

#[tauri::command]
fn set_island_visible(
    app: AppHandle,
    win_state: State<'_, Arc<SharedWindowState>>,
    visible: bool,
) -> Result<(), String> {
    set_island_visibility(&app, &win_state, visible)
}

#[tauri::command]
fn update_hit_rect(win_state: State<'_, Arc<SharedWindowState>>, rect: HitRect) {
    if let Ok(mut guard) = win_state.hit_rect.lock() {
        *guard = rect;
    }
}

#[tauri::command]
fn set_expanded_state(win_state: State<'_, Arc<SharedWindowState>>, expanded: bool) {
    win_state.is_expanded.store(expanded, Ordering::Relaxed);
}

#[tauri::command]
fn media_command(media_tx: State<'_, MediaChannel>, cmd: MediaCommand) -> Result<(), String> {
    media_tx
        .0
        .send(cmd)
        .map_err(|e| format!("Failed to send media command: {e}"))
}

#[tauri::command]
fn get_system_status() -> SystemStatus {
    query_system_status()
}

#[tauri::command]
fn set_volume(level: f32) -> Result<(), String> {
    set_system_volume(level)
}

#[tauri::command]
fn toggle_mute() -> Result<bool, String> {
    toggle_output_mute()
}

#[tauri::command]
fn toggle_mic_mute() -> Result<bool, String> {
    toggle_input_mic_mute()
}

#[tauri::command]
fn open_shelf_item(path: String, reveal: bool) -> Result<(), String> {
    open_path_with_shell(&path, reveal)
}

#[tauri::command]
fn get_notifications_status(
    notif_state: State<'_, Arc<NotificationManagerState>>,
) -> NotificationAccessState {
    notif_state
        .status
        .lock()
        .map(|s| s.clone())
        .unwrap_or(NotificationAccessState {
            status: "unavailable".into(),
            detail: "Notification status unavailable.".into(),
        })
}

#[tauri::command]
async fn request_notifications_access(
    app: AppHandle,
    notif_state: State<'_, Arc<NotificationManagerState>>,
) -> Result<NotificationAccessState, String> {
    let state_clone = Arc::clone(notif_state.inner());
    let next = tauri::async_runtime::spawn_blocking(move || request_access(&state_clone))
        .await
        .map_err(|e| format!("Notification access task failed: {e}"))?;
    let _ = app.emit("notifications-status", &next);
    Ok(next)
}

#[tauri::command]
fn open_settings_window(app: AppHandle) {
    open_settings_window_inner(&app);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_config = load_config();
    let win_state = Arc::new(SharedWindowState::new(initial_config.fullscreen_auto_hide));
    let notif_state = Arc::new(NotificationManagerState::new(
        initial_config.notifications_enabled && initial_config.modules.notifications,
    ));

    let win_state_setup = Arc::clone(&win_state);
    let notif_state_setup = Arc::clone(&notif_state);

    tauri::Builder::default()
        .manage(ConfigState(std::sync::Mutex::new(initial_config.clone())))
        .manage(win_state)
        .manage(notif_state)
        .invoke_handler(tauri::generate_handler![
            get_config,
            save_config,
            get_monitors,
            select_monitor,
            set_island_visible,
            update_hit_rect,
            set_expanded_state,
            media_command,
            get_system_status,
            set_volume,
            toggle_mute,
            toggle_mic_mute,
            open_shelf_item,
            get_notifications_status,
            request_notifications_access,
            open_settings_window,
        ])
        .setup(move |app| {
            let handle = app.handle().clone();

            // Configure and position the transparent click-through overlay window.
            if let Some(island) = app.get_webview_window(ISLAND_WINDOW_LABEL) {
                configure_overlay_window(&island);
                let _ = position_island_on_monitor(&handle, initial_config.monitor_index);
            }

            // Build system tray icon & menu.
            if let Err(err) = tray::build_tray(
                &handle,
                Arc::clone(&win_state_setup),
                open_settings_window_inner,
            ) {
                log::warn!("Failed to create tray icon: {err}");
            }

            // Start native Windows background workers.
            let media_tx = start_media_watcher(handle.clone());
            app.manage(MediaChannel(media_tx));

            start_system_hud_watcher(handle.clone());
            start_notification_watcher(handle.clone(), Arc::clone(&notif_state_setup));
            start_background_watchers(handle, Arc::clone(&win_state_setup));

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Dynamic Island");
}
