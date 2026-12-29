use serde::{Deserialize, Serialize};
use std::sync::mpsc;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MediaPayload {
    pub available: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub source_app: String,
    pub is_playing: bool,
    pub position_secs: f64,
    pub duration_secs: f64,
    pub thumbnail: Option<String>,
    pub updated_at_ms: u64,
}

impl Default for MediaPayload {
    fn default() -> Self {
        Self {
            available: false,
            title: String::new(),
            artist: String::new(),
            album: String::new(),
            source_app: String::new(),
            is_playing: false,
            position_secs: 0.0,
            duration_secs: 0.0,
            thumbnail: None,
            updated_at_ms: now_ms(),
        }
    }
}

#[derive(Debug, Clone, Deserialize)]
#[serde(tag = "action", rename_all = "snake_case")]
pub enum MediaCommand {
    PlayPause,
    Next,
    Previous,
    Seek { seconds: f64 },
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn start_media_watcher(app: AppHandle) -> mpsc::Sender<MediaCommand> {
    let (tx, rx) = mpsc::channel::<MediaCommand>();

    thread::Builder::new()
        .name("island-smtc-media".into())
        .spawn(move || {
            #[cfg(windows)]
            run_windows_media_loop(app, rx);

            #[cfg(not(windows))]
            {
                let _ = app;
                while rx.recv().is_ok() {}
            }
        })
        .ok();

    tx
}

#[cfg(windows)]
fn clean_source_name(app_id: &str) -> String {
    let lower = app_id.to_lowercase();
    if lower.contains("spotify") {
        "Spotify".into()
    } else if lower.contains("chrome") {
        "Chrome".into()
    } else if lower.contains("msedge") || lower.contains("edge") {
        "Edge".into()
    } else if lower.contains("firefox") {
        "Firefox".into()
    } else if lower.contains("applemusic") || lower.contains("appleinc") {
        "Apple Music".into()
    } else if lower.contains("vlc") {
        "VLC".into()
    } else if lower.contains("brave") {
        "Brave".into()
    } else {
        app_id
            .split(['!', '\\', '.'])
            .filter(|s| !s.is_empty() && *s != "exe")
            .next()
            .unwrap_or("Media")
            .to_string()
    }
}

#[cfg(windows)]
fn read_thumbnail_data_url(
    props: &windows::Media::Control::GlobalSystemMediaTransportControlsSessionMediaProperties,
) -> Option<String> {
    use base64::{engine::general_purpose::STANDARD, Engine as _};
    use windows::core::Interface;
    use windows::Storage::Streams::{DataReader, IInputStream};

    let thumb_ref = props.Thumbnail().ok()?;
    let stream = thumb_ref.OpenReadAsync().ok()?.get().ok()?;
    let size = stream.Size().ok()?;
    if size == 0 || size > 2_500_000 {
        return None;
    }

    let content_type = stream
        .ContentType()
        .ok()
        .map(|s| s.to_string())
        .filter(|s| s.starts_with("image/"))
        .unwrap_or_else(|| "image/png".to_string());

    let input: IInputStream = stream.cast().ok()?;
    let reader = DataReader::CreateDataReader(&input).ok()?;
    let loaded = reader.LoadAsync(size as u32).ok()?.get().ok()?;
    if loaded == 0 {
        return None;
    }

    let mut bytes = vec![0u8; loaded as usize];
    reader.ReadBytes(&mut bytes).ok()?;
    let encoded = STANDARD.encode(&bytes);
    Some(format!("data:{content_type};base64,{encoded}"))
}

#[cfg(windows)]
fn execute_media_command(
    manager: Option<&windows::Media::Control::GlobalSystemMediaTransportControlsSessionManager>,
    cmd: MediaCommand,
) {
    if let Some(mgr) = manager {
        if let Ok(session) = mgr.GetCurrentSession() {
            match cmd {
                MediaCommand::PlayPause => {
                    let _ = session.TryTogglePlayPauseAsync().and_then(|op| op.get());
                }
                MediaCommand::Next => {
                    let _ = session.TrySkipNextAsync().and_then(|op| op.get());
                }
                MediaCommand::Previous => {
                    let _ = session.TrySkipPreviousAsync().and_then(|op| op.get());
                }
                MediaCommand::Seek { seconds } => {
                    let ticks = (seconds.max(0.0) * 10_000_000.0) as i64;
                    let _ = session
                        .TryChangePlaybackPositionAsync(ticks)
                        .and_then(|op| op.get());
                }
            }
        }
    }
}

#[cfg(windows)]
fn run_windows_media_loop(app: AppHandle, rx: mpsc::Receiver<MediaCommand>) {
    use windows::Media::Control::{
        GlobalSystemMediaTransportControlsSessionManager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus,
    };
    use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }

