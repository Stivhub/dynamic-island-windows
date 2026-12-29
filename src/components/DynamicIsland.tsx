import { useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useClickThrough } from "../hooks/useClickThrough";
import { CONTENT_FADE, ISLAND_SPRING } from "../lib/springs";
import type {
  AppConfig,
  ExpandedTab,
  HudEventPayload,
  IslandMode,
  MediaPayload,
  NotificationAccessState,
  NotificationPayload,
  ShelfItem,
  TimerMode,
  TimerState,
} from "../types";
import { CompactSplit } from "./CompactSplit";
import { ExpandedContent } from "./ExpandedContent";
import { IdleContent } from "./IdleContent";
import { NotificationBanner } from "./NotificationBanner";
import { SystemHudPopup } from "./SystemHudPopup";

interface DynamicIslandProps {
  config: AppConfig;
  mode: IslandMode;
  hiddenByFullscreen: boolean;
  islandVisible: boolean;
  hovered: boolean;
  setHovered: (v: boolean) => void;
  onToggleExpand: () => void;
  pinned: boolean;
  onTogglePin: () => void;
  onOpenSettings: () => void;
  activeTab: ExpandedTab;
  onSelectTab: (tab: ExpandedTab) => void;
  media: MediaPayload;
  accentColor: string;
  hasCompactMedia: boolean;
  hasCompactTimer: boolean;
  hasCompactShelf: boolean;
  hudEvent: HudEventPayload | null;
  activeNotif: NotificationPayload | null;
  notifications: NotificationPayload[];
  notifStatus: NotificationAccessState;
  onClearNotifications: () => void;
  timer: TimerState;
  onTimerStartPause: () => void;
  onTimerReset: () => void;
  onTimerSelectMode: (mode: TimerMode) => void;
  onTimerSetDuration: (seconds: number, mode?: TimerMode, autoStart?: boolean) => void;
  shelfItems: ShelfItem[];
  isDraggingFile: boolean;
  onDragEnterChange: (v: boolean) => void;
  onAddFiles: (files: FileList | File[]) => void;
  onOpenShelfItem: (item: ShelfItem, reveal?: boolean) => void;
  onRemoveShelfItem: (id: string) => void;
  onClearShelf: () => void;
  onMediaAction: (
    cmd:
      | { action: "play_pause" }
      | { action: "next" }
      | { action: "previous" }
      | { action: "seek"; seconds: number }
  ) => void;
  onLoadDemoTrack: () => void;
}

interface Dimensions {
  width: number;
  height: number;
  radius: number;
}

