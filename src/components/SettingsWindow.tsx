import { useEffect, useState } from "react";
import {
  Bell,
  Check,
  Monitor,
  Power,
  ShieldCheck,
  Sliders,
  Sparkles,
  X,
} from "lucide-react";
import { isTauri, safeListen, tauriApi } from "../lib/tauri";
import type {
  AppConfig,
  ModuleToggles,
  MonitorInfo,
  NotificationAccessState,
} from "../types";
import { DEFAULT_CONFIG } from "../types";

interface SettingsWindowProps {
  onClose?: () => void;
  embedded?: boolean;
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 py-2 text-left"
    >
      <div>
        <p className="text-[13px] font-medium text-white/90">{label}</p>
        {hint && <p className="text-[11px] text-white/45">{hint}</p>}
      </div>
      <span
        className={`relative inline-flex h-[22px] w-[38px] shrink-0 items-center rounded-full transition-colors ${
          checked ? "bg-emerald-500" : "bg-white/15"
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow transition-transform ${
            checked ? "translate-x-[18px]" : "translate-x-[2px]"
          }`}
        />
      </span>
    </button>
  );
}

export function SettingsWindow({ onClose, embedded }: SettingsWindowProps) {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [notifStatus, setNotifStatus] = useState<NotificationAccessState>({
    status: "unavailable",
    detail: "Checking notification access…",
  });
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [cfg, mons, ns] = await Promise.all([
        tauriApi.getConfig(),
        tauriApi.getMonitors(),
        tauriApi.getNotificationsStatus(),
      ]);
      if (!mounted) return;
      setConfig(cfg);
      setMonitors(mons);
      setNotifStatus(ns);
    })();

    let unlisten: (() => void) | undefined;
    void safeListen<NotificationAccessState>("notifications-status", (st) => {
      if (mounted) setNotifStatus(st);
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      mounted = false;
      unlisten?.();
    };
  }, []);

  const persist = async (next: AppConfig) => {
    setConfig(next);
    await tauriApi.saveConfig(next);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 1200);
  };

  const setModule = (key: keyof ModuleToggles, value: boolean) => {
    void persist({
      ...config,
      notificationsEnabled:
        key === "notifications" ? value : config.notificationsEnabled,
      modules: { ...config.modules, [key]: value },
    });
  };

  const handleRequestNotif = async () => {
    const res = await tauriApi.requestNotificationsAccess();
    setNotifStatus(res);
  };

  return (
    <div
      className={`flex h-full w-full flex-col text-white ${
        embedded
          ? "rounded-3xl border border-white/15 bg-[#0e1118]/78 backdrop-blur-2xl shadow-[0_24px_64px_-16px_rgba(0,0,0,0.75)] overflow-hidden"
          : "bg-[#0c0c0f]"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.08]">
            <Sparkles className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-[15px] font-semibold tracking-[-0.01em]">
              Dynamic Island Settings
            </h1>
            <p className="text-[11px] text-white/45">
              {isTauri()
                ? "Changes save automatically to config.json"
                : "Browser preview · settings sync live & persist in localStorage"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {savedToast && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-300">
              <Check className="h-3 w-3" />
              Saved
            </span>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-white/60 hover:bg-white/[0.14] hover:text-white"
              aria-label="Close settings"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable settings content */}
      <div className="island-scroll flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Appearance */}
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
            <Sliders className="h-3 w-3" />
            Appearance & Motion
          </h2>

          <div className="rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.06] space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(["pill", "notch"] as const).map((style) => {
                const active = config.style === style;
                const previewGlass = (config.theme ?? "glass") === "glass";
                return (
                  <button
                    key={style}
                    type="button"
                    onClick={() => void persist({ ...config, style })}
                    className={`flex flex-col items-center gap-2 rounded-xl p-3 ring-1 transition ${
                      active
                        ? "bg-white/[0.12] ring-white/30"
                        : "bg-white/[0.02] ring-white/[0.06] hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex h-9 w-full items-start justify-center rounded-lg bg-gradient-to-br from-indigo-500/40 via-slate-700/60 to-cyan-500/30 pt-1">
                      <span
                        className={`h-3.5 w-14 ${
                          style === "pill" ? "mt-1 rounded-full" : "rounded-b-lg -mt-1"
                        } ${
                          previewGlass
                            ? "bg-white/20 backdrop-blur-md ring-1 ring-white/35"
                            : "bg-black"
                        }`}
                      />
                    </div>
                    <span className="text-[12px] font-medium capitalize">
                      {style === "pill" ? "Floating Pill" : "Top-Edge Notch"}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  {
                    id: "glass",
                    label: "Liquid Glass",
                    swatch:
                      "bg-gradient-to-b from-white/25 to-slate-900/50 backdrop-blur-md ring-1 ring-white/40",
                  },
                  {
                    id: "obsidian",
                    label: "Obsidian Black",
                    swatch: "bg-black ring-1 ring-white/15",
                  },
                ] as const
              ).map((t) => {
                const active = (config.theme ?? "glass") === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => void persist({ ...config, theme: t.id })}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 ring-1 transition ${
                      active
                        ? "bg-white/[0.12] ring-white/35 text-white"
                        : "bg-white/[0.02] ring-white/[0.06] text-white/65 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <span className={`h-3.5 w-6 rounded-full ${t.swatch}`} />
                    <span className="text-[11.5px] font-medium">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {config.style === "pill" && (
              <div>
                <div className="flex items-center justify-between text-[12px] mb-1">
                  <span className="text-white/80">Top Y-Offset</span>
                  <span className="text-white/50 tabular-nums">{config.topOffset}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={config.topOffset}
                  onChange={(e) =>
                    void persist({ ...config, topOffset: Number(e.target.value) })
                  }
                  className="island-slider w-full"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between text-[12px] mb-1">
                <span className="text-white/80">Hover Expand Delay</span>
                <span className="text-white/50 tabular-nums">{config.hoverDelayMs}ms</span>
              </div>
              <input
                type="range"
                min={0}
                max={500}
                step={20}
                value={config.hoverDelayMs}
                onChange={(e) =>
                  void persist({
                    ...config,
                    hoverDelayMs: Number(e.target.value),
                  })
                }
                className="island-slider w-full"
              />
            </div>

            <div className="border-t border-white/[0.06] pt-1">
              <Toggle
                checked={config.showClockInIdle}
                onChange={(v) => void persist({ ...config, showClockInIdle: v })}
                label="Show Clock When Idle"
                hint="Displays subtle 24h time inside the resting pill"
              />
            </div>
          </div>
        </section>

        {/* Display & Behavior */}
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
            <Monitor className="h-3 w-3" />
            Display & Startup
          </h2>

          <div className="rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.06] space-y-2">
            <div>
              <label className="text-[12px] font-medium text-white/80 block mb-1.5">
                Monitor
              </label>
              <select
                value={config.monitorIndex}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  void tauriApi.selectMonitor(idx);
                  void persist({ ...config, monitorIndex: idx });
                }}
                className="w-full rounded-xl bg-white/[0.07] px-3 py-2 text-[12.5px] text-white outline-none ring-1 ring-white/[0.08] focus:ring-white/25"
              >
                {monitors.map((m) => (
                  <option key={m.index} value={m.index} className="bg-[#111]">
                    {m.name} — {m.width}×{m.height}
                  </option>
                ))}
              </select>
            </div>

            <div className="border-t border-white/[0.06] pt-1 divide-y divide-white/[0.05]">
              <Toggle
                checked={config.fullscreenAutoHide}
                onChange={(v) =>
                  void persist({ ...config, fullscreenAutoHide: v })
                }
                label="Auto-Hide in Fullscreen"
                hint="Slides out smoothly during fullscreen games & videos"
              />
              <Toggle
                checked={config.launchOnStartup}
                onChange={(v) => void persist({ ...config, launchOnStartup: v })}
                label="Launch on Windows Startup"
                hint="Registers current executable in HKCU Run"
              />
            </div>
          </div>
        </section>

        {/* Modules */}
        <section className="space-y-2.5">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
            <Power className="h-3 w-3" />
            Active Modules
          </h2>

          <div className="rounded-2xl bg-white/[0.04] px-3.5 py-1 ring-1 ring-white/[0.06] divide-y divide-white/[0.05]">
            <Toggle
              checked={config.modules.media}
              onChange={(v) => setModule("media", v)}
              label="Now Playing (SMTC)"
              hint="Spotify, Chrome, YouTube, Apple Music, VLC"
            />
            <Toggle
              checked={config.modules.hud}
              onChange={(v) => setModule("hud", v)}
              label="System HUD Popups"
              hint="Volume, mute, mic mute & battery/charging morphs"
            />
            <Toggle
              checked={config.modules.timer}
              onChange={(v) => setModule("timer", v)}
              label="Timer & Pomodoro"
              hint="Live countdown ring and compact split ticker"
            />
            <Toggle
              checked={config.modules.shelf}
              onChange={(v) => setModule("shelf", v)}
              label="Drag-and-Drop File Shelf"
              hint="Temporary file parking with one-click open"
            />
            <Toggle
              checked={config.modules.notifications}
              onChange={(v) => setModule("notifications", v)}
              label="Windows Notifications Preview"
              hint="Optional toast preview via UserNotificationListener"
            />
          </div>
        </section>

        {/* Notification Access Status */}
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">
            <Bell className="h-3 w-3" />
            Notifications Permission
          </h2>

          <div className="rounded-2xl bg-white/[0.04] p-3.5 ring-1 ring-white/[0.06] flex flex-col gap-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  notifStatus.status === "granted"
                    ? "text-emerald-400"
                    : "text-amber-300"
                }`}
              />
              <div>
                <p className="text-[12.5px] font-medium capitalize">
                  Status: {notifStatus.status}
                </p>
                <p className="text-[11px] text-white/50 leading-snug">
                  {notifStatus.detail}
                </p>
              </div>
            </div>

            {notifStatus.status !== "granted" && (
              <button
                type="button"
                onClick={handleRequestNotif}
                className="self-start rounded-full bg-white/[0.1] px-3 py-1 text-[11.5px] font-medium text-white hover:bg-white/[0.18] transition"
              >
                Request Notification Access
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
