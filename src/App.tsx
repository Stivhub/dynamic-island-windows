import { useState } from "react";
import { DynamicIsland } from "./components/DynamicIsland";
import { PreviewToolbar } from "./components/PreviewToolbar";
import { SettingsWindow } from "./components/SettingsWindow";
import { useIslandController } from "./hooks/useIslandController";
import { isTauri, tauriApi } from "./lib/tauri";

function IslandShell() {
  const ctrl = useIslandController();
  const [browserSettingsOpen, setBrowserSettingsOpen] = useState(false);
  const inBrowserPreview = !isTauri();

  const handleOpenSettings = () => {
    if (isTauri()) {
      void tauriApi.openSettingsWindow();
    } else {
      setBrowserSettingsOpen(true);
    }
  };

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden ${
        inBrowserPreview
          ? "bg-[radial-gradient(circle_at_30%_20%,#1e293b_0%,#0f172a_48%,#05070c_100%)]"
          : "bg-transparent"
      }`}
      onClick={(e) => {
        if (inBrowserPreview && e.target === e.currentTarget) {
          ctrl.closeExpanded();
        }
      }}
    >
      {/* Subtle aurora glow behind the glass island only in browser preview */}
      {inBrowserPreview && (
        <>
          <div
            className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[680px] -translate-x-1/2 rounded-full opacity-55 blur-[110px]"
            style={{
              background:
                "radial-gradient(ellipse at center, rgba(56,189,248,0.42) 0%, rgba(99,102,241,0.34) 45%, rgba(236,72,153,0.16) 78%, transparent 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            style={{
              backgroundImage:
                "radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
            }}
          />
        </>
      )}

      <DynamicIsland
        config={ctrl.config}
        mode={ctrl.mode}
        hiddenByFullscreen={ctrl.shouldHideForFullscreen}
        islandVisible={ctrl.islandVisible}
        hovered={ctrl.hovered}
        setHovered={ctrl.setHovered}
        onToggleExpand={ctrl.handleToggleExpand}
        pinned={ctrl.pinned}
        onTogglePin={() => ctrl.setPinned((p) => !p)}
        onOpenSettings={handleOpenSettings}
        activeTab={ctrl.activeTab}
        onSelectTab={ctrl.setActiveTab}
        media={ctrl.media}
        accentColor={ctrl.accentColor}
        hasCompactMedia={ctrl.hasCompactMedia}
        hasCompactTimer={ctrl.hasCompactTimer}
        hasCompactShelf={ctrl.hasCompactShelf}
        hudEvent={ctrl.hudEvent}
        activeNotif={ctrl.activeNotif}
        notifications={ctrl.notifications}
        notifStatus={ctrl.notifStatus}
        onClearNotifications={ctrl.clearNotifications}
        timer={ctrl.timerHook.timer}
        onTimerStartPause={ctrl.timerHook.startPause}
        onTimerReset={ctrl.timerHook.reset}
        onTimerSelectMode={ctrl.timerHook.selectMode}
        onTimerSetDuration={ctrl.timerHook.setDuration}
        shelfItems={ctrl.shelfItems}
        isDraggingFile={ctrl.isDraggingFile}
        onDragEnterChange={ctrl.setIsDraggingFile}
        onAddFiles={ctrl.handleAddFilesFromBrowser}
        onOpenShelfItem={ctrl.handleOpenShelfItem}
        onRemoveShelfItem={ctrl.handleRemoveShelfItem}
        onClearShelf={ctrl.handleClearShelf}
        onMediaAction={ctrl.handleMediaAction}
        onLoadDemoTrack={ctrl.preview.toggleMockMedia}
      />

      {/* Interactive preview controls only when running outside Tauri window */}
      {inBrowserPreview && (
        <>
          <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 text-center">
            <p className="text-[11px] text-white/40">
              Preview Mode · Hover or click the Dynamic Island above to morph · Use
              buttons below to trigger states
            </p>
          </div>
          <PreviewToolbar
            styleMode={ctrl.config.style}
            themeMode={ctrl.config.theme ?? "glass"}
            mediaActive={ctrl.media.available}
            timerActive={ctrl.timerHook.isActive}
            onToggleStyle={() =>
              void ctrl.updateConfig({
                style: ctrl.config.style === "pill" ? "notch" : "pill",
              })
            }
            onToggleTheme={() =>
              void ctrl.updateConfig({
                theme: (ctrl.config.theme ?? "glass") === "glass" ? "obsidian" : "glass",
              })
            }
            onToggleMedia={ctrl.preview.toggleMockMedia}
            onTriggerHud={ctrl.preview.triggerHudKind}
            onTriggerNotification={ctrl.preview.triggerNotification}
            onStartDemoTimer={ctrl.preview.startDemoTimer}
            onLoadMockShelf={ctrl.preview.loadMockShelf}
            onToggleFullscreen={ctrl.preview.toggleFullscreenSim}
            onOpenSettings={handleOpenSettings}
            isFullscreen={ctrl.isFullscreen}
          />
        </>
      )}

      {/* Embedded Settings modal for browser preview */}
      {inBrowserPreview && browserSettingsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="h-[600px] w-full max-w-[440px]">
            <SettingsWindow
              embedded
              onClose={() => setBrowserSettingsOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function isSettingsWindow(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get("window") === "settings") return true;
  const meta = (
    window as unknown as {
      __TAURI_INTERNALS__?: {
        metadata?: { currentWindow?: { label?: string } };
      };
    }
  ).__TAURI_INTERNALS__?.metadata;
  return meta?.currentWindow?.label === "settings";
}

export function App() {
  if (isSettingsWindow()) {
    return (
      <div className="h-screen w-screen bg-[#0c0c0f]">
        <SettingsWindow />
      </div>
    );
  }
  return <IslandShell />;
}

export default App;
