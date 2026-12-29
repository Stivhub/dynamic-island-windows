import { Bell, ShieldAlert, Trash2 } from "lucide-react";
import type { NotificationAccessState, NotificationPayload } from "../types";

interface NotificationsViewProps {
  notifications: NotificationPayload[];
  accessState: NotificationAccessState;
  onClear: () => void;
  onOpenSettings: () => void;
}

export function NotificationsView({
  notifications,
  accessState,
  onClear,
  onOpenSettings,
}: NotificationsViewProps) {
  if (notifications.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-5 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.08]">
          {accessState.status === "granted" ? (
            <Bell className="h-4.5 w-4.5 text-white/55" />
          ) : (
            <ShieldAlert className="h-4.5 w-4.5 text-amber-300/80" />
          )}
        </div>
        <div>
          <p className="text-[12.5px] font-medium text-white/85">
            {accessState.status === "granted"
              ? "All Caught Up"
              : "Notifications Preview Optional"}
          </p>
          <p className="text-[10.5px] text-white/45 mt-0.5 leading-snug max-w-[270px]">
            {accessState.status === "granted"
              ? "Incoming Windows toast notifications will morph briefly here."
              : accessState.detail}
          </p>
        </div>
        {accessState.status !== "granted" && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-full bg-white/[0.1] px-3 py-1 text-[10.5px] font-medium text-white/85 transition hover:bg-white/[0.18]"
          >
            Configure in Settings
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-1.5 px-4 pb-3 pt-1 min-h-0">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-medium text-white/50">
          Recent Alerts ({notifications.length})
        </span>
        <button
          type="button"
          onClick={onClear}
          className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-white/60 hover:bg-white/[0.14] hover:text-white"
        >
          <Trash2 className="h-2.5 w-2.5" />
          Clear
        </button>
      </div>

      <div className="island-scroll flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
        {notifications.map((n) => (
          <div
            key={n.id}
            className="flex items-start gap-2.5 rounded-xl bg-white/[0.06] px-2.5 py-2 ring-1 ring-white/[0.05]"
          >
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-500/20">
              <Bell className="h-3 w-3 text-sky-300" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11.5px] font-semibold text-white/90">
                  {n.title || n.appName}
                </span>
                <span className="shrink-0 text-[9.5px] text-white/40 uppercase tracking-wide">
                  {n.appName}
                </span>
              </div>
              {n.body && (
                <p className="truncate text-[11px] text-white/60">{n.body}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