export function DynamicIsland({
  config,
  mode,
  hiddenByFullscreen,
  islandVisible,
  hovered,
  setHovered,
  onToggleExpand,
  pinned,
  onTogglePin,
  onOpenSettings,
  activeTab,
  onSelectTab,
  media,
  accentColor,
  hasCompactMedia,
  hasCompactTimer,
  hasCompactShelf,
  hudEvent,
  activeNotif,
  notifications,
  notifStatus,
  onClearNotifications,
  timer,
  onTimerStartPause,
  onTimerReset,
  onTimerSelectMode,
  onTimerSetDuration,
  shelfItems,
  isDraggingFile,
  onDragEnterChange,
  onAddFiles,
  onOpenShelfItem,
  onRemoveShelfItem,
  onClearShelf,
  onMediaAction,
  onLoadDemoTrack,
}: DynamicIslandProps) {
  const pillRef = useRef<HTMLDivElement>(null);
  const isNotch = config.style === "notch";
  const isGlass = (config.theme ?? "glass") === "glass";

  const dims: Dimensions = useMemo(() => {
    switch (mode) {
      case "expanded":
        return {
          width: 408,
          height: activeTab === "media" && media.available ? 196 : 182,
          radius: 34,
        };
      case "hud":
        return { width: 258, height: 50, radius: 25 };
      case "notification":
        return { width: 320, height: 60, radius: 28 };
      case "compact":
        if (hasCompactMedia && hasCompactTimer) {
          return { width: 266, height: 38, radius: 19 };
        }
        if (hasCompactMedia) {
          return { width: 222, height: 38, radius: 19 };
        }
        if (hasCompactTimer) {
          return { width: 174, height: 36, radius: 18 };
        }
        return { width: 146, height: 36, radius: 18 };
      case "idle":
      default:
        return {
          width: hovered ? 142 : 124,
          height: isNotch ? 32 : 34,
          radius: 17,
        };
    }
  }, [
    mode,
    activeTab,
    media.available,
    hasCompactMedia,
    hasCompactTimer,
    hovered,
    isNotch,
  ]);

  const topOffset = isNotch ? 0 : config.topOffset;
  const hidden = hiddenByFullscreen || !islandVisible;

  useClickThrough(
    pillRef,
    dims.radius,
    mode === "expanded",
    `${mode}-${dims.width}-${dims.height}-${topOffset}-${isNotch}-${hidden}`
  );

  const borderRadius = isNotch
    ? `0px 0px ${dims.radius}px ${dims.radius}px`
    : `${dims.radius}px`;

  return (
    <div
      className="pointer-events-none flex w-full justify-center"
      style={{ paddingTop: topOffset }}
    >
      <motion.div
        initial={false}
        animate={{
          y: hidden ? -(dims.height + topOffset + 24) : 0,
          opacity: hidden ? 0 : 1,
        }}
        transition={{
          type: "spring",
          stiffness: 380,
          damping: 32,
          mass: 0.85,
        }}
        className="relative flex items-start"
      >
        {/* Concave left bezel ear for Top-Edge Notch mode */}
        {isNotch && (
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            className="pointer-events-none -mr-[1px] shrink-0"
            style={{
              fill: isGlass ? "rgba(28, 32, 44, 0.72)" : "#000000",
            }}
            aria-hidden="true"
          >
            <path d="M0 0 H12 V12 C12 5.373 6.627 0 0 0 Z" />
          </svg>
        )}

        {/* Main morphing Dynamic Island (Liquid Glass or Obsidian Black) */}
        <motion.div
          ref={pillRef}
          className={`pointer-events-auto relative overflow-hidden text-white ${
            isGlass
              ? isNotch
                ? "island-glass-notch"
                : "island-glass"
              : isNotch
              ? "bg-black island-gloss shadow-island-notch"
              : "bg-black island-gloss shadow-island"
          }`}
          animate={{
            width: dims.width,
            height: dims.height,
            borderRadius,
          }}
          transition={ISLAND_SPRING}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onClick={(e) => {
            if (mode !== "expanded" && (e.target as HTMLElement).closest("button") === null) {
              onToggleExpand();
            }
          }}
          onDragOver={(e) => {
            if (!config.modules.shelf) return;
            e.preventDefault();
            onDragEnterChange(true);
            onSelectTab("shelf");
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              onDragEnterChange(false);
            }
          }}
          onDrop={(e) => {
            if (!config.modules.shelf) return;
            e.preventDefault();
            onDragEnterChange(false);
            if (e.dataTransfer.files?.length) {
              onAddFiles(e.dataTransfer.files);
            }
          }}
          style={{
            cursor: mode === "expanded" ? "default" : "pointer",
            borderLeft: isGlass
              ? "1px solid rgba(255,255,255,0.18)"
              : isNotch
              ? "1px solid rgba(255,255,255,0.06)"
              : "1px solid rgba(255,255,255,0.085)",
            borderRight: isGlass
              ? "1px solid rgba(255,255,255,0.18)"
              : isNotch
              ? "1px solid rgba(255,255,255,0.06)"
              : "1px solid rgba(255,255,255,0.085)",
            borderBottom: isGlass
              ? "1px solid rgba(255,255,255,0.16)"
              : isNotch
              ? "1px solid rgba(255,255,255,0.06)"
              : "1px solid rgba(255,255,255,0.085)",
            borderTop: isNotch
              ? "none"
              : isGlass
              ? "1px solid rgba(255,255,255,0.28)"
              : "1px solid rgba(255,255,255,0.085)",
          }}
        >
          {/* Delicate liquid-glass specular sheen along top edge */}
          {isGlass && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 top-0 h-[1px]"
              style={{
                background:
                  "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0) 100%)",
              }}
            />
          )}

          {/* Ambient soft internal rim glow during glass mode */}
          {isGlass && mode === "expanded" && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-10 left-1/2 h-24 w-72 -translate-x-1/2 rounded-full opacity-35 blur-3xl"
              style={{
                background:
                  "radial-gradient(circle, rgba(148,197,255,0.45) 0%, rgba(255,255,255,0.08) 55%, transparent 100%)",
              }}
            />
          )}
          {/* Ambient glow pulse during active HUD or file drag */}
          <AnimatePresence>
            {isDraggingFile && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-inset ring-sky-400/70"
              />
            )}
          </AnimatePresence>

          <motion.div
            key={mode}
            className="h-full w-full"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ ...CONTENT_FADE, duration: 0.16 }}
          >
            {mode === "idle" && (
              <IdleContent
                showClock={config.showClockInIdle}
                isNotch={isNotch}
              />
            )}

            {mode === "compact" && (
              <CompactSplit
                hasMedia={hasCompactMedia}
                hasTimer={hasCompactTimer}
                hasShelf={hasCompactShelf}
                media={media}
                accentColor={accentColor}
                timer={timer}
                shelfItems={shelfItems}
              />
            )}

            {mode === "hud" && hudEvent && (
              <SystemHudPopup event={hudEvent} />
            )}

            {mode === "notification" && activeNotif && (
              <NotificationBanner notification={activeNotif} />
            )}

            {mode === "expanded" && (
              <ExpandedContent
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                modules={config.modules}
                pinned={pinned}
                onTogglePin={onTogglePin}
                onOpenSettings={onOpenSettings}
                media={media}
                accentColor={accentColor}
                onMediaAction={onMediaAction}
                onLoadDemoTrack={onLoadDemoTrack}
                timer={timer}
                onTimerStartPause={onTimerStartPause}
                onTimerReset={onTimerReset}
                onTimerSelectMode={onTimerSelectMode}
                onTimerSetDuration={onTimerSetDuration}
                shelfItems={shelfItems}
                isDraggingFile={isDraggingFile}
                onAddFiles={onAddFiles}
                onOpenShelfItem={onOpenShelfItem}
                onRemoveShelfItem={onRemoveShelfItem}
                onClearShelf={onClearShelf}
                notifications={notifications}
                notifStatus={notifStatus}
                onClearNotifications={onClearNotifications}
              />
            )}
          </motion.div>
        </motion.div>

        {/* Concave right bezel ear for Top-Edge Notch mode */}
        {isNotch && (
          <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            className="pointer-events-none -ml-[1px] shrink-0"
            style={{
              fill: isGlass ? "rgba(28, 32, 44, 0.72)" : "#000000",
            }}
            aria-hidden="true"
          >
            <path d="M12 0 H0 V12 C0 5.373 5.373 0 12 0 Z" />
          </svg>
        )}
      </motion.div>
    </div>
  );
}
