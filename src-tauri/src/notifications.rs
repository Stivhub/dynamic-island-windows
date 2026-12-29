use serde::Serialize;
use std::collections::HashSet;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationPayload {
    pub id: String,
    pub app_name: String,
    pub title: String,
    pub body: String,
    pub timestamp_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationAccessState {
    pub status: String, // "granted" | "denied" | "unavailable"
    pub detail: String,
}

pub struct NotificationManagerState {
    pub enabled: AtomicBool,
    pub status: Mutex<NotificationAccessState>,
}

impl NotificationManagerState {
    pub fn new(enabled: bool) -> Self {
        Self {
            enabled: AtomicBool::new(enabled),
            status: Mutex::new(NotificationAccessState {
                status: "unavailable".into(),
                detail: "Initializing Windows notification listener…".into(),
            }),
        }
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(windows)]
pub fn request_access(state: &NotificationManagerState) -> NotificationAccessState {
    use windows::UI::Notifications::Management::{
        UserNotificationListener, UserNotificationListenerAccessStatus,
    };

    let result = UserNotificationListener::Current()
        .and_then(|listener| listener.RequestAccessAsync())
        .and_then(|op| op.get());

    let next = match result {
        Ok(UserNotificationListenerAccessStatus::Allowed) => NotificationAccessState {
            status: "granted".into(),
            detail: "Listening for Windows toast notifications.".into(),
        },
        Ok(UserNotificationListenerAccessStatus::Denied) => NotificationAccessState {
            status: "denied".into(),
            detail: "Access denied. Enable notification access for this app in Windows Privacy Settings.".into(),
        },
        Ok(_) => NotificationAccessState {
            status: "denied".into(),
            detail: "Notification permission has not been granted yet.".into(),
        },
        Err(_) => NotificationAccessState {
            status: "unavailable".into(),
            detail: "Windows UserNotificationListener requires packaged app identity or OS permission. Other Dynamic Island modules continue normally.".into(),
        },
    };

    if let Ok(mut guard) = state.status.lock() {
        *guard = next.clone();
    }
    next
}

#[cfg(not(windows))]
pub fn request_access(state: &NotificationManagerState) -> NotificationAccessState {
    let next = NotificationAccessState {
        status: "unavailable".into(),
        detail: "Windows toast notifications are only available on Windows 10/11.".into(),
    };
    if let Ok(mut guard) = state.status.lock() {
        *guard = next.clone();
    }
    next
}

pub fn start_notification_watcher(app: AppHandle, state: Arc<NotificationManagerState>) {
    thread::Builder::new()
        .name("island-notifications".into())
        .spawn(move || {
            #[cfg(windows)]
            run_windows_notification_loop(app, state);
            #[cfg(not(windows))]
            {
                let _ = (app, state);
            }
        })
        .ok();
}

#[cfg(windows)]
fn run_windows_notification_loop(app: AppHandle, state: Arc<NotificationManagerState>) {
    use windows::UI::Notifications::Management::{
        UserNotificationListener, UserNotificationListenerAccessStatus,
    };
    use windows::UI::Notifications::{KnownNotificationBindings, NotificationKinds};
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }

    let listener = match UserNotificationListener::Current() {
        Ok(l) => l,
        Err(_) => {
            let next = NotificationAccessState {
                status: "unavailable".into(),
                detail: "UserNotificationListener unavailable in this environment (safe fallback active).".into(),
            };
            if let Ok(mut guard) = state.status.lock() {
                *guard = next.clone();
            }
            let _ = app.emit("notifications-status", &next);
            return;
        }
    };

    let mut seen_ids: HashSet<u32> = HashSet::new();
    let mut seeded = false;
    let mut last_status = String::new();

    loop {
        if !state.enabled.load(Ordering::Relaxed) {
            thread::sleep(Duration::from_secs(2));
            continue;
        }

        let access = listener
            .GetAccessStatus()
            .unwrap_or(UserNotificationListenerAccessStatus::Unspecified);

        let current_state = match access {
            UserNotificationListenerAccessStatus::Allowed => NotificationAccessState {
                status: "granted".into(),
                detail: "Listening for Windows toast notifications.".into(),
            },
            UserNotificationListenerAccessStatus::Denied => NotificationAccessState {
                status: "denied".into(),
                detail: "Permission denied in Windows Settings → Privacy → Notifications.".into(),
            },
            _ => NotificationAccessState {
                status: "unavailable".into(),
                detail: "Waiting for Windows notification permission (click Grant Access in Settings).".into(),
            },
        };

        if current_state.status != last_status {
            last_status = current_state.status.clone();
            if let Ok(mut guard) = state.status.lock() {
                *guard = current_state.clone();
            }
            let _ = app.emit("notifications-status", &current_state);
        }

        if access == UserNotificationListenerAccessStatus::Allowed {
            if let Ok(op) = listener.GetNotificationsAsync(NotificationKinds::Toast) {
                if let Ok(list) = op.get() {
                    let count = list.Size().unwrap_or(0);
                    let mut live_ids = HashSet::with_capacity(count as usize);

                    for i in 0..count {
                        if let Ok(item) = list.GetAt(i) {
                            let id = match item.Id() {
                                Ok(v) => v,
                                Err(_) => continue,
                            };
                            live_ids.insert(id);

                            if !seeded || seen_ids.contains(&id) {
                                continue;
                            }

                            let app_name = item
                                .AppInfo()
                                .and_then(|ai| ai.DisplayInfo())
                                .and_then(|di| di.DisplayName())
                                .map(|s| s.to_string())
                                .unwrap_or_else(|_| "Windows".into());

                            let mut title = String::new();
                            let mut body = String::new();

                            if let Ok(binding_name) = KnownNotificationBindings::ToastGeneric() {
                                if let Ok(binding) = item
                                    .Notification()
                                    .and_then(|n| n.Visual())
                                    .and_then(|v| v.GetBinding(&binding_name))
                                {
                                    if let Ok(texts) = binding.GetTextElements() {
                                        let tc = texts.Size().unwrap_or(0);
                                        if tc > 0 {
                                            if let Ok(el) = texts.GetAt(0) {
                                                title = el
                                                    .Text()
                                                    .map(|s| s.to_string())
                                                    .unwrap_or_default();
                                            }
                                        }
                                        if tc > 1 {
                                            let mut lines = Vec::new();
                                            for t_idx in 1..tc {
                                                if let Ok(el) = texts.GetAt(t_idx) {
                                                    if let Ok(txt) = el.Text() {
                                                        let s = txt.to_string();
                                                        if !s.is_empty() {
                                                            lines.push(s);
                                                        }
                                                    }
                                                }
                                            }
                                            body = lines.join(" ");
                                        }
                                    }
                                }
                            }

                            if !title.is_empty() || !body.is_empty() {
                                let _ = app.emit(
                                    "notification-received",
                                    NotificationPayload {
                                        id: id.to_string(),
                                        app_name,
                                        title,
                                        body,
                                        timestamp_ms: now_ms(),
                                    },
                                );
                            }
                        }
                    }

                    seen_ids = live_ids;
                    seeded = true;
                }
            }
            thread::sleep(Duration::from_millis(2000));
        } else {
            thread::sleep(Duration::from_secs(5));
        }
    }
}
