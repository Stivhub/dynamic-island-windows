import {
  BatteryCharging,
  Bell,
  Disc3,
  Maximize2,
  MicOff,
  Paperclip,
  Settings,
  Timer,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { IslandStyle } from "../types";

interface PreviewToolbarProps {
  styleMode: IslandStyle;
  themeMode: "glass" | "obsidian";
  mediaActive: boolean;
  timerActive: boolean;
  onToggleStyle: () => void;
  onToggleTheme: () => void;
  onToggleMedia: () => void;
  onTriggerHud: (kind: "volume" | "mute" | "mic" | "battery") => void;
  onTriggerNotification: () => void;
  onStartDemoTimer: () => void;
  onLoadMockShelf: () => void;
  onToggleFullscreen: () => void;
  onOpenSettings: () => void;
  isFullscreen: boolean;
}

export function PreviewToolbar({
  styleMode,
  themeMode,
  mediaActive,
  timerActive,
  onToggleStyle,
  onToggleTheme,
  onToggleMedia,
  onTriggerHud,
  onTriggerNotification,
  onStartDemoTimer,
  onLoadMockShelf,
  onToggleFullscreen,
  onOpenSettings,
  isFullscreen,
}: PreviewToolbarProps) {
  const btn =
    "flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1.5 text-[11.5px] font-medium text-white/90 ring-1 ring-white/15 backdrop-blur-xl transition hover:bg-white/[0.15] hover:text-white active:scale-95";

  return (
    <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-[#10131c]/55 p-2 ring-1 ring-white/15 backdrop-blur-2xl shadow-[0_12px_40px_-8px_rgba(0,0,0,0.6)] max-w-[92vw]">
      <button type="button" onClick={onToggleStyle} className={btn}>
        {styleMode === "pill" ? "Pill" : "Notch"}
      </button>
      <button type="button" onClick={onToggleTheme} className={btn}>
        {themeMode === "glass" ? "Glass" : "Obsidian"}
      </button>
      <button
        type="button"
        onClick={onToggleMedia}
        className={`${btn} ${mediaActive ? "ring-emerald-400/60 text-emerald-200" : ""}`}
      >
        <Disc3 className="h-3.5 w-3.5 text-emerald-400" />
        Media
      </button>
      <button type="button" onClick={() => onTriggerHud("volume")} className={btn}>
        <Volume2 className="h-3.5 w-3.5 text-white" />
        Volume
      </button>
      <button type="button" onClick={() => onTriggerHud("mute")} className={btn}>
        <VolumeX className="h-3.5 w-3.5 text-rose-400" />
        Mute
      </button>
      <button type="button" onClick={() => onTriggerHud("mic")} className={btn}>
        <MicOff className="h-3.5 w-3.5 text-rose-300" />
        Mic
      </button>
      <button type="button" onClick={() => onTriggerHud("battery")} className={btn}>
        <BatteryCharging className="h-3.5 w-3.5 text-emerald-300" />
        Battery
      </button>
      <button
        type="button"
        onClick={onStartDemoTimer}
        className={`${btn} ${timerActive ? "ring-amber-400/60 text-amber-200" : ""}`}
      >
        <Timer className="h-3.5 w-3.5 text-amber-300" />
        Timer
      </button>
      <button type="button" onClick={onLoadMockShelf} className={btn}>
        <Paperclip className="h-3.5 w-3.5 text-sky-300" />
        Shelf
      </button>
      <button type="button" onClick={onTriggerNotification} className={btn}>
        <Bell className="h-3.5 w-3.5 text-sky-400" />
        Toast
      </button>
      <button
        type="button"
        onClick={onToggleFullscreen}
        className={`${btn} ${isFullscreen ? "ring-amber-400/60 text-amber-200" : ""}`}
      >
        <Maximize2 className="h-3.5 w-3.5" />
        {isFullscreen ? "Exit FS Hide" : "FS Hide"}
      </button>
      <button type="button" onClick={onOpenSettings} className={btn}>
        <Settings className="h-3.5 w-3.5" />
        Settings
      </button>
    </div>
  );
}
