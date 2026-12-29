import type {
  AppConfig,
  HitRect,
  MonitorInfo,
  NotificationAccessState,
  SystemStatus,
} from "../types";
import { DEFAULT_CONFIG } from "../types";

export const isTauri = (): boolean =>
  typeof window !== "undefined" &&
  ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

type Unlisten = () => void;

export async function safeInvoke<T>(
  cmd: string,
  args?: Record<string, unknown>,
  fallback?: T
): Promise<T> {
  if (!isTauri()) {
    return fallback as T;
  }
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<T>(cmd, args);
}

export async function safeListen<T>(
  event: string,
  handler: (payload: T) => void
): Promise<Unlisten> {
  if (!isTauri()) {
    return () => {};
  }
  const { listen } = await import("@tauri-apps/api/event");
  return listen<T>(event, (e) => handler(e.payload));
}

const BROWSER_CONFIG_KEY = "dynamic-island-config-v1";
export const BROWSER_CONFIG_EVENT = "dynamic-island-config-updated";

function readBrowserConfig(): AppConfig {
  try {
    const raw = window.localStorage.getItem(BROWSER_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      modules: {
        ...DEFAULT_CONFIG.modules,
        ...(parsed.modules ?? {}),
      },
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function writeBrowserConfig(next: AppConfig): AppConfig {
  try {
    window.localStorage.setItem(BROWSER_CONFIG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  window.dispatchEvent(
    new CustomEvent<AppConfig>(BROWSER_CONFIG_EVENT, { detail: next })
  );
  return next;
}

export const tauriApi = {
  getConfig: () =>
    isTauri()
      ? safeInvoke<AppConfig>("get_config", undefined, DEFAULT_CONFIG)
      : Promise.resolve(readBrowserConfig()),
  saveConfig: (next: AppConfig) =>
    isTauri()
      ? safeInvoke<AppConfig>("save_config", { next }, next)
      : Promise.resolve(writeBrowserConfig(next)),
  getMonitors: () =>
    safeInvoke<MonitorInfo[]>("get_monitors", undefined, [
      {
        index: 0,
        name: "Display 1 (Primary)",
        width: 2560,
        height: 1440,
        x: 0,
        y: 0,
        scaleFactor: 1.25,
        isPrimary: true,
      },
    ]),
  selectMonitor: (monitorIndex: number) =>
    safeInvoke<void>("select_monitor", { monitorIndex }),
  setIslandVisible: (visible: boolean) =>
    safeInvoke<void>("set_island_visible", { visible }),
  updateHitRect: (rect: HitRect) =>
    safeInvoke<void>("update_hit_rect", { rect }),
  setExpandedState: (expanded: boolean) =>
    safeInvoke<void>("set_expanded_state", { expanded }),
  mediaCommand: (
    cmd:
      | { action: "play_pause" }
      | { action: "next" }
      | { action: "previous" }
      | { action: "seek"; seconds: number }
  ) => safeInvoke<void>("media_command", { cmd }),
  getSystemStatus: () =>
    safeInvoke<SystemStatus>("get_system_status", undefined, {
      volume: 0.68,
      muted: false,
      micMuted: false,
      batteryPercent: 84,
      isCharging: true,
      acConnected: true,
    }),
  setVolume: (level: number) => safeInvoke<void>("set_volume", { level }),
  toggleMute: () => safeInvoke<boolean>("toggle_mute", undefined, false),
  toggleMicMute: () => safeInvoke<boolean>("toggle_mic_mute", undefined, false),
  openShelfItem: (path: string, reveal = false) =>
    safeInvoke<void>("open_shelf_item", { path, reveal }),
  getNotificationsStatus: () =>
    safeInvoke<NotificationAccessState>("get_notifications_status", undefined, {
      status: "unavailable",
      detail: "Browser preview mode — use demo triggers to preview toast morphs.",
    }),
  requestNotificationsAccess: () =>
    safeInvoke<NotificationAccessState>(
      "request_notifications_access",
      undefined,
      {
        status: "unavailable",
        detail: "Available inside the Windows desktop app.",
      }
    ),
  openSettingsWindow: () => safeInvoke<void>("open_settings_window"),
};