    let mut manager: Option<GlobalSystemMediaTransportControlsSessionManager> = None;
    let mut cached_track_key = String::new();
    let mut cached_thumb: Option<String> = None;
    let mut last_payload = MediaPayload::default();
    let mut last_emit_ms: u64 = 0;

    loop {
        if manager.is_none() {
            manager = GlobalSystemMediaTransportControlsSessionManager::RequestAsync()
                .ok()
                .and_then(|op| op.get().ok());
        }

        // Drain pending media control commands immediately.
        while let Ok(cmd) = rx.try_recv() {
            execute_media_command(manager.as_ref(), cmd);
            last_emit_ms = 0;
        }

        let current_payload = if let Some(mgr) = manager.as_ref() {
            match mgr.GetCurrentSession() {
                Ok(session) => {
                    let source_raw = session
                        .SourceAppUserModelId()
                        .map(|s| s.to_string())
                        .unwrap_or_default();
                    let source_app = clean_source_name(&source_raw);

                    let playback = session.GetPlaybackInfo().ok();
                    let is_playing = playback
                        .and_then(|p| p.PlaybackStatus().ok())
                        .map(|s| s == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing)
                        .unwrap_or(false);

                    let timeline = session.GetTimelineProperties().ok();
                    let (mut position_secs, duration_secs) = timeline
                        .map(|tl| {
                            let start = tl.StartTime().map(|t| t.Duration).unwrap_or(0);
                            let end = tl.EndTime().map(|t| t.Duration).unwrap_or(0);
                            let pos = tl.Position().map(|t| t.Duration).unwrap_or(0);
                            let dur = ((end - start).max(0) as f64) / 10_000_000.0;
                            let p = ((pos - start).max(0) as f64) / 10_000_000.0;
                            (p, dur)
                        })
                        .unwrap_or((0.0, 0.0));

                    if duration_secs > 0.0 && position_secs > duration_secs {
                        position_secs = duration_secs;
                    }

                    let (title, artist, album, thumbnail) =
                        match session.TryGetMediaPropertiesAsync().and_then(|op| op.get()) {
                            Ok(props) => {
                                let t = props.Title().map(|s| s.to_string()).unwrap_or_default();
                                let a = props.Artist().map(|s| s.to_string()).unwrap_or_default();
                                let al = props
                                    .AlbumTitle()
                                    .map(|s| s.to_string())
                                    .unwrap_or_default();
                                let key = format!("{source_raw}|{t}|{a}|{al}");
                                if key != cached_track_key {
                                    cached_track_key = key;
                                    cached_thumb = read_thumbnail_data_url(&props);
                                }
                                (t, a, al, cached_thumb.clone())
                            }
                            Err(_) => (String::new(), String::new(), String::new(), None),
                        };

                    if title.is_empty() && artist.is_empty() {
                        MediaPayload::default()
                    } else {
                        MediaPayload {
                            available: true,
                            title,
                            artist,
                            album,
                            source_app,
                            is_playing,
                            position_secs,
                            duration_secs,
                            thumbnail,
                            updated_at_ms: now_ms(),
                        }
                    }
                }
                Err(_) => {
                    cached_track_key.clear();
                    cached_thumb = None;
                    MediaPayload::default()
                }
            }
        } else {
            MediaPayload::default()
        };

        let now = now_ms();
        let meta_changed = current_payload.available != last_payload.available
            || current_payload.title != last_payload.title
            || current_payload.artist != last_payload.artist
            || current_payload.is_playing != last_payload.is_playing
            || current_payload.source_app != last_payload.source_app
            || (current_payload.duration_secs - last_payload.duration_secs).abs() > 0.5
            || (current_payload.position_secs - last_payload.position_secs).abs() > 2.2;

        let periodic_sync = current_payload.available
            && current_payload.is_playing
            && now.saturating_sub(last_emit_ms) >= 1500;

        if meta_changed || periodic_sync || last_emit_ms == 0 {
            let _ = app.emit("media-update", &current_payload);
            last_payload = current_payload;
            last_emit_ms = now;
        }

        // Wait up to 450ms, or wake immediately when a control command arrives.
        match rx.recv_timeout(Duration::from_millis(450)) {
            Ok(cmd) => {
                execute_media_command(manager.as_ref(), cmd);
                last_emit_ms = 0;
            }
            Err(mpsc::RecvTimeoutError::Disconnected) => break,
            Err(mpsc::RecvTimeoutError::Timeout) => {}
        }
    }
}
