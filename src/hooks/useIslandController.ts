import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { extractAccentColor } from "../lib/color";
import {
  makeMockNotification,
  MOCK_HUD_EVENTS,
  MOCK_SHELF_ITEMS,
  MOCK_TRACKS,
} from "../lib/mockData";
import {
  BROWSER_CONFIG_EVENT,
  isTauri,
  safeListen,
  tauriApi,
} from "../lib/tauri";
import type {
  AppConfig,
  ExpandedTab,
  HudEventPayload,
  IslandMode,
  MediaPayload,
  NotificationAccessState,
  NotificationPayload,
  ShelfItem,
  SystemStatus,
} from "../types";
import { DEFAULT_CONFIG } from "../types";
import { useTimer } from "./useTimer";

const EMPTY_MEDIA: MediaPayload = {
  available: false,
  title: "",
  artist: "",
  album: "",
  sourceApp: "",
  isPlaying: false,
  positionSecs: 0,
  durationSecs: 0,
  thumbnail: null,
  updatedAtMs: Date.now(),
};

function fileNameFromPath(p: string): { name: string; ext: string } {
  const parts = p.split(/[\\/]/);
  const name = parts[parts.length - 1] || p;
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  return { name, ext };
}

export function useIslandController() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [media, setMedia] = useState<MediaPayload>(EMPTY_MEDIA);
  const [accentColor, setAccentColor] = useState<string>("#38bdf8");
  const [hudEvent, setHudEvent] = useState<HudEventPayload | null>(null);
  const [activeNotif, setActiveNotif] = useState<NotificationPayload | null>(null);
  const [notifications, setNotifications] = useState<NotificationPayload[]>([]);
  const [notifStatus, setNotifStatus] = useState<NotificationAccessState>({
    status: "unavailable",
    detail: "Checking notification access…",
  });
  const [shelfItems, setShelfItems] = useState<ShelfItem[]>([]);
  const [systemStatus, setSystemStatus] = useState<SystemStatus>({
    volume: 0.65,
    muted: false,
    micMuted: false,
    batteryPercent: 84,
    isCharging: true,
    acConnected: true,
  });

  const [hovered, setHovered] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [activeTab, setActiveTab] = useState<ExpandedTab>("media");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [islandVisible, setIslandVisible] = useState(true);
  const [mockTrackIdx, setMockTrackIdx] = useState(0);
  const [usingMockMedia, setUsingMockMedia] = useState(false);

  const hudTimeoutRef = useRef<number | null>(null);
  const notifTimeoutRef = useRef<number | null>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);

  const timerHook = useTimer((mode) => {
    setActiveNotif({
      id: `timer-done-${Date.now()}`,
      appName: mode === "focus" ? "Pomodoro" : "Timer",
      title: mode === "focus" ? "Focus session complete" : "Time's up!",
      body: mode === "focus" ? "Take a short break to recharge." : "Tap to reset or start again.",
      timestampMs: Date.now(),
    });
    if (notifTimeoutRef.current) window.clearTimeout(notifTimeoutRef.current);
    notifTimeoutRef.current = window.setTimeout(() => setActiveNotif(null), 4000);
  });

  const triggerHud = useCallback((evt: HudEventPayload) => {
    if (hudTimeoutRef.current) window.clearTimeout(hudTimeoutRef.current);
    setHudEvent(evt);
    hudTimeoutRef.current = window.setTimeout(() => {
      setHudEvent(null);
    }, 2200);
  }, []);

  const triggerNotification = useCallback((evt: NotificationPayload) => {
    setNotifications((prev) => [evt, ...prev].slice(0, 12));
    if (notifTimeoutRef.current) window.clearTimeout(notifTimeoutRef.current);
    setActiveNotif(evt);
    notifTimeoutRef.current = window.setTimeout(() => {
      setActiveNotif(null);
    }, 3600);
  }, []);

  // Load initial config, status & notification permission state.
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [cfg, sys, ns] = await Promise.all([
        tauriApi.getConfig(),
        tauriApi.getSystemStatus(),
        tauriApi.getNotificationsStatus(),
      ]);
      if (!mounted) return;
      setConfig(cfg);
      setSystemStatus(sys);
      setNotifStatus(ns);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Sync Settings changes live inside browser preview mode.
  useEffect(() => {
    if (isTauri()) return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<AppConfig>).detail;
      if (detail) setConfig(detail);
    };
    window.addEventListener(BROWSER_CONFIG_EVENT, handler);
    return () => window.removeEventListener(BROWSER_CONFIG_EVENT, handler);
  }, []);

  // Subscribe to native Tauri events.
  useEffect(() => {
    if (!isTauri()) return;
    let active = true;
    const unlisteners: Array<() => void> = [];

    const bind = async () => {
      const u1 = await safeListen<AppConfig>("config-updated", (cfg) => {
        if (active) setConfig(cfg);
      });
      const u2 = await safeListen<MediaPayload>("media-update", (payload) => {
        if (!active) return;
        if (payload.available) {
          setUsingMockMedia(false);
        }
        setMedia(payload);
      });
      const u3 = await safeListen<HudEventPayload>("hud-event", (evt) => {
        if (!active) return;
        setSystemStatus((prev) => {
          if (evt.kind === "volume") return { ...prev, volume: evt.value, muted: evt.muted };
          if (evt.kind === "mute") return { ...prev, muted: evt.muted };
          if (evt.kind === "mic") return { ...prev, micMuted: evt.muted };
          if (evt.kind === "battery") {
            return {
              ...prev,
              batteryPercent: Math.round(evt.value * 100),
              isCharging: evt.charging,
            };
          }
          return prev;
        });
        setConfig((cfg) => {
          if (cfg.modules.hud) triggerHud(evt);
          return cfg;
        });
      });
      const u4 = await safeListen<NotificationPayload>(
        "notification-received",
        (notif) => {
          if (!active) return;
          setConfig((cfg) => {
            if (cfg.modules.notifications && cfg.notificationsEnabled) {
              triggerNotification(notif);
            }
            return cfg;
          });
        }
      );
      const u5 = await safeListen<NotificationAccessState>(
        "notifications-status",
        (st) => {
          if (active) setNotifStatus(st);
        }
      );
      const u6 = await safeListen<boolean>("fullscreen-changed", (fs) => {
        if (active) {
          setIsFullscreen(fs);
          if (fs) {
            setExpanded(false);
            setHovered(false);
          }
        }
      });
      const u7 = await safeListen<boolean>("island-visibility", (vis) => {
        if (active) setIslandVisible(vis);
      });
      const u8 = await safeListen<boolean>("island-hover", (isHover) => {
        if (!active) return;
        if (isHover) {
          if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
          setHovered(true);
        } else {
          if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
          setHovered(false);
        }
      });

      unlisteners.push(u1, u2, u3, u4, u5, u6, u7, u8);
    };

    void bind();

    return () => {
      active = false;
      unlisteners.forEach((u) => u());
    };
  }, [triggerHud, triggerNotification]);

  // Native Tauri drag-and-drop file shelf support.
  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;

    (async () => {
      const { getCurrentWebview } = await import("@tauri-apps/api/webview");
      unlisten = await getCurrentWebview().onDragDropEvent((event) => {
        if (!config.modules.shelf) return;
        if (event.payload.type === "enter" || event.payload.type === "over") {
          setIsDraggingFile(true);
          setExpanded(true);
          setActiveTab("shelf");
        } else if (event.payload.type === "drop") {
          setIsDraggingFile(false);
          const droppedPaths = event.payload.paths ?? [];
          if (droppedPaths.length > 0) {
            setShelfItems((prev) => {
              const additions: ShelfItem[] = droppedPaths
                .filter((p) => !prev.some((existing) => existing.path === p))
                .map((p) => {
                  const { name, ext } = fileNameFromPath(p);
                  return {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    name,
                    path: p,
                    ext,
                    addedAtMs: Date.now(),
                  };
                });
              return [...additions, ...prev].slice(0, 12);
            });
            setActiveTab("shelf");
            setExpanded(true);
          }
        } else {
          setIsDraggingFile(false);
        }
      });
    })();

    return () => unlisten?.();
  }, [config.modules.shelf]);

  // Expand on hover (with configurable hoverDelayMs) and auto-collapse when pointer leaves.
  useEffect(() => {
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);

    if (hovered) {
      hoverTimerRef.current = window.setTimeout(() => {
        setExpanded(true);
      }, config.hoverDelayMs);
    } else if (!pinned && !isDraggingFile) {
      leaveTimerRef.current = window.setTimeout(() => {
        setExpanded(false);
      }, 240);
    }

    return () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    };
  }, [hovered, pinned, isDraggingFile, config.hoverDelayMs]);

  // Smooth local progress interpolation when media is playing.
  useEffect(() => {
    if (!media.available || !media.isPlaying) return;
    const id = window.setInterval(() => {
      setMedia((prev) => {
        if (!prev.available || !prev.isPlaying) return prev;
        const nextPos = prev.positionSecs + 0.5;
        if (prev.durationSecs > 0 && nextPos >= prev.durationSecs) {
          return { ...prev, positionSecs: prev.durationSecs };
        }
        return { ...prev, positionSecs: nextPos };
      });
    }, 500);
    return () => window.clearInterval(id);
  }, [media.available, media.isPlaying]);

  // Color-match accent color from album art.
  useEffect(() => {
    let alive = true;
    void extractAccentColor(media.thumbnail, "#5eead4").then((color) => {
      if (alive) setAccentColor(color);
    });
    return () => {
      alive = false;
    };
  }, [media.thumbnail]);

  // Ensure active tab is enabled if user toggles a module off in Settings.
  useEffect(() => {
    const enabled: ExpandedTab[] = [];
    if (config.modules.media) enabled.push("media");
    if (config.modules.timer) enabled.push("timer");
    if (config.modules.shelf) enabled.push("shelf");
    if (config.modules.notifications) enabled.push("notifications");
    if (enabled.length > 0 && !enabled.includes(activeTab)) {
      setActiveTab(enabled[0]);
    }
  }, [config.modules, activeTab]);

  // Derive the active Island mode from state priorities.
  const hasCompactMedia = config.modules.media && media.available;
  const hasCompactTimer = config.modules.timer && timerHook.isActive;
  const hasCompactShelf = config.modules.shelf && shelfItems.length > 0;
  const hasCompactActivity = hasCompactMedia || hasCompactTimer || hasCompactShelf;

  const mode: IslandMode = useMemo(() => {
    if (expanded || pinned || isDraggingFile) return "expanded";
    if (hudEvent && config.modules.hud) return "hud";
    if (activeNotif && config.modules.notifications) return "notification";
    if (hasCompactActivity) return "compact";
    return "idle";
  }, [
    expanded,
    pinned,
    isDraggingFile,
    hudEvent,
    activeNotif,
    hasCompactActivity,
    config.modules.hud,
    config.modules.notifications,
  ]);

  // Pick sensible default tab whenever island opens from idle/compact/toast.
  const openTabSmart = useCallback(() => {
    if (mode === "notification" && config.modules.notifications) {
      setActiveTab("notifications");
    } else if (media.available && config.modules.media) {
      setActiveTab("media");
    } else if (timerHook.isActive && config.modules.timer) {
      setActiveTab("timer");
    } else if (shelfItems.length > 0 && config.modules.shelf) {
      setActiveTab("shelf");
    }
  }, [mode, media.available, timerHook.isActive, shelfItems.length, config.modules]);

  const handleToggleExpand = useCallback(() => {
    setExpanded((prev) => {
      if (!prev) openTabSmart();
      return !prev;
    });
  }, [openTabSmart]);

  const closeExpanded = useCallback(() => {
    setHovered(false);
    if (!pinned) {
      setExpanded(false);
    }
  }, [pinned]);

  const handleMediaAction = useCallback(
    (
      action:
        | { action: "play_pause" }
        | { action: "next" }
        | { action: "previous" }
        | { action: "seek"; seconds: number }
    ) => {
      if (usingMockMedia || !isTauri()) {
        if (action.action === "play_pause") {
          setMedia((prev) =>
            prev.available ? { ...prev, isPlaying: !prev.isPlaying } : MOCK_TRACKS[mockTrackIdx]
          );
        } else if (action.action === "next") {
          const idx = (mockTrackIdx + 1) % MOCK_TRACKS.length;
          setMockTrackIdx(idx);
          setMedia({ ...MOCK_TRACKS[idx], updatedAtMs: Date.now() });
        } else if (action.action === "previous") {
          const idx = (mockTrackIdx - 1 + MOCK_TRACKS.length) % MOCK_TRACKS.length;
          setMockTrackIdx(idx);
          setMedia({ ...MOCK_TRACKS[idx], updatedAtMs: Date.now() });
        } else if (action.action === "seek") {
          setMedia((prev) => ({ ...prev, positionSecs: action.seconds }));
        }
        return;
      }
      if (action.action === "play_pause") {
        setMedia((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
      } else if (action.action === "seek") {
        setMedia((prev) => ({ ...prev, positionSecs: action.seconds }));
      }
      void tauriApi.mediaCommand(action);
    },
    [usingMockMedia, mockTrackIdx]
  );

  const handleAddFilesFromBrowser = useCallback((files: FileList | File[]) => {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    setShelfItems((prev) => {
      const additions: ShelfItem[] = arr.map((f) => {
        const dot = f.name.lastIndexOf(".");
        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: f.name,
          path: (f as File & { path?: string }).path || f.name,
          ext: dot > 0 ? f.name.slice(dot + 1).toLowerCase() : "",
          addedAtMs: Date.now(),
          isMock: !isTauri(),
        };
      });
      return [...additions, ...prev].slice(0, 12);
    });
    setActiveTab("shelf");
    setExpanded(true);
  }, []);

  const handleRemoveShelfItem = useCallback((id: string) => {
    setShelfItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleClearShelf = useCallback(() => setShelfItems([]), []);

  const handleOpenShelfItem = useCallback((item: ShelfItem, reveal = false) => {
    if (item.isMock || !isTauri()) return;
    void tauriApi.openShelfItem(item.path, reveal);
  }, []);

  const updateConfig = useCallback(async (patch: Partial<AppConfig>) => {
    setConfig((prev) => {
      const next: AppConfig = {
        ...prev,
        ...patch,
        modules: patch.modules ? { ...prev.modules, ...patch.modules } : prev.modules,
      };
      void tauriApi.saveConfig(next);
      return next;
    });
  }, []);

  // Preview/demo helpers so every state can be tested immediately.
  const preview = useMemo(
    () => ({
      toggleMockMedia: () => {
        if (media.available && usingMockMedia) {
          setUsingMockMedia(false);
          setMedia(EMPTY_MEDIA);
        } else {
          setUsingMockMedia(true);
          setActiveTab("media");
          setMedia({ ...MOCK_TRACKS[mockTrackIdx], updatedAtMs: Date.now() });
        }
      },
      triggerHudKind: (kind: "volume" | "mute" | "mic" | "battery") => {
        // Collapse unpinned expanded card so the temporary HUD morph is immediately visible.
        if (!pinned) {
          setExpanded(false);
          setHovered(false);
        }
        triggerHud(MOCK_HUD_EVENTS[kind]());
      },
      triggerNotification: () => {
        if (!pinned) {
          setExpanded(false);
          setHovered(false);
        }
        triggerNotification(makeMockNotification());
      },
      startDemoTimer: () => {
        timerHook.setDuration(45, "countdown", true);
        if (expanded || pinned) {
          setActiveTab("timer");
        }
      },
      loadMockShelf: () => {
        setShelfItems(MOCK_SHELF_ITEMS);
        setActiveTab("shelf");
        setExpanded(true);
      },
      toggleFullscreenSim: () => {
        setIsFullscreen((v) => !v);
      },
    }),
    [media.available, usingMockMedia, mockTrackIdx, pinned, expanded, timerHook, triggerHud, triggerNotification]
  );

  const shouldHideForFullscreen = isFullscreen && config.fullscreenAutoHide;

  return {
    config,
    updateConfig,
    media,
    accentColor,
    hudEvent,
    activeNotif,
    notifications,
    notifStatus,
    shelfItems,
    systemStatus,
    mode,
    expanded,
    setExpanded,
    closeExpanded,
    pinned,
    setPinned,
    hovered,
    setHovered,
    activeTab,
    setActiveTab,
    isDraggingFile,
    setIsDraggingFile,
    isFullscreen,
    shouldHideForFullscreen,
    islandVisible,
    hasCompactMedia,
    hasCompactTimer,
    hasCompactShelf,
    timerHook,
    handleToggleExpand,
    handleMediaAction,
    handleAddFilesFromBrowser,
    handleRemoveShelfItem,
    handleClearShelf,
    handleOpenShelfItem,
    clearNotifications: () => setNotifications([]),
    preview,
  };
}
