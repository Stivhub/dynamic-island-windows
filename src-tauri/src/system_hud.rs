use serde::Serialize;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SystemStatus {
    pub volume: f32,
    pub muted: bool,
    pub mic_muted: bool,
    pub battery_percent: Option<u8>,
    pub is_charging: bool,
    pub ac_connected: bool,
}

impl Default for SystemStatus {
    fn default() -> Self {
        Self {
            volume: 0.5,
            muted: false,
            mic_muted: false,
            battery_percent: None,
            is_charging: false,
            ac_connected: true,
        }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HudEventPayload {
    pub kind: String, // "volume" | "mute" | "mic" | "battery"
    pub value: f32,
    pub muted: bool,
    pub charging: bool,
    pub label: String,
    pub timestamp_ms: u64,
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

#[cfg(windows)]
fn get_endpoint_volume(
    enumerator: &windows::Win32::Media::Audio::IMMDeviceEnumerator,
    flow: windows::Win32::Media::Audio::EDataFlow,
) -> Option<windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume> {
    use windows::Win32::Media::Audio::eConsole;
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::System::Com::CLSCTX_ALL;

    unsafe {
        let device = enumerator.GetDefaultAudioEndpoint(flow, eConsole).ok()?;
        device.Activate::<IAudioEndpointVolume>(CLSCTX_ALL, None).ok()
    }
}

#[cfg(windows)]
fn read_battery_status() -> (Option<u8>, bool, bool) {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut sps = SYSTEM_POWER_STATUS::default();
    let ok = unsafe { GetSystemPowerStatus(&mut sps).is_ok() };
    if !ok {
        return (None, false, true);
    }
    let ac = sps.ACLineStatus == 1;
    let percent = if sps.BatteryLifePercent <= 100 {
        Some(sps.BatteryLifePercent)
    } else {
        None
    };
    let charging = (sps.BatteryFlag & 8) != 0 || (ac && percent.map(|p| p < 100).unwrap_or(false));
    (percent, charging, ac)
}

#[cfg(windows)]
pub fn query_system_status() -> SystemStatus {
    use windows::Win32::Media::Audio::{eCapture, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let (battery_percent, is_charging, ac_connected) = read_battery_status();

        let enumerator: Option<IMMDeviceEnumerator> =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok();
        let (volume, muted) = enumerator
            .as_ref()
            .and_then(|e| get_endpoint_volume(e, eRender))
            .map(|ep| {
                let vol = ep.GetMasterVolumeLevelScalar().unwrap_or(0.5);
                let mute = ep.GetMute().map(|b| b.as_bool()).unwrap_or(false);
                (vol, mute)
            })
            .unwrap_or((0.5, false));

        let mic_muted = enumerator
            .as_ref()
            .and_then(|e| get_endpoint_volume(e, eCapture))
            .and_then(|ep| ep.GetMute().ok().map(|b| b.as_bool()))
            .unwrap_or(false);

        SystemStatus {
            volume,
            muted,
            mic_muted,
            battery_percent,
            is_charging,
            ac_connected,
        }
    }
}

#[cfg(not(windows))]
pub fn query_system_status() -> SystemStatus {
    SystemStatus::default()
}

#[cfg(windows)]
pub fn set_system_volume(level: f32) -> Result<(), String> {
    use windows::Win32::Media::Audio::{eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    let clamped = level.clamp(0.0, 1.0);
    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Audio enumerator error: {e}"))?;
        let ep = get_endpoint_volume(&enumerator, eRender)
            .ok_or_else(|| "No default output device".to_string())?;
        ep.SetMasterVolumeLevelScalar(clamped, std::ptr::null())
            .map_err(|e| format!("Failed to set volume: {e}"))?;
        Ok(())
    }
}

#[cfg(not(windows))]
pub fn set_system_volume(_level: f32) -> Result<(), String> {
    Ok(())
}

#[cfg(windows)]
pub fn toggle_output_mute() -> Result<bool, String> {
    use windows::Win32::Foundation::BOOL;
    use windows::Win32::Media::Audio::{eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Audio enumerator error: {e}"))?;
        let ep = get_endpoint_volume(&enumerator, eRender)
            .ok_or_else(|| "No default output device".to_string())?;
        let next = !ep.GetMute().map(|b| b.as_bool()).unwrap_or(false);
        ep.SetMute(BOOL::from(next), std::ptr::null())
            .map_err(|e| format!("Failed to toggle mute: {e}"))?;
        Ok(next)
    }
}

#[cfg(not(windows))]
pub fn toggle_output_mute() -> Result<bool, String> {
    Ok(false)
}

#[cfg(windows)]
pub fn toggle_input_mic_mute() -> Result<bool, String> {
    use windows::Win32::Foundation::BOOL;
    use windows::Win32::Media::Audio::{eCapture, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
        let enumerator: IMMDeviceEnumerator =
            CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)
                .map_err(|e| format!("Audio enumerator error: {e}"))?;
        let ep = get_endpoint_volume(&enumerator, eCapture)
            .ok_or_else(|| "No default microphone device".to_string())?;
        let next = !ep.GetMute().map(|b| b.as_bool()).unwrap_or(false);
        ep.SetMute(BOOL::from(next), std::ptr::null())
            .map_err(|e| format!("Failed to toggle mic mute: {e}"))?;
        Ok(next)
    }
}

#[cfg(not(windows))]
pub fn toggle_input_mic_mute() -> Result<bool, String> {
    Ok(false)
}

pub fn start_system_hud_watcher(app: AppHandle) {
    thread::Builder::new()
        .name("island-system-hud".into())
        .spawn(move || {
            #[cfg(windows)]
            run_windows_hud_loop(app);
            #[cfg(not(windows))]
            {
                let _ = app;
            }
        })
        .ok();
}

#[cfg(windows)]
fn run_windows_hud_loop(app: AppHandle) {
    use windows::Win32::Media::Audio::{eCapture, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
    use windows::Win32::System::Com::{CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED};

    unsafe {
        let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
    }

    let enumerator: Option<IMMDeviceEnumerator> =
        unsafe { CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).ok() };
    let mut render_ep = enumerator
        .as_ref()
        .and_then(|e| get_endpoint_volume(e, eRender));
    let mut capture_ep = enumerator
        .as_ref()
        .and_then(|e| get_endpoint_volume(e, eCapture));

    let mut prev_vol: Option<f32> = None;
    let mut prev_mute: Option<bool> = None;
    let mut prev_mic_mute: Option<bool> = None;
    let mut prev_ac: Option<bool> = None;
    let mut prev_low_bucket: Option<u8> = None;
    let mut ticks: u32 = 0;

    loop {
        ticks = ticks.wrapping_add(1);

        // Periodically refresh default audio endpoints so headset switches are tracked.
        if ticks % 28 == 0 {
            if let Some(e) = enumerator.as_ref() {
                render_ep = get_endpoint_volume(e, eRender);
                capture_ep = get_endpoint_volume(e, eCapture);
            }
        }

        if let Some(ep) = render_ep.as_ref() {
            let vol_res = unsafe { ep.GetMasterVolumeLevelScalar() };
            let mute_res = unsafe { ep.GetMute() };

            if let (Ok(vol), Ok(mute_bool)) = (vol_res, mute_res) {
                let muted = mute_bool.as_bool();
                if let (Some(pv), Some(pm)) = (prev_vol, prev_mute) {
                    if muted != pm {
                        let _ = app.emit(
                            "hud-event",
                            HudEventPayload {
                                kind: "mute".into(),
                                value: vol,
                                muted,
                                charging: false,
                                label: if muted {
                                    "Muted".into()
                                } else {
                                    format!("{}%", (vol * 100.0).round() as u32)
                                },
                                timestamp_ms: now_ms(),
                            },
                        );
                    } else if (vol - pv).abs() >= 0.008 {
                        let _ = app.emit(
                            "hud-event",
                            HudEventPayload {
                                kind: "volume".into(),
                                value: vol,
                                muted,
                                charging: false,
                                label: format!("{}%", (vol * 100.0).round() as u32),
                                timestamp_ms: now_ms(),
                            },
                        );
                    }
                }
                prev_vol = Some(vol);
                prev_mute = Some(muted);
            } else {
                render_ep = enumerator
                    .as_ref()
                    .and_then(|e| get_endpoint_volume(e, eRender));
            }
        }

        if let Some(ep) = capture_ep.as_ref() {
            if let Ok(mute_bool) = unsafe { ep.GetMute() } {
                let mic_muted = mute_bool.as_bool();
                if let Some(pm) = prev_mic_mute {
                    if mic_muted != pm {
                        let _ = app.emit(
                            "hud-event",
                            HudEventPayload {
                                kind: "mic".into(),
                                value: if mic_muted { 0.0 } else { 1.0 },
                                muted: mic_muted,
                                charging: false,
                                label: if mic_muted {
                                    "Mic Muted".into()
                                } else {
                                    "Mic Live".into()
                                },
                                timestamp_ms: now_ms(),
                            },
                        );
                    }
                }
                prev_mic_mute = Some(mic_muted);
            }
        }

        // Check battery status roughly every 3.6 seconds.
        if ticks == 1 || ticks % 20 == 0 {
            let (percent_opt, charging, ac) = read_battery_status();
            if let Some(percent) = percent_opt {
                if let Some(old_ac) = prev_ac {
                    if ac != old_ac {
                        let _ = app.emit(
                            "hud-event",
                            HudEventPayload {
                                kind: "battery".into(),
                                value: percent as f32 / 100.0,
                                muted: false,
                                charging: ac || charging,
                                label: if ac {
                                    format!("Charging · {percent}%")
                                } else {
                                    format!("On Battery · {percent}%")
                                },
                                timestamp_ms: now_ms(),
                            },
                        );
                    }
                }

                let low_bucket = if !ac && percent <= 10 {
                    10
                } else if !ac && percent <= 20 {
                    20
                } else {
                    100
                };
                if let Some(old_bucket) = prev_low_bucket {
                    if low_bucket < old_bucket && low_bucket <= 20 {
                        let _ = app.emit(
                            "hud-event",
                            HudEventPayload {
                                kind: "battery".into(),
                                value: percent as f32 / 100.0,
                                muted: false,
                                charging: false,
                                label: format!("Low Battery · {percent}%"),
                                timestamp_ms: now_ms(),
                            },
                        );
                    }
                }

                prev_ac = Some(ac);
                prev_low_bucket = Some(low_bucket);
            }
        }

        thread::sleep(Duration::from_millis(180));
    }
}
