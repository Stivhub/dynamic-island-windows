export type IslandStyle = "pill" | "notch";
export type IslandTheme = "glass" | "obsidian";

export interface ModuleToggles {
  media: boolean;
  hud: boolean;
  timer: boolean;
  shelf: boolean;
  notifications: boolean;
}

export interface AppConfig {
  style: IslandStyle;
  theme: IslandTheme;
  monitorIndex: number;
  topOffset: number;
  hoverDelayMs: number;
  fullscreenAutoHide: boolean;
  launchOnStartup: boolean;
  showClockInIdle: boolean;
  notificationsEnabled: boolean;
  modules: ModuleToggles;
}

export const DEFAULT_CONFIG: AppConfig = {
  style: "pill",
  theme: "glass",
  monitorIndex: 0,
  topOffset: 8,
  hoverDelayMs: 120,
  fullscreenAutoHide: true,
  launchOnStartup: false,
  showClockInIdle: true,
  notificationsEnabled: true,
  modules: {
    media: true,
    hud: true,
    timer: true,
    shelf: true,
    notifications: true,
  },
};

export interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  x: number;
  y: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface HitRect {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export interface MediaPayload {
  available: boolean;
  title: string;
  artist: string;
  album: string;
  sourceApp: string;
  isPlaying: boolean;
  positionSecs: number;
  durationSecs: number;
  thumbnail: string | null;
  updatedAtMs: number;
}

export type HudKind = "volume" | "mute" | "mic" | "battery";

export interface HudEventPayload {
  kind: HudKind;
  value: number; // 0..1
  muted: boolean;
  charging: boolean;
  label: string;
  timestampMs: number;
}

export interface SystemStatus {
  volume: number;
  muted: boolean;
  micMuted: boolean;
  batteryPercent: number | null;
  isCharging: boolean;
  acConnected: boolean;
}

export interface NotificationPayload {
  id: string;
  appName: string;
  title: string;
  body: string;
  timestampMs: number;
}

export interface NotificationAccessState {
  status: "granted" | "denied" | "unavailable";
  detail: string;
}

export interface ShelfItem {
  id: string;
  name: string;
  path: string;
  ext: string;
  addedAtMs: number;
  isMock?: boolean;
}

export type ExpandedTab = "media" | "timer" | "shelf" | "notifications";

export type IslandMode =
  | "idle"
  | "compact"
  | "hud"
  | "notification"
  | "expanded";

export type TimerMode = "countdown" | "focus" | "shortBreak" | "longBreak";

export interface TimerState {
  mode: TimerMode;
  totalSecs: number;
  remainingSecs: number;
  running: boolean;
  completedFlash: boolean;
  cycleCount: number;
}
