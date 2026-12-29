# Dynamic Island for Windows 11/10

A lightweight, native-feeling **Dynamic Island** overlay built with **Tauri v2**, **Rust (`windows` crate)**, **React 18**, **TypeScript**, **Tailwind CSS**, and **Framer Motion**.

## Features

- **Authentic Spring Physics:** Morphs smoothly (`stiffness: 420, damping: 32, mass: 0.9`) between *Idle*, *Compact Split*, *System HUD Popup*, *Toast Notification*, and *Expanded Card* states.
- **Floating Pill & Top-Edge Notch Modes:** Switch between an iPhone-style floating pill (configurable Y-offset) and a flush top-bezel notch with concave ears.
- **Dynamic Click-Through & Hidden Chrome:** Frameless, transparent, always-on-top window hidden from both the taskbar and Alt+Tab (`WS_EX_TOOLWINDOW`). Clicks pass straight through everywhere outside the pill.
- **Fullscreen Auto-Hide:** Detects fullscreen games/videos on the active monitor (`SHQueryUserNotificationState` + foreground bounds check) and slides smoothly out of view.
- **System Tray Menu:** *Show / Hide Island*, *Settings...*, *Launch on Startup*, *Switch Monitor*, and *Quit*.
- **Now Playing (Windows SMTC):** Works with Spotify, Chrome/YouTube, Edge, Apple Music, VLC, etc., with base64 album art extraction, color-matched equalizer bars, play/pause/prev/next, and seeking.
- **System HUD Popups:** Briefly expands for ~2.2s when system **volume**, **mute**, **mic mute**, or **battery/charging state** changes.
- **Live Timer & Pomodoro:** Built-in countdown presets (`1m / 5m / 10m / 25m`), Focus/Short/Long Break modes, ring progress, and live compact pill ticker.
- **Drag-and-Drop File Shelf:** Drop files straight onto the pill to hold quick chips with one-click open, reveal in Explorer, drag-out, and clear actions.
- **Optional Toast Notifications Preview:** Uses `UserNotificationListener` with graceful fallback when permission is unavailable.
- **Persistent Settings:** Saved locally to `%APPDATA%\dynamic-island\config.json` (monitor, pill/notch style, Y-offset, hover delay, fullscreen auto-hide, module toggles, startup toggle).

## Project Structure

```text
src/
  components/         DynamicIsland, MediaView, TimerView, ShelfView,
                      NotificationsView, SystemHudPopup, SettingsWindow, PreviewToolbar
  hooks/              useIslandController, useTimer, useClock, useClickThrough
  lib/                tauri bridge, springs, color extractor, mockData
src-tauri/
  src/
    lib.rs            Tauri builder, IPC commands, window & worker startup
    window_ctrl.rs    Taskbar/Alt+Tab hiding, click-through hit test, fullscreen detect
    tray.rs           System tray icon & menu
    media.rs          WinRT SMTC Now Playing + thumbnail reader
    system_hud.rs     Core Audio volume/mute/mic + battery status monitor
    notifications.rs  WinRT UserNotificationListener (graceful fallback)
    config.rs         JSON config persistence + HKCU Run startup registry helper
```

## Prerequisites (Windows)

1. **Node.js 18+** (already installed)
2. **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11)
3. **Rust toolchain (`rustup`)** — install via `winget install --id Rustlang.Rustup`
4. **Visual Studio C++ Build Tools** (Desktop development with C++) — install via:
   ```powershell
   winget install --id Microsoft.VisualStudio.2022.BuildTools --override "--quiet --wait --norestart --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
   ```

## Commands

### Frontend-only interactive preview (no Rust required)
```powershell
npm install
npm run dev
```
Open `http://localhost:1420` to test every Dynamic Island state, spring animation, pill/notch mode, and Settings modal using the preview toolbar at the bottom.

### Full Windows desktop app (dev mode)
```powershell
npm run tauri dev
```

### Build production `.exe` / `.msi` installer
```powershell
npm run tauri build
```
Installers are emitted to:
- `src-tauri/target/release/bundle/nsis/Dynamic Island_1.0.0_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/Dynamic Island_1.0.0_x64_en-US.msi`

### Typecheck & Rust checks
```powershell
npm run typecheck
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```
