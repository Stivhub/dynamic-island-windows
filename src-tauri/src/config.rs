use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum IslandStyle {
    Pill,
    Notch,
}

impl Default for IslandStyle {
    fn default() -> Self {
        Self::Pill
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum IslandTheme {
    Glass,
    Obsidian,
}

impl Default for IslandTheme {
    fn default() -> Self {
        Self::Glass
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct ModuleToggles {
    pub media: bool,
    pub hud: bool,
    pub timer: bool,
    pub shelf: bool,
    pub notifications: bool,
}

impl Default for ModuleToggles {
    fn default() -> Self {
        Self {
            media: true,
            hud: true,
            timer: true,
            shelf: true,
            notifications: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AppConfig {
    pub style: IslandStyle,
    pub theme: IslandTheme,
    pub monitor_index: usize,
    pub top_offset: i32,
    pub hover_delay_ms: u64,
    pub fullscreen_auto_hide: bool,
    pub launch_on_startup: bool,
    pub show_clock_in_idle: bool,
    pub notifications_enabled: bool,
    pub modules: ModuleToggles,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            style: IslandStyle::Pill,
            theme: IslandTheme::Glass,
            monitor_index: 0,
            top_offset: 8,
            hover_delay_ms: 120,
            fullscreen_auto_hide: true,
            launch_on_startup: false,
            show_clock_in_idle: true,
            notifications_enabled: true,
            modules: ModuleToggles::default(),
        }
    }
}

pub struct ConfigState(pub Mutex<AppConfig>);

pub fn config_path() -> PathBuf {
    let base = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    base.join("dynamic-island").join("config.json")
}

pub fn load_config() -> AppConfig {
    let path = config_path();
    let mut cfg = match fs::read_to_string(&path) {
        Ok(raw) => serde_json::from_str::<AppConfig>(&raw).unwrap_or_default(),
        Err(_) => {
            let defaults = AppConfig::default();
            let _ = save_config_to_disk(&defaults);
            defaults
        }
    };
    cfg.top_offset = cfg.top_offset.clamp(0, 64);
    cfg.hover_delay_ms = cfg.hover_delay_ms.clamp(0, 800);
    cfg
}

pub fn save_config_to_disk(config: &AppConfig) -> Result<(), String> {
    let path = config_path();
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("Failed to create config dir: {e}"))?;
    }
    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write config file: {e}"))?;
    Ok(())
}

#[cfg(windows)]
fn to_wide_null(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

#[cfg(windows)]
pub fn apply_launch_on_startup(enabled: bool) -> Result<(), String> {
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::ERROR_FILE_NOT_FOUND;
    use windows::Win32::System::Registry::{
        RegCloseKey, RegDeleteValueW, RegOpenKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
        KEY_SET_VALUE, REG_SZ,
    };

    const RUN_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    const APP_NAME: &str = "DynamicIslandWindows";

    unsafe {
        let mut hkey = HKEY::default();
        let subkey = to_wide_null(RUN_KEY);
        let open_err = RegOpenKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(subkey.as_ptr()),
            0,
            KEY_SET_VALUE,
            &mut hkey,
        );
        if open_err.is_err() {
            return Err(format!(
                "Failed to open startup registry key: {:?}",
                open_err
            ));
        }

        let value_name = to_wide_null(APP_NAME);
        let result = if enabled {
            let exe = std::env::current_exe()
                .map_err(|e| format!("Failed to locate executable: {e}"))?;
            let quoted = format!("\"{}\"", exe.to_string_lossy());
            let wide = to_wide_null(&quoted);
            let bytes = std::slice::from_raw_parts(wide.as_ptr() as *const u8, wide.len() * 2);
            let set_err = RegSetValueExW(
                hkey,
                PCWSTR(value_name.as_ptr()),
                0,
                REG_SZ,
                Some(bytes),
            );
            if set_err.is_err() {
                Err(format!("Failed to write startup entry: {:?}", set_err))
            } else {
                Ok(())
            }
        } else {
            let del_err = RegDeleteValueW(hkey, PCWSTR(value_name.as_ptr()));
            if del_err.is_err() && del_err != ERROR_FILE_NOT_FOUND {
                Err(format!("Failed to delete startup entry: {:?}", del_err))
            } else {
                Ok(())
            }
        };

        let _ = RegCloseKey(hkey);
        result
    }
}

#[cfg(not(windows))]
pub fn apply_launch_on_startup(_enabled: bool) -> Result<(), String> {
    Ok(())
}
