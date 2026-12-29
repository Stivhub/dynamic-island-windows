import { motion } from "framer-motion";
import {
  Bell,
  Disc3,
  Paperclip,
  Pin,
  PinOff,
  Settings,
  Timer,
} from "lucide-react";
import { CONTENT_FADE } from "../lib/springs";
import type {
  ExpandedTab,
  MediaPayload,
  ModuleToggles,
  NotificationAccessState,
  NotificationPayload,
  ShelfItem,
  TimerMode,
  TimerState,
} from "../types";
import { MediaView } from "./MediaView";
import { NotificationsView } from "./NotificationsView";
import { ShelfView } from "./ShelfView";
import { TimerView } from "./TimerView";

interface ExpandedContentProps {
  activeTab: ExpandedTab;
  onSelectTab: (tab: ExpandedTab) => void;
  modules: ModuleToggles;
  pinned: boolean;
  onTogglePin: () => void;
  onOpenSettings: () => void;
  media: MediaPayload;
  accentColor: string;
  onMediaAction: (
    cmd:
      | { action: "play_pause" }
      | { action: "next" }
      | { action: "previous" }
      | { action: "seek"; seconds: number }
  ) => void;
  onLoadDemoTrack: () => void;
  timer: TimerState;
  onTimerStartPause: () => void;
  onTimerReset: () => void;
  onTimerSelectMode: (mode: TimerMode) => void;
  onTimerSetDuration: (seconds: number, mode?: TimerMode, autoStart?: boolean) => void;
  shelfItems: ShelfItem[];
  isDraggingFile: boolean;
  onAddFiles: (files: FileList | File[]) => void;
  onOpenShelfItem: (item: ShelfItem, reveal?: boolean) => void;
  onRemoveShelfItem: (id: string) => void;
  onClearShelf: () => void;
  notifications: NotificationPayload[];
  notifStatus: NotificationAccessState;
  onClearNotifications: () => void;
}

const ALL_TABS: { id: ExpandedTab; label: string; icon: typeof Disc3 }[] = [
  { id: "media", label: "Media", icon: Disc3 },
  { id: "timer", label: "Timer", icon: Timer },
  { id: "shelf", label: "Shelf", icon: Paperclip },
  { id: "notifications", label: "Alerts", icon: Bell },
];

export function ExpandedContent({
  activeTab,
  onSelectTab,
  modules,
  pinned,
  onTogglePin,
  onOpenSettings,
  media,
  accentColor,
  onMediaAction,
  onLoadDemoTrack,
  timer,
  onTimerStartPause,
  onTimerReset,
  onTimerSelectMode,
  onTimerSetDuration,
  shelfItems,
  isDraggingFile,
  onAddFiles,
  onOpenShelfItem,
  onRemoveShelfItem,
  onClearShelf,
  notifications,
  notifStatus,
  onClearNotifications,
}: ExpandedContentProps) {
  const visibleTabs = ALL_TABS.filter((t) => modules[t.id]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Header bar with pill-tab selector, pin, and settings */}
      <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5 pb-1.5">
        <div className="flex items-center gap-0.5 rounded-full bg-white/[0.06] p-0.5">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const badge =
              tab.id === "shelf" && shelfItems.length > 0
                ? shelfItems.length
                : tab.id === "notifications" && notifications.length > 0
                ? notifications.length
                : 0;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active ? "text-white" : "text-white/50 hover:text-white/80"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="island-tab-pill"
                    className="absolute inset-0 rounded-full bg-white/[0.15]"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                  />
                )}
                <Icon className="relative z-10 h-3 w-3" />
                <span className="relative z-10">{tab.label}</span>
                {badge > 0 && (
                  <span className="relative z-10 rounded-full bg-white/20 px-1 text-[9px] font-semibold tabular-nums leading-[14px]">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onTogglePin}
            className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
              pinned
                ? "bg-white/20 text-white"
                : "text-white/45 hover:bg-white/[0.08] hover:text-white/85"
            }`}
            title={pinned ? "Unpin expanded card" : "Keep expanded"}
            aria-label={pinned ? "Unpin" : "Pin"}
          >
            {pinned ? (
              <Pin className="h-3 w-3 fill-current" />
            ) : (
              <PinOff className="h-3 w-3" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex h-6 w-6 items-center justify-center rounded-full text-white/45 transition hover:bg-white/[0.08] hover:text-white/85"
            title="Settings"
            aria-label="Open Settings"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Animated tab body */}
      <div className="relative flex-1 min-h-0">
        <motion.div
          key={activeTab}
          className="h-full w-full"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={CONTENT_FADE}
        >
          {activeTab === "media" && (
            <MediaView
              media={media}
              accentColor={accentColor}
              onAction={onMediaAction}
              onLoadDemoTrack={onLoadDemoTrack}
            />
          )}
          {activeTab === "timer" && (
            <TimerView
              timer={timer}
              onStartPause={onTimerStartPause}
              onReset={onTimerReset}
              onSelectMode={onTimerSelectMode}
              onSetDuration={onTimerSetDuration}
            />
          )}
          {activeTab === "shelf" && (
            <ShelfView
              items={shelfItems}
              isDraggingOver={isDraggingFile}
              onAddFiles={onAddFiles}
              onOpenItem={onOpenShelfItem}
              onRemoveItem={onRemoveShelfItem}
              onClearAll={onClearShelf}
            />
          )}
          {activeTab === "notifications" && (
            <NotificationsView
              notifications={notifications}
              accessState={notifStatus}
              onClear={onClearNotifications}
              onOpenSettings={onOpenSettings}
            />
          )}
        </motion.div>
      </div>
    </div>
  );
}
